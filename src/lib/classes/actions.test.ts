import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  order: [] as string[],
  requireUser: vi.fn(),
  rpc: vi.fn(),
  handleAccountBanned: vi.fn(async () => {
    throw new Error("NEXT_REDIRECT:/conta-bloqueada");
  }),
}));

vi.mock("@/lib/auth/dal", () => ({
  requireUser: async () => {
    mocks.order.push("requireUser");
    return mocks.requireUser();
  },
}));
vi.mock("@/lib/auth/banned", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth/banned")>("@/lib/auth/banned");
  return {
    isAccountBanned: actual.isAccountBanned,
    handleAccountBanned: mocks.handleAccountBanned,
  };
});
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => [], delete: () => {} }) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    mocks.order.push("createClient");
    return { rpc: mocks.rpc };
  },
}));

const { joinClassAction } = await import("./actions");
const { normalizeClassCode, parseClassCode } = await import("./schema");

beforeEach(() => {
  mocks.order.length = 0;
  mocks.requireUser.mockReset().mockResolvedValue({ id: "u1", email: null, aal: "aal1" });
  mocks.rpc.mockReset();
  mocks.handleAccountBanned.mockClear();
});

describe("class code", () => {
  it("normalizes typed or pasted codes", () => {
    expect(normalizeClassCode("raio7k2")).toBe("RAIO-7K2");
    expect(normalizeClassCode(" raio - 7k2 ")).toBe("RAIO-7K2");
    expect(normalizeClassCode("RAIO")).toBe("RAIO");
    expect(normalizeClassCode("RAIO7")).toBe("RAIO-7");
    expect(normalizeClassCode("RAIO-7K2X")).toBe("RAIO-7K2");
    expect(parseClassCode("raio-7k2")).toBe("RAIO-7K2");
    expect(parseClassCode("RAIO-K72")).toBeNull();
    expect(parseClassCode(["RAIO-7K2"])).toBeNull();
  });
});

describe("joinClassAction", () => {
  it("checks the session before anything else", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT:/entrar"));
    await expect(joinClassAction({ code: "RAIO-7K2" })).rejects.toThrow("NEXT_REDIRECT:/entrar");
    expect(mocks.order).toEqual(["requireUser"]);
  });

  it("refuses bad input and extra keys without calling the database", async () => {
    await expect(joinClassAction({ code: "RAI" })).resolves.toMatchObject({
      ok: false,
      message: "O código tem 4 letras, um hífen e 3 caracteres, como RAIO-7K2.",
    });
    await expect(joinClassAction({ code: "RAIO-7K2", userId: "x" })).resolves.toMatchObject({
      ok: false,
    });
    await expect(joinClassAction("RAIO-7K2")).resolves.toMatchObject({ ok: false });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("joins with the normalized code and returns a minimal DTO", async () => {
    mocks.rpc.mockResolvedValue({
      data: {
        status: "joined",
        class: { id: "c1", name: "Turma Raio", emblem_symbol: "lightning", members: 18 },
      },
      error: null,
    });
    await expect(joinClassAction({ code: "raio 7k2" })).resolves.toEqual({
      ok: true,
      status: "joined",
      sameClass: false,
      className: "Turma Raio",
      group: { name: "Turma Raio", emblemSymbol: "lightning", emblemColor: null, members: 18 },
      message: "Bem-vindo à Turma Raio!",
    });
    expect(mocks.rpc).toHaveBeenCalledWith("join_class_by_code", { p_code: "RAIO-7K2" });
  });

  it("uses joinClassResultMessage for every status", async () => {
    mocks.rpc.mockResolvedValue({ data: { status: "invalid_code" }, error: null });
    await expect(joinClassAction({ code: "RAIO-7K2" })).resolves.toEqual({
      ok: false,
      status: "invalid_code",
      message: "Código inválido. Confira com seu professor ou admin.",
    });
    mocks.rpc.mockResolvedValue({
      data: { status: "rate_limited", retry_after_seconds: 600 },
      error: null,
    });
    await expect(joinClassAction({ code: "RAIO-7K2" })).resolves.toMatchObject({
      ok: false,
      message: "Muitas tentativas. Tente de novo em 10 min.",
    });
    mocks.rpc.mockResolvedValue({
      data: { status: "already_member", same_class: false, class: { name: "Turma Onda" } },
      error: null,
    });
    await expect(joinClassAction({ code: "RAIO-7K2" })).resolves.toMatchObject({
      ok: true,
      status: "already_member",
      sameClass: false,
      message: "Você já está na Turma Onda. Saia dela para entrar em outra.",
    });
  });

  it("handles ACCOUNT_BANNED globally (sign out + /conta-bloqueada)", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: "P0001", message: "ACCOUNT_BANNED" },
    });
    await expect(joinClassAction({ code: "RAIO-7K2" })).rejects.toThrow(
      "NEXT_REDIRECT:/conta-bloqueada",
    );
    expect(mocks.handleAccountBanned).toHaveBeenCalledTimes(1);
  });

  it("translates other database errors", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: "42501", message: "permission denied for function join_class_by_code" },
    });
    await expect(joinClassAction({ code: "RAIO-7K2" })).resolves.toEqual({
      ok: false,
      status: "error",
      message: "Você não tem permissão para isso.",
    });
  });
});

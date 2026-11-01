import { beforeEach, describe, expect, it, vi } from "vitest";

import { IDLE_FORM_STATE } from "@/lib/validation/form";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  order: [] as string[],
  requireUser: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  rpc: vi.fn(),
  deleted: [] as string[],
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [
      { name: "sb-127-auth-token" },
      { name: "sb-127-auth-token.0" },
      { name: "bt-theme" },
    ],
    delete: (name: string) => mocks.deleted.push(name),
  }),
}));
vi.mock("@/lib/auth/dal", () => ({
  requireUser: async () => {
    mocks.order.push("requireUser");
    return mocks.requireUser();
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    mocks.order.push("createClient");
    return {
      auth: { signInWithPassword: mocks.signInWithPassword, signOut: mocks.signOut },
      rpc: mocks.rpc,
    };
  },
}));

const { deleteAccountAction } = await import("./actions");

const USER = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "ana@bitenglish.test",
  aal: "aal1",
};

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const VALID = { password: "minha senha", confirmation: "EXCLUIR" };

beforeEach(() => {
  mocks.order.length = 0;
  mocks.deleted.length = 0;
  mocks.requireUser.mockReset().mockResolvedValue(USER);
  mocks.signInWithPassword
    .mockReset()
    .mockResolvedValue({ data: { user: { id: USER.id } }, error: null });
  mocks.signOut.mockReset().mockResolvedValue({ error: null });
  mocks.rpc.mockReset().mockResolvedValue({ data: null, error: null });
  mocks.redirect.mockClear();
});

describe("deleteAccountAction (SR-FE-18)", () => {
  it("checks the session before anything else", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT:/entrar"));
    await expect(deleteAccountAction(IDLE_FORM_STATE, form(VALID))).rejects.toThrow(
      "NEXT_REDIRECT:/entrar",
    );
    expect(mocks.order).toEqual(["requireUser"]);
  });

  it("re-authenticates with the e-mail from the claims, deletes, signs out and clears sb-* cookies", async () => {
    await expect(deleteAccountAction(IDLE_FORM_STATE, form(VALID))).rejects.toThrow(
      "NEXT_REDIRECT:/entrar?aviso=conta-excluida",
    );
    expect(mocks.signInWithPassword).toHaveBeenCalledWith({
      email: USER.email,
      password: VALID.password,
    });
    expect(mocks.rpc).toHaveBeenCalledWith("delete_my_account");
    expect(mocks.signInWithPassword.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.rpc.mock.invocationCallOrder[0] ?? 0,
    );
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mocks.deleted).toEqual(["sb-127-auth-token", "sb-127-auth-token.0"]);
  });

  it("does NOT call delete_my_account when the password is wrong", async () => {
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { code: "invalid_credentials", status: 400, message: "Invalid login credentials" },
    });
    const result = await deleteAccountAction(IDLE_FORM_STATE, form(VALID));
    expect(result).toMatchObject({
      status: "error",
      fieldErrors: { password: "Senha incorreta." },
      focus: "password",
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("shows the wait message on rate limit, without deleting", async () => {
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { code: "over_request_rate_limit", status: 429 },
    });
    const result = await deleteAccountAction(IDLE_FORM_STATE, form(VALID));
    expect(result.message).toBe("Muitas tentativas. Espere alguns minutos.");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("refuses a wrong confirmation and extra keys without touching the Auth", async () => {
    const lower = await deleteAccountAction(
      IDLE_FORM_STATE,
      form({ ...VALID, confirmation: "excluir" }),
    );
    expect(lower.fieldErrors?.confirmation).toBe("Digite EXCLUIR, em letras maiúsculas.");
    const extra = await deleteAccountAction(
      IDLE_FORM_STATE,
      form({ ...VALID, userId: "22222222-2222-4222-8222-222222222222" }),
    );
    expect(extra.status).toBe("error");
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("refuses when the re-authenticated user is not the session user", async () => {
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: { id: "33333333-3333-4333-8333-333333333333" } },
      error: null,
    });
    const result = await deleteAccountAction(IDLE_FORM_STATE, form(VALID));
    expect(result.status).toBe("error");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("translates REAUTH_REQUIRED / LAST_ADMIN and hides other database errors", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "LAST_ADMIN" } });
    expect((await deleteAccountAction(IDLE_FORM_STATE, form(VALID))).message).toBe(
      "Não é possível: este é o último administrador.",
    );
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: "P0001", message: "REAUTH_REQUIRED" },
    });
    expect((await deleteAccountAction(IDLE_FORM_STATE, form(VALID))).message).toBe(
      "Confirme sua senha para excluir a conta.",
    );
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: "XX000", message: 'relation "auth.users" internal' },
    });
    const other = await deleteAccountAction(IDLE_FORM_STATE, form(VALID));
    expect(other.message).toBe("Não deu para excluir agora. Nada foi apagado. Tente de novo.");
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});

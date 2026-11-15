import { beforeEach, describe, expect, it, vi } from "vitest";

import { createSupabaseFake, opsOf } from "@/lib/testing/supabase-fake";

import { alreadyMemberMessage, JOIN_CLASS_MESSAGES } from "./messages";

vi.mock("server-only", () => ({}));

const fake = createSupabaseFake();
const mocks = vi.hoisted(() => ({ requireUser: vi.fn(), createClient: vi.fn() }));
vi.mock("@/lib/auth/dal", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));

const { getClassmateIds, getMyClass, getPublicProfiles } = await import("./queries");

const ME = "11111111-1111-4111-8111-111111111111";
const CLASS_ID = "77777777-7777-4777-8777-777777777777";

beforeEach(() => {
  fake.reset();
  mocks.requireUser.mockReset().mockResolvedValue({ id: ME, email: null, aal: "aal1" });
  mocks.createClient.mockReset().mockImplementation(async () => fake.client);
});

describe("getMyClass", () => {
  it("reads my membership with the class columns listed (never invite_code)", async () => {
    fake.onQuery(() => ({
      data: {
        class_id: CLASS_ID,
        classes: { id: CLASS_ID, name: "Turma Raio", emblem_symbol: "crown", emblem_color: "full" },
      },
    }));
    await expect(getMyClass()).resolves.toEqual({
      ok: true,
      group: { id: CLASS_ID, name: "Turma Raio", emblemSymbol: "crown", emblemColor: "full" },
    });
    const ops = opsOf(fake.queries[0]);
    expect(ops).toEqual([
      "select(class_id, classes(id, name, emblem_symbol, emblem_color))",
      `eq(user_id,${ME})`,
      "maybeSingle()",
    ]);
    expect(ops.join(" ")).not.toContain("invite_code");
    expect(ops.join(" ")).not.toContain("*");
  });

  it("accepts the embedded class as an array", async () => {
    fake.onQuery(() => ({
      data: {
        class_id: CLASS_ID,
        classes: [
          { id: CLASS_ID, name: "Turma Onda", emblem_symbol: "flame", emblem_color: "navy" },
        ],
      },
    }));
    await expect(getMyClass()).resolves.toMatchObject({ ok: true, group: { name: "Turma Onda" } });
  });

  it("distinguishes 'no class' from an error", async () => {
    fake.onQuery(() => ({ data: null }));
    await expect(getMyClass()).resolves.toEqual({ ok: true, group: null });
    fake.onQuery(() => ({ data: { class_id: CLASS_ID, classes: null } }));
    await expect(getMyClass()).resolves.toEqual({ ok: true, group: null });
    fake.onQuery(() => ({ error: { code: "42501", message: "x" } }));
    await expect(getMyClass()).resolves.toEqual({ ok: false });
    mocks.createClient.mockRejectedValue(new Error("boom"));
    await expect(getMyClass()).resolves.toEqual({ ok: false });
  });
});

describe("getClassmateIds", () => {
  it("lists up to 100 members of the class, oldest first", async () => {
    fake.onQuery(() => ({ data: [{ user_id: ME }, { user_id: "u2" }] }));
    await expect(getClassmateIds(CLASS_ID)).resolves.toEqual([ME, "u2"]);
    expect(opsOf(fake.queries[0])).toEqual([
      "select(user_id)",
      `eq(class_id,${CLASS_ID})`,
      'order(joined_at,{"ascending":true})',
      "limit(100)",
    ]);
  });

  it("returns null on error", async () => {
    fake.onQuery(() => ({ error: { code: "XX000", message: "x" } }));
    await expect(getClassmateIds(CLASS_ID)).resolves.toBeNull();
    mocks.createClient.mockRejectedValue(new Error("boom"));
    await expect(getClassmateIds(CLASS_ID)).resolves.toBeNull();
  });
});

describe("getPublicProfiles", () => {
  it("asks for at most 100 ids and maps name/avatar", async () => {
    fake.onRpc(() => ({ data: [{ id: ME, display_name: "Ana", avatar_key: "avatar-01" }] }));
    const ids = Array.from({ length: 120 }, (_, i) => `id-${i}`);
    await expect(getPublicProfiles(ids)).resolves.toEqual([
      { id: ME, name: "Ana", avatarKey: "avatar-01" },
    ]);
    expect((fake.rpcCalls[0]?.args as { p_ids: string[] }).p_ids).toHaveLength(100);
  });

  it("returns [] for no ids (no call), errors and failures", async () => {
    await expect(getPublicProfiles([])).resolves.toEqual([]);
    expect(fake.rpcCalls).toHaveLength(0);
    fake.onRpc(() => ({ error: { code: "P0001", message: "ACCOUNT_BANNED" } }));
    await expect(getPublicProfiles([ME])).resolves.toEqual([]);
    fake.onRpc(() => ({ data: { id: ME } }));
    await expect(getPublicProfiles([ME])).resolves.toEqual([]);
    mocks.createClient.mockRejectedValue(new Error("boom"));
    await expect(getPublicProfiles([ME])).resolves.toEqual([]);
  });
});

describe("join class microcopy", () => {
  it("names the current class or falls back to 'sua turma'", () => {
    expect(alreadyMemberMessage("Turma Raio")).toBe(
      "Você já está na Turma Raio. Cada aluno fica em uma turma; só o admin pode mudar você de turma.",
    );
    expect(alreadyMemberMessage(null)).toBe(
      "Você já está na sua turma. Cada aluno fica em uma turma; só o admin pode mudar você de turma.",
    );
    expect(JOIN_CLASS_MESSAGES.sameClass).toBe("Você já está nesta turma.");
  });
});

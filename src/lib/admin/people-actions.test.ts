import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  order: [] as string[],
  requireAdmin: vi.fn(),
  rpc: vi.fn(),
  updateUserById: vi.fn(),
  revalidatePath: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/auth/dal", () => ({
  requireAdmin: async () => {
    mocks.order.push("requireAdmin");
    return mocks.requireAdmin();
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    rpc: async (name: string, args: unknown) => {
      mocks.order.push(`rpc:${name}`);
      return mocks.rpc(name, args);
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.maybeSingle }) }) }),
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => {
    mocks.order.push("createAdminClient");
    return {
      auth: {
        admin: {
          updateUserById: async (id: string, attrs: unknown) => {
            mocks.order.push("auth:updateUserById");
            return mocks.updateUserById(id, attrs);
          },
        },
      },
    };
  },
}));

const actions = await import("./people-actions");

const USER = "a1b2c3d4-0000-4000-8000-000000000009";
const REASON = "Ofensas repetidas no chat";

beforeEach(() => {
  mocks.order.length = 0;
  mocks.requireAdmin.mockReset().mockResolvedValue({ id: "admin", email: null, aal: "aal2" });
  mocks.rpc.mockReset().mockResolvedValue({ data: null, error: null });
  mocks.updateUserById.mockReset().mockResolvedValue({ data: {}, error: null });
  mocks.revalidatePath.mockReset();
  mocks.maybeSingle
    .mockReset()
    .mockResolvedValue({ data: { display_name: "Ana Clara" }, error: null });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("banUserAction — duas camadas (SR-FE-17)", () => {
  it("runs requireAdmin → RPC → Auth Admin API, in this order", async () => {
    const result = await actions.banUserAction({ userId: USER, reason: REASON });
    expect(result).toEqual({ ok: true, data: { loginBlocked: true } });
    expect(mocks.order).toEqual([
      "requireAdmin",
      "rpc:admin_ban_user",
      "createAdminClient",
      "auth:updateUserById",
    ]);
    expect(mocks.rpc).toHaveBeenCalledWith("admin_ban_user", { p_user_id: USER, p_reason: REASON });
    expect(mocks.updateUserById).toHaveBeenCalledWith(USER, { ban_duration: "876000h" });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin", "layout");
  });

  it("turns a failure of the 2nd layer into a warning (the DB ban stands) and logs without personal data", async () => {
    mocks.updateUserById.mockResolvedValue({
      data: null,
      error: { status: 500, message: "boom user@x.test" },
    });
    const result = await actions.banUserAction({ userId: USER, reason: REASON });
    expect(result).toEqual({ ok: true, data: { loginBlocked: false } });
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).not.toContain(USER);
    expect(logged).not.toContain("user@x.test");
    expect(logged).not.toContain(REASON);
  });

  it("never touches the Auth API when the RPC fails", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: "P0001", message: "TARGET_IS_ADMIN" },
    });
    const result = await actions.banUserAction({ userId: USER, reason: REASON });
    expect(result).toMatchObject({ ok: false, code: "TARGET_IS_ADMIN" });
    expect(mocks.order).not.toContain("createAdminClient");
  });

  it("never touches the RPC nor the Auth API without requireAdmin", async () => {
    mocks.requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));
    await expect(actions.banUserAction({ userId: USER, reason: REASON })).rejects.toThrow("404");
    expect(mocks.order).toEqual(["requireAdmin"]);
  });

  it("validates before any effect (short reason)", async () => {
    const result = await actions.banUserAction({ userId: USER, reason: "ruim" });
    expect(result).toMatchObject({ ok: false, message: "Use pelo menos 5 caracteres." });
    expect(mocks.order).toEqual(["requireAdmin"]);
  });

  it("FORBIDDEN from the database (lost aal2) leads to the MFA challenge", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "FORBIDDEN" } });
    const result = await actions.banUserAction({ userId: USER, reason: REASON });
    expect(result).toMatchObject({ ok: false, mfaRequired: true });
    expect(mocks.order).not.toContain("createAdminClient");
  });
});

describe("unbanUserAction", () => {
  it("revokes in the DB first and then lifts the Auth ban with 'none'", async () => {
    const result = await actions.unbanUserAction({ userId: USER });
    expect(result).toEqual({ ok: true, data: { loginUnblocked: true } });
    expect(mocks.order).toEqual([
      "requireAdmin",
      "rpc:admin_unban_user",
      "createAdminClient",
      "auth:updateUserById",
    ]);
    expect(mocks.updateUserById).toHaveBeenCalledWith(USER, { ban_duration: "none" });
  });
});

describe("other people actions", () => {
  it("never use the secret key", async () => {
    await actions.setRoleAction({ userId: USER, role: "admin" });
    await actions.moveUsersAction({ userIds: [USER], classId: null });
    await actions.suspendUserAction({
      userId: USER,
      until: new Date(Date.now() + 86_400_000).toISOString(),
      reason: REASON,
    });
    await actions.liftSuspensionAction({ userId: USER });
    expect(mocks.order).not.toContain("createAdminClient");
    expect(mocks.order.filter((step) => step === "requireAdmin")).toHaveLength(4);
  });

  it("translates LAST_ADMIN / TARGET_IS_SELF with the admin microcopy", async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "P0001", message: "LAST_ADMIN" },
    });
    expect(await actions.setRoleAction({ userId: USER, role: "student" })).toMatchObject({
      ok: false,
      message: "É preciso manter pelo menos um admin.",
    });
    mocks.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "P0001", message: "TARGET_IS_SELF" },
    });
    expect(await actions.setRoleAction({ userId: USER, role: "student" })).toMatchObject({
      message: "Você não pode fazer isso com a sua própria conta.",
    });
  });

  it("deleteUserAction checks the typed name against the database", async () => {
    expect(await actions.deleteUserAction({ userId: USER, confirmName: "Outra" })).toMatchObject({
      ok: false,
      field: "confirmName",
    });
    expect(mocks.order).not.toContain("rpc:admin_delete_user");
    expect(await actions.deleteUserAction({ userId: USER, confirmName: "Ana Clara" })).toEqual({
      ok: true,
      data: null,
    });
    expect(mocks.order).toContain("rpc:admin_delete_user");
  });

  it("returns the number of moved users", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: 2, error: null });
    expect(await actions.moveUsersAction({ userIds: [USER, USER], classId: USER })).toEqual({
      ok: true,
      data: { moved: 2 },
    });
  });
});

describe("optional reason (p_reason) — admin_set_role, admin_move_users, admin_delete_user", () => {
  it("sends p_reason (trimmed) only when the admin writes a reason", async () => {
    await actions.setRoleAction({ userId: USER, role: "admin", reason: "  Nova monitora  " });
    await actions.moveUsersAction({ userIds: [USER], classId: null, reason: "Trocou de turno" });
    await actions.deleteUserAction({
      userId: USER,
      confirmName: "Ana Clara",
      reason: "Pedido da família",
    });
    expect(mocks.rpc.mock.calls).toEqual([
      ["admin_set_role", { p_user_id: USER, p_role: "admin", p_reason: "Nova monitora" }],
      ["admin_move_users", { p_user_ids: [USER], p_class_id: null, p_reason: "Trocou de turno" }],
      ["admin_delete_user", { p_user_id: USER, p_reason: "Pedido da família" }],
    ]);
  });

  it("omits the key when the reason is missing, empty or blank", async () => {
    await actions.setRoleAction({ userId: USER, role: "student" });
    await actions.moveUsersAction({ userIds: [USER], classId: USER, reason: "" });
    await actions.deleteUserAction({ userId: USER, confirmName: "Ana Clara", reason: "   " });
    expect(mocks.rpc.mock.calls).toEqual([
      ["admin_set_role", { p_user_id: USER, p_role: "student" }],
      ["admin_move_users", { p_user_ids: [USER], p_class_id: USER }],
      ["admin_delete_user", { p_user_id: USER }],
    ]);
  });

  it("refuses a 1–4 character reason before any effect", async () => {
    const result = await actions.setRoleAction({ userId: USER, role: "admin", reason: "abc" });
    expect(result).toMatchObject({
      ok: false,
      message: "Use pelo menos 5 caracteres.",
      field: "reason",
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

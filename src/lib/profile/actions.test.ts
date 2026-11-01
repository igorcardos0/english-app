import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  revalidatePath: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  result: { error: null as { code: string; message: string } | null },
}));

vi.mock("@/lib/auth/dal", () => ({ requireUser: mocks.requireUser }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => {
      expect(table).toBe("profiles");
      return {
        update: (values: unknown) => {
          mocks.update(values);
          return {
            eq: async (column: string, value: string) => {
              mocks.eq(column, value);
              return { error: mocks.result.error };
            },
          };
        },
      };
    },
  }),
}));

const { updateProfileAction } = await import("./actions");

const USER = { id: "11111111-1111-4111-8111-111111111111", email: null, aal: "aal1" as const };

beforeEach(() => {
  mocks.requireUser.mockReset().mockResolvedValue(USER);
  mocks.revalidatePath.mockReset();
  mocks.update.mockReset();
  mocks.eq.mockReset();
  mocks.result.error = null;
});

describe("updateProfileAction (SR-FE-06)", () => {
  it("checks the session before anything else", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT:/entrar"));
    await expect(updateProfileAction({ displayName: "Igor" })).rejects.toThrow(
      "NEXT_REDIRECT:/entrar",
    );
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("updates only the caller's row with snake_case columns and revalidates the shell", async () => {
    await expect(
      updateProfileAction({
        displayName: "  Ana  Clara ",
        avatarKey: "avatar-05",
        dailyGoalMinutes: "15",
      }),
    ).resolves.toEqual({ ok: true });
    expect(mocks.update).toHaveBeenCalledWith({
      display_name: "Ana Clara",
      avatar_key: "avatar-05",
      daily_goal_minutes: 15,
    });
    expect(mocks.eq).toHaveBeenCalledWith("id", USER.id);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/(app)/(main)", "layout");
  });

  it("marks onboarding as done", async () => {
    await updateProfileAction({ completeOnboarding: true });
    const values = mocks.update.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(Object.keys(values)).toEqual(["onboarded_at"]);
    expect(typeof values.onboarded_at).toBe("string");
  });

  it("rejects extra keys and invalid values without touching the database", async () => {
    await expect(
      updateProfileAction({ displayName: "Igor", role: "admin" }),
    ).resolves.toMatchObject({ ok: false });
    await expect(updateProfileAction({ avatarKey: "javascript:alert(1)" })).resolves.toMatchObject({
      ok: false,
      field: "avatarKey",
    });
    await expect(updateProfileAction({ displayName: "a".repeat(200) })).resolves.toEqual({
      ok: false,
      message: "Use no máximo 20 caracteres.",
      field: "displayName",
    });
    await expect(updateProfileAction("not an object")).resolves.toMatchObject({ ok: false });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("translates database errors and never returns the raw message", async () => {
    mocks.result.error = { code: "P0001", message: "DISPLAY_NAME_RESERVED" };
    await expect(updateProfileAction({ displayName: "Suporte" })).resolves.toEqual({
      ok: false,
      message: "Esse nome é reservado. Escolha outro.",
      field: "displayName",
    });
    mocks.result.error = { code: "42501", message: 'permission denied for table "profiles"' };
    const result = await updateProfileAction({ dailyGoalMinutes: 5 });
    expect(result).toEqual({ ok: false, message: "Você não tem permissão para isso." });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});

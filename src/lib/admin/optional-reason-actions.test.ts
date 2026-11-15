import { beforeEach, describe, expect, it, vi } from "vitest";

import { createSupabaseFake } from "@/lib/testing/supabase-fake";

/**
 * Motivo opcional (`p_reason`) nas actions de turmas, conteúdo e configurações (O3-FE-04.1): a chave só vai para
 * a RPC quando o admin escreve o motivo; sem motivo os argumentos ficam iguais aos de antes.
 */
vi.mock("server-only", () => ({}));

const fake = createSupabaseFake();
const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  createClient: vi.fn(),
  aiStatus: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/dal", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/ai/availability", () => ({ getAiServerStatus: mocks.aiStatus }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));

const classes = await import("./class-actions");
const content = await import("./content-actions");
const settings = await import("./settings-actions");

const ID = "a1b2c3d4-0000-4000-8000-000000000001";
const REASON = "Código vazou no grupo";

beforeEach(() => {
  fake.reset();
  fake.onRpc((name) => (name === "admin_regenerate_invite_code" ? { data: "NOVO123" } : undefined));
  mocks.requireAdmin.mockReset().mockResolvedValue({ id: "admin", email: null, aal: "aal2" });
  mocks.aiStatus.mockReset().mockReturnValue({ envEnabled: true, keyConfigured: true });
  mocks.createClient.mockReset().mockImplementation(async () => fake.client);
});

describe("with a reason → p_reason", () => {
  it("admin_regenerate_invite_code, admin_set_published and admin_update_settings", async () => {
    expect(await classes.regenerateInviteCodeAction({ classId: ID, reason: REASON })).toEqual({
      ok: true,
      data: { inviteCode: "NOVO123" },
    });
    await content.setPublishedAction({
      entity: "word",
      id: ID,
      published: false,
      reason: ` ${REASON} `,
    });
    await settings.updateSettingsAction({ section: "goal", defaultDailyGoal: 10, reason: REASON });
    await settings.updateSettingsAction({ section: "tutor", enabled: true, reason: REASON });
    expect(fake.rpcCalls).toEqual([
      { name: "admin_regenerate_invite_code", args: { p_class_id: ID, p_reason: REASON } },
      {
        name: "admin_set_published",
        args: { p_entity: "word", p_id: ID, p_published: false, p_reason: REASON },
      },
      {
        name: "admin_update_settings",
        args: { p_patch: { default_daily_goal_minutes: 10 }, p_reason: REASON },
      },
      {
        name: "admin_update_settings",
        args: { p_patch: { ai_tutor_enabled: true }, p_reason: REASON },
      },
    ]);
  });
});

describe("without a reason → same args as before", () => {
  it("omits p_reason when missing or blank", async () => {
    await classes.regenerateInviteCodeAction({ classId: ID });
    await content.setPublishedAction({ entity: "stage", id: ID, published: true, reason: "" });
    await settings.updateSettingsAction({
      section: "season",
      seasonStart: "2026-10-01",
      seasonEnd: "2026-12-31",
      reason: "   ",
    });
    expect(fake.rpcCalls).toEqual([
      { name: "admin_regenerate_invite_code", args: { p_class_id: ID } },
      { name: "admin_set_published", args: { p_entity: "stage", p_id: ID, p_published: true } },
      {
        name: "admin_update_settings",
        args: { p_patch: { season_start: "2026-10-01", season_end: "2026-12-31" } },
      },
    ]);
  });

  it("refuses a short or too long reason without calling the RPC", async () => {
    expect(await classes.regenerateInviteCodeAction({ classId: ID, reason: "ab" })).toMatchObject({
      ok: false,
      message: "Use pelo menos 5 caracteres.",
      field: "reason",
    });
    expect(
      await settings.updateSettingsAction({
        section: "chat",
        perMinute: 10,
        perDay: 100,
        reason: "x".repeat(301),
      }),
    ).toMatchObject({ ok: false, message: "Use no máximo 300 caracteres.", field: "reason" });
    expect(fake.rpcCalls).toEqual([]);
  });
});

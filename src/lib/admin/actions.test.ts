import { beforeEach, describe, expect, it, vi } from "vitest";

import { GENERIC_ERROR_MESSAGE } from "@/lib/errors";
import { createSupabaseFake, findQueries, p0001 } from "@/lib/testing/supabase-fake";

import { MFA_CHALLENGE_PATH } from "./action-result";

/**
 * Server Actions admin de turmas, conteúdo, moderação e configurações (SR-FE-06/07): `requireAdmin()` antes de tudo,
 * Zod `.strict()`, RPC certa com os argumentos certos, tradução de erro e `mfaRequired` em FORBIDDEN.
 */
vi.mock("server-only", () => ({}));

const fake = createSupabaseFake();
const mocks = vi.hoisted(() => ({
  order: [] as string[],
  requireAdmin: vi.fn(),
  revalidatePath: vi.fn(),
  aiStatus: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/auth/dal", () => ({
  requireAdmin: async () => {
    mocks.order.push("requireAdmin");
    return mocks.requireAdmin();
  },
}));
vi.mock("@/lib/ai/availability", () => ({ getAiServerStatus: mocks.aiStatus }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));

const classes = await import("./class-actions");
const content = await import("./content-actions");
const moderation = await import("./moderation-actions");
const settings = await import("./settings-actions");
const { failFromDb, MFA_REQUIRED_MESSAGE } = await import("./action-core");

const ID = "a1b2c3d4-0000-4000-8000-000000000001";
const ID2 = "a1b2c3d4-0000-4000-8000-000000000002";
const NOTE = "Conteúdo ofensivo";

beforeEach(() => {
  fake.reset();
  mocks.order.length = 0;
  mocks.requireAdmin.mockReset().mockResolvedValue({ id: "admin", email: null, aal: "aal2" });
  mocks.revalidatePath.mockReset();
  mocks.aiStatus.mockReset().mockReturnValue({ envEnabled: true, keyConfigured: true });
  mocks.createClient.mockReset().mockImplementation(async () => {
    mocks.order.push("createClient");
    return fake.client;
  });
});

type Action = (input: unknown) => Promise<unknown>;

const VALID_CALLS: [string, Action, unknown][] = [
  [
    "createClassAction",
    classes.createClassAction,
    { name: "Turma Raio", symbol: "crown", color: "full" },
  ],
  [
    "updateClassAction",
    classes.updateClassAction,
    { classId: ID, name: "Turma Raio", symbol: "crown", color: "full" },
  ],
  ["regenerateInviteCodeAction", classes.regenerateInviteCodeAction, { classId: ID }],
  ["setPublishedAction", content.setPublishedAction, { entity: "word", id: ID, published: true }],
  [
    "resolveContentReportsAction",
    content.resolveContentReportsAction,
    { ids: [ID], status: "resolved", note: NOTE },
  ],
  [
    "resolveReportsAction",
    moderation.resolveReportsAction,
    { reportIds: [ID], status: "dismissed", note: NOTE },
  ],
  ["deleteMessageAction", moderation.deleteMessageAction, { messageId: ID, reason: NOTE }],
  ["restoreMessageAction", moderation.restoreMessageAction, { messageId: ID }],
  [
    "updateSettingsAction",
    settings.updateSettingsAction,
    { section: "goal", defaultDailyGoal: 10 },
  ],
];

describe("every admin action (SR-FE-06/07)", () => {
  it.each(VALID_CALLS)(
    "%s runs requireAdmin before the database and stops when it fails",
    async (_name, action, input) => {
      mocks.requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));
      await expect(action(input)).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
      expect(mocks.order).toEqual(["requireAdmin"]);
      expect(fake.rpcCalls).toHaveLength(0);
    },
  );

  it.each(VALID_CALLS)(
    "%s refuses unknown keys without touching the database",
    async (_name, action, input) => {
      const result = await action({ ...(input as object), userId: ID2 });
      expect(result).toMatchObject({ ok: false });
      expect(mocks.createClient).not.toHaveBeenCalled();
    },
  );

  it.each(VALID_CALLS)(
    "%s turns FORBIDDEN (lost aal2) into the MFA challenge",
    async (_name, action, input) => {
      fake.onRpc(() => ({ error: p0001("FORBIDDEN") }));
      fake.onQuery(() => ({ error: p0001("FORBIDDEN") }));
      await expect(action(input)).resolves.toEqual({
        ok: false,
        message: MFA_REQUIRED_MESSAGE,
        mfaRequired: true,
      });
    },
  );

  it.each(VALID_CALLS)(
    "%s answers a network failure with the generic message",
    async (_name, action, input) => {
      fake.onRpc(() => {
        throw new Error("fetch failed");
      });
      await expect(action(input)).resolves.toEqual({ ok: false, message: GENERIC_ERROR_MESSAGE });
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
    },
  );
});

describe("failFromDb", () => {
  it("maps admin codes, keeps the code, and never returns the raw message", () => {
    expect(failFromDb(p0001("AUTH_REQUIRED"))).toEqual({
      ok: false,
      message: MFA_REQUIRED_MESSAGE,
      mfaRequired: true,
    });
    expect(failFromDb(p0001("LAST_ADMIN"))).toEqual({
      ok: false,
      message: "É preciso manter pelo menos um admin.",
      code: "LAST_ADMIN",
    });
    expect(failFromDb(p0001("INVALID_ARGUMENT"))).toEqual({
      ok: false,
      message: "Algo deu errado com o pedido. Tente de novo.",
      code: "INVALID_ARGUMENT",
    });
    expect(
      failFromDb({ code: "23505", message: 'duplicate key value violates "classes_name_key"' }),
    ).toEqual({
      ok: false,
      message: "Isso já foi feito.",
    });
    expect(MFA_CHALLENGE_PATH).toBe("/entrar/verificacao?voltar=/admin");
  });
});

describe("class actions", () => {
  it("creates a class and returns the DTO with the generated code", async () => {
    fake.onRpc(() => ({
      data: { id: ID, name: "Turma Raio", invite_code: "RAIO-7K2", extra: "x" },
    }));
    await expect(
      classes.createClassAction({ name: "  Turma Raio  ", symbol: "crown", color: "full" }),
    ).resolves.toEqual({ ok: true, data: { id: ID, name: "Turma Raio", inviteCode: "RAIO-7K2" } });
    expect(fake.rpcCalls).toEqual([
      {
        name: "admin_create_class",
        args: { p_name: "Turma Raio", p_emblem_symbol: "crown", p_emblem_color: "full" },
      },
    ]);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin", "layout");
  });

  it("validates the name (3..30) and the emblem", async () => {
    await expect(
      classes.createClassAction({ name: " ", symbol: "crown", color: "full" }),
    ).resolves.toEqual({
      ok: false,
      message: "Dê um nome à turma.",
      field: "name",
    });
    await expect(
      classes.createClassAction({ name: "ab", symbol: "crown", color: "full" }),
    ).resolves.toEqual({
      ok: false,
      message: "Use de 3 a 30 caracteres.",
      field: "name",
    });
    await expect(
      classes.createClassAction({ name: "x".repeat(31), symbol: "crown", color: "full" }),
    ).resolves.toMatchObject({ ok: false, field: "name" });
    await expect(
      classes.createClassAction({ name: "Turma", symbol: "skull", color: "red" }),
    ).resolves.toMatchObject({
      ok: false,
      field: "symbol",
    });
    expect(fake.rpcCalls).toHaveLength(0);
  });

  it("marks the name field for CLASS_NAME_TAKEN (create and update)", async () => {
    fake.onRpc(() => ({ error: p0001("CLASS_NAME_TAKEN") }));
    const expected = {
      ok: false,
      message: "Já existe uma turma com esse nome.",
      code: "CLASS_NAME_TAKEN",
      field: "name",
    };
    await expect(
      classes.createClassAction({ name: "Turma Raio", symbol: "crown", color: "full" }),
    ).resolves.toEqual(expected);
    await expect(
      classes.updateClassAction({
        classId: ID,
        name: "Turma Raio",
        symbol: "crown",
        color: "full",
      }),
    ).resolves.toEqual(expected);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("updates a class with the class id from the input", async () => {
    fake.onRpc(() => ({ data: { id: ID, name: "Turma Onda" } }));
    await expect(
      classes.updateClassAction({
        classId: ID,
        name: "Turma Onda",
        symbol: "flame",
        color: "navy",
      }),
    ).resolves.toMatchObject({ ok: true, data: { id: ID, name: "Turma Onda", inviteCode: "" } });
    expect(fake.rpcCalls[0]).toEqual({
      name: "admin_update_class",
      args: {
        p_class_id: ID,
        p_name: "Turma Onda",
        p_emblem_symbol: "flame",
        p_emblem_color: "navy",
      },
    });
  });

  it("treats an unexpected RPC payload as a failure", async () => {
    fake.onRpc(() => ({ data: null }));
    await expect(
      classes.createClassAction({ name: "Turma Raio", symbol: "crown", color: "full" }),
    ).resolves.toEqual({
      ok: false,
      message: GENERIC_ERROR_MESSAGE,
    });
    fake.onRpc(() => ({ data: { id: 1, name: "x" } }));
    await expect(
      classes.updateClassAction({
        classId: ID,
        name: "Turma Raio",
        symbol: "crown",
        color: "full",
      }),
    ).resolves.toMatchObject({ ok: false });
    fake.onRpc(() => ({ data: { code: "RAIO-7K2" } }));
    await expect(classes.regenerateInviteCodeAction({ classId: ID })).resolves.toMatchObject({
      ok: false,
    });
  });

  it("regenerates the invite code (the old one stops working) and maps NOT_FOUND", async () => {
    fake.onRpc(() => ({ data: "ONDA-3B9" }));
    await expect(classes.regenerateInviteCodeAction({ classId: ID })).resolves.toEqual({
      ok: true,
      data: { inviteCode: "ONDA-3B9" },
    });
    expect(fake.rpcCalls[0]).toEqual({
      name: "admin_regenerate_invite_code",
      args: { p_class_id: ID },
    });
    fake.onRpc(() => ({ error: p0001("NOT_FOUND") }));
    await expect(classes.regenerateInviteCodeAction({ classId: ID })).resolves.toEqual({
      ok: false,
      message: "Não encontramos este item. Ele pode ter sido removido.",
      code: "NOT_FOUND",
    });
    await expect(classes.regenerateInviteCodeAction({ classId: "abc" })).resolves.toMatchObject({
      ok: false,
      field: "classId",
    });
  });
});

describe("content actions", () => {
  const word = {
    wordId: ID,
    en: "bread",
    pt: "pão",
    partOfSpeech: "noun",
    emoji: "1F35E",
    exampleEn: "I eat bread every day.",
    examplePt: "Eu como pão todo dia.",
    distractorsEn: ["cake", "milk", "rice"],
    distractorsPt: ["bolo", "leite", "arroz"],
    crosswordClue: "Baked food",
  };

  it("publishes/unpublishes through admin_set_published", async () => {
    await expect(
      content.setPublishedAction({ entity: "stage", id: ID, published: false }),
    ).resolves.toEqual({
      ok: true,
      data: null,
    });
    expect(fake.rpcCalls).toEqual([
      { name: "admin_set_published", args: { p_entity: "stage", p_id: ID, p_published: false } },
    ]);
    await expect(
      content.setPublishedAction({ entity: "user", id: ID, published: true }),
    ).resolves.toMatchObject({
      ok: false,
      field: "entity",
    });
  });

  it("updates a word by id with the normalized fields", async () => {
    fake.onQuery(() => ({ data: [{ id: ID }] }));
    await expect(content.updateWordAction(word)).resolves.toEqual({ ok: true, data: null });
    const [query] = findQueries(fake, "words");
    expect(query?.ops).toEqual([
      {
        method: "update",
        args: [
          {
            en: "bread",
            pt: "pão",
            part_of_speech: "noun",
            emoji: "1f35e",
            example_en: "I eat bread every day.",
            example_pt: "Eu como pão todo dia.",
            distractors_en: ["cake", "milk", "rice"],
            distractors_pt: ["bolo", "leite", "arroz"],
            crossword_clue: "Baked food",
          },
        ],
      },
      { method: "eq", args: ["id", ID] },
      { method: "select", args: ["id"] },
    ]);
  });

  it("refuses a sentence without the word, repeated distractors and a bad emoji", async () => {
    await expect(content.updateWordAction({ ...word, exampleEn: "I eat cake." })).resolves.toEqual({
      ok: false,
      message: "A frase em inglês precisa conter a palavra exatamente uma vez.",
      field: "exampleEn",
    });
    await expect(
      content.updateWordAction({ ...word, distractorsPt: ["Pão", "leite", "arroz"] }),
    ).resolves.toMatchObject({ ok: false, field: "distractorsPt" });
    await expect(content.updateWordAction({ ...word, emoji: "🍞" })).resolves.toMatchObject({
      ok: false,
      field: "emoji",
    });
    expect(fake.queries).toHaveLength(0);
  });

  it("reports NOT_FOUND when no row was updated (RLS or removed word) and translates DB errors", async () => {
    fake.onQuery(() => ({ data: [] }));
    await expect(content.updateWordAction({ ...word, emoji: "" })).resolves.toEqual({
      ok: false,
      message: "Não encontramos esta palavra.",
      code: "NOT_FOUND",
    });
    fake.onQuery(() => ({ error: { code: "23514", message: "check" } }));
    await expect(content.updateWordAction(word)).resolves.toEqual({
      ok: false,
      message: "Confira os dados e tente de novo.",
    });
    fake.onQuery(() => {
      throw new Error("offline");
    });
    await expect(content.updateWordAction(word)).resolves.toEqual({
      ok: false,
      message: GENERIC_ERROR_MESSAGE,
    });
  });

  it("resolves each content report with the note and counts the updates", async () => {
    await expect(
      content.resolveContentReportsAction({ ids: [ID, ID2], status: "resolved", note: NOTE }),
    ).resolves.toEqual({ ok: true, data: { updated: 2 } });
    expect(fake.rpcCalls).toEqual([
      {
        name: "admin_resolve_content_report",
        args: { p_id: ID, p_status: "resolved", p_note: NOTE },
      },
      {
        name: "admin_resolve_content_report",
        args: { p_id: ID2, p_status: "resolved", p_note: NOTE },
      },
    ]);
  });

  it("stops at the first failure and revalidates only if something changed", async () => {
    fake.onRpc((_name, args) =>
      (args as { p_id: string }).p_id === ID2 ? { error: p0001("NOT_FOUND") } : undefined,
    );
    await expect(
      content.resolveContentReportsAction({ ids: [ID, ID2, ID], status: "dismissed", note: NOTE }),
    ).resolves.toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(fake.rpcCalls).toHaveLength(2);
    expect(mocks.revalidatePath).toHaveBeenCalledTimes(1);

    mocks.revalidatePath.mockClear();
    fake.onRpc(() => ({ error: p0001("NOT_FOUND") }));
    await content.resolveContentReportsAction({ ids: [ID], status: "dismissed", note: NOTE });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("requires a note of 5..300 characters and 1..100 ids", async () => {
    await expect(
      content.resolveContentReportsAction({ ids: [ID], status: "resolved", note: "ok" }),
    ).resolves.toEqual({ ok: false, message: "Use pelo menos 5 caracteres.", field: "note" });
    await expect(
      content.resolveContentReportsAction({ ids: [], status: "resolved", note: NOTE }),
    ).resolves.toMatchObject({ ok: false, field: "ids" });
    await expect(
      content.resolveContentReportsAction({
        ids: Array(101).fill(ID),
        status: "resolved",
        note: NOTE,
      }),
    ).resolves.toMatchObject({ ok: false, field: "ids" });
  });
});

describe("moderation actions", () => {
  it("resolves every report of the group with the note", async () => {
    await expect(
      moderation.resolveReportsAction({ reportIds: [ID, ID2], status: "resolved", note: NOTE }),
    ).resolves.toEqual({ ok: true, data: null });
    expect(fake.rpcCalls).toEqual([
      {
        name: "admin_resolve_report",
        args: { p_report_id: ID, p_status: "resolved", p_note: NOTE },
      },
      {
        name: "admin_resolve_report",
        args: { p_report_id: ID2, p_status: "resolved", p_note: NOTE },
      },
    ]);
  });

  it("revalidates even when a later report fails (the first ones already changed)", async () => {
    fake.onRpc((_name, args) =>
      (args as { p_report_id: string }).p_report_id === ID2
        ? { error: p0001("NOT_FOUND") }
        : undefined,
    );
    await expect(
      moderation.resolveReportsAction({ reportIds: [ID, ID2], status: "resolved", note: NOTE }),
    ).resolves.toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin", "layout");
  });

  it("deletes a message (reason ≤ 200) and resolves its reports with the same reason", async () => {
    await expect(
      moderation.deleteMessageAction({ messageId: ID, reason: `  ${NOTE}  `, reportIds: [ID2] }),
    ).resolves.toEqual({ ok: true, data: null });
    expect(fake.rpcCalls).toEqual([
      { name: "admin_delete_message", args: { p_message_id: ID, p_reason: NOTE } },
      {
        name: "admin_resolve_report",
        args: { p_report_id: ID2, p_status: "resolved", p_note: NOTE },
      },
    ]);
  });

  it("validates the delete reason length (5..200)", async () => {
    await expect(
      moderation.deleteMessageAction({ messageId: ID, reason: "x".repeat(201) }),
    ).resolves.toEqual({
      ok: false,
      message: "Use no máximo 200 caracteres.",
      field: "reason",
    });
    await expect(moderation.deleteMessageAction({ messageId: ID })).resolves.toEqual({
      ok: false,
      message: "Escreva o motivo.",
      field: "reason",
    });
    expect(fake.rpcCalls).toHaveLength(0);
  });

  it("does not resolve reports when the delete fails, and reports a failure of the resolution", async () => {
    fake.onRpc(() => ({ error: p0001("NOT_FOUND") }));
    await expect(
      moderation.deleteMessageAction({ messageId: ID, reason: NOTE, reportIds: [ID2] }),
    ).resolves.toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(fake.rpcCalls.map((call) => call.name)).toEqual(["admin_delete_message"]);

    fake.reset();
    fake.onRpc((name) =>
      name === "admin_resolve_report" ? { error: p0001("INVALID_ARGUMENT") } : undefined,
    );
    await expect(
      moderation.deleteMessageAction({ messageId: ID, reason: NOTE, reportIds: [ID2] }),
    ).resolves.toMatchObject({ ok: false, code: "INVALID_ARGUMENT" });
    expect(mocks.revalidatePath).toHaveBeenCalled();
  });

  it("restores a message and reopens its reports (Desfazer)", async () => {
    await expect(
      moderation.restoreMessageAction({
        messageId: ID,
        reportIds: [ID2],
        note: "Desfeito pelo admin",
      }),
    ).resolves.toEqual({ ok: true, data: null });
    expect(fake.rpcCalls).toEqual([
      { name: "admin_restore_message", args: { p_message_id: ID } },
      {
        name: "admin_resolve_report",
        args: { p_report_id: ID2, p_status: "open", p_note: "Desfeito pelo admin" },
      },
    ]);
  });

  it("restores without reports, and maps restore / reopen failures", async () => {
    await moderation.restoreMessageAction({ messageId: ID });
    expect(fake.rpcCalls.map((call) => call.name)).toEqual(["admin_restore_message"]);

    fake.reset();
    fake.onRpc(() => ({ error: p0001("NOT_FOUND") }));
    await expect(
      moderation.restoreMessageAction({ messageId: ID, reportIds: [ID2] }),
    ).resolves.toEqual({
      ok: false,
      message: "Não encontramos este item. Ele pode ter sido removido.",
      code: "NOT_FOUND",
    });
    expect(fake.rpcCalls).toHaveLength(1);

    fake.reset();
    fake.onRpc((name) =>
      name === "admin_resolve_report" ? { error: p0001("NOT_FOUND") } : undefined,
    );
    await expect(
      moderation.restoreMessageAction({ messageId: ID, reportIds: [ID2] }),
    ).resolves.toMatchObject({
      ok: false,
      code: "NOT_FOUND",
    });
  });
});

describe("updateSettingsAction (one section per save)", () => {
  it.each([
    [
      { section: "season", seasonStart: "2026-11-01", seasonEnd: "2026-11-07" },
      { season_start: "2026-11-01", season_end: "2026-11-07" },
    ],
    [{ section: "goal", defaultDailyGoal: 15 }, { default_daily_goal_minutes: 15 }],
    [
      { section: "chat", perMinute: 20, perDay: 300 },
      { chat_max_per_minute: 20, chat_max_per_day: 300 },
    ],
    [{ section: "tutor", enabled: false }, { ai_tutor_enabled: false }],
  ])("patches only the keys of %o", async (input, patch) => {
    await expect(settings.updateSettingsAction(input)).resolves.toEqual({ ok: true, data: null });
    expect(fake.rpcCalls).toEqual([{ name: "admin_update_settings", args: { p_patch: patch } }]);
  });

  it("validates the season (≥ 7 days, end after start) and the chat limits", async () => {
    await expect(
      settings.updateSettingsAction({
        section: "season",
        seasonStart: "2026-11-01",
        seasonEnd: "2026-11-06",
      }),
    ).resolves.toEqual({
      ok: false,
      message: "A temporada precisa ter pelo menos 7 dias.",
      field: "seasonEnd",
    });
    await expect(
      settings.updateSettingsAction({
        section: "season",
        seasonStart: "2026-11-01",
        seasonEnd: "2026-11-01",
      }),
    ).resolves.toEqual({
      ok: false,
      message: "O fim precisa ser depois do início.",
      field: "seasonEnd",
    });
    await expect(
      settings.updateSettingsAction({ section: "chat", perMinute: 61, perDay: 300 }),
    ).resolves.toEqual({
      ok: false,
      message: "Use um número entre 1 e 60.",
      field: "perMinute",
    });
    await expect(
      settings.updateSettingsAction({ section: "chat", perMinute: 20, perDay: 20 }),
    ).resolves.toEqual({
      ok: false,
      message: "O limite por dia precisa ser maior que o por minuto.",
      field: "perDay",
    });
    await expect(
      settings.updateSettingsAction({ section: "goal", defaultDailyGoal: 7 }),
    ).resolves.toMatchObject({
      ok: false,
    });
    expect(fake.rpcCalls).toHaveLength(0);
  });

  it("refuses to turn the tutor on without the server flag and key (SR-FE-23)", async () => {
    mocks.aiStatus.mockReturnValue({ envEnabled: true, keyConfigured: false });
    await expect(
      settings.updateSettingsAction({ section: "tutor", enabled: true }),
    ).resolves.toEqual({
      ok: false,
      message: 'A chave de IA não está configurada no servidor. O tutor continua "Em breve".',
      field: "enabled",
    });
    mocks.aiStatus.mockReturnValue({ envEnabled: false, keyConfigured: true });
    await expect(
      settings.updateSettingsAction({ section: "tutor", enabled: true }),
    ).resolves.toMatchObject({
      ok: false,
      field: "enabled",
    });
    expect(fake.rpcCalls).toHaveLength(0);
    mocks.aiStatus.mockReturnValue({ envEnabled: true, keyConfigured: true });
    await expect(
      settings.updateSettingsAction({ section: "tutor", enabled: true }),
    ).resolves.toEqual({
      ok: true,
      data: null,
    });
  });

  it("maps SETTINGS_INVALID details.key to the form field", async () => {
    fake.onRpc(() => ({ error: p0001("SETTINGS_INVALID", '{"key":"chat_max_per_day"}') }));
    await expect(
      settings.updateSettingsAction({ section: "chat", perMinute: 20, perDay: 300 }),
    ).resolves.toEqual({
      ok: false,
      message: "Configuração inválida. Confira os valores.",
      code: "SETTINGS_INVALID",
      field: "perDay",
    });
  });

  it("keeps the failure without a field for unknown keys or bad details", async () => {
    for (const details of ['{"key":"xp_daily_cap"}', "not json", null, '{"key":5}']) {
      fake.onRpc(() => ({ error: p0001("SETTINGS_INVALID", details) }));
      await expect(
        settings.updateSettingsAction({ section: "goal", defaultDailyGoal: 5 }),
      ).resolves.toEqual({
        ok: false,
        message: "Configuração inválida. Confira os valores.",
        code: "SETTINGS_INVALID",
      });
    }
  });
});

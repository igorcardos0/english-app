import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const {
  banUserSchema,
  countWholeWord,
  createClassSchema,
  deleteMessageSchema,
  deleteUserSchema,
  moveUsersSchema,
  optionalReasonSchema,
  regenerateInviteCodeSchema,
  resolveReportsSchema,
  setPublishedSchema,
  setRoleSchema,
  settingsPatchSchema,
  suspendUserSchema,
  updateWordSchema,
} = await import("./schemas");

const ID = "a1b2c3d4-0000-4000-8000-000000000001";
const ID2 = "a1b2c3d4-0000-4000-8000-000000000002";

describe("reason (5..300)", () => {
  it("accepts 5..300 trimmed characters", () => {
    expect(banUserSchema.safeParse({ userId: ID, reason: "  12345  " }).success).toBe(true);
    expect(banUserSchema.safeParse({ userId: ID, reason: "x".repeat(300) }).success).toBe(true);
  });
  it("rejects short, long and missing reasons with PT messages", () => {
    const short = banUserSchema.safeParse({ userId: ID, reason: "1234" });
    expect(short.success).toBe(false);
    expect(short.error?.issues[0]?.message).toBe("Use pelo menos 5 caracteres.");
    const long = banUserSchema.safeParse({ userId: ID, reason: "x".repeat(301) });
    expect(long.error?.issues[0]?.message).toBe("Use no máximo 300 caracteres.");
    expect(banUserSchema.safeParse({ userId: ID }).success).toBe(false);
  });
  it("caps the message deletion reason at 200 (admin_delete_message)", () => {
    expect(deleteMessageSchema.safeParse({ messageId: ID, reason: "x".repeat(200) }).success).toBe(
      true,
    );
    expect(deleteMessageSchema.safeParse({ messageId: ID, reason: "x".repeat(201) }).success).toBe(
      false,
    );
  });
});

describe("optional reason (p_reason default null)", () => {
  it("treats missing, empty and blank as no reason", () => {
    expect(optionalReasonSchema.parse(undefined)).toBeUndefined();
    expect(optionalReasonSchema.parse("")).toBeUndefined();
    expect(optionalReasonSchema.parse("   ")).toBeUndefined();
    expect(optionalReasonSchema.parse("  Troca de turno ")).toBe("Troca de turno");
  });
  it("refuses 1..4 and > 300 characters with the PT messages", () => {
    for (const text of ["a", "abcd", "  ab  "]) {
      expect(optionalReasonSchema.safeParse(text).error?.issues[0]?.message).toBe(
        "Use pelo menos 5 caracteres.",
      );
    }
    expect(optionalReasonSchema.safeParse("x".repeat(300)).success).toBe(true);
    expect(optionalReasonSchema.safeParse("x".repeat(301)).error?.issues[0]?.message).toBe(
      "Use no máximo 300 caracteres.",
    );
  });
  it.each([
    ["setRole", setRoleSchema, { userId: ID, role: "admin" }],
    ["moveUsers", moveUsersSchema, { userIds: [ID], classId: null }],
    ["regenerateInviteCode", regenerateInviteCodeSchema, { classId: ID }],
    ["setPublished", setPublishedSchema, { entity: "word", id: ID, published: true }],
    ["deleteUser", deleteUserSchema, { userId: ID, confirmName: "Ana" }],
    [
      "settings.season",
      settingsPatchSchema,
      { section: "season", seasonStart: "2026-10-01", seasonEnd: "2026-12-31" },
    ],
    ["settings.goal", settingsPatchSchema, { section: "goal", defaultDailyGoal: 5 }],
    ["settings.chat", settingsPatchSchema, { section: "chat", perMinute: 10, perDay: 100 }],
    ["settings.tutor", settingsPatchSchema, { section: "tutor", enabled: false }],
  ])("%s accepts an optional reason", (_name, schema, input) => {
    expect(schema.safeParse(input).success).toBe(true);
    expect(schema.safeParse({ ...input, reason: "" }).success).toBe(true);
    const parsed = schema.safeParse({ ...input, reason: " Motivo válido " });
    expect((parsed.data as { reason?: string } | undefined)?.reason).toBe("Motivo válido");
    expect(schema.safeParse({ ...input, reason: "abc" }).success).toBe(false);
    expect(schema.safeParse({ ...input, reason: "x".repeat(301) }).success).toBe(false);
  });
});

describe(".strict(): unknown keys are refused", () => {
  it.each([
    ["setRole", setRoleSchema, { userId: ID, role: "admin", extra: 1 }],
    ["ban", banUserSchema, { userId: ID, reason: "motivo ok", role: "admin" }],
    ["moveUsers", moveUsersSchema, { userIds: [ID], classId: null, extra: "x" }],
    [
      "createClass",
      createClassSchema,
      { name: "Turma A", symbol: "crown", color: "full", code: "X" },
    ],
    [
      "resolveReports",
      resolveReportsSchema,
      { reportIds: [ID], status: "resolved", note: "nota ok", by: ID },
    ],
    ["settings", settingsPatchSchema, { section: "goal", defaultDailyGoal: 5, xp_daily_cap: 1 }],
  ])("%s", (_name, schema, input) => {
    expect(schema.safeParse(input).success).toBe(false);
  });
});

describe("ids and lists", () => {
  it("requires guids and 1..200 users", () => {
    expect(setRoleSchema.safeParse({ userId: "1; drop", role: "admin" }).success).toBe(false);
    expect(moveUsersSchema.safeParse({ userIds: [], classId: ID }).success).toBe(false);
    expect(moveUsersSchema.safeParse({ userIds: Array(201).fill(ID), classId: ID }).success).toBe(
      false,
    );
    expect(moveUsersSchema.safeParse({ userIds: [ID, ID2], classId: null }).success).toBe(true);
  });
  it("only accepts known roles", () => {
    expect(setRoleSchema.safeParse({ userId: ID, role: "service_role" }).success).toBe(false);
  });
});

describe("suspendUserSchema", () => {
  it("accepts up to 365 days and refuses the past or beyond", () => {
    const day = 86_400_000;
    const ok = new Date(Date.now() + 3 * day).toISOString();
    const past = new Date(Date.now() - day).toISOString();
    const far = new Date(Date.now() + 366 * day).toISOString();
    expect(
      suspendUserSchema.safeParse({ userId: ID, until: ok, reason: "spam no chat" }).success,
    ).toBe(true);
    expect(
      suspendUserSchema.safeParse({ userId: ID, until: past, reason: "spam no chat" }).success,
    ).toBe(false);
    expect(
      suspendUserSchema.safeParse({ userId: ID, until: far, reason: "spam no chat" }).success,
    ).toBe(false);
  });
});

describe("createClassSchema", () => {
  it("uses the emblem allow-list and 3..30 names", () => {
    expect(
      createClassSchema.safeParse({ name: "Turma Raio", symbol: "rocket", color: "navy" }).success,
    ).toBe(true);
    expect(
      createClassSchema.safeParse({ name: "AB", symbol: "rocket", color: "navy" }).error?.issues[0]
        ?.message,
    ).toBe("Use de 3 a 30 caracteres.");
    expect(
      createClassSchema.safeParse({ name: " ", symbol: "rocket", color: "navy" }).error?.issues[0]
        ?.message,
    ).toBe("Dê um nome à turma.");
    expect(
      createClassSchema.safeParse({ name: "Turma", symbol: "../x", color: "navy" }).success,
    ).toBe(false);
    expect(
      createClassSchema.safeParse({ name: "Turma", symbol: "rocket", color: "red" }).success,
    ).toBe(false);
  });
});

describe("updateWordSchema", () => {
  const word = {
    wordId: ID,
    en: "kitchen",
    pt: "cozinha",
    partOfSpeech: "noun",
    emoji: "1f373",
    exampleEn: "I cook dinner in the kitchen.",
    examplePt: "Eu faço o jantar na cozinha.",
    distractorsEn: ["bedroom", "garden", "window"],
    distractorsPt: ["quarto", "jardim", "janela"],
    crosswordClue: "A room where you cook.",
  };
  it("accepts a valid word and normalizes an empty emoji to null", () => {
    expect(updateWordSchema.safeParse(word).success).toBe(true);
    expect(updateWordSchema.safeParse({ ...word, emoji: "" }).data?.emoji).toBeNull();
  });
  it("applies the CHECK limits of the content migration", () => {
    expect(updateWordSchema.safeParse({ ...word, en: "x".repeat(41) }).success).toBe(false);
    expect(updateWordSchema.safeParse({ ...word, pt: "x".repeat(61) }).success).toBe(false);
    expect(updateWordSchema.safeParse({ ...word, crosswordClue: "ab" }).success).toBe(false);
    expect(updateWordSchema.safeParse({ ...word, emoji: "1F373" }).success).toBe(true);
    expect(updateWordSchema.safeParse({ ...word, emoji: "zzz" }).success).toBe(false);
    expect(updateWordSchema.safeParse({ ...word, distractorsEn: ["a", "b"] }).success).toBe(false);
  });
  it("requires the word exactly once in the example and distinct distractors", () => {
    const twice = updateWordSchema.safeParse({ ...word, exampleEn: "Kitchen and kitchen." });
    expect(twice.error?.issues[0]?.message).toBe(
      "A frase em inglês precisa conter a palavra exatamente uma vez.",
    );
    const dup = updateWordSchema.safeParse({
      ...word,
      distractorsEn: ["Kitchen", "garden", "window"],
    });
    expect(dup.error?.issues[0]?.message).toBe(
      "Os distratores precisam ser diferentes da palavra e entre si.",
    );
  });
  it("counts whole words only", () => {
    expect(countWholeWord("I cook in the kitchen.", "cook")).toBe(1);
    expect(countWholeWord("I like cooking.", "cook")).toBe(0);
    expect(countWholeWord("Good morning! good night", "good")).toBe(2);
  });
});

describe("settingsPatchSchema (faixas das CHECKs de settings)", () => {
  it("validates the chat limits 1..60 / 10..2000 and per day > per minute", () => {
    expect(
      settingsPatchSchema.safeParse({ section: "chat", perMinute: 20, perDay: 300 }).success,
    ).toBe(true);
    expect(
      settingsPatchSchema.safeParse({ section: "chat", perMinute: 61, perDay: 300 }).success,
    ).toBe(false);
    expect(
      settingsPatchSchema.safeParse({ section: "chat", perMinute: 20, perDay: 2001 }).success,
    ).toBe(false);
    expect(
      settingsPatchSchema.safeParse({ section: "chat", perMinute: 20, perDay: 1500 }).success,
    ).toBe(true);
    expect(
      settingsPatchSchema.safeParse({ section: "chat", perMinute: 50, perDay: 40 }).success,
    ).toBe(false);
  });
  it("validates the season (end after start, >= 7 days)", () => {
    expect(
      settingsPatchSchema.safeParse({
        section: "season",
        seasonStart: "2026-10-01",
        seasonEnd: "2026-12-31",
      }).success,
    ).toBe(true);
    expect(
      settingsPatchSchema.safeParse({
        section: "season",
        seasonStart: "2026-10-01",
        seasonEnd: "2026-10-01",
      }).success,
    ).toBe(false);
    expect(
      settingsPatchSchema.safeParse({
        section: "season",
        seasonStart: "2026-10-01",
        seasonEnd: "2026-10-06",
      }).success,
    ).toBe(false);
    expect(
      settingsPatchSchema.safeParse({
        section: "season",
        seasonStart: "2026-10-01",
        seasonEnd: "2026-10-07",
      }).success,
    ).toBe(true);
  });
  it("only accepts 5, 10 or 15 as the default goal", () => {
    expect(settingsPatchSchema.safeParse({ section: "goal", defaultDailyGoal: 10 }).success).toBe(
      true,
    );
    expect(settingsPatchSchema.safeParse({ section: "goal", defaultDailyGoal: 20 }).success).toBe(
      false,
    );
  });
});

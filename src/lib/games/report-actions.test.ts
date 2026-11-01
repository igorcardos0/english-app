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
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    mocks.order.push("createClient");
    return { rpc: mocks.rpc };
  },
}));

const { reportContentAction } = await import("./report-actions");
const { toDbReport, toGameCode } = await import("./report-schema");

const WORD = "a1b2c3d4-0000-4000-8000-000000000001";
const SENTENCE = "a1b2c3d4-0000-4000-8000-000000000002";
const STAGE = "a1b2c3d4-0000-4000-8000-000000000003";
const FAILED = "Não deu para enviar agora. Tente de novo.";

const VALID = {
  wordId: WORD,
  sentenceId: null,
  stageId: STAGE,
  gameCode: "quick_quiz",
  reason: "wrong_translation",
  details: "",
};

beforeEach(() => {
  mocks.order.length = 0;
  mocks.requireUser.mockReset().mockResolvedValue({ id: "u1", email: null, aal: "aal1" });
  mocks.rpc.mockReset().mockResolvedValue({ data: "id", error: null });
  mocks.handleAccountBanned.mockClear();
});

describe("toDbReport", () => {
  it("maps the UI reasons to the database enum", () => {
    expect(toDbReport("typo", " x ")).toEqual({ reason: "typo", details: "x" });
    expect(toDbReport("bad_image", "")).toEqual({ reason: "bad_image", details: null });
    expect(toDbReport("other", "  ")).toEqual({ reason: "other", details: null });
  });

  it("sends 'Pista confusa' as other with the prefix in details", () => {
    expect(toDbReport("confusing_clue", "")).toEqual({ reason: "other", details: "Pista confusa" });
    expect(toDbReport("confusing_clue", "não entendi")).toEqual({
      reason: "other",
      details: "Pista confusa: não entendi",
    });
  });

  it("converts slugs to game_types.code", () => {
    expect(toGameCode("word-scramble")).toBe("scramble");
    expect(toGameCode("quick-quiz")).toBe("quick_quiz");
    expect(toGameCode("quick_quiz")).toBe("quick_quiz");
  });
});

describe("reportContentAction", () => {
  it("checks the session before anything else", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT:/entrar"));
    await expect(reportContentAction(VALID)).rejects.toThrow("NEXT_REDIRECT:/entrar");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("calls report_content with every argument and returns ok", async () => {
    await expect(reportContentAction({ ...VALID, details: "  cachorro é dog " })).resolves.toEqual({
      ok: true,
    });
    expect(mocks.order).toEqual(["requireUser", "createClient"]);
    expect(mocks.rpc).toHaveBeenCalledWith("report_content", {
      p_word_id: WORD,
      p_sentence_id: null,
      p_stage_id: STAGE,
      p_game_type: "quick_quiz",
      p_reason: "wrong_translation",
      p_details: "cachorro é dog",
    });
  });

  it("omits p_details when empty and accepts a sentence target and a slug", async () => {
    await reportContentAction({
      ...VALID,
      wordId: null,
      sentenceId: SENTENCE,
      gameCode: "sentence-order",
      reason: "other",
    });
    expect(mocks.rpc).toHaveBeenCalledWith("report_content", {
      p_word_id: null,
      p_sentence_id: SENTENCE,
      p_stage_id: STAGE,
      p_game_type: "sentence_order",
      p_reason: "other",
    });
  });

  it.each([
    [{ ...VALID, reason: "offensive" }, "Escolha o que está errado."],
    [{ ...VALID, details: "x".repeat(301) }, "Use no máximo 300 caracteres."],
    [{ ...VALID, wordId: "not-a-uuid" }, undefined],
    [{ ...VALID, extra: 1 }, undefined],
    [{ ...VALID, gameCode: "DROP TABLE" }, undefined],
    [{ ...VALID, wordId: null, stageId: null, gameCode: null }, undefined],
    [null, undefined],
  ])("rejects invalid input without calling the database (%#)", async (input, message) => {
    const result = await reportContentAction(input);
    expect(result.ok).toBe(false);
    if (message && !result.ok) expect(result.message).toBe(message);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["REPORT_RATE_LIMITED", "Você já enviou muitas denúncias. Tente mais tarde."],
    ["NOT_FOUND", "Não encontramos o que você procurou."],
    ["INVALID_ARGUMENT", "Algo deu errado com o pedido. Tente de novo."],
    ["STAGE_LOCKED", FAILED],
    ["SOMETHING_ELSE", FAILED],
  ])("translates %s", async (code, message) => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: code } });
    await expect(reportContentAction(VALID)).resolves.toEqual({ ok: false, message });
  });

  it("never returns the raw database message", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: "42P01", message: 'relation "content_reports" does not exist' },
    });
    await expect(reportContentAction(VALID)).resolves.toEqual({ ok: false, message: FAILED });
  });

  it("handles a thrown client error", async () => {
    mocks.rpc.mockRejectedValue(new Error("network"));
    await expect(reportContentAction(VALID)).resolves.toEqual({ ok: false, message: FAILED });
  });

  it("signs a banned account out (outside try/catch)", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: "P0001", message: "ACCOUNT_BANNED" },
    });
    await expect(reportContentAction(VALID)).rejects.toThrow("NEXT_REDIRECT:/conta-bloqueada");
    expect(mocks.handleAccountBanned).toHaveBeenCalledOnce();
  });
});

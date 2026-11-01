import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  requireUser: vi.fn(async () => ({ id: "u1", email: null, aal: "aal1" })),
  handleAccountBanned: vi.fn(async () => {
    throw new Error("NEXT_REDIRECT:/conta-bloqueada");
  }),
}));

vi.mock("@/lib/auth/dal", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/auth/banned", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/banned")>("@/lib/auth/banned");
  return { ...real, handleAccountBanned: mocks.handleAccountBanned };
});
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc: mocks.rpc }) }));

const { completeGameSessionAction, startGameSessionAction } = await import("./actions");

const S = "6afce7ce-d0ed-4f24-aae8-4674b7859ef4";
const W = "0b0509cb-cc21-4e63-bef8-67c37dc5fe9a";

beforeEach(() => {
  mocks.rpc.mockReset();
  mocks.requireUser.mockClear();
});

describe("startGameSessionAction", () => {
  it("valida, chama a RPC e devolve ids", async () => {
    mocks.rpc.mockResolvedValue({
      data: { session_id: S, started_at: "2026-11-01T10:00:00Z" },
      error: null,
    });
    const r = await startGameSessionAction({ stageId: S, gameCode: "memory", mode: "stage" });
    expect(r).toEqual({ ok: true, sessionId: S, startedAt: "2026-11-01T10:00:00Z" });
    expect(mocks.requireUser).toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenCalledWith("start_game_session", {
      p_stage_id: S,
      p_game_type: "memory",
      p_mode: "stage",
    });
  });

  it("revisão manda p_stage_id nulo", async () => {
    mocks.rpc.mockResolvedValue({ data: { session_id: S, started_at: "x" }, error: null });
    await startGameSessionAction({ stageId: null, gameCode: "quick_quiz", mode: "review" });
    expect(mocks.rpc.mock.calls[0]?.[1]).toMatchObject({ p_stage_id: null, p_mode: "review" });
  });

  it("entrada inválida não chama a RPC", async () => {
    const r = await startGameSessionAction({ stageId: "x", gameCode: "memory", mode: "stage" });
    expect(r).toMatchObject({ ok: false, code: "INVALID_ARGUMENT" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("erro do banco traduzido; resposta estranha e exceção viram mensagem genérica", async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "P0001", message: "STAGE_LOCKED" },
    });
    expect(await startGameSessionAction({ stageId: S, gameCode: "memory", mode: "stage" })).toEqual(
      {
        ok: false,
        code: "STAGE_LOCKED",
        message: "Conclua a etapa anterior para desbloquear esta.",
      },
    );
    mocks.rpc.mockResolvedValueOnce({ data: {}, error: null });
    expect(
      await startGameSessionAction({ stageId: S, gameCode: "memory", mode: "stage" }),
    ).toMatchObject({
      ok: false,
      code: "ERROR",
    });
    mocks.rpc.mockRejectedValueOnce(new Error("socket"));
    expect(
      await startGameSessionAction({ stageId: S, gameCode: "memory", mode: "stage" }),
    ).toMatchObject({
      ok: false,
      code: "NETWORK",
    });
  });

  it("conta banida → handleAccountBanned fora do try", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: "P0001", message: "ACCOUNT_BANNED" },
    });
    await expect(
      startGameSessionAction({ stageId: S, gameCode: "memory", mode: "stage" }),
    ).rejects.toThrow("NEXT_REDIRECT:/conta-bloqueada");
  });
});

describe("completeGameSessionAction", () => {
  const input = {
    sessionId: S,
    items: 6,
    correct: 5,
    wrong: 1,
    wordResults: [{ wordId: W, correct: false }],
  };

  it("manda word_results exatamente como {word_id, correct}", async () => {
    mocks.rpc.mockResolvedValue({
      data: { status: "rejected", reason: "TOO_FAST", xp_awarded: 0 },
      error: null,
    });
    const r = await completeGameSessionAction(input);
    expect(mocks.rpc).toHaveBeenCalledWith("complete_game_session", {
      p_session_id: S,
      p_items: 6,
      p_correct: 5,
      p_wrong: 1,
      p_word_results: [{ word_id: W, correct: false }],
    });
    expect(r).toMatchObject({ ok: true, result: { status: "rejected", reason: "TOO_FAST" } });
  });

  it("sessão já encerrada é definitiva; erro desconhecido e exceção são reenviáveis", async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "P0001", message: "SESSION_ALREADY_CLOSED" },
    });
    expect(await completeGameSessionAction(input)).toMatchObject({
      ok: false,
      code: "SESSION_ALREADY_CLOSED",
      retryable: false,
      message: "Esta partida já foi encerrada.",
    });
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: "PGRST000", message: "boom" } });
    expect(await completeGameSessionAction(input)).toMatchObject({ ok: false, retryable: true });
    mocks.rpc.mockRejectedValueOnce(new Error("fetch failed"));
    expect(await completeGameSessionAction(input)).toMatchObject({
      ok: false,
      code: "NETWORK",
      retryable: true,
    });
    mocks.rpc.mockResolvedValueOnce({ data: { status: "??" }, error: null });
    expect(await completeGameSessionAction(input)).toMatchObject({ ok: false, retryable: false });
  });

  it("entrada inválida é recusada sem RPC", async () => {
    expect(await completeGameSessionAction({ ...input, wrong: 9 })).toMatchObject({
      ok: false,
      code: "INVALID_ARGUMENT",
      retryable: false,
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("conta banida → handleAccountBanned", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: "P0001", message: "ACCOUNT_BANNED" },
    });
    await expect(completeGameSessionAction(input)).rejects.toThrow("NEXT_REDIRECT");
  });
});

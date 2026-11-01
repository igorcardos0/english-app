import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/study/actions", () => ({ completeGameSessionAction: vi.fn() }));

import type { PendingResult } from "./logic";
import {
  __resetSubmitterForTests,
  getSubmitState,
  retrySubmit,
  submitResult,
  subscribeSubmit,
} from "./result-submitter";
import { listPending, readStageRun } from "./storage";

const S = "6afce7ce-d0ed-4f24-aae8-4674b7859ef4";
const STAGE = "0b0509cb-cc21-4e63-bef8-67c37dc5fe9a";

function entry(over: Partial<PendingResult> = {}): PendingResult {
  return {
    sessionId: S,
    slug: "memory",
    stageId: STAGE,
    mode: "stage",
    payload: { items: 4, correct: 4, wrong: 0, wordResults: [] },
    startedAtMs: Date.now(),
    savedAtMs: Date.now(),
    perfect: true,
    ...over,
  };
}

const result = {
  status: "completed" as const,
  xpAwarded: 19,
  xpToday: 19,
  dailyCapReached: false,
  xpTotal: 19,
  level: 1,
  levelUp: false,
  streak: { current: 1, longest: 1, freezes: 0, extended: true, freezesUsed: 0 },
  dailyGoal: { minutesToday: 0, goalMinutes: 10, reached: false },
  stage: null,
  wordsLearned: 0,
  newAchievements: [],
};

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  window.sessionStorage.clear();
});
afterEach(() => {
  __resetSubmitterForTests();
  vi.useRealTimers();
});

describe("result-submitter", () => {
  it("guarda antes, espera o tempo mínimo, envia, apaga o pendente e grava a partida da etapa", async () => {
    const complete = vi.fn().mockResolvedValue({ ok: true, result });
    __resetSubmitterForTests(complete);
    const states: string[] = [];
    subscribeSubmit(S, (s) => states.push(s.status));
    submitResult(entry(), 5000);
    submitResult(entry(), 0); // não duplica
    expect(listPending(Date.now())).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(4999);
    expect(complete).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(complete).toHaveBeenCalledTimes(1);
    expect(getSubmitState(S)?.status).toBe("done");
    expect(states).toEqual(["waiting", "sending", "done"]);
    expect(listPending(Date.now())).toHaveLength(0);
    expect(readStageRun(STAGE)).toHaveLength(1);
  });

  it("falha transitória: reenvia 2 s / 5 s / 10 s e depois fica manual; retry manual conclui", async () => {
    const complete = vi
      .fn()
      .mockResolvedValue({ ok: false, code: "NETWORK", message: "x", retryable: true });
    __resetSubmitterForTests(complete);
    submitResult(entry({ mode: "review", stageId: null }), 0);
    await vi.advanceTimersByTimeAsync(0);
    expect(getSubmitState(S)).toMatchObject({ status: "retrying", attempt: 1 });
    await vi.advanceTimersByTimeAsync(2000);
    await vi.advanceTimersByTimeAsync(5000);
    await vi.advanceTimersByTimeAsync(10000);
    expect(complete).toHaveBeenCalledTimes(4);
    expect(getSubmitState(S)?.status).toBe("failed");
    expect(listPending(Date.now())).toHaveLength(1);
    complete.mockResolvedValue({ ok: true, result });
    retrySubmit(S);
    await vi.advanceTimersByTimeAsync(0);
    expect(getSubmitState(S)?.status).toBe("done");
    expect(readStageRun(STAGE)).toHaveLength(0);
  });

  it("sessão já encerrada: descarta com a mensagem; recusada: sem reenvio", async () => {
    const complete = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        code: "SESSION_ALREADY_CLOSED",
        message: "Esta partida já foi encerrada.",
        retryable: false,
      })
      .mockResolvedValueOnce({
        ok: true,
        result: { status: "rejected", reason: "TOO_FAST", message: "Rápido demais!" },
      });
    __resetSubmitterForTests(complete);
    submitResult(entry(), 0);
    await vi.advanceTimersByTimeAsync(0);
    expect(getSubmitState(S)).toEqual({
      status: "discarded",
      message: "Esta partida já foi encerrada.",
    });
    retrySubmit(S);
    expect(complete).toHaveBeenCalledTimes(1);
    const other = "1b0509cb-cc21-4e63-bef8-67c37dc5fe9a";
    submitResult(entry({ sessionId: other }), 0);
    await vi.advanceTimersByTimeAsync(0);
    expect(getSubmitState(other)).toEqual({ status: "rejected", message: "Rápido demais!" });
    expect(listPending(Date.now())).toHaveLength(0);
  });
});

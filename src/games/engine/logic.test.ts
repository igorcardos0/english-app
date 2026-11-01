import { describe, expect, it } from "vitest";

import type { GameRound } from "@/games/engine/types";
import type { GameResultPayload, XpSettings } from "@/lib/study/types";

import {
  ANNOUNCE_INTERVAL_MS,
  MAX_LIVES,
  PENDING_TTL_MS,
  acceptsInput,
  announceDelayMs,
  appendStageRun,
  buildCelebrationQueue,
  buildCompletionPayload,
  correctAnnouncement,
  correctCount,
  createMatchState,
  dailyGoalReachedNow,
  decodePending,
  decodeStageRun,
  encodePending,
  fillCombo,
  formatXpLine,
  isPerfect,
  livesText,
  matchReducer,
  minDurationMs,
  missedItemIds,
  pendingKey,
  pickPhrase,
  resolvedCount,
  resultLines,
  submitWaitMs,
  summarizeStageRun,
  wrongAnnouncement,
  xpBreakdown,
  type MatchAction,
  type MatchState,
  type PendingResult,
} from "./logic";
import { createRng } from "./random";

const W = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

function round(n: number, opts: { noWord?: number[] } = {}): GameRound<null> {
  return {
    items: Array.from({ length: n }, (_, i) => ({
      id: `i${i}`,
      wordId: opts.noWord?.includes(i) ? null : W(i),
      sentenceId: null,
      en: `en${i}`,
      pt: `pt${i}`,
    })),
    data: null,
  };
}

function play(r: GameRound<null>, actions: MatchAction[]): MatchState {
  let s = matchReducer(createMatchState(), { type: "ready", itemIds: r.items.map((i) => i.id) });
  s = matchReducer(s, { type: "start" });
  for (const a of actions) s = matchReducer(s, a);
  return s;
}

const resolve = (itemId: string, correct: boolean): MatchAction => ({
  type: "resolve",
  itemId,
  correct,
});

/** Verifica as regras do servidor (complete_game_session) sobre o payload. */
function assertServerValid(r: GameRound<null>, s: MatchState) {
  const p = buildCompletionPayload(r, s);
  expect(p.items).toBe(r.items.length);
  expect(p.correct).toBeGreaterThanOrEqual(0);
  expect(p.correct).toBeLessThanOrEqual(p.items);
  expect(p.wrong).toBeGreaterThanOrEqual(0);
  expect(p.wrong).toBeLessThanOrEqual(5);
  if (p.wrong < 5) expect(p.correct + p.wrong).toBeGreaterThanOrEqual(p.items);
  expect(p.wordResults.length).toBeLessThanOrEqual(50);
  expect(new Set(p.wordResults.map((w) => w.wordId)).size).toBe(p.wordResults.length);
  expect(p.wordResults.length).toBeLessThanOrEqual(p.items);
  for (const w of p.wordResults) expect(Object.keys(w).sort()).toEqual(["correct", "wordId"]);
  return p;
}

describe("matchReducer — fases", () => {
  it("loading → intro → playing → paused → playing → ended", () => {
    let s = createMatchState();
    expect(s.phase).toBe("loading");
    s = matchReducer(s, { type: "start" });
    expect(s.phase).toBe("loading");
    s = matchReducer(s, { type: "ready", itemIds: ["a"] });
    expect(s.phase).toBe("intro");
    expect(acceptsInput(s)).toBe(false);
    expect(matchReducer(s, { type: "ready", itemIds: ["b"] })).toBe(s);
    s = matchReducer(s, { type: "pause" });
    expect(s.phase).toBe("intro");
    s = matchReducer(s, { type: "start" });
    expect(s.phase).toBe("playing");
    s = matchReducer(s, { type: "pause" });
    expect(s.phase).toBe("paused");
    expect(matchReducer(s, resolve("a", true))).toBe(s);
    s = matchReducer(s, { type: "resume" });
    expect(s.phase).toBe("playing");
    expect(matchReducer(s, { type: "resume" })).toBe(s);
    expect(matchReducer(s, { type: "end" })).toBe(s);
    s = matchReducer(s, resolve("a", true));
    expect(s.outcome).toBe("won");
    expect(matchReducer(s, { type: "pause" })).toBe(s);
    s = matchReducer(s, { type: "end" });
    expect(s.phase).toBe("ended");
    expect(matchReducer(s, { type: "end" })).toBe(s);
  });

  it("insufficient só a partir de loading", () => {
    const s = matchReducer(createMatchState(), { type: "insufficient" });
    expect(s.phase).toBe("insufficient");
    expect(matchReducer(s, { type: "insufficient" })).toBe(s);
  });

  it("ação desconhecida não muda nada", () => {
    const s = createMatchState();
    expect(matchReducer(s, { type: "nope" } as unknown as MatchAction)).toBe(s);
  });
});

describe("matchReducer — vidas, combo e itens", () => {
  it("acerto soma combo; erro custa vida e zera combo; maxCombo guarda o pico", () => {
    const r = round(4);
    const s = play(r, [resolve("i0", true), resolve("i1", true), resolve("i2", false)]);
    expect(s.combo).toBe(0);
    expect(s.maxCombo).toBe(2);
    expect(s.lives).toBe(4);
    expect(resolvedCount(s)).toBe(3);
    expect(correctCount(s)).toBe(2);
  });

  it("resolve repetido, item desconhecido e depois do fim são ignorados", () => {
    const r = round(2);
    let s = play(r, [resolve("i0", false)]);
    expect(matchReducer(s, resolve("i0", true))).toBe(s);
    expect(matchReducer(s, resolve("zz", true))).toBe(s);
    s = matchReducer(s, resolve("i1", true));
    expect(s.outcome).toBe("won");
    expect(matchReducer(s, resolve("i1", false))).toBe(s);
    expect(matchReducer(s, { type: "loseLife", itemId: null })).toBe(s);
  });

  it("loseLife(itemId) marca o item; resolve(false) depois não cobra de novo; resolve(true) grava erro", () => {
    const r = round(3);
    const s = play(r, [
      { type: "loseLife", itemId: "i0" },
      resolve("i0", false),
      { type: "loseLife", itemId: "i1" },
      { type: "loseLife", itemId: "i1" },
      resolve("i1", true),
    ]);
    expect(s.lives).toBe(2);
    expect(s.resolved).toEqual({ i0: false, i1: false });
    expect(s.combo).toBe(1);
  });

  it("loseLife sem item ou de item já resolvido não marca, mas custa vida e zera combo", () => {
    const r = round(2);
    const s = play(r, [
      resolve("i0", true),
      { type: "loseLife", itemId: "i0" },
      { type: "loseLife", itemId: null },
      { type: "loseLife", itemId: "zz" },
    ]);
    expect(s.marked).toEqual({});
    expect(s.lives).toBe(2);
    expect(s.combo).toBe(0);
  });

  it("breakCombo zera sem custo; hint conta", () => {
    const r = round(3);
    let s = play(r, [resolve("i0", true), { type: "breakCombo" }, { type: "hint" }]);
    expect(s.combo).toBe(0);
    expect(s.lives).toBe(5);
    expect(s.hintsUsed).toBe(1);
    expect(matchReducer(s, { type: "breakCombo" })).toBe(s);
    s = matchReducer(s, { type: "pause" });
    expect(matchReducer(s, { type: "hint" })).toBe(s);
  });

  it("0 vidas → derrota", () => {
    const r = round(10);
    const s = play(
      r,
      Array.from({ length: 5 }, (_, i) => resolve(`i${i}`, false)),
    );
    expect(s.outcome).toBe("lost");
    expect(s.lives).toBe(0);
    expect(s.livesLost).toBe(MAX_LIVES);
  });

  it("rodada vazia nunca vence sozinha", () => {
    const s = play(round(0), [{ type: "hint" }]);
    expect(s.outcome).toBeNull();
  });
});

describe("buildCompletionPayload — contagens válidas para o servidor", () => {
  it("vitória perfeita", () => {
    const r = round(6);
    const s = play(
      r,
      r.items.map((i) => resolve(i.id, true)),
    );
    const p = assertServerValid(r, s);
    expect(p).toMatchObject({ items: 6, correct: 6, wrong: 0 });
    expect(p.wordResults.every((w) => w.correct)).toBe(true);
    expect(isPerfect(s)).toBe(true);
    expect(missedItemIds(r, s)).toEqual([]);
  });

  it("vitória com erros", () => {
    const r = round(6);
    const s = play(r, [
      resolve("i0", false),
      resolve("i1", true),
      resolve("i2", false),
      resolve("i3", true),
      resolve("i4", true),
      resolve("i5", true),
    ]);
    const p = assertServerValid(r, s);
    expect(p).toMatchObject({ items: 6, correct: 4, wrong: 2 });
    expect(isPerfect(s)).toBe(false);
    expect(missedItemIds(r, s)).toEqual(["i0", "i2"]);
  });

  it("vitória com loseLife sem item (vidas perdidas fora de item) e itens marcados", () => {
    const r = round(4);
    const s = play(r, [
      { type: "loseLife", itemId: null },
      { type: "loseLife", itemId: "i2" },
      resolve("i0", true),
      resolve("i1", true),
      resolve("i2", true),
      resolve("i3", true),
    ]);
    const p = assertServerValid(r, s);
    expect(p).toMatchObject({ items: 4, correct: 3, wrong: 2 });
    expect(p.wordResults.find((w) => w.wordId === W(2))?.correct).toBe(false);
    expect(isPerfect(s)).toBe(false);
  });

  it("derrota: só itens alcançados ou marcados entram no word_results", () => {
    const r = round(10);
    const s = play(r, [
      resolve("i0", true),
      { type: "loseLife", itemId: "i1" },
      resolve("i2", false),
      resolve("i3", false),
      { type: "loseLife", itemId: null },
      resolve("i4", false),
    ]);
    expect(s.outcome).toBe("lost");
    const p = assertServerValid(r, s);
    expect(p).toMatchObject({ items: 10, correct: 1, wrong: 5 });
    expect(p.wordResults.map((w) => w.wordId)).toEqual([W(0), W(1), W(2), W(3), W(4)]);
    expect(missedItemIds(r, s)).toEqual(["i1", "i2", "i3", "i4"]);
  });

  it("itens sem palavra ficam fora; palavra repetida agrega (qualquer erro = errou)", () => {
    const r: GameRound<null> = {
      items: [
        { id: "a", wordId: W(1), sentenceId: null, en: "a", pt: "a" },
        { id: "b", wordId: W(1), sentenceId: null, en: "b", pt: "b" },
        { id: "c", wordId: null, sentenceId: "s", en: "c", pt: "c" },
      ],
      data: null,
    };
    const s = play(r, [resolve("a", true), resolve("b", false), resolve("c", true)]);
    const p = assertServerValid(r, s);
    expect(p.wordResults).toEqual([{ wordId: W(1), correct: false }]);
  });
});

describe("tempo mínimo", () => {
  it("greatest(min_seconds, por item × itens)", () => {
    expect(minDurationMs({ minSeconds: 10, minSecondsPerItem: 2 }, 6)).toBe(12000);
    expect(minDurationMs({ minSeconds: 10, minSecondsPerItem: 1 }, 4)).toBe(10000);
    expect(minDurationMs({ minSeconds: 8, minSecondsPerItem: 1.5 }, -1)).toBe(8000);
  });

  it("submitWaitMs inclui a folga e nunca é negativo", () => {
    expect(submitWaitMs(10000, 2000)).toBeGreaterThan(8000);
    expect(submitWaitMs(10000, 60000)).toBe(0);
  });
});

const SETTINGS: XpSettings = {
  gameBase: 10,
  perCorrect: 1,
  gameCap: 20,
  perfectBonus: 5,
  dailyCap: 600,
};

describe("xpBreakdown", () => {
  it("perfeita: base + acertos + bônus", () => {
    const lines = xpBreakdown(SETTINGS, { correct: 6, items: 6, wrong: 0 }, 21);
    expect(lines).toEqual([
      { label: "Jogo concluído", value: 10 },
      { label: "Acertos", value: 6 },
      { label: "Partida perfeita", value: 5 },
    ]);
    expect(lines.map(formatXpLine)).toEqual(["+10", "+6", "+5"]);
  });

  it("teto por jogo e limite diário", () => {
    const lines = xpBreakdown(SETTINGS, { correct: 15, items: 20, wrong: 5 - 1 }, 5);
    expect(lines[0]).toEqual({ label: "Jogo concluído", value: 10 });
    expect(lines[1]).toEqual({ label: "Acertos", value: 10 });
    expect(lines.at(-1)).toEqual({ label: "Limite diário atingido", value: -15 });
    expect(lines.reduce((s, l) => s + l.value, 0)).toBe(5);
    expect(formatXpLine({ label: "x", value: -15 })).toBe("−15");
  });

  it("sem acertos e falhada", () => {
    expect(xpBreakdown(SETTINGS, { correct: 0, items: 4, wrong: 4 }, 10)).toEqual([
      { label: "Jogo concluído", value: 10 },
    ]);
    expect(xpBreakdown(SETTINGS, { correct: 1, items: 4, wrong: 5 }, 0)).toEqual([]);
  });
});

function payload(over: Partial<GameResultPayload> = {}): GameResultPayload {
  return {
    status: "completed",
    xpAwarded: 16,
    xpToday: 16,
    dailyCapReached: false,
    xpTotal: 16,
    level: 1,
    levelUp: false,
    streak: { current: 1, longest: 1, freezes: 0, extended: true, freezesUsed: 0 },
    dailyGoal: { minutesToday: 1, goalMinutes: 10, reached: false },
    stage: null,
    wordsLearned: 0,
    newAchievements: [],
    ...over,
  };
}

describe("linhas do ResultPanel e fila de celebrações", () => {
  it("sequência, protetor e meta", () => {
    expect(resultLines(payload(), 30).map((l) => l.text)).toEqual([
      "Sequência: 1 dia (+1 hoje)",
      "Meta do dia: 1/10 min",
    ]);
    const lines = resultLines(
      payload({
        streak: { current: 4, longest: 4, freezes: 0, extended: true, freezesUsed: 1 },
        dailyGoal: { minutesToday: 10, goalMinutes: 10, reached: true },
      }),
      90,
    );
    expect(lines.map((l) => l.kind)).toEqual(["streak", "freeze", "goal"]);
    expect(lines[0]?.text).toBe("Sequência: 4 dias (+1 hoje)");
    expect(lines[2]?.text).toBe("Meta do dia batida!");
    expect(
      resultLines(
        payload({
          streak: { current: 4, longest: 4, freezes: 0, extended: false, freezesUsed: 0 },
          dailyGoal: { minutesToday: 30, goalMinutes: 10, reached: true },
        }),
        60,
      ),
    ).toEqual([]);
    expect(resultLines(payload({ status: "failed" }), 30)).toEqual([]);
  });

  it("dailyGoalReachedNow", () => {
    expect(dailyGoalReachedNow({ minutesToday: 10, goalMinutes: 10, reached: true }, 30)).toBe(
      true,
    );
    expect(dailyGoalReachedNow({ minutesToday: 25, goalMinutes: 10, reached: true }, 30)).toBe(
      false,
    );
    expect(dailyGoalReachedNow({ minutesToday: 3, goalMinutes: 10, reached: false }, 30)).toBe(
      false,
    );
    expect(dailyGoalReachedNow({ minutesToday: 25, goalMinutes: 10, reached: true }, 5000)).toBe(
      false,
    );
  });

  it("conquistas (sem repetir) e nível por último", () => {
    const q = buildCelebrationQueue([
      payload({ newAchievements: [{ code: "perfect-round", title: "Partida perfeita" }] }),
      payload({
        levelUp: true,
        level: 2,
        newAchievements: [
          { code: "perfect-round", title: "Partida perfeita" },
          { code: "first-lesson", title: "Primeira lição" },
        ],
      }),
    ]);
    expect(q).toEqual([
      { kind: "achievement", code: "perfect-round", title: "Partida perfeita" },
      { kind: "achievement", code: "first-lesson", title: "Primeira lição" },
      { kind: "level-up", level: 2 },
    ]);
    expect(buildCelebrationQueue([payload()])).toEqual([]);
  });
});

describe("resultado da etapa (sessionStorage)", () => {
  it("soma XP, perfeitas e pega a sequência/meta da última partida", () => {
    const entries = [
      {
        slug: "memory" as const,
        sessionId: "s1",
        perfect: true,
        payload: payload({ xpAwarded: 21 }),
      },
      {
        slug: "match-pairs" as const,
        sessionId: "s2",
        perfect: false,
        payload: payload({ status: "failed", xpAwarded: 0 }),
      },
      {
        slug: "hangman" as const,
        sessionId: "s3",
        perfect: false,
        payload: payload({
          xpAwarded: 14,
          dailyCapReached: true,
          streak: { current: 2, longest: 2, freezes: 0, extended: false, freezesUsed: 0 },
          newAchievements: [{ code: "first-lesson", title: "Primeira lição" }],
          stage: {
            stageId: "st",
            gamesCompleted: 3,
            gameTypesCompleted: ["memory", "hangman", "match-pairs"],
            completed: true,
            justCompleted: true,
            nextStageId: "st2",
          },
        }),
      },
    ];
    const sum = summarizeStageRun(entries);
    expect(sum).toMatchObject({
      xp: 35,
      perfectGames: 1,
      streakDays: 2,
      dailyCapReached: true,
      completed: true,
      nextStageId: "st2",
      achievements: [{ code: "first-lesson", title: "Primeira lição" }],
    });
    expect(summarizeStageRun([])).toMatchObject({
      xp: 0,
      goal: null,
      completed: false,
      nextStageId: null,
    });
  });

  it("decodeStageRun é tolerante e appendStageRun substitui a mesma sessão", () => {
    expect(decodeStageRun(null)).toEqual([]);
    expect(decodeStageRun("{")).toEqual([]);
    expect(decodeStageRun("{}")).toEqual([]);
    const e = { slug: "memory" as const, sessionId: "s1", perfect: false, payload: payload() };
    expect(decodeStageRun(JSON.stringify([e, { x: 1 }, null]))).toHaveLength(1);
    const list = appendStageRun(appendStageRun([], e), { ...e, perfect: true });
    expect(list).toHaveLength(1);
    expect(list[0]?.perfect).toBe(true);
  });
});

describe("fila de envios pendentes", () => {
  const entry: PendingResult = {
    sessionId: "6afce7ce-d0ed-4f24-aae8-4674b7859ef4",
    slug: "memory",
    stageId: null,
    mode: "review",
    payload: { items: 4, correct: 4, wrong: 0, wordResults: [{ wordId: W(1), correct: true }] },
    startedAtMs: 1_000_000,
    savedAtMs: 1_010_000,
    perfect: true,
  };

  it("ida e volta, com chave por sessão", () => {
    expect(pendingKey(entry.sessionId)).toBe(`bt-pending-result:${entry.sessionId}`);
    expect(decodePending(encodePending(entry), 1_020_000)).toEqual(entry);
  });

  it("expira em 60 min e rejeita lixo", () => {
    expect(decodePending(encodePending(entry), 1_000_000 + PENDING_TTL_MS + 1)).toBeNull();
    expect(decodePending(null, 0)).toBeNull();
    expect(decodePending("{", 0)).toBeNull();
    expect(decodePending("1", 0)).toBeNull();
    expect(decodePending(JSON.stringify({ ...entry, sessionId: "x" }), 1_000_000)).toBeNull();
    expect(
      decodePending(
        JSON.stringify({ ...entry, payload: { ...entry.payload, wrong: 9 } }),
        1_000_000,
      ),
    ).toBeNull();
  });

  it("limpa word_results inválidos e completa campos opcionais", () => {
    const raw = JSON.stringify({
      ...entry,
      stageId: 3,
      savedAtMs: undefined,
      perfect: "sim",
      payload: {
        ...entry.payload,
        wordResults: [{ wordId: W(1), correct: true }, { wordId: 1 }, null],
      },
    });
    const decoded = decodePending(raw, 1_000_000);
    expect(decoded?.payload.wordResults).toHaveLength(1);
    expect(decoded?.stageId).toBeNull();
    expect(decoded?.savedAtMs).toBe(entry.startedAtMs);
    expect(decoded?.perfect).toBe(false);
  });
});

describe("frases e anúncios", () => {
  it("pickPhrase nunca repete a anterior", () => {
    const rng = createRng(1);
    let prev: string | null = null;
    for (let i = 0; i < 30; i += 1) {
      const next = pickPhrase(["a", "b", "c"], prev, rng);
      expect(next).not.toBe(prev);
      prev = next;
    }
    expect(pickPhrase(["só"], "só", rng)).toBe("só");
    expect(pickPhrase([], null, rng)).toBe("");
  });

  it("textos padrão", () => {
    expect(fillCombo("Combo de {k}! Segue o ritmo.", 3)).toBe("Combo de 3! Segue o ritmo.");
    expect(livesText(1)).toBe("1 vida");
    expect(livesText(4)).toBe("4 vidas");
    expect(correctAnnouncement("dog", "cachorro")).toBe("Certo! dog, cachorro.");
    expect(wrongAnnouncement("dog", 4)).toBe("Errado. A resposta certa é dog. Você tem 4 vidas.");
  });

  it("announceDelayMs garante 1 s entre anúncios", () => {
    expect(announceDelayMs(null, 5000)).toBe(0);
    expect(announceDelayMs(5000, 5200)).toBe(ANNOUNCE_INTERVAL_MS - 200);
    expect(announceDelayMs(5000, 7000)).toBe(0);
  });
});

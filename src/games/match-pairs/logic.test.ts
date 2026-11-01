import { describe, expect, it } from "vitest";

import { FIXTURE_STAGE_KEYS, reviewFixture, stageFixture } from "@/games/testing/fixtures";

import {
  buildMatchPairsRound,
  clearSelection,
  clearWrong,
  createMatchPairsState,
  isMatchEligible,
  matchCandidates,
  matchItemCount,
  matchProgress,
  matchProgressLabel,
  nextRound,
  roundSizes,
  select,
  tileView,
  type MatchPairsData,
} from "./logic";

function checkRound(content: ReturnType<typeof stageFixture>, seed = 3) {
  const round = buildMatchPairsRound(content, seed);
  expect(round).not.toBeNull();
  if (!round) throw new Error("rodada nula");
  expect(round.items.length).toBeGreaterThanOrEqual(content.minItems);
  expect(round.items.length).toBeLessThanOrEqual(content.maxItems);
  expect(round.items.length).toBeLessThanOrEqual(content.words.length);
  const ids = new Set(content.words.map((w) => w.id));
  for (const item of round.items) expect(ids.has(item.wordId ?? "")).toBe(true);
  const all = round.data.rounds.flatMap((r) => r.left);
  expect(all.sort()).toEqual(round.items.map((i) => i.id).sort());
  for (const r of round.data.rounds) {
    expect([...r.right].sort()).toEqual([...r.left].sort());
    if (r.left.length > 1) expect(r.right).not.toEqual(r.left);
    const pts = r.left.map((id) => round.items.find((i) => i.id === id)?.pt.toLowerCase());
    expect(new Set(pts).size).toBe(pts.length);
  }
  return round;
}

describe("buildMatchPairsRound", () => {
  for (const key of FIXTURE_STAGE_KEYS) {
    it(`${key}: 10 palavras em 2 rodadas de 5`, () => {
      const round = checkRound(stageFixture(key, "match-pairs"));
      expect(round.items).toHaveLength(10);
      expect(round.data.rounds.map((r) => r.left.length)).toEqual([5, 5]);
    });
  }

  it("revisão com 4 palavras: 1 rodada de 4", () => {
    const round = checkRound(reviewFixture("match-pairs", 4));
    expect(round.data.rounds.map((r) => r.left.length)).toEqual([4]);
  });

  it("revisão com 10 palavras: 5 + 5", () => {
    const round = checkRound(reviewFixture("match-pairs", 10));
    expect(round.data.rounds.map((r) => r.left.length)).toEqual([5, 5]);
  });

  it("revisão com menos que o piso (4) → null", () => {
    expect(buildMatchPairsRound(reviewFixture("match-pairs", 3), 1)).toBeNull();
    expect(buildMatchPairsRound(reviewFixture("match-pairs", 1), 1)).toBeNull();
  });

  it("determinístico pela semente", () => {
    const c = stageFixture("l5-s12", "match-pairs");
    expect(buildMatchPairsRound(c, 9)).toEqual(buildMatchPairsRound(c, 9));
  });
});

describe("aptidão e tamanhos", () => {
  it("EN/PT ≤ 16 e PT distintas", () => {
    expect(isMatchEligible({ en: "x".repeat(16), pt: "y" })).toBe(true);
    expect(isMatchEligible({ en: "x", pt: "y".repeat(17) })).toBe(false);
    const w = stageFixture("l1-s01", "match-pairs").words;
    const a = w[0];
    const b = w[1];
    if (!a || !b) throw new Error("fixture");
    expect(
      matchCandidates([a, { ...b, pt: a.pt.toUpperCase() }, { ...b, en: "z".repeat(17) }]),
    ).toEqual([a]);
  });

  it("roundSizes e contagem", () => {
    expect(roundSizes(0)).toEqual([]);
    expect(roundSizes(4)).toEqual([4]);
    expect(roundSizes(6)).toEqual([6]);
    expect(roundSizes(7)).toEqual([4, 3]);
    expect(roundSizes(9)).toEqual([5, 4]);
    expect(roundSizes(10)).toEqual([5, 5]);
    const c = stageFixture("l1-s01", "match-pairs");
    expect(matchItemCount({ ...c, maxItems: 6 }, 10)).toBe(6);
    expect(matchItemCount(c, 3)).toBeNull();
  });

  it("progresso 'Rodada r · k/n'", () => {
    expect(matchProgressLabel(0, 10)).toBe("Rodada 1 · 0/5");
    expect(matchProgressLabel(4, 10)).toBe("Rodada 1 · 4/5");
    expect(matchProgressLabel(5, 10)).toBe("Rodada 2 · 0/5");
    expect(matchProgressLabel(10, 10)).toBe("Rodada 2 · 5/5");
    expect(matchProgressLabel(2, 4)).toBe("Rodada 1 · 2/4");
    expect(matchProgress(0, 0)).toEqual({ round: 1, inRound: 0, size: 0 });
  });
});

const DATA: MatchPairsData = {
  rounds: [
    { left: ["a", "b"], right: ["b", "a"] },
    { left: ["c"], right: ["c"] },
  ],
};

describe("jogadas", () => {
  it("seleciona, troca na mesma coluna e desseleciona", () => {
    let r = select(createMatchPairsState(), DATA, "en", "a");
    expect(r.event).toEqual({ type: "selected", side: "en", itemId: "a" });
    expect(tileView(r.state, "en", "a")).toBe("selected");
    r = select(r.state, DATA, "en", "b");
    expect(r.state.selected).toEqual({ side: "en", itemId: "b" });
    r = select(r.state, DATA, "en", "b");
    expect(r.event.type).toBe("deselected");
    expect(clearSelection(r.state)).toBe(r.state);
  });

  it("par certo trava com número; errado atribui ao 1º item e some depois", () => {
    let r = select(createMatchPairsState(), DATA, "pt", "a");
    r = select(r.state, DATA, "en", "b");
    expect(r.event).toEqual({ type: "mismatch", firstItemId: "a", en: "b", pt: "a" });
    expect(tileView(r.state, "en", "b")).toBe("wrong");
    expect(tileView(r.state, "pt", "a")).toBe("wrong");
    expect(clearWrong(clearWrong(r.state))).toEqual({ ...r.state, wrong: null });
    r = select(r.state, DATA, "en", "a");
    expect(r.state.wrong).toBeNull();
    r = select(r.state, DATA, "pt", "a");
    expect(r.event).toEqual({
      type: "match",
      itemId: "a",
      pairNumber: 1,
      remaining: 1,
      roundDone: false,
    });
    expect(tileView(r.state, "pt", "a")).toBe("correct");
    expect(select(r.state, DATA, "en", "a").event.type).toBe("ignored");
    expect(select(r.state, DATA, "en", "c").event.type).toBe("ignored");
    r = select(r.state, DATA, "en", "b");
    r = select(r.state, DATA, "pt", "b");
    expect(r.event).toMatchObject({ type: "match", pairNumber: 2, roundDone: true });
    const r2 = nextRound(r.state, DATA);
    expect(r2.roundIndex).toBe(1);
    expect(r2.locked).toEqual({});
    expect(nextRound(r2, DATA)).toBe(r2);
    expect(clearSelection({ ...r2, selected: { side: "en", itemId: "c" } }).selected).toBeNull();
    expect(select({ ...r2, roundIndex: 5 }, DATA, "en", "c").event.type).toBe("ignored");
  });
});

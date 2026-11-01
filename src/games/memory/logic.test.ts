import { describe, expect, it } from "vitest";

import { FIXTURE_STAGE_KEYS, stageFixture } from "@/games/testing/fixtures";

import {
  MEMORY_PAIRS,
  buildMemoryRound,
  cardLabel,
  cardView,
  closeOpen,
  createMemoryState,
  flipCard,
  isMemoryEligible,
  matchedCount,
  memoryCandidates,
  memoryColumns,
  memoryPairCount,
  memoryProgressLabel,
  type MemoryCard,
  type MemoryState,
} from "./logic";

describe("buildMemoryRound nas 3 etapas reais", () => {
  for (const key of FIXTURE_STAGE_KEYS) {
    it(`${key}: 6 pares, 12 cartas, contrato do motor`, () => {
      const content = stageFixture(key, "memory");
      const round = buildMemoryRound(content, 42);
      expect(round).not.toBeNull();
      if (!round) return;
      expect(round.items).toHaveLength(MEMORY_PAIRS);
      expect(round.items.length).toBeGreaterThanOrEqual(content.minItems);
      expect(round.items.length).toBeLessThanOrEqual(content.maxItems);
      expect(new Set(round.items.map((i) => i.id)).size).toBe(round.items.length);
      const ids = new Set(content.words.map((w) => w.id));
      for (const item of round.items) expect(ids.has(item.wordId ?? "")).toBe(true);
      expect(round.data.cards).toHaveLength(12);
      for (const item of round.items) {
        const cards = round.data.cards.filter((c) => c.pairId === item.id);
        expect(cards.map((c) => c.side).sort()).toEqual(["en", "pt"]);
        expect(cards.find((c) => c.side === "en")?.text).toBe(item.en);
        expect(cards.find((c) => c.side === "pt")?.emoji).toBeNull();
      }
      expect(round.data.cards.map((c) => c.index)).toEqual([...Array(12).keys()]);
      for (const c of round.data.cards) expect(c.text.length).toBeLessThanOrEqual(12);
    });
  }

  it("determinístico pela semente", () => {
    const content = stageFixture("l3-s06", "memory");
    expect(buildMemoryRound(content, 7)).toEqual(buildMemoryRound(content, 7));
    expect(buildMemoryRound(content, 7)).not.toEqual(buildMemoryRound(content, 8));
  });
});

describe("aptidão e tamanho", () => {
  const base = stageFixture("l1-s01", "memory");

  it("EN e PT ≤ 12 e sem repetidos", () => {
    expect(isMemoryEligible({ en: "a".repeat(12), pt: "b" })).toBe(true);
    expect(isMemoryEligible({ en: "a".repeat(13), pt: "b" })).toBe(false);
    const w = base.words[0];
    if (!w) throw new Error("fixture");
    const dup = { ...w, id: "x" };
    const longPt = { ...w, id: "y", en: "zzz", pt: "p".repeat(13) };
    expect(memoryCandidates([w, dup, longPt])).toEqual([w]);
  });

  it("respeita maxItems e devolve null abaixo de minItems", () => {
    expect(memoryPairCount({ ...base, maxItems: 4 }, 10)).toBe(4);
    expect(memoryPairCount(base, 3)).toBeNull();
    expect(buildMemoryRound({ ...base, words: base.words.slice(0, 3) }, 1)).toBeNull();
    expect(buildMemoryRound({ ...base, words: base.words.slice(0, 5) }, 1)?.items).toHaveLength(5);
  });

  it("colunas: 4 a partir de 328 px úteis; 3 abaixo", () => {
    expect(memoryColumns(328)).toBe(4);
    expect(memoryColumns(288)).toBe(3);
    expect(memoryColumns(0)).toBe(4);
    expect(memoryProgressLabel(2, 6)).toBe("2/6 pares");
  });
});

/** Mesa fixa: pares A (0,1), B (2,3), C (4,5). */
const CARDS: MemoryCard[] = [
  { index: 0, pairId: "A", side: "en", text: "dog", emoji: null },
  { index: 1, pairId: "A", side: "pt", text: "cachorro", emoji: null },
  { index: 2, pairId: "B", side: "en", text: "cat", emoji: null },
  { index: 3, pairId: "B", side: "pt", text: "gato", emoji: null },
  { index: 4, pairId: "C", side: "en", text: "egg", emoji: null },
  { index: 5, pairId: "C", side: "pt", text: "ovo", emoji: null },
];

function run(state: MemoryState, ...indexes: number[]) {
  let s = state;
  const events = [];
  for (const i of indexes) {
    const r = flipCard(s, CARDS, i);
    s = r.state;
    events.push(r.event);
  }
  return { state: s, events };
}

describe("jogadas", () => {
  it("par certo fica aberto; carta repetida e par achado são ignorados", () => {
    const { state, events } = run(createMemoryState(), 0, 0, 1);
    expect(events.map((e) => e.type)).toEqual(["flipped", "ignored", "match"]);
    expect(matchedCount(state)).toBe(1);
    expect(cardView(state, CARDS[0] as MemoryCard)).toBe("correct");
    expect(cardLabel(state, CARDS[1] as MemoryCard)).toBe("Carta 2, cachorro, par encontrado");
    expect(run(state, 1).events[0]?.type).toBe("ignored");
    expect(flipCard(state, CARDS, 99).event.type).toBe("ignored");
  });

  it("sem par com cartas nunca vistas não custa vida; o rótulo lembra o que mostrou", () => {
    const { state, events } = run(createMemoryState(), 0, 2);
    expect(events[1]).toMatchObject({ type: "mismatch", memoryError: false, pairId: "A" });
    expect(cardView(state, CARDS[0] as MemoryCard)).toBe("selected");
    const closed = closeOpen(state);
    expect(cardView(closed, CARDS[0] as MemoryCard)).toBe("back");
    expect(cardLabel(closed, CARDS[0] as MemoryCard)).toBe("Carta 1, fechada, era dog");
    expect(cardLabel(closed, CARDS[5] as MemoryCard)).toBe("Carta 6, fechada");
    expect(closeOpen(closed)).toBe(closed);
  });

  it("erro de memória: o par da 1ª carta já tinha aparecido", () => {
    // vê A-en e B-en (sem custo); depois abre A-pt (par A-en já visto) e erra com C-en
    const seen = run(createMemoryState(), 0, 2).state;
    const { state, events } = run(seen, 1, 4);
    // tocar com duas abertas fecha e vale para a carta tocada
    expect(events[0]).toMatchObject({ type: "flipped" });
    expect(events[1]).toMatchObject({ type: "mismatch", memoryError: true, pairId: "A" });
    expect(cardView(state, CARDS[4] as MemoryCard)).toBe("wrong");
    expect(cardLabel(state, CARDS[1] as MemoryCard)).toBe("Carta 2, cachorro");
  });

  it("toque com duas abertas na carta já aberta só fecha", () => {
    const open = run(createMemoryState(), 0, 2).state;
    const r = flipCard(open, CARDS, 0);
    expect(r.event.type).toBe("flipped");
    const matched = run(createMemoryState(), 0, 1, 2, 4).state;
    expect(flipCard(matched, CARDS, 0).event.type).toBe("closed");
  });

  it("partida inteira até o fim", () => {
    const { state } = run(createMemoryState(), 0, 1, 2, 3, 4, 5);
    expect(matchedCount(state)).toBe(3);
  });
});

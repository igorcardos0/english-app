import { describe, expect, it } from "vitest";

import { createRng } from "@/games/engine/random";
import { FIXTURE_STAGE_KEYS, stageFixture } from "@/games/testing/fixtures";

import {
  answerTexts,
  applyHint,
  buildSentenceOrderRound,
  displayToken,
  isCorrectOrder,
  isOrderSentence,
  moveBlock,
  ORDER_HINTS,
  scramble,
  splitSentence,
  wrongPositions,
  type OrderSentence,
} from "./logic";

function idsInOrder(sentence: OrderSentence): string[] {
  const used = new Set<string>();
  return sentence.answer.map((text) => {
    const block = sentence.blocks.find((b) => b.text === text && !used.has(b.id));
    if (!block) throw new Error("block");
    used.add(block.id);
    return block.id;
  });
}

describe("sentence-order rules", () => {
  it("splits like the database: removes the final punctuation and splits by space", () => {
    expect(splitSentence("Is the museum far?")).toEqual({
      tokens: ["Is", "the", "museum", "far"],
      punctuation: "?",
    });
    expect(splitSentence("See you soon")).toEqual({
      tokens: ["See", "you", "soon"],
      punctuation: "",
    });
    expect(isOrderSentence({ en: "Hi there." })).toBe(false);
    expect(isOrderSentence({ en: "one two three four five six seven eight nine." })).toBe(false);
    expect(isOrderSentence({ en: `${"word ".repeat(7)}${"x".repeat(30)}.` })).toBe(false);
    expect(isOrderSentence({ en: "I want a glass of milk." })).toBe(true);
  });

  it("shows blocks in lower case except I, acronyms and proper nouns", () => {
    expect(displayToken("The", 0, "O bolo é muito doce.")).toBe("the");
    expect(displayToken("I", 0, "Eu quero")).toBe("I");
    expect(displayToken("I'm", 0, "Eu estou")).toBe("I'm");
    expect(displayToken("TV", 0, "A TV")).toBe("TV");
    expect(displayToken("Maria", 0, "Maria gosta de chá.")).toBe("Maria");
    expect(displayToken("London", 3, "x")).toBe("London");
    expect(displayToken("Yes,", 0, "Sim, eu quero.")).toBe("yes,");
  });

  it("scrambles into an order different from the answer", () => {
    const rng = createRng(1);
    const blocks = ["a", "b", "c"].map((text, i) => ({ id: `b${i}`, text }));
    for (let i = 0; i < 30; i += 1) {
      const out = scramble(rng, blocks, ["a", "b", "c"]);
      expect(out.map((b) => b.text)).not.toEqual(["a", "b", "c"]);
    }
    const same = ["x", "x", "x"].map((text, i) => ({ id: `b${i}`, text }));
    expect(scramble(rng, same, ["x", "x", "x"])).toHaveLength(3);
    // Sem embaralhamento possível pelo PRNG: cai na rotação.
    const stuck = () => 0.999;
    const two = [
      { id: "b0", text: "a" },
      { id: "b1", text: "b" },
    ];
    expect(scramble(stuck, two, ["a", "b"]).map((b) => b.text)).toEqual(["b", "a"]);
  });
});

describe("sentence-order buildRound", () => {
  it.each(FIXTURE_STAGE_KEYS)("builds a valid round for %s", (key) => {
    const content = stageFixture(key, "sentence-order");
    for (let seed = 0; seed < 10; seed += 1) {
      const round = buildSentenceOrderRound(content, seed);
      expect(round).not.toBeNull();
      if (!round) return;
      expect(round.items).toHaveLength(4);
      expect(round.items.length).toBeLessThanOrEqual(content.sentences.length);
      expect(round.data.hints).toBe(ORDER_HINTS);
      round.data.sentences.forEach((s, index) => {
        const item = round.items[index];
        const source = content.sentences.find((x) => x.id === item?.sentenceId);
        expect(source).toBeDefined();
        expect(item?.wordId).toBe(source?.targetWordId);
        expect(item?.en).toBe(source?.en);
        expect(s.pt).toBe(source?.pt);
        expect(s.blocks.length).toBeGreaterThanOrEqual(3);
        expect(s.blocks.length).toBeLessThanOrEqual(8);
        expect(s.blocks.map((b) => b.text)).not.toEqual(s.answer);
        expect([...s.blocks.map((b) => b.text)].sort()).toEqual([...s.answer].sort());
        expect(/[.?!]/.test(s.answer.join(""))).toBe(false);
        expect(`${s.answer.join(" ")}${s.punctuation}`.toLowerCase()).toBe(s.en.toLowerCase());
      });
    }
  });

  it("is deterministic", () => {
    const content = stageFixture("l1-s01", "sentence-order");
    expect(buildSentenceOrderRound(content, 4)).toEqual(buildSentenceOrderRound(content, 4));
  });

  it("uses null for a target word that is not in the content", () => {
    const content = stageFixture("l1-s01", "sentence-order");
    const sentences = content.sentences.map((s) => ({
      ...s,
      targetWordId: s.targetWordId ? "nope" : null,
    }));
    const round = buildSentenceOrderRound({ ...content, sentences, maxItems: 5 }, 1);
    expect(round?.items.every((i) => i.wordId === null)).toBe(true);
  });

  it("returns null with fewer than 3 apt sentences and respects maxItems", () => {
    const content = stageFixture("l3-s06", "sentence-order");
    expect(
      buildSentenceOrderRound({ ...content, sentences: content.sentences.slice(0, 2) }, 1),
    ).toBeNull();
    expect(buildSentenceOrderRound({ ...content, maxItems: 3 }, 1)?.items).toHaveLength(3);
  });
});

describe("sentence-order assembly", () => {
  const round = buildSentenceOrderRound(stageFixture("l1-s01", "sentence-order"), 2);
  const sentence = round?.data.sentences[0] as OrderSentence;
  const right = idsInOrder(sentence);

  it("checks the order by text", () => {
    expect(isCorrectOrder(sentence, right)).toBe(true);
    expect(isCorrectOrder(sentence, right.slice(0, -1))).toBe(false);
    const swapped = moveBlock(right, 0, 1);
    expect(isCorrectOrder(sentence, swapped)).toBe(false);
    expect(wrongPositions(sentence, swapped)).toEqual([0, 1]);
    expect(answerTexts(sentence, ["missing"])).toEqual([""]);
  });

  it("moves blocks inside the answer without leaving the edges", () => {
    expect(moveBlock(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
    expect(moveBlock(["a", "b", "c"], 0, -1)).toEqual(["a", "b", "c"]);
    expect(moveBlock(["a", "b", "c"], 2, 1)).toEqual(["a", "b", "c"]);
  });

  it("hints the next right block, returning wrong blocks after the right prefix", () => {
    expect(applyHint(sentence, [])).toEqual(right.slice(0, 1));
    const wrongTail = [right[0] as string, right[2] as string];
    expect(applyHint(sentence, wrongTail)).toEqual(right.slice(0, 2));
    expect(applyHint(sentence, right)).toBeNull();
  });
});

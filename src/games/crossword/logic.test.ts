import { describe, expect, it } from "vitest";

import type { CrosswordEntry, GameContent } from "@/games/engine/types";
import { FIXTURE_STAGE_KEYS, stageFixture } from "@/games/testing/fixtures";

import {
  allResolved,
  applyCrosswordHint,
  backspace,
  buildCrosswordRound,
  checkEntry,
  directionPt,
  entriesAt,
  entryLetters,
  initialCrosswordState,
  isBlock,
  isEntryFilled,
  moveCursor,
  revealTranslation,
  selectCell,
  selectEntry,
  stepEntry,
  toggleDirection,
  typeLetter,
  type CrosswordData,
  type CrosswordState,
} from "./logic";

const base = stageFixture("l1-s01", "crossword");
const data = buildCrosswordRound(base, 1)!.data;

function typeWord(
  d: CrosswordData,
  s: CrosswordState,
  index: number,
  text: string,
): CrosswordState {
  let state = selectEntry(d, s, index);
  for (const ch of text) state = typeLetter(d, state, ch);
  return state;
}

function withEntries(entries: CrosswordEntry[], over: Partial<GameContent> = {}): GameContent {
  return { ...base, crossword: { rows: 7, cols: 7, entries }, ...over };
}

describe("crossword › buildRound (3 etapas reais)", () => {
  for (const key of FIXTURE_STAGE_KEYS) {
    it(`builds the pre-generated layout of ${key}`, () => {
      const c = stageFixture(key, "crossword");
      const r = buildCrosswordRound(c, 5)!;
      expect(r).not.toBeNull();
      expect(r.items).toHaveLength(c.crossword!.entries.length);
      expect(r.items.length).toBeGreaterThanOrEqual(5);
      expect(r.items.length).toBeLessThanOrEqual(7);
      expect(buildCrosswordRound(c, 99)).toEqual(r); // layout fixo
      const numbers = r.data.entries.map((e) => e.number);
      expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
      for (const e of r.data.entries) {
        expect(e.cells.map((cell) => r.data.solution[cell.row]![cell.col]).join("")).toBe(e.answer);
        expect(e.clue.length).toBeGreaterThan(0);
      }
    });
  }

  it("returns null without a valid layout", () => {
    const entries = [...base.crossword!.entries];
    expect(buildCrosswordRound({ ...base, crossword: null }, 1)).toBeNull();
    expect(buildCrosswordRound(withEntries(entries.slice(0, 4)), 1)).toBeNull(); // < 5
    expect(buildCrosswordRound(withEntries(entries, { maxItems: 6 }), 1)).toBeNull(); // > maxItems
    expect(
      buildCrosswordRound({ ...base, crossword: { rows: 8, cols: 7, entries } }, 1),
    ).toBeNull();
    const missing = entries.map((e, i) => (i === 0 ? { ...e, wordId: "nope" } : e));
    expect(buildCrosswordRound(withEntries(missing), 1)).toBeNull();
    const dupWord = entries.map((e, i) => (i === 1 ? { ...e, wordId: entries[0]!.wordId } : e));
    expect(buildCrosswordRound(withEntries(dupWord), 1)).toBeNull();
    const badLen = entries.map((e, i) => (i === 0 ? { ...e, length: e.length + 1 } : e));
    expect(buildCrosswordRound(withEntries(badLen), 1)).toBeNull();
    const overflow = entries.map((e, i) => (i === 0 ? { ...e, col: 4 } : e));
    expect(
      buildCrosswordRound({ ...base, crossword: { rows: 7, cols: 6, entries: overflow } }, 1),
    ).toBeNull();
    const negative = entries.map((e, i) => (i === 0 ? { ...e, row: -1 } : e));
    expect(buildCrosswordRound(withEntries(negative), 1)).toBeNull();
    const shifted = entries.map((e, i) => (i === 0 ? { ...e, row: e.row + 1 } : e));
    expect(buildCrosswordRound(withEntries(shifted), 1)).toBeNull(); // letras não batem no cruzamento
  });

  it("rejects same-direction overlap and words that cross nothing", () => {
    const entries = [...base.crossword!.entries];
    const across = entries.filter((e) => e.direction === "across");
    const overlap = entries.map((e) =>
      e === across[1] ? { ...e, row: across[0]!.row, col: across[0]!.col } : e,
    );
    expect(buildCrosswordRound(withEntries(overlap), 1)).toBeNull();
    // a palavra 6 (across, 4 letras) movida para a última linha livre não cruza nenhuma
    const lonely = entries.map((e) => (e.number === 6 ? { ...e, row: 6, col: 3 } : e));
    const lonelyContent = withEntries(lonely);
    const r = buildCrosswordRound(lonelyContent, 1);
    expect(r).toBeNull();
  });
});

describe("crossword › jogada", () => {
  it("starts on the first entry and toggles direction on a crossing cell", () => {
    let s = initialCrosswordState(data);
    expect(s.active).toBe(0);
    expect(s.cursor).toEqual(data.entries[0]!.cells[0]);
    const crossing = data.entries[0]!.cells.find((c) => entriesAt(data, c).length > 1)!;
    s = selectCell(data, s, crossing);
    expect(data.entries[s.active]!.direction).toBe("across");
    s = selectCell(data, s, crossing);
    expect(data.entries[s.active]!.direction).toBe("down");
    expect(toggleDirection(data, s).active).not.toBe(s.active);
    const single = data.entries[0]!.cells.find((c) => entriesAt(data, c).length === 1)!;
    const t = selectCell(data, selectCell(data, s, single), single);
    expect(t.cursor).toEqual(single);
  });

  it("ignores blocks and moves with arrows skipping blocks", () => {
    const s = initialCrosswordState(data);
    let block = { row: 0, col: 0 };
    for (let r = 0; r < data.rows; r += 1) {
      for (let c = 0; c < data.cols; c += 1)
        if (isBlock(data, { row: r, col: c })) block = { row: r, col: c };
    }
    expect(selectCell(data, s, block)).toBe(s);
    const right = moveCursor(data, s, 0, 1);
    expect(right.cursor).toEqual({ row: 0, col: 1 });
    const up = moveCursor(data, s, -1, 0);
    expect(up).toBe(s); // borda
    const down = moveCursor(data, s, 1, 0);
    expect(isBlock(data, down.cursor)).toBe(false);
    expect(data.entries[down.active]!.direction).toBe("down");
  });

  it("types, advances, backspaces and checks a correct word (locks it)", () => {
    const e = data.entries[0]!;
    let s = initialCrosswordState(data);
    s = typeLetter(data, s, "1");
    expect(entryLetters(data, s, 0).every((l) => l === null)).toBe(true);
    s = typeWord(data, s, 0, e.answer.slice(0, 2));
    expect(s.cursor).toEqual(e.cells[2]);
    s = backspace(data, s); // atual vazia → apaga a anterior
    expect(entryLetters(data, s, 0)[1]).toBeNull();
    expect(s.cursor).toEqual(e.cells[1]);
    s = typeLetter(data, s, e.answer[1]!);
    s = backspace(data, s); // a atual (2) está vazia → apaga a 1
    s = typeWord(data, s, 0, e.answer.slice(1).toLowerCase());
    expect(isEntryFilled(data, s, 0)).toBe(true);
    const r = checkEntry(data, s, 0);
    expect(r.result).toBe("correct");
    expect(r.state.status[0]).toBe("correct");
    expect(checkEntry(data, r.state, 0).result).toBe("ignored");
    expect(typeLetter(data, r.state, "A")).toBe(r.state); // palavra travada
  });

  it("marks wrong letters on the 1st wrong check and reveals on the 2nd", () => {
    const index = 1;
    const e = data.entries[index]!;
    let s = initialCrosswordState(data);
    expect(checkEntry(data, s, index).result).toBe("ignored"); // incompleta
    const wrongText = e.answer
      .split("")
      .map((l, i) => (i === 1 ? (l === "Z" ? "Y" : "Z") : l))
      .join("");
    s = typeWord(data, s, index, wrongText);
    const first = checkEntry(data, s, index);
    expect(first.result).toBe("wrong");
    expect(first.wrongPositions).toEqual([2]);
    expect(first.state.wrong[e.cells[1]!.row]![e.cells[1]!.col]).toBe(true);
    const second = checkEntry(data, first.state, index);
    expect(second.result).toBe("revealed");
    expect(second.state.status[index]).toBe("revealed");
    expect(entryLetters(data, second.state, index).join("")).toBe(e.answer);
  });

  it("fixing the letters after a wrong check resolves as correct", () => {
    const index = 2;
    const e = data.entries[index]!;
    let s = typeWord(data, initialCrosswordState(data), index, "Z".repeat(e.length));
    s = checkEntry(data, s, index).state;
    s = selectEntry(data, s, index);
    for (let i = 0; i < e.length; i += 1) s = backspace(data, s);
    s = typeWord(data, s, index, e.answer);
    expect(checkEntry(data, s, index).result).toBe("correct");
  });

  it("hint reveals the current cell and locks it; translation is tracked", () => {
    let s = initialCrosswordState(data);
    const h = applyCrosswordHint(data, s)!;
    expect(h.position).toBe(1);
    expect(h.letter).toBe(data.entries[0]!.answer[0]);
    expect(h.state.hinted[h.cell.row]![h.cell.col]).toBe(true);
    s = h.state;
    s = backspace(data, selectCell(data, s, h.cell));
    expect(entryLetters(data, s, 0)[0]).toBe(h.letter); // travada
    const h2 = applyCrosswordHint(data, { ...s, cursor: h.cell })!;
    expect(h2.position).toBe(2); // a atual está travada → 1ª editável
    expect(revealTranslation(s, 0).translated[0]).toBe(true);
    const t = revealTranslation(s, 0);
    expect(revealTranslation(t, 0)).toBe(t);
  });

  it("navigates entries, skips resolved ones and ends when all are resolved", () => {
    let s = initialCrosswordState(data);
    expect(stepEntry(data, s, 1).active).toBe(1);
    expect(stepEntry(data, s, -1).active).toBe(data.entries.length - 1);
    expect(selectEntry(data, s, 99)).toBe(s);
    data.entries.forEach((e, i) => {
      // só as casas ainda livres (os cruzamentos de palavras travadas já vêm preenchidos)
      const free = e.cells.filter((c) => !s.locked[c.row]![c.col]);
      s = typeWord(data, s, i, free.map((c) => data.solution[c.row]![c.col]).join(""));
      if (s.status[i] === "open") s = checkEntry(data, s, i).state;
    });
    expect(allResolved(s)).toBe(true);
    expect(stepEntry(data, s, 1)).toBe(s);
    expect(applyCrosswordHint(data, s)).toBeNull();
    expect(directionPt("across")).toBe("horizontal");
    expect(directionPt("down")).toBe("vertical");
  });
});

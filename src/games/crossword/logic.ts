// src/games/crossword/logic.ts — Palavras cruzadas (docs/design/ux/jogos/crossword.md). Puro e determinístico.
// O layout vem pré-gerado do banco (stage_crossword_layout); aqui só validamos e jogamos.
import type { GameContent, GameItem, GameRound } from "@/games/engine/types";

export const CW_MAX_SIZE = 7;
export const CW_MIN_ENTRIES = 5;
export const CW_MAX_ENTRIES = 7;
export const CW_MAX_HINTS = 3;

export type Cell = { row: number; col: number };
export type Direction = "across" | "down";

export type CrosswordEntryData = {
  itemId: string;
  wordId: string;
  number: number;
  direction: Direction;
  row: number;
  col: number;
  length: number;
  /** EN em maiúsculas. */
  answer: string;
  en: string;
  pt: string;
  /** Pista em inglês (crosswordClue). */
  clue: string;
  cells: readonly Cell[];
};

export type CrosswordData = {
  rows: number;
  cols: number;
  entries: readonly CrosswordEntryData[];
  /** Solução por célula (maiúscula) ou null = bloqueio. */
  solution: readonly (readonly (string | null)[])[];
};

function entryCells(row: number, col: number, direction: Direction, length: number): Cell[] {
  return Array.from({ length }, (_, i) =>
    direction === "across" ? { row, col: col + i } : { row: row + i, col },
  );
}

/** Mesmas regras de stage_crossword_layout (a–f); qualquer falha → null (conteúdo insuficiente). */
export function buildCrosswordRound(
  content: GameContent,
  seed: number,
): GameRound<CrosswordData> | null {
  void seed; // layout fixo do banco: a semente não muda a rodada
  const layout = content.crossword;
  if (!layout) return null;
  const { rows, cols } = layout;
  if (rows < 1 || cols < 1 || rows > CW_MAX_SIZE || cols > CW_MAX_SIZE) return null;
  if (layout.entries.length < CW_MIN_ENTRIES || layout.entries.length > CW_MAX_ENTRIES) return null;
  if (layout.entries.length < content.minItems || layout.entries.length > content.maxItems)
    return null;

  const byId = new Map(content.words.map((word) => [word.id, word]));
  const solution: (string | null)[][] = Array.from({ length: rows }, () =>
    Array<string | null>(cols).fill(null),
  );
  const usedBy = new Map<string, Set<Direction>>();
  const entries: CrosswordEntryData[] = [];
  const seenWords = new Set<string>();

  const sorted = [...layout.entries].sort(
    (a, b) =>
      a.number - b.number || (a.direction === b.direction ? 0 : a.direction === "across" ? -1 : 1),
  );
  for (const entry of sorted) {
    const word = byId.get(entry.wordId);
    if (!word || seenWords.has(word.id)) return null;
    seenWords.add(word.id);
    if (!/^[A-Za-z]{3,7}$/.test(word.en) || word.en.length !== entry.length) return null;
    if (entry.row < 0 || entry.col < 0) return null;
    const answer = word.en.toUpperCase();
    const cells = entryCells(entry.row, entry.col, entry.direction, entry.length);
    for (let i = 0; i < cells.length; i += 1) {
      const { row, col } = cells[i] as Cell;
      if (row >= rows || col >= cols) return null;
      const key = `${row},${col}`;
      const dirs = usedBy.get(key) ?? new Set<Direction>();
      if (dirs.has(entry.direction)) return null; // 2 palavras na mesma direção na mesma célula
      dirs.add(entry.direction);
      usedBy.set(key, dirs);
      const current = (solution[row] as (string | null)[])[col];
      if (current !== null && current !== answer[i]) return null; // cruzamento com letras diferentes
      (solution[row] as (string | null)[])[col] = answer[i] as string;
    }
    entries.push({
      itemId: word.id,
      wordId: word.id,
      number: entry.number,
      direction: entry.direction,
      row: entry.row,
      col: entry.col,
      length: entry.length,
      answer,
      en: word.en,
      pt: word.pt,
      clue: word.crosswordClue,
      cells,
    });
  }
  // f) toda palavra cruza pelo menos uma outra
  for (const entry of entries) {
    if (!entry.cells.some((c) => (usedBy.get(`${c.row},${c.col}`)?.size ?? 0) > 1)) return null;
  }

  const items: GameItem[] = entries.map((entry) => ({
    id: entry.itemId,
    wordId: entry.wordId,
    sentenceId: null,
    en: entry.en,
    pt: entry.pt,
  }));
  return { items, data: { rows, cols, entries, solution } };
}

export type EntryStatus = "open" | "correct" | "revealed";

export type CrosswordState = {
  letters: readonly (readonly (string | null)[])[];
  locked: readonly (readonly boolean[])[];
  hinted: readonly (readonly boolean[])[];
  /** Marcadas erradas na última verificação (somem quando a letra muda). */
  wrong: readonly (readonly boolean[])[];
  status: readonly EntryStatus[];
  /** Verificações erradas por palavra. */
  attempts: readonly number[];
  /** "Ver tradução" usado por palavra. */
  translated: readonly boolean[];
  cursor: Cell;
  active: number;
};

const grid = <T>(data: CrosswordData, value: T): T[][] =>
  Array.from({ length: data.rows }, () => Array<T>(data.cols).fill(value));

const at = <T>(matrix: readonly (readonly T[])[], cell: Cell): T | undefined =>
  matrix[cell.row]?.[cell.col];

function setAt<T>(matrix: readonly (readonly T[])[], cell: Cell, value: T): T[][] {
  return matrix.map((row, r) =>
    r === cell.row ? row.map((v, c) => (c === cell.col ? value : v)) : [...row],
  );
}

export function isBlock(data: CrosswordData, cell: Cell): boolean {
  return (at(data.solution, cell) ?? null) === null;
}

export function entriesAt(data: CrosswordData, cell: Cell): number[] {
  return data.entries
    .map((entry, index) =>
      entry.cells.some((c) => c.row === cell.row && c.col === cell.col) ? index : -1,
    )
    .filter((i) => i !== -1);
}

export function initialCrosswordState(data: CrosswordData): CrosswordState {
  const first = data.entries[0] as CrosswordEntryData;
  return {
    letters: grid<string | null>(data, null),
    locked: grid(data, false),
    hinted: grid(data, false),
    wrong: grid(data, false),
    status: data.entries.map(() => "open"),
    attempts: data.entries.map(() => 0),
    translated: data.entries.map(() => false),
    cursor: first.cells[0] as Cell,
    active: 0,
  };
}

const sameCell = (a: Cell, b: Cell) => a.row === b.row && a.col === b.col;

/** Toque/Espaço numa célula: seleciona (horizontal primeiro); na mesma célula, alterna a direção. */
export function selectCell(data: CrosswordData, state: CrosswordState, cell: Cell): CrosswordState {
  if (isBlock(data, cell)) return state;
  const here = entriesAt(data, cell);
  if (sameCell(cell, state.cursor)) {
    const other = here.find((i) => i !== state.active);
    return other === undefined ? state : { ...state, active: other };
  }
  const keep = here.find(
    (i) => data.entries[i]?.direction === data.entries[state.active]?.direction,
  );
  const across = here.find((i) => data.entries[i]?.direction === "across");
  const active = keep ?? across ?? (here[0] as number);
  return { ...state, cursor: cell, active };
}

/** Alterna a direção na célula atual (Espaço). */
export function toggleDirection(data: CrosswordData, state: CrosswordState): CrosswordState {
  return selectCell(data, state, state.cursor);
}

/** Seleciona a palavra `index` (pista ‹ › / lista): cursor na 1ª célula livre dela. */
export function selectEntry(
  data: CrosswordData,
  state: CrosswordState,
  index: number,
): CrosswordState {
  const entry = data.entries[index];
  if (!entry) return state;
  const free = entry.cells.find((c) => !at(state.locked, c) && !at(state.letters, c));
  const editable = entry.cells.find((c) => !at(state.locked, c));
  return { ...state, active: index, cursor: free ?? editable ?? (entry.cells[0] as Cell) };
}

/** Próxima/anterior palavra ainda aberta (cíclico). Sem nenhuma aberta, mantém. */
export function stepEntry(
  data: CrosswordData,
  state: CrosswordState,
  delta: 1 | -1,
): CrosswordState {
  const n = data.entries.length;
  for (let k = 1; k <= n; k += 1) {
    const index = (((state.active + delta * k) % n) + n) % n;
    if (state.status[index] === "open") return selectEntry(data, state, index);
  }
  return state;
}

/** Setas: move para a próxima célula não-bloqueio na direção (pula bloqueios; não passa da borda). */
export function moveCursor(
  data: CrosswordData,
  state: CrosswordState,
  dr: number,
  dc: number,
): CrosswordState {
  let row = state.cursor.row + dr;
  let col = state.cursor.col + dc;
  while (row >= 0 && row < data.rows && col >= 0 && col < data.cols) {
    const cell = { row, col };
    if (!isBlock(data, cell)) {
      const here = entriesAt(data, cell);
      const wanted: Direction = dr !== 0 ? "down" : "across";
      const active =
        here.find((i) => data.entries[i]?.direction === wanted) ??
        here.find((i) => i === state.active) ??
        (here[0] as number);
      return { ...state, cursor: cell, active };
    }
    row += dr;
    col += dc;
  }
  return state;
}

/** Escreve na célula atual (ou na próxima editável da palavra) e avança para a próxima vazia da palavra. */
export function typeLetter(
  data: CrosswordData,
  state: CrosswordState,
  raw: string,
): CrosswordState {
  const letter = raw.toUpperCase();
  if (!/^[A-Z]$/.test(letter)) return state;
  const entry = data.entries[state.active];
  if (!entry || state.status[state.active] !== "open") return state;
  const start = Math.max(
    0,
    entry.cells.findIndex((c) => sameCell(c, state.cursor)),
  );
  const targetIndex = entry.cells.findIndex((c, i) => i >= start && !at(state.locked, c));
  if (targetIndex === -1) return state;
  const target = entry.cells[targetIndex] as Cell;
  const letters = setAt(state.letters, target, letter);
  const wrong = setAt(state.wrong, target, false);
  const nextEmpty =
    entry.cells.find((c, i) => i > targetIndex && !at(state.locked, c) && !at(letters, c)) ??
    entry.cells.find((c, i) => i > targetIndex && !at(state.locked, c)) ??
    target;
  return { ...state, letters, wrong, cursor: nextEmpty };
}

/** Apaga a célula atual; se vazia (ou travada), apaga a anterior editável da palavra. */
export function backspace(data: CrosswordData, state: CrosswordState): CrosswordState {
  const entry = data.entries[state.active];
  if (!entry) return state;
  const index = entry.cells.findIndex((c) => sameCell(c, state.cursor));
  const current = state.cursor;
  if (index !== -1 && !at(state.locked, current) && at(state.letters, current)) {
    return {
      ...state,
      letters: setAt(state.letters, current, null),
      wrong: setAt(state.wrong, current, false),
    };
  }
  for (let i = (index === -1 ? entry.cells.length : index) - 1; i >= 0; i -= 1) {
    const cell = entry.cells[i] as Cell;
    if (!at(state.locked, cell)) {
      return {
        ...state,
        cursor: cell,
        letters: setAt(state.letters, cell, null),
        wrong: setAt(state.wrong, cell, false),
      };
    }
  }
  return state;
}

export function entryLetters(
  data: CrosswordData,
  state: CrosswordState,
  index: number,
): (string | null)[] {
  const entry = data.entries[index];
  return entry ? entry.cells.map((c) => at(state.letters, c) ?? null) : [];
}

export function isEntryFilled(data: CrosswordData, state: CrosswordState, index: number): boolean {
  const letters = entryLetters(data, state, index);
  return letters.length > 0 && letters.every((l) => l !== null);
}

export type CheckResult = {
  state: CrosswordState;
  result: "correct" | "wrong" | "revealed" | "ignored";
  /** Posições (base 1) das letras erradas. */
  wrongPositions: number[];
};

function lockCells(
  state: CrosswordState,
  cells: readonly Cell[],
  solution: CrosswordData["solution"],
) {
  let letters = state.letters;
  let locked = state.locked;
  let wrong = state.wrong;
  for (const cell of cells) {
    letters = setAt(letters, cell, at(solution, cell) ?? null);
    locked = setAt(locked, cell, true);
    wrong = setAt(wrong, cell, false);
  }
  return { letters, locked, wrong };
}

/**
 * "Verificar palavra": certa → trava; 1ª errada → marca as letras erradas (o item já conta como erro);
 * 2ª errada → revela e trava.
 */
export function checkEntry(data: CrosswordData, state: CrosswordState, index: number): CheckResult {
  const entry = data.entries[index];
  if (!entry || state.status[index] !== "open" || !isEntryFilled(data, state, index)) {
    return { state, result: "ignored", wrongPositions: [] };
  }
  const wrongPositions = entry.cells
    .map((c, i) => (at(state.letters, c) === entry.answer[i] ? -1 : i + 1))
    .filter((p) => p !== -1);
  const status = state.status.slice();
  if (wrongPositions.length === 0) {
    status[index] = "correct";
    return {
      state: { ...state, ...lockCells(state, entry.cells, data.solution), status },
      result: "correct",
      wrongPositions,
    };
  }
  const attempts = state.attempts.slice();
  attempts[index] = (attempts[index] ?? 0) + 1;
  if ((attempts[index] as number) >= 2) {
    status[index] = "revealed";
    return {
      state: { ...state, ...lockCells(state, entry.cells, data.solution), status, attempts },
      result: "revealed",
      wrongPositions,
    };
  }
  let wrong = state.wrong;
  for (const p of wrongPositions) wrong = setAt(wrong, entry.cells[p - 1] as Cell, true);
  return { state: { ...state, wrong, attempts }, result: "wrong", wrongPositions };
}

/** Dica: revela a letra da célula atual (ou da 1ª editável da palavra) e trava com lightbulb. */
export function applyCrosswordHint(
  data: CrosswordData,
  state: CrosswordState,
): { state: CrosswordState; cell: Cell; letter: string; position: number } | null {
  const entry = data.entries[state.active];
  if (!entry || state.status[state.active] !== "open") return null;
  const cell =
    !at(state.locked, state.cursor) && entriesAt(data, state.cursor).includes(state.active)
      ? state.cursor
      : entry.cells.find((c) => !at(state.locked, c));
  if (!cell) return null;
  const letter = at(data.solution, cell) as string;
  const next = {
    ...state,
    letters: setAt(state.letters, cell, letter),
    locked: setAt(state.locked, cell, true),
    hinted: setAt(state.hinted, cell, true),
    wrong: setAt(state.wrong, cell, false),
  };
  const position = entry.cells.findIndex((c) => sameCell(c, cell)) + 1;
  const after = entry.cells.find(
    (c, i) => i >= position && !at(next.locked, c) && !at(next.letters, c),
  );
  return { state: { ...next, cursor: after ?? cell }, cell, letter, position };
}

/** "Ver tradução" (conta como dica). */
export function revealTranslation(state: CrosswordState, index: number): CrosswordState {
  if (state.translated[index]) return state;
  const translated = state.translated.slice();
  translated[index] = true;
  return { ...state, translated };
}

export function allResolved(state: CrosswordState): boolean {
  return state.status.every((s) => s !== "open");
}

export function directionPt(direction: Direction): string {
  return direction === "across" ? "horizontal" : "vertical";
}

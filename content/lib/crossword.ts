// Gerador DETERMINÍSTICO de layout de palavras cruzadas (P7, design docs/design/ux/jogos/crossword.md) e validateLayout().
//
// Entrada: palavras aptas da etapa (LETRAS, 3..7), na ordem da etapa. Saída: 5..7 palavras numa grade <= 7 x 7, base 0,
// normalizada no canto (0,0), ou null.
//
// Busca: backtracking exaustivo (com memorização de estados) sobre os layouts construídos acrescentando uma palavra por vez,
// cada uma cruzando o que já está na grade e mantendo a grade válida a cada passo. Critério: mais palavras (teto 7) → menor área
// (linhas x colunas) → ordem estável (lista de (índice da palavra, direção, linha, coluna) ordenada pelo índice, comparada em ordem
// lexicográfica: prefere as primeiras palavras da etapa, horizontal antes de vertical, posições menores). O critério não depende da
// ordem de visita, então o resultado é o mesmo byte a byte em qualquer execução. Sem aleatoriedade.

import { isGridWord } from "./rules.ts";

export const CROSSWORD_GENERATOR_VERSION = "1.0.0";
export const GRID_SIZE = 7;
export const MIN_WORDS = 5;
export const MAX_WORDS = 7;
/** Teto de estados visitados por etapa (proteção; a busca real fica muito abaixo — ver testes). */
export const STATE_BUDGET = 2_000_000;

export type Direction = "across" | "down";

export interface CrosswordInput {
  key: string;
  en: string;
}

export interface CrosswordEntry {
  word_key: string;
  number: number;
  direction: Direction;
  start_row: number;
  start_col: number;
}

export interface CrosswordLayout {
  rows: number;
  cols: number;
  entries: CrosswordEntry[];
}

interface Placement {
  w: number;
  dir: 0 | 1; // 0 = across, 1 = down
  r: number;
  c: number;
}

interface Cell {
  ch: string;
  across: number; // índice da placement ou -1
  down: number;
}

const OFFSET = 64;
const STRIDE = 256;
const cellId = (r: number, c: number): number => (r + OFFSET) * STRIDE + (c + OFFSET);

class Grid {
  readonly cells = new Map<number, Cell>();
  readonly placements: Placement[] = [];
  minR = 0;
  maxR = -1;
  minC = 0;
  maxC = -1;
  private readonly letters: string[];

  constructor(letters: string[]) {
    this.letters = letters;
  }

  private at(r: number, c: number): Cell | undefined {
    return this.cells.get(cellId(r, c));
  }

  /** Verifica se a placement pode entrar mantendo a grade válida; devolve o nº de cruzamentos ou -1. */
  check(p: Placement): number {
    const word = this.letters[p.w] as string;
    const dr = p.dir === 1 ? 1 : 0;
    const dc = p.dir === 0 ? 1 : 0;
    const len = word.length;
    const minR = Math.min(this.minR, p.r);
    const maxR = Math.max(this.maxR, p.r + dr * (len - 1));
    const minC = Math.min(this.minC, p.c);
    const maxC = Math.max(this.maxC, p.c + dc * (len - 1));
    if (this.placements.length > 0 && (maxR - minR + 1 > GRID_SIZE || maxC - minC + 1 > GRID_SIZE))
      return -1;
    // células antes e depois da palavra vazias
    if (this.at(p.r - dr, p.c - dc) || this.at(p.r + dr * len, p.c + dc * len)) return -1;
    let crossings = 0;
    for (let i = 0; i < len; i++) {
      const r = p.r + dr * i;
      const c = p.c + dc * i;
      const cell = this.at(r, c);
      if (cell) {
        if (cell.ch !== word[i]) return -1;
        if ((p.dir === 0 ? cell.across : cell.down) !== -1) return -1;
        crossings++;
      } else if (this.at(r - dc, c - dr) || this.at(r + dc, c + dr)) {
        // vizinho perpendicular ocupado formaria uma sequência que não é palavra
        return -1;
      }
    }
    return crossings;
  }

  add(p: Placement): void {
    const word = this.letters[p.w] as string;
    const idx = this.placements.length;
    this.placements.push(p);
    for (let i = 0; i < word.length; i++) {
      const r = p.r + (p.dir === 1 ? i : 0);
      const c = p.c + (p.dir === 0 ? i : 0);
      const id = cellId(r, c);
      const cell = this.cells.get(id);
      if (cell) {
        if (p.dir === 0) cell.across = idx;
        else cell.down = idx;
      } else {
        this.cells.set(id, {
          ch: word[i] as string,
          across: p.dir === 0 ? idx : -1,
          down: p.dir === 1 ? idx : -1,
        });
      }
    }
    this.recomputeBounds();
  }

  remove(): void {
    const p = this.placements.pop();
    if (!p) return;
    const word = this.letters[p.w] as string;
    for (let i = 0; i < word.length; i++) {
      const r = p.r + (p.dir === 1 ? i : 0);
      const c = p.c + (p.dir === 0 ? i : 0);
      const id = cellId(r, c);
      const cell = this.cells.get(id);
      if (!cell) continue;
      if (p.dir === 0) cell.across = -1;
      else cell.down = -1;
      if (cell.across === -1 && cell.down === -1) this.cells.delete(id);
    }
    this.recomputeBounds();
  }

  private recomputeBounds(): void {
    if (this.placements.length === 0) {
      this.minR = 0;
      this.maxR = -1;
      this.minC = 0;
      this.maxC = -1;
      return;
    }
    let minR = Infinity;
    let maxR = -Infinity;
    let minC = Infinity;
    let maxC = -Infinity;
    for (const p of this.placements) {
      const len = (this.letters[p.w] as string).length;
      minR = Math.min(minR, p.r);
      minC = Math.min(minC, p.c);
      maxR = Math.max(maxR, p.r + (p.dir === 1 ? len - 1 : 0));
      maxC = Math.max(maxC, p.c + (p.dir === 0 ? len - 1 : 0));
    }
    this.minR = minR;
    this.maxR = maxR;
    this.minC = minC;
    this.maxC = maxC;
  }

  area(): number {
    return (this.maxR - this.minR + 1) * (this.maxC - this.minC + 1);
  }

  /** Chave canônica (normalizada no canto, ordenada pelo índice da palavra): identidade do estado e desempate estável. */
  key(): string {
    return [...this.placements]
      .sort((a, b) => a.w - b.w)
      .map(
        (p) =>
          `${String(p.w).padStart(2, "0")}${p.dir}${String(p.r - this.minR).padStart(2, "0")}${String(p.c - this.minC).padStart(2, "0")}`,
      )
      .join("");
  }
}

/** Numeração em ordem de leitura (linha, coluna); across e down que começam na mesma célula têm o mesmo número. */
function numberEntries(
  items: ReadonlyArray<{
    word_key: string;
    direction: Direction;
    start_row: number;
    start_col: number;
  }>,
): CrosswordEntry[] {
  const starts = [...new Set(items.map((e) => e.start_row * 100 + e.start_col))].sort(
    (a, b) => a - b,
  );
  const numberOf = new Map(starts.map((s, i) => [s, i + 1]));
  return items
    .map((e) => ({ ...e, number: numberOf.get(e.start_row * 100 + e.start_col) as number }))
    .sort(
      (a, b) =>
        a.number - b.number ||
        (a.direction === b.direction ? 0 : a.direction === "across" ? -1 : 1),
    )
    .map((e) => ({
      word_key: e.word_key,
      number: e.number,
      direction: e.direction,
      start_row: e.start_row,
      start_col: e.start_col,
    }));
}

/**
 * Gera o layout da etapa. `words` = palavras da etapa na ordem do pacote; só as candidatas (LETRAS, 3..7) entram.
 * Devolve null quando não há layout com >= 5 palavras.
 */
export function generateCrossword(words: ReadonlyArray<CrosswordInput>): CrosswordLayout | null {
  const seenKeys = new Set<string>();
  const candidates = words.filter((w) => {
    if (!isGridWord(w.en) || seenKeys.has(w.key)) return false; // key repetida (V06) entra uma vez só
    seenKeys.add(w.key);
    return true;
  });
  if (candidates.length < MIN_WORDS) return null;
  const letters = candidates.map((w) => w.en.toUpperCase());
  const grid = new Grid(letters);
  const used = new Array<boolean>(candidates.length).fill(false);
  const visited = new Set<string>();
  let best: {
    count: number;
    area: number;
    key: string;
    placements: Placement[];
    minR: number;
    minC: number;
  } | null = null;
  let budget = STATE_BUDGET;

  const consider = (): void => {
    const count = grid.placements.length;
    if (count < MIN_WORDS) return;
    const area = grid.area();
    const key = grid.key();
    if (
      best === null ||
      count > best.count ||
      (count === best.count && (area < best.area || (area === best.area && key < best.key)))
    ) {
      best = {
        count,
        area,
        key,
        placements: grid.placements.map((p) => ({ ...p })),
        minR: grid.minR,
        minC: grid.minC,
      };
    }
  };

  const search = (): void => {
    if (--budget < 0) {
      throw new Error(`gerador de cruzadas: teto de ${STATE_BUDGET} estados atingido`);
    }
    consider();
    const count = grid.placements.length;
    if (count >= MAX_WORDS) return;
    const remaining = used.filter((u) => !u).length;
    if (best !== null) {
      if (count + remaining < best.count) return;
      // área nunca diminui ao acrescentar palavras: com o teto já atingido, estado maior que o melhor não melhora nada
      if (best.count === MAX_WORDS && grid.area() > best.area) return;
    }
    // candidatos: cada palavra não usada, em cada cruzamento possível com uma palavra já colocada
    const tried = new Set<string>();
    for (let w = 0; w < letters.length; w++) {
      if (used[w]) continue;
      const word = letters[w] as string;
      for (const placed of [...grid.placements]) {
        const placedWord = letters[placed.w] as string;
        const dir: 0 | 1 = placed.dir === 0 ? 1 : 0;
        for (let i = 0; i < placedWord.length; i++) {
          const r = placed.r + (placed.dir === 1 ? i : 0);
          const c = placed.c + (placed.dir === 0 ? i : 0);
          for (let j = 0; j < word.length; j++) {
            if (word[j] !== placedWord[i]) continue;
            const p: Placement = { w, dir, r: r - (dir === 1 ? j : 0), c: c - (dir === 0 ? j : 0) };
            const id = `${p.w},${p.dir},${p.r},${p.c}`;
            if (tried.has(id)) continue;
            tried.add(id);
            if (grid.check(p) < 1) continue;
            grid.add(p);
            used[w] = true;
            const stateKey = grid.key();
            if (!visited.has(stateKey)) {
              visited.add(stateKey);
              search();
            }
            used[w] = false;
            grid.remove();
          }
        }
      }
    }
  };

  for (let w = 0; w < letters.length; w++) {
    grid.add({ w, dir: 0, r: 0, c: 0 });
    used[w] = true;
    const stateKey = grid.key();
    if (!visited.has(stateKey)) {
      visited.add(stateKey);
      search();
    }
    used[w] = false;
    grid.remove();
  }

  const found = best as { placements: Placement[]; minR: number; minC: number } | null;
  if (found === null) return null;
  const items = found.placements.map((p) => ({
    word_key: (candidates[p.w] as CrosswordInput).key,
    direction: (p.dir === 0 ? "across" : "down") as Direction,
    start_row: p.r - found.minR,
    start_col: p.c - found.minC,
  }));
  const entries = numberEntries(items);
  let rows = 0;
  let cols = 0;
  for (const p of found.placements) {
    const len = (letters[p.w] as string).length;
    rows = Math.max(rows, p.r - found.minR + (p.dir === 1 ? len : 1));
    cols = Math.max(cols, p.c - found.minC + (p.dir === 0 ? len : 1));
  }
  return { rows, cols, entries };
}

/**
 * Valida um layout (gerado aqui ou lido do banco) contra as regras de cruzada de verdade. Devolve a lista de problemas (vazia = válido).
 * `words` = palavras da etapa (key → en).
 */
export function validateLayout(
  layout: CrosswordLayout,
  words: ReadonlyArray<CrosswordInput>,
): string[] {
  const problems: string[] = [];
  const enByKey = new Map(words.map((w) => [w.key, w.en]));
  const n = layout.entries.length;
  if (n < MIN_WORDS || n > MAX_WORDS)
    problems.push(`${n} palavras (esperado ${MIN_WORDS}..${MAX_WORDS})`);
  if (new Set(layout.entries.map((e) => e.word_key)).size !== n)
    problems.push("palavra repetida no layout");

  const grid = new Map<number, { ch: string; across: number; down: number }>();
  let maxRow = -1;
  let maxCol = -1;
  let minRow = Infinity;
  let minCol = Infinity;
  const lens: number[] = [];
  layout.entries.forEach((e, idx) => {
    const en = enByKey.get(e.word_key);
    if (en === undefined) {
      problems.push(`${e.word_key}: palavra fora da etapa`);
      lens.push(0);
      return;
    }
    if (!isGridWord(en)) problems.push(`${e.word_key}: "${en}" não é LETRAS com 3..7 letras`);
    if (e.direction !== "across" && e.direction !== "down")
      problems.push(`${e.word_key}: direção inválida`);
    if (!Number.isInteger(e.number) || e.number < 1 || e.number > 30)
      problems.push(`${e.word_key}: número fora de 1..30`);
    const letters = en.toUpperCase();
    lens.push(letters.length);
    const dr = e.direction === "down" ? 1 : 0;
    const dc = e.direction === "across" ? 1 : 0;
    const endR = e.start_row + dr * (letters.length - 1);
    const endC = e.start_col + dc * (letters.length - 1);
    if (e.start_row < 0 || e.start_col < 0 || endR >= GRID_SIZE || endC >= GRID_SIZE) {
      problems.push(`${e.word_key}: fora da grade ${GRID_SIZE} x ${GRID_SIZE}`);
    }
    minRow = Math.min(minRow, e.start_row);
    minCol = Math.min(minCol, e.start_col);
    maxRow = Math.max(maxRow, endR);
    maxCol = Math.max(maxCol, endC);
    for (let i = 0; i < letters.length; i++) {
      const id = (e.start_row + dr * i) * 100 + (e.start_col + dc * i);
      const cell = grid.get(id) ?? { ch: letters[i] as string, across: -1, down: -1 };
      if (cell.ch !== letters[i])
        problems.push(`${e.word_key}: letra diferente no cruzamento (${cell.ch} x ${letters[i]})`);
      if (dc === 1) {
        if (cell.across !== -1) problems.push(`${e.word_key}: sobrepõe outra palavra horizontal`);
        cell.across = idx;
      } else {
        if (cell.down !== -1) problems.push(`${e.word_key}: sobrepõe outra palavra vertical`);
        cell.down = idx;
      }
      grid.set(id, cell);
    }
  });
  if (problems.length > 0) return problems;

  if (minRow !== 0 || minCol !== 0) problems.push("layout não normalizado no canto (0,0)");
  if (layout.rows !== maxRow + 1 || layout.cols !== maxCol + 1) {
    problems.push(
      `rows/cols ${layout.rows}x${layout.cols} != ocupação ${maxRow + 1}x${maxCol + 1}`,
    );
  }

  // cada sequência de >= 2 letras (horizontal e vertical) é exatamente uma palavra do layout
  const filled = (r: number, c: number): boolean => grid.has(r * 100 + c);
  for (const [dir, dr, dc] of [
    ["across", 0, 1],
    ["down", 1, 0],
  ] as const) {
    for (const [id, cell] of grid) {
      const r = Math.floor(id / 100);
      const c = id % 100;
      if (filled(r - dr, c - dc)) continue; // não é início de sequência
      let len = 0;
      while (filled(r + dr * len, c + dc * len)) len++;
      const owner = dir === "across" ? cell.across : cell.down;
      if (len >= 2) {
        const e = owner === -1 ? undefined : layout.entries[owner];
        if (!e || e.start_row !== r || e.start_col !== c || lens[owner] !== len) {
          problems.push(
            `sequência ${dir} em (${r},${c}) com ${len} letras não é uma palavra do layout`,
          );
        }
      }
    }
  }

  // toda palavra cruza outra; o layout é conexo
  const neighbors = layout.entries.map(() => new Set<number>());
  for (const cell of grid.values()) {
    if (cell.across !== -1 && cell.down !== -1) {
      neighbors[cell.across]?.add(cell.down);
      neighbors[cell.down]?.add(cell.across);
    }
  }
  neighbors.forEach((s, i) => {
    if (s.size === 0) problems.push(`${layout.entries[i]?.word_key}: não cruza nenhuma palavra`);
  });
  if (n > 0) {
    const seen = new Set<number>([0]);
    const stack = [0];
    while (stack.length > 0) {
      const i = stack.pop() as number;
      for (const j of neighbors[i] ?? []) {
        if (!seen.has(j)) {
          seen.add(j);
          stack.push(j);
        }
      }
    }
    if (seen.size !== n) problems.push("layout desconexo");
  }

  // numeração em ordem de leitura
  const expected = numberEntries(layout.entries);
  const numberByEntry = new Map(expected.map((e) => [`${e.word_key}|${e.direction}`, e.number]));
  for (const e of layout.entries) {
    const want = numberByEntry.get(`${e.word_key}|${e.direction}`);
    if (want !== e.number)
      problems.push(`${e.word_key}: número ${e.number}, esperado ${want} (ordem de leitura)`);
  }
  return problems;
}

/** Grade em texto (linhas de letras e '.') para relatórios e testes. */
export function renderLayout(
  layout: CrosswordLayout,
  words: ReadonlyArray<CrosswordInput>,
): string[] {
  const enByKey = new Map(words.map((w) => [w.key, w.en.toUpperCase()]));
  const rows = Array.from({ length: layout.rows }, () => new Array<string>(layout.cols).fill("."));
  for (const e of layout.entries) {
    const letters = enByKey.get(e.word_key) ?? "";
    for (let i = 0; i < letters.length; i++) {
      const r = e.start_row + (e.direction === "down" ? i : 0);
      const c = e.start_col + (e.direction === "across" ? i : 0);
      const row = rows[r];
      if (row && c < row.length) row[c] = letters[i] as string;
    }
  }
  return rows.map((r) => r.join(""));
}

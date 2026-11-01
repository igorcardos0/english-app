// src/games/word-search/logic.ts — Caça-palavras (docs/design/ux/jogos/word-search.md). Puro e determinístico.
import { createRng, randomInt, type Rng, sample, seedFromString } from "@/games/engine/random";
import type { GameContent, GameItem, GameRound } from "@/games/engine/types";

export const WS_SIZE = 7;
export const WS_TARGET = 6;
export const WS_MIN_APT = 4;
/** Tentativas de encaixe por quantidade de palavras antes de tirar uma palavra. */
export const WS_ATTEMPTS = 3;
export const WS_MAX_HINTS = 3;
/** Seleção em linha reta com menos letras que isto é ignorada (toque acidental, sem custo). */
export const WS_MIN_SELECTION = 3;

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/**
 * Termos que o preenchimento aleatório nunca pode formar (em nenhuma direção, nem de trás para frente).
 * Recorte de public.profanity_terms (2026-11-01) com 3–7 letras A–Z — o mesmo filtro de chat/nomes.
 */
export const WS_BLOCKED_TERMS: readonly string[] = [
  "ASSHOLE",
  "BABACA",
  "BASTARD",
  "BICHA",
  "BITCH",
  "BITCHES",
  "BOCETA",
  "BUCETA",
  "CACETE",
  "CARALHO",
  "CORNO",
  "CUNT",
  "CUZAO",
  "CUZINHO",
  "DUMBASS",
  "ESCROTA",
  "ESCROTO",
  "FAGGOT",
  "FDP",
  "FODA",
  "FODASE",
  "FODER",
  "FODIDO",
  "FUCK",
  "FUCKED",
  "FUCKER",
  "FUCKING",
  "JACKASS",
  "KRL",
  "MERDA",
  "NIGGA",
  "NIGGER",
  "OTARIA",
  "OTARIO",
  "PIROCA",
  "PORRA",
  "PQP",
  "PUNHETA",
  "PUTA",
  "PUTARIA",
  "PUTO",
  "RETARD",
  "SHIT",
  "SHITTY",
  "SLUT",
  "TNC",
  "TWAT",
  "VIADO",
  "VSF",
  "VTNC",
  "WANKER",
  "WHORE",
  "XOXOTA",
];

/** Aptidão igual ao servidor (stage_game_compat › word_search): só A–Z, 3–7 letras. */
export function isWordSearchWord(en: string): boolean {
  return /^[A-Za-z]{3,7}$/.test(en);
}

export type Cell = { row: number; col: number };
/** Direções de encaixe (spec: sem palavras de trás para frente). */
export type PlacementDirection = "across" | "down" | "diagonal";
const STEPS: Record<PlacementDirection, readonly [number, number]> = {
  across: [0, 1],
  down: [1, 0],
  diagonal: [1, 1],
};
const DIRECTIONS = Object.keys(STEPS) as PlacementDirection[];
/** Orientações de linha reta para leitura/seleção (inclui a outra diagonal). */
const LINE_STEPS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export type WordSearchWord = {
  itemId: string;
  wordId: string;
  en: string;
  pt: string;
  emoji: string | null;
  /** EN em maiúsculas. */
  answer: string;
  direction: PlacementDirection;
  /** Células da 1ª à última letra. */
  cells: readonly Cell[];
};

export type WordSearchData = {
  size: number;
  /** Linhas da grade (WS_SIZE letras maiúsculas cada). */
  grid: readonly string[];
  words: readonly WordSearchWord[];
};

export const cellKey = (cell: Cell): string => `${cell.row},${cell.col}`;
const cellsKey = (cells: readonly Cell[]): string => cells.map(cellKey).sort().join("|");

type Board = (string | null)[][];

type Placement = { answer: string; direction: PlacementDirection; cells: Cell[] };

function placementCells(row: number, col: number, dir: PlacementDirection, length: number): Cell[] {
  const [dr, dc] = STEPS[dir];
  return Array.from({ length }, (_, i) => ({ row: row + dr * i, col: col + dc * i }));
}

function placeAll(
  answers: readonly string[],
  rng: Rng,
): { board: Board; placements: Placement[] } | null {
  const board: Board = Array.from({ length: WS_SIZE }, () =>
    Array<string | null>(WS_SIZE).fill(null),
  );
  // Mais longas primeiro (mais restritas); empate mantém a ordem sorteada.
  const order = answers.map((answer, index) => ({ answer, index }));
  order.sort((a, b) => b.answer.length - a.answer.length || a.index - b.index);
  const placements: Placement[] = new Array(answers.length);
  for (const { answer, index } of order) {
    const candidates: Placement[] = [];
    for (const direction of DIRECTIONS) {
      const [dr, dc] = STEPS[direction];
      const maxRow = WS_SIZE - 1 - dr * (answer.length - 1);
      const maxCol = WS_SIZE - 1 - dc * (answer.length - 1);
      for (let row = 0; row <= maxRow; row += 1) {
        for (let col = 0; col <= maxCol; col += 1) {
          const cells = placementCells(row, col, direction, answer.length);
          if (
            cells.every((c, i) => {
              const current = board[c.row]?.[c.col];
              return current === null || current === answer[i];
            })
          ) {
            candidates.push({ answer, direction, cells });
          }
        }
      }
    }
    if (candidates.length === 0) return null;
    const chosen = candidates[randomInt(rng, candidates.length)] as Placement;
    chosen.cells.forEach((c, i) => {
      (board[c.row] as (string | null)[])[c.col] = answer[i] as string;
    });
    placements[index] = chosen;
  }
  return { board, placements };
}

/** Todas as ocorrências de `term` na grade (4 orientações, nos dois sentidos). */
function occurrences(grid: readonly string[], term: string): Cell[][] {
  const found: Cell[][] = [];
  const reversed = term.split("").reverse().join("");
  const variants = reversed === term ? [term] : [term, reversed];
  for (const [dr, dc] of LINE_STEPS) {
    for (let row = 0; row < WS_SIZE; row += 1) {
      for (let col = 0; col < WS_SIZE; col += 1) {
        const endRow = row + dr * (term.length - 1);
        const endCol = col + dc * (term.length - 1);
        if (endRow < 0 || endRow >= WS_SIZE || endCol < 0 || endCol >= WS_SIZE) continue;
        for (const variant of variants) {
          let ok = true;
          for (let i = 0; i < variant.length && ok; i += 1) {
            ok = grid[row + dr * i]?.[col + dc * i] === variant[i];
          }
          if (ok) {
            found.push(
              Array.from({ length: term.length }, (_, i) => ({
                row: row + dr * i,
                col: col + dc * i,
              })),
            );
          }
        }
      }
    }
  }
  return found;
}

/**
 * Preenche as casas vazias e valida: cada palavra da lista aparece só onde foi encaixada e nenhum termo bloqueado
 * aparece. Ocorrência indevida que use letra de preenchimento → sorteia de novo essas letras.
 */
function fillAndValidate(
  board: Board,
  placements: readonly Placement[],
  rng: Rng,
): string[] | null {
  const filler = new Set<string>();
  const letters: string[][] = board.map((row, r) =>
    row.map((value, c) => {
      if (value !== null) return value;
      filler.add(`${r},${c}`);
      return LETTERS[randomInt(rng, LETTERS.length)] as string;
    }),
  );
  const placedKeys = new Map(placements.map((p) => [p.answer, cellsKey(p.cells)]));
  for (let pass = 0; pass < 40; pass += 1) {
    const grid = letters.map((row) => row.join(""));
    const offending: Cell[][] = [];
    for (const placement of placements) {
      for (const occ of occurrences(grid, placement.answer)) {
        if (cellsKey(occ) !== placedKeys.get(placement.answer)) offending.push(occ);
      }
    }
    for (const term of WS_BLOCKED_TERMS) offending.push(...occurrences(grid, term));
    if (offending.length === 0) return grid;
    let rerolled = false;
    for (const occ of offending) {
      const free = occ.filter((c) => filler.has(cellKey(c)));
      if (free.length === 0) return null; // formado só por letras das palavras: este encaixe não serve
      for (const c of free) {
        (letters[c.row] as string[])[c.col] = LETTERS[randomInt(rng, LETTERS.length)] as string;
        rerolled = true;
      }
    }
    if (!rerolled) return null;
  }
  return null;
}

/** Gera a grade para estas respostas; null se não encaixar com esta semente. */
export function generateGrid(
  answers: readonly string[],
  seed: number,
): { grid: string[]; placements: Placement[] } | null {
  const rng = createRng(seed);
  const placed = placeAll(answers, rng);
  if (!placed) return null;
  const grid = fillAndValidate(placed.board, placed.placements, rng);
  return grid ? { grid, placements: placed.placements } : null;
}

export function buildWordSearchRound(
  content: GameContent,
  seed: number,
): GameRound<WordSearchData> | null {
  const seen = new Set<string>();
  const apt = content.words.filter((word) => {
    if (!isWordSearchWord(word.en)) return false;
    const key = word.en.toUpperCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const minimum = Math.max(WS_MIN_APT, content.minItems);
  // Uma palavra não pode ficar contida em outra, nem ao contrário (ex.: "cat" em "catch"): a menor apareceria
  // "dentro" da maior. Na ordem sorteada, fica a primeira de cada conflito.
  const pool: typeof apt = [];
  for (const word of sample(createRng(seed), apt, apt.length)) {
    const answer = word.en.toUpperCase();
    const reversed = answer.split("").reverse().join("");
    const conflict = pool.some((other) => {
      const o = other.en.toUpperCase();
      return (
        o.includes(answer) || o.includes(reversed) || answer.includes(o) || reversed.includes(o)
      );
    });
    if (!conflict) pool.push(word);
  }
  const start = Math.min(WS_TARGET, pool.length, content.maxItems);
  if (start < minimum) return null;

  for (let count = start; count >= minimum; count -= 1) {
    const chosen = pool.slice(0, count);
    const answers = chosen.map((w) => w.en.toUpperCase());
    for (let attempt = 0; attempt < WS_ATTEMPTS; attempt += 1) {
      const generated = generateGrid(answers, seedFromString(`${seed >>> 0}:${count}:${attempt}`));
      if (!generated) continue;
      const words: WordSearchWord[] = chosen.map((word, i) => {
        const placement = generated.placements[i] as Placement;
        return {
          itemId: word.id,
          wordId: word.id,
          en: word.en,
          pt: word.pt,
          emoji: word.emoji,
          answer: placement.answer,
          direction: placement.direction,
          cells: placement.cells,
        };
      });
      const items: GameItem[] = words.map((word) => ({
        id: word.itemId,
        wordId: word.wordId,
        sentenceId: null,
        en: word.en,
        pt: word.pt,
      }));
      return { items, data: { size: WS_SIZE, grid: generated.grid, words } };
    }
  }
  return null;
}

/** Células da linha reta de `a` a `b` (inclusive; horizontal, vertical ou diagonal). null = não é linha reta. */
export function lineBetween(a: Cell, b: Cell): Cell[] | null {
  const dr = b.row - a.row;
  const dc = b.col - a.col;
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  const sr = Math.sign(dr);
  const sc = Math.sign(dc);
  return Array.from({ length: steps + 1 }, (_, i) => ({
    row: a.row + sr * i,
    col: a.col + sc * i,
  }));
}

export type SelectionResult =
  | { kind: "not-straight" }
  | { kind: "too-short"; cells: Cell[] }
  | { kind: "already-found"; index: number; cells: Cell[] }
  | { kind: "found"; index: number; cells: Cell[] }
  | { kind: "invalid"; cells: Cell[] };

/** Avalia a seleção início→fim (qualquer sentido conta igual). */
export function evaluateSelection(
  data: WordSearchData,
  found: readonly boolean[],
  start: Cell,
  end: Cell,
): SelectionResult {
  const cells = lineBetween(start, end);
  if (!cells) return { kind: "not-straight" };
  if (cells.length < WS_MIN_SELECTION) return { kind: "too-short", cells };
  const key = cellsKey(cells);
  const index = data.words.findIndex((word) => cellsKey(word.cells) === key);
  if (index === -1) return { kind: "invalid", cells };
  return found[index] ? { kind: "already-found", index, cells } : { kind: "found", index, cells };
}

/** Próxima palavra para a dica: a 1ª não encontrada e ainda sem dica. */
export function nextHintIndex(
  data: WordSearchData,
  found: readonly boolean[],
  hinted: readonly boolean[],
): number | null {
  const index = data.words.findIndex((_, i) => !found[i] && !hinted[i]);
  return index === -1 ? null : index;
}

export function letterAt(data: WordSearchData, cell: Cell): string {
  return data.grid[cell.row]?.[cell.col] ?? "";
}

// Ligar pares — lógica PURA (docs/design/ux/jogos/match-pairs.md; contrato O2-FE-02 §3.1).
import { createRng, sample, shuffle } from "@/games/engine/random";
import type { GameContent, GameItem, GameRound, GameWord } from "@/games/engine/types";

/** Palavras por partida no design (2 rodadas de 5). */
export const MATCH_PAIRS_ITEMS = 10;
export const MATCH_PAIRS_ROUND_SIZE = 5;
/** Aptidão igual ao servidor (stage_game_compat): EN e PT ≤ 16 caracteres e traduções distintas. */
export const MATCH_PAIRS_MAX_CHARS = 16;

export type MatchRound = {
  /** coluna Inglês (ids de item, na ordem exibida) */
  left: readonly string[];
  /** coluna Português (mesmos ids, em outra ordem) */
  right: readonly string[];
};

export type MatchPairsData = { rounds: readonly MatchRound[] };

export function isMatchEligible(word: Pick<GameWord, "en" | "pt">): boolean {
  return word.en.length <= MATCH_PAIRS_MAX_CHARS && word.pt.length <= MATCH_PAIRS_MAX_CHARS;
}

/** Palavras aptas com EN e PT distintos (sem par ambíguo). */
export function matchCandidates(words: readonly GameWord[]): GameWord[] {
  const en = new Set<string>();
  const pt = new Set<string>();
  const out: GameWord[] = [];
  for (const w of words) {
    if (!isMatchEligible(w)) continue;
    const ke = w.en.trim().toLowerCase();
    const kp = w.pt.trim().toLowerCase();
    if (en.has(ke) || pt.has(kp)) continue;
    en.add(ke);
    pt.add(kp);
    out.push(w);
  }
  return out;
}

/**
 * Tamanhos das rodadas: até 6 itens numa rodada só; acima, 2 rodadas o mais iguais possível (10 → 5 + 5,
 * 9 → 5 + 4, 8 → 4 + 4, 7 → 4 + 3). Determinístico pelo total, para o HUD calcular "Rodada r · k/n".
 */
export function roundSizes(total: number): number[] {
  if (total <= 0) return [];
  if (total <= 6) return [total];
  return [Math.ceil(total / 2), Math.floor(total / 2)];
}

/** Quantos itens: 10, limitado por maxItems e pelas palavras aptas; null se abaixo de minItems. */
export function matchItemCount(content: GameContent, candidates: number): number | null {
  const count = Math.min(MATCH_PAIRS_ITEMS, content.maxItems, candidates);
  return count >= Math.max(1, content.minItems) ? count : null;
}

/** Embaralha a coluna PT garantindo ordem diferente da EN (com 2+ itens). */
function rightOrder(rng: () => number, left: readonly string[]): string[] {
  const right = shuffle(rng, left);
  if (left.length > 1 && right.every((id, i) => id === left[i])) {
    right.push(right.shift() as string);
  }
  return right;
}

export function buildMatchPairsRound(
  content: GameContent,
  seed: number,
): GameRound<MatchPairsData> | null {
  const candidates = matchCandidates(content.words);
  const count = matchItemCount(content, candidates.length);
  if (count === null) return null;
  const rng = createRng(seed);
  const chosen = sample(rng, candidates, count);
  const items: GameItem[] = chosen.map((w, i) => ({
    id: `pair-${i + 1}`,
    wordId: w.id,
    sentenceId: null,
    en: w.en,
    pt: w.pt,
  }));
  const rounds: MatchRound[] = [];
  let offset = 0;
  for (const size of roundSizes(items.length)) {
    const left = items.slice(offset, offset + size).map((i) => i.id);
    offset += size;
    rounds.push({ left, right: rightOrder(rng, left) });
  }
  return { items, data: { rounds } };
}

/** "Rodada r · k/n" a partir do total de itens resolvidos. */
export function matchProgress(
  done: number,
  total: number,
): { round: number; inRound: number; size: number } {
  const sizes = roundSizes(total);
  let before = 0;
  for (let r = 0; r < sizes.length; r += 1) {
    const size = sizes[r] ?? 0;
    if (done < before + size || r === sizes.length - 1) {
      return { round: r + 1, inRound: Math.min(size, done - before), size };
    }
    before += size;
  }
  return { round: 1, inRound: 0, size: 0 };
}

export function matchProgressLabel(done: number, total: number): string {
  const p = matchProgress(done, total);
  return `Rodada ${p.round} · ${p.inRound}/${p.size}`;
}

// ---------------------------------------------------------------------------------------------
// Jogadas
// ---------------------------------------------------------------------------------------------

export type Side = "en" | "pt";

export type MatchPairsState = {
  roundIndex: number;
  selected: { side: Side; itemId: string } | null;
  /** itemId → nº do par (1..n) na rodada atual */
  locked: Readonly<Record<string, number>>;
  /** par errado mostrado por duration.slow */
  wrong: { en: string; pt: string } | null;
};

export type MatchPairsEvent =
  | { type: "ignored" }
  | { type: "selected"; side: Side; itemId: string }
  | { type: "deselected" }
  | { type: "match"; itemId: string; pairNumber: number; remaining: number; roundDone: boolean }
  /** erro atribuído ao par do PRIMEIRO item selecionado */
  | { type: "mismatch"; firstItemId: string; en: string; pt: string };

export function createMatchPairsState(): MatchPairsState {
  return { roundIndex: 0, selected: null, locked: {}, wrong: null };
}

export function select(
  state: MatchPairsState,
  data: MatchPairsData,
  side: Side,
  itemId: string,
): { state: MatchPairsState; event: MatchPairsEvent } {
  const round = data.rounds[state.roundIndex];
  const column = side === "en" ? round?.left : round?.right;
  if (!round || !column?.includes(itemId) || itemId in state.locked) {
    return { state, event: { type: "ignored" } };
  }
  const base = state.wrong ? { ...state, wrong: null } : state;
  const sel = base.selected;
  if (!sel || sel.side === side) {
    if (sel && sel.itemId === itemId) {
      return { state: { ...base, selected: null }, event: { type: "deselected" } };
    }
    return {
      state: { ...base, selected: { side, itemId } },
      event: { type: "selected", side, itemId },
    };
  }
  if (sel.itemId === itemId) {
    const pairNumber = Object.keys(base.locked).length + 1;
    const locked = { ...base.locked, [itemId]: pairNumber };
    const remaining = round.left.length - Object.keys(locked).length;
    return {
      state: { ...base, selected: null, locked },
      event: { type: "match", itemId, pairNumber, remaining, roundDone: remaining === 0 },
    };
  }
  const en = side === "en" ? itemId : sel.itemId;
  const pt = side === "pt" ? itemId : sel.itemId;
  return {
    state: { ...base, selected: null, wrong: { en, pt } },
    event: { type: "mismatch", firstItemId: sel.itemId, en, pt },
  };
}

export function clearSelection(state: MatchPairsState): MatchPairsState {
  return state.selected || state.wrong ? { ...state, selected: null, wrong: null } : state;
}

export function clearWrong(state: MatchPairsState): MatchPairsState {
  return state.wrong ? { ...state, wrong: null } : state;
}

/** Próxima rodada (ou a mesma, se já for a última). */
export function nextRound(state: MatchPairsState, data: MatchPairsData): MatchPairsState {
  if (state.roundIndex + 1 >= data.rounds.length) return state;
  return { roundIndex: state.roundIndex + 1, selected: null, locked: {}, wrong: null };
}

export type TileView = "front" | "selected" | "correct" | "wrong";

export function tileView(state: MatchPairsState, side: Side, itemId: string): TileView {
  if (itemId in state.locked) return "correct";
  if (state.wrong && state.wrong[side] === itemId) return "wrong";
  if (state.selected && state.selected.side === side && state.selected.itemId === itemId) {
    return "selected";
  }
  return "front";
}

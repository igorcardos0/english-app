// Jogo da memória — lógica PURA (docs/design/ux/jogos/memory.md; contrato O2-FE-02 §3.1).
import { createRng, sample, shuffle } from "@/games/engine/random";
import type { GameContent, GameItem, GameRound, GameWord } from "@/games/engine/types";

/** Pares por partida no design (6 pares = 12 cartas). */
export const MEMORY_PAIRS = 6;
/** Aptidão igual ao servidor (stage_game_compat): EN e PT ≤ 12 caracteres. */
export const MEMORY_MAX_CHARS = 12;
/**
 * Largura útil mínima (px) para a grade de 4 colunas; abaixo, 3 colunas × 4 linhas (memory.md › Medidas).
 * 328 = largura útil de uma tela de 360 (360 − 2 × space.gutter), onde a spec mede a grade 4 × 3 de cartas 76 × 114.
 */
export const MEMORY_FOUR_COLUMNS_MIN_WIDTH = 328;

export type MemoryCard = {
  /** índice estável da carta na mesa */
  index: number;
  /** id do item (par) da partida */
  pairId: string;
  side: "en" | "pt";
  text: string;
  emoji: string | null;
};

export type MemoryData = { cards: readonly MemoryCard[] };

export function isMemoryEligible(word: Pick<GameWord, "en" | "pt">): boolean {
  return word.en.length <= MEMORY_MAX_CHARS && word.pt.length <= MEMORY_MAX_CHARS;
}

/** Palavras aptas sem EN ou PT repetidos (duas cartas iguais tornariam o par ambíguo). */
export function memoryCandidates(words: readonly GameWord[]): GameWord[] {
  const en = new Set<string>();
  const pt = new Set<string>();
  const out: GameWord[] = [];
  for (const w of words) {
    if (!isMemoryEligible(w)) continue;
    const ke = w.en.trim().toLowerCase();
    const kp = w.pt.trim().toLowerCase();
    if (en.has(ke) || pt.has(kp)) continue;
    en.add(ke);
    pt.add(kp);
    out.push(w);
  }
  return out;
}

/** Quantos pares cabem: 6, limitado por maxItems e pelas palavras aptas; null se abaixo de minItems. */
export function memoryPairCount(content: GameContent, candidates: number): number | null {
  const count = Math.min(MEMORY_PAIRS, content.maxItems, candidates);
  return count >= Math.max(1, content.minItems) ? count : null;
}

export function buildMemoryRound(content: GameContent, seed: number): GameRound<MemoryData> | null {
  const candidates = memoryCandidates(content.words);
  const count = memoryPairCount(content, candidates.length);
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
  const faces = chosen.flatMap((w, i) => [
    { pairId: `pair-${i + 1}`, side: "en" as const, text: w.en, emoji: w.emoji },
    { pairId: `pair-${i + 1}`, side: "pt" as const, text: w.pt, emoji: null },
  ]);
  const cards = shuffle(rng, faces).map((f, index) => ({ ...f, index }));
  return { items, data: { cards } };
}

export function memoryColumns(width: number): 3 | 4 {
  return width > 0 && width < MEMORY_FOUR_COLUMNS_MIN_WIDTH ? 3 : 4;
}

// ---------------------------------------------------------------------------------------------
// Jogadas
// ---------------------------------------------------------------------------------------------

export type MemoryState = {
  /** cartas abertas nesta jogada (0, 1 ou 2 índices) */
  open: readonly number[];
  /** pares encontrados */
  matched: Readonly<Record<string, true>>;
  /** cartas já reveladas alguma vez (o rótulo mantém o que mostraram) */
  seen: Readonly<Record<number, true>>;
  /** duas cartas sem par aguardando fechar (1 s ou próximo toque) */
  mismatch: { cards: readonly [number, number]; memoryError: boolean } | null;
};

export type MemoryEvent =
  | { type: "ignored" }
  | { type: "closed" }
  | { type: "flipped"; card: MemoryCard }
  | { type: "match"; pairId: string; cards: readonly [MemoryCard, MemoryCard] }
  | {
      type: "mismatch";
      /** erro de memória: o par da 1ª carta já tinha aparecido → custa vida (item = par da 1ª carta) */
      memoryError: boolean;
      pairId: string;
      cards: readonly [MemoryCard, MemoryCard];
    };

export function createMemoryState(): MemoryState {
  return { open: [], matched: {}, seen: {}, mismatch: null };
}

function partnerIndex(cards: readonly MemoryCard[], card: MemoryCard): number {
  return cards.find((c) => c.pairId === card.pairId && c.index !== card.index)?.index ?? -1;
}

/** Fecha as cartas abertas da jogada (sem par, ou ao pausar). */
export function closeOpen(state: MemoryState): MemoryState {
  if (state.open.length === 0 && !state.mismatch) return state;
  return { ...state, open: [], mismatch: null };
}

/**
 * Toque/Enter numa carta. Com duas cartas sem par ainda abertas, o toque primeiro as fecha e então vale para a carta
 * tocada (o aluno controla o ritmo). Cartas de pares achados e a carta já aberta são ignoradas.
 */
export function flipCard(
  state: MemoryState,
  cards: readonly MemoryCard[],
  index: number,
): { state: MemoryState; event: MemoryEvent } {
  const base = state.mismatch ? closeOpen(state) : state;
  const card = cards[index];
  if (!card || base.matched[card.pairId] || base.open.includes(index)) {
    return { state: base, event: base === state ? { type: "ignored" } : { type: "closed" } };
  }
  const seen = { ...base.seen, [index]: true as const };
  if (base.open.length === 0) {
    return { state: { ...base, open: [index], seen }, event: { type: "flipped", card } };
  }
  const firstIndex = base.open[0] ?? -1;
  const first = cards[firstIndex];
  if (!first) return { state: base, event: { type: "ignored" } };
  if (first.pairId === card.pairId) {
    return {
      state: { ...base, open: [], seen, matched: { ...base.matched, [card.pairId]: true } },
      event: { type: "match", pairId: card.pairId, cards: [first, card] },
    };
  }
  // Erro de memória: o par da 1ª carta já tinha sido revelado antes desta jogada.
  const memoryError = base.seen[partnerIndex(cards, first)] === true;
  return {
    state: {
      ...base,
      open: [firstIndex, index],
      seen,
      mismatch: { cards: [firstIndex, index], memoryError },
    },
    event: { type: "mismatch", memoryError, pairId: first.pairId, cards: [first, card] },
  };
}

export function matchedCount(state: MemoryState): number {
  return Object.keys(state.matched).length;
}

export type CardView = "back" | "front" | "selected" | "wrong" | "correct";

export function cardView(state: MemoryState, card: MemoryCard): CardView {
  if (state.matched[card.pairId]) return "correct";
  if (state.mismatch && state.mismatch.cards.includes(card.index)) {
    return state.mismatch.memoryError ? "wrong" : "selected";
  }
  return state.open.includes(card.index) ? "front" : "back";
}

/** Rótulo acessível da carta (memory.md › Acessibilidade). */
export function cardLabel(state: MemoryState, card: MemoryCard): string {
  const n = card.index + 1;
  const view = cardView(state, card);
  if (view === "correct") return `Carta ${n}, ${card.text}, par encontrado`;
  if (view === "back") {
    return state.seen[card.index] ? `Carta ${n}, fechada, era ${card.text}` : `Carta ${n}, fechada`;
  }
  return `Carta ${n}, ${card.text}`;
}

export function memoryProgressLabel(done: number, total: number): string {
  return `${done}/${total} pares`;
}

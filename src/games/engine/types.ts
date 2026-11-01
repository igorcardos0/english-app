// src/games/engine/types.ts — CONTRATO motor × jogos (docs/techlead/tarefas/O2-FE-02-contrato-motor.md §3).
import type { ComponentType } from "react";

export const GAME_SLUGS = [
  "memory",
  "word-search",
  "hangman",
  "word-scramble",
  "match-pairs",
  "quick-quiz",
  "fill-blank",
  "picture-word",
  "crossword",
  "sentence-order",
  "true-false",
  "type-translation",
] as const;
export type GameSlug = (typeof GAME_SLUGS)[number];

export type GameMode = "stage" | "free" | "review";

/** Palavra publicada (get_stage_content.words ou due_reviews), em camelCase. */
export type GameWord = {
  id: string;
  key: string;
  en: string;
  pt: string;
  partOfSpeech: string;
  /** Nome do arquivo Twemoji (ex.: "1f34e"); null = sem imagem. */
  emoji: string | null;
  exampleEn: string;
  examplePt: string;
  distractorsEn: readonly string[];
  distractorsPt: readonly string[];
  crosswordClue: string;
};

/** Frase publicada da etapa (só sentence-order usa). */
export type GameSentence = { id: string; en: string; pt: string; targetWordId: string | null };

export type CrosswordEntry = {
  wordId: string;
  number: number;
  direction: "across" | "down";
  /** linha/coluna da 1ª letra, base 0 */
  row: number;
  col: number;
  length: number;
};
export type CrosswordLayout = { rows: number; cols: number; entries: readonly CrosswordEntry[] };

/** Material de uma partida. Na revisão: stageId null, sentences [], crossword null. */
export type GameContent = {
  mode: GameMode;
  stageId: string | null;
  words: readonly GameWord[];
  sentences: readonly GameSentence[];
  crossword: CrosswordLayout | null;
  /** Faixa de itens aceita pelo servidor para ESTE jogo neste modo (revisão: piso = review_min_items). */
  minItems: number;
  maxItems: number;
};

/** Um item da partida. Cada item avalia no máximo UMA palavra (vai no word_results). */
export type GameItem = {
  /** único na partida */
  id: string;
  /** palavra avaliada; null quando o item não tem palavra (frase sem target) */
  wordId: string | null;
  /** frase do item (sentence-order), para o "Reportar erro" */
  sentenceId: string | null;
  /** rótulos para "Palavras para reforçar", anúncios e report: palavra (ou frase) em inglês e em português */
  en: string;
  pt: string;
};

export type GameRound<D = unknown> = {
  /** items.length é o p_items enviado ao servidor */
  items: readonly GameItem[];
  /** estado inicial próprio do jogo (grade, opções, cartas…), serializável */
  data: D;
};

export type MascotCue = "correct" | "wrong" | "hint" | "info";

export type LottieName =
  | "correct-answer"
  | "glitch-error"
  | "card-flip"
  | "heart-break"
  | "bit-confetti"
  | "xp-coin-fly"
  | "level-up"
  | "streak-fire-loop";

export type FeedbackOptions = {
  /** Fala do Bit; sem ela o motor sorteia uma frase da situação (jogos/README.md › MascotBubble). */
  say?: string;
  /** Texto do aria-live; sem ele o motor monta o padrão ("Certo! dog, cachorro." / "Errado. A resposta certa é … Você tem 4 vidas."). */
  announce?: string;
  /** Resposta certa usada no anúncio padrão de erro (padrão: item.en). */
  answer?: string;
  /** Elemento sobre o qual o motor toca o Lottie de acerto/erro. */
  anchor?: HTMLElement | null;
};

/** API que o motor entrega ao tabuleiro. Objeto estável (mesma referência durante a partida). */
export type GameEngineApi = {
  /**
   * O item terminou. correct=false custa 1 vida, A NÃO SER que o item já tenha perdido vida por loseLife(itemId).
   * Resultado gravado do item = correct && (item nunca perdeu vida). Chamadas repetidas para o mesmo item são ignoradas.
   * Acerto: combo +1; erro: combo zera.
   */
  resolveItem(itemId: string, correct: boolean, feedback?: FeedbackOptions): void;
  /**
   * −1 vida sem terminar item (ex.: seleção inválida no caça-palavras, erro de memória, 1ª verificação errada nas cruzadas).
   * Com itemId, o item fica marcado como errado. Sempre zera o combo.
   */
  loseLife(itemId: string | null, feedback?: FeedbackOptions): void;
  /** Zera o combo sem custo (ex.: memória "não é par"). */
  breakCombo(): void;
  /** Região aria-live polite do jogo (o motor garante ≥ 1 s entre anúncios; o último vence). */
  announce(text: string): void;
  /** Fala do Bit na faixa do mascote (altura fixa, sem CLS). */
  say(cue: MascotCue, text: string): void;
  /** Lottie de feedback (no máx. 1 por vez; respeita movimento reduzido; nunca bloqueia toque). */
  effect(name: LottieName, anchor?: HTMLElement | null): void;
  /** Item visível agora: alvo do "Reportar erro no conteúdo" da pausa. */
  setCurrentItem(itemId: string | null): void;
  /** Pausa a partida e abre o Sheet de report para estes itens (padrão: o item atual). */
  openReport(itemIds?: readonly string[]): void;
  /** Cronômetro do HUD (só o Quiz usa): segundos restantes do item, ou null para esconder. */
  setTimer(secondsLeft: number | null): void;
  /** Contabiliza uma dica usada (só exibição; não muda XP). */
  hintUsed(): void;
};

export type GameBoardProps<D = unknown> = {
  round: GameRound<D>;
  api: GameEngineApi;
  /**
   * true durante intro, pausa, diálogos, report e depois do fim da partida: o tabuleiro ignora entrada,
   * para os próprios cronômetros e (memória) fecha cartas abertas da jogada.
   */
  inactive: boolean;
  /** vidas restantes (0..5) */
  lives: number;
  /** sistema (prefers-reduced-motion) ou "Reduzir animações" ligado */
  reducedMotion: boolean;
  mode: GameMode;
};

export type GameModule<D = unknown> = {
  slug: GameSlug;
  /** Regra em 1 frase para a Intro (microcopy "Intro:" do arquivo do jogo). */
  rule: string;
  /** Texto do progresso no HUD (padrão do motor: "{done}/{total}"). Ex.: memória "2/6 pares". */
  progressLabel?: (done: number, total: number) => string;
  /**
   * PURO e determinístico: mesma (content, seed) → mesma rodada. null = conteúdo insuficiente.
   * Garante: minItems ≤ items.length ≤ maxItems; items.length ≤ nº de palavras (ou frases, em sentence-order) do content;
   * ids de item únicos; wordId sempre de content.words (ou null).
   */
  buildRound(content: GameContent, seed: number): GameRound<D> | null;
  /** Componente cliente ("use client") que renderiza o tabuleiro + a própria barra de ações. */
  Board: ComponentType<GameBoardProps<D>>;
};

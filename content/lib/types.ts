// Tipos do pacote de conteúdo (contrato content/schema.json 1.x — ver docs/dados/conteudo.md §4/§5).
// Só tipos: o arquivo é apagado por inteiro no type stripping do Node.

export type Cefr = "A1" | "A2" | "B1" | "B2";

export interface Level {
  code: string;
  position: number;
  cefr: Cefr;
  title: string;
  description: string | null;
}

export interface Word {
  key: string;
  en: string;
  pt: string;
  part_of_speech: string;
  emoji: string | null;
  example_en: string;
  example_pt: string;
  distractors_en: string[];
  distractors_pt: string[];
  crossword_clue: string;
}

export interface Sentence {
  key: string;
  position: number;
  en: string;
  pt: string;
  target_word_key: string | null;
}

export interface Stage {
  key: string;
  position: number;
  title: string;
  words: Word[];
  sentences: Sentence[];
}

export interface LevelFile {
  schema_version: string;
  level: Level;
  stages: Stage[];
}

export type Mode = "final" | "draft";
export type Severity = "error" | "warning";

export interface Finding {
  rule: string;
  severity: Severity;
  file: string | null;
  pointer: string | null;
  key: string | null;
  message: string;
}

/** Linha de public.game_types lida do banco local (nunca de uma cópia). */
export interface GameTypeRow {
  code: string;
  sort_order: number;
  min_items: number;
  max_items: number;
  min_apt: number;
  active: boolean;
}

export interface CoherenceEntry {
  hash: string;
  verdict: "ok" | "duvidoso" | "incoerente";
  reason: string;
  cefr_estimate: Cefr;
}

export type CoherenceFile = Record<string, CoherenceEntry>;

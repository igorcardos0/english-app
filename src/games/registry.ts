// src/games/registry.ts — registro dos 12 jogos (contrato O2-FE-02 §6).
// Um `import()` literal por slug: cada jogo vira um chunk próprio e só é baixado quando a partida começa.
import type { GameModule, GameSlug } from "@/games/engine/types";

type Loader = () => Promise<{ default: object }>;

const LOADERS: Record<GameSlug, Loader> = {
  memory: () => import("@/games/memory"),
  "word-search": () => import("@/games/word-search"),
  hangman: () => import("@/games/hangman"),
  "word-scramble": () => import("@/games/word-scramble"),
  "match-pairs": () => import("@/games/match-pairs"),
  "quick-quiz": () => import("@/games/quick-quiz"),
  "fill-blank": () => import("@/games/fill-blank"),
  "picture-word": () => import("@/games/picture-word"),
  crossword: () => import("@/games/crossword"),
  "sentence-order": () => import("@/games/sentence-order"),
  "true-false": () => import("@/games/true-false"),
  "type-translation": () => import("@/games/type-translation"),
};

export async function loadGameModule(slug: GameSlug): Promise<GameModule> {
  const mod = await LOADERS[slug]();
  return mod.default as GameModule;
}

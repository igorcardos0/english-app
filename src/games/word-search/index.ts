// src/games/word-search/index.ts — módulo do jogo (contrato O2-FE-02 §3): carregado sob demanda por src/games/registry.ts.
import type { GameModule } from "@/games/engine/types";

import { WordSearchBoard } from "./board";
import { buildWordSearchRound, type WordSearchData } from "./logic";

const game: GameModule<WordSearchData> = {
  slug: "word-search",
  rule: "Encontre em inglês as palavras da lista. Toque na primeira e na última letra.",
  progressLabel: (done, total) => `${done}/${total} palavras`,
  buildRound: buildWordSearchRound,
  Board: WordSearchBoard,
};

export default game;

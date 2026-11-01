// src/games/crossword/index.ts — módulo do jogo (contrato O2-FE-02 §3): carregado sob demanda por src/games/registry.ts.
import type { GameModule } from "@/games/engine/types";

import { CrosswordBoard } from "./board";
import { buildCrosswordRound, type CrosswordData } from "./logic";

const game: GameModule<CrosswordData> = {
  slug: "crossword",
  rule: "Preencha a grade com as palavras em inglês. Use as pistas e verifique cada palavra.",
  progressLabel: (done, total) => `${done}/${total} palavras`,
  buildRound: buildCrosswordRound,
  Board: CrosswordBoard,
};

export default game;

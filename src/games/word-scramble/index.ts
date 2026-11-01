// src/games/word-scramble/index.ts — módulo do jogo (contrato O2-FE-02 §3): carregado sob demanda por src/games/registry.ts.
import type { GameModule } from "@/games/engine/types";

import { ScrambleBoard } from "./board";
import { buildScrambleRound, type ScrambleData } from "./logic";

const game: GameModule<ScrambleData> = {
  slug: "word-scramble",
  rule: "Coloque as letras na ordem certa para formar a palavra em inglês.",
  progressLabel: (done, total) => `${done}/${total} palavras`,
  buildRound: buildScrambleRound,
  Board: ScrambleBoard,
};

export default game;

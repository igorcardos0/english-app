// src/games/hangman/index.ts — módulo do jogo (contrato O2-FE-02 §3): carregado sob demanda por src/games/registry.ts.
import type { GameModule } from "@/games/engine/types";

import { HangmanBoard } from "./board";
import { buildHangmanRound, type HangmanData } from "./logic";

const game: GameModule<HangmanData> = {
  slug: "hangman",
  rule: "Descubra a palavra em inglês. Cada letra errada gasta um pouco da energia do Bit.",
  progressLabel: (done, total) => `${done}/${total} palavras`,
  buildRound: buildHangmanRound,
  Board: HangmanBoard,
};

export default game;

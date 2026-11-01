import type { GameModule } from "@/games/engine/types";

import { SentenceOrderBoard } from "./board";
import { buildSentenceOrderRound, type SentenceOrderData } from "./logic";

const game: GameModule<SentenceOrderData> = {
  slug: "sentence-order",
  rule: "Monte a frase em inglês tocando nas palavras na ordem certa.",
  buildRound: buildSentenceOrderRound,
  Board: SentenceOrderBoard,
};

export default game;

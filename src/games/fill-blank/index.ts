import type { GameModule } from "@/games/engine/types";

import { FillBlankBoard } from "./board";
import { buildFillBlankRound, type FillBlankData } from "./logic";

const game: GameModule<FillBlankData> = {
  slug: "fill-blank",
  rule: "Escolha a palavra que completa a frase em inglês.",
  buildRound: buildFillBlankRound,
  Board: FillBlankBoard,
};

export default game;

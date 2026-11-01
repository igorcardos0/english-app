import type { GameModule } from "@/games/engine/types";

import { TrueFalseBoard } from "./board";
import { buildTrueFalseRound, type TrueFalseData } from "./logic";

const game: GameModule<TrueFalseData> = {
  slug: "true-false",
  rule: "Diga se a tradução está certa.",
  buildRound: buildTrueFalseRound,
  Board: TrueFalseBoard,
};

export default game;

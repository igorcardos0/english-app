import type { GameModule } from "@/games/engine/types";

import { PictureWordBoard } from "./board";
import { buildPictureWordRound, type PictureWordData } from "./logic";

const game: GameModule<PictureWordData> = {
  slug: "picture-word",
  rule: "Veja a imagem e escolha a palavra em inglês.",
  buildRound: buildPictureWordRound,
  Board: PictureWordBoard,
};

export default game;

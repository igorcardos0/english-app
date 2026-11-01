import type { GameModule } from "@/games/engine/types";

import { QuizBoard } from "./board";
import { buildQuizRound, type QuizData } from "./logic";

const game: GameModule<QuizData> = {
  slug: "quick-quiz",
  rule: "Escolha a tradução certa antes do tempo acabar. Você pode ajustar o tempo em Configurações.",
  buildRound: buildQuizRound,
  Board: QuizBoard,
};

export default game;

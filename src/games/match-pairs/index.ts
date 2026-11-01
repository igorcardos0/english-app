import type { GameModule } from "@/games/engine/types";

import { MatchPairsBoard } from "./board";
import { buildMatchPairsRound, matchProgressLabel, type MatchPairsData } from "./logic";

const game: GameModule<MatchPairsData> = {
  slug: "match-pairs",
  rule: "Ligue cada palavra em inglês à sua tradução.",
  progressLabel: matchProgressLabel,
  buildRound: buildMatchPairsRound,
  Board: MatchPairsBoard,
};

export default game;

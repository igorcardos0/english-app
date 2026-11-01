import type { GameModule } from "@/games/engine/types";

import { MemoryBoard } from "./board";
import { buildMemoryRound, memoryProgressLabel, type MemoryData } from "./logic";

const game: GameModule<MemoryData> = {
  slug: "memory",
  rule: "Ache os pares de palavra em inglês e tradução. Errar um par que você já viu custa uma vida.",
  progressLabel: memoryProgressLabel,
  buildRound: buildMemoryRound,
  Board: MemoryBoard,
};

export default game;

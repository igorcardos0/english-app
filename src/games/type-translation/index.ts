// src/games/type-translation/index.ts — módulo do jogo (contrato O2-FE-02 §3): carregado sob demanda por src/games/registry.ts.
import type { GameModule } from "@/games/engine/types";

import { TypeTranslationBoard } from "./board";
import { buildTypeTranslationRound, type TypeTranslationData } from "./logic";

const game: GameModule<TypeTranslationData> = {
  slug: "type-translation",
  rule: "Escreva a palavra em inglês. Maiúsculas e acentos não contam.",
  buildRound: buildTypeTranslationRound,
  Board: TypeTranslationBoard,
};

export default game;

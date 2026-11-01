// Tipos compartilhados (cliente e servidor) das leituras e ações de estudo/jogo. Sem "server-only":
// o motor (cliente) usa os mesmos formatos que as Server Actions devolvem.
import type { GameMode, GameSlug } from "@/games/engine/types";

/** Linha de `game_types` normalizada (slug do app + limites do antifraude). */
export type GameTypeInfo = {
  slug: GameSlug;
  code: string;
  name: string;
  minItems: number;
  maxItems: number;
  /** Piso de itens no modo revisão (null = mesmo de minItems; só quiz e ligar pares). */
  reviewMinItems: number | null;
  minSeconds: number;
  minSecondsPerItem: number;
  usesSentences: boolean;
  reviewAllowed: boolean;
};

/** Constantes de XP da tabela `settings` (só para exibir o detalhamento; o XP real vem do servidor). */
export type XpSettings = {
  gameBase: number;
  perCorrect: number;
  gameCap: number;
  perfectBonus: number;
  dailyCap: number;
};

export type StreakInfo = {
  current: number;
  longest: number;
  freezes: number;
  extended: boolean;
  freezesUsed: number;
};

export type DailyGoalInfo = { minutesToday: number; goalMinutes: number; reached: boolean };

export type StageResultInfo = {
  stageId: string;
  gamesCompleted: number;
  gameTypesCompleted: GameSlug[];
  completed: boolean;
  justCompleted: boolean;
  nextStageId: string | null;
};

export type NewAchievement = { code: string; title: string };

/** Resposta de `complete_game_session` com status completed/failed (camelCase). */
export type GameResultPayload = {
  status: "completed" | "failed";
  xpAwarded: number;
  xpToday: number;
  dailyCapReached: boolean;
  xpTotal: number;
  level: number;
  levelUp: boolean;
  streak: StreakInfo;
  dailyGoal: DailyGoalInfo;
  stage: StageResultInfo | null;
  wordsLearned: number;
  newAchievements: NewAchievement[];
};

/** Partida recusada pela validação do servidor (sem XP, sem reenvio). */
export type GameRejectedPayload = { status: "rejected"; reason: string; message: string };

export type CompletionPayload = {
  items: number;
  correct: number;
  wrong: number;
  wordResults: { wordId: string; correct: boolean }[];
};

export type StartGameSessionInput = { stageId: string | null; gameCode: string; mode: GameMode };

export type StartGameSessionResult =
  { ok: true; sessionId: string; startedAt: string } | { ok: false; code: string; message: string };

export type CompleteGameSessionInput = CompletionPayload & { sessionId: string };

/**
 * `ok: true` = o servidor respondeu (concluída, falhada ou recusada).
 * `ok: false` = não chegou ao fim: `retryable` (rede/erro transitório: guarde e reenvie) ou definitivo
 * (sessão já encerrada/inexistente, entrada inválida: descarte com a mensagem).
 */
export type CompleteGameSessionResult =
  | { ok: true; result: GameResultPayload | GameRejectedPayload }
  | { ok: false; code: string; message: string; retryable: boolean };

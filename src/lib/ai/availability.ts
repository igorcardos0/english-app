import "server-only";

import { getServerEnv } from "@/lib/env";

export type AiServerStatus = {
  /** AI_TUTOR_ENABLED=true no ambiente do servidor. */
  envEnabled: boolean;
  /** ANTHROPIC_API_KEY definida (o valor nunca sai deste módulo). */
  keyConfigured: boolean;
};

/**
 * Estado do tutor de IA no servidor (ADR-007, SR-FE-23). Só lê o ambiente: nenhum import do SDK,
 * nenhuma requisição de saída. O tutor só responde com `envEnabled && keyConfigured && settings.ai_tutor_enabled`.
 */
export function getAiServerStatus(): AiServerStatus {
  const env = getServerEnv();
  return {
    envEnabled: env.AI_TUTOR_ENABLED === true,
    keyConfigured: typeof env.ANTHROPIC_API_KEY === "string" && env.ANTHROPIC_API_KEY.length > 0,
  };
}

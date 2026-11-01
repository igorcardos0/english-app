import { GAMES } from "@/lib/games";

/**
 * Reportar erro de conteúdo (RF-25; jogos/README.md › "Reportar erro"). Constantes e conversões puras, SEM Zod:
 * o Sheet (cliente) importa daqui para não levar o Zod ao bundle das rotas de jogo; o schema da Server Action
 * fica em `./report-schema.ts`.
 * Motivos da UI → enum `content_report_reason` do banco. "Pista confusa" não tem valor próprio: vai como `other`
 * com o texto "Pista confusa" no início de `details`. `offensive` existe no banco mas não na spec (não aparece).
 */
export const REPORT_REASONS = [
  { value: "wrong_translation", label: "Tradução errada" },
  { value: "typo", label: "Palavra escrita errado" },
  { value: "bad_example", label: "Frase de exemplo estranha" },
  { value: "bad_image", label: "Imagem não combina" },
  { value: "confusing_clue", label: "Pista confusa" },
  { value: "other", label: "Outro" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["value"];
export type DbReportReason = "wrong_translation" | "typo" | "bad_example" | "bad_image" | "other";

export const REPORT_DETAILS_MAX = 300;
const CONFUSING_CLUE_PREFIX = "Pista confusa";

export const REPORT_MESSAGES = Object.freeze({
  success: "Obrigado! Vamos revisar esta palavra.",
  duplicate: "Você já reportou esta palavra. Obrigado!",
  failed: "Não deu para enviar agora. Tente de novo.",
  reasonRequired: "Escolha o que está errado.",
  detailsTooLong: `Use no máximo ${REPORT_DETAILS_MAX} caracteres.`,
});

/** Aceita o `game_types.code` ou o slug do jogo (convertido pelo mapa de `src/lib/games.ts`). */
export function toGameCode(value: string): string {
  return GAMES.find((game) => game.slug === value)?.dbCode ?? value;
}

/** Motivo da UI → (`p_reason`, `p_details`) do RPC `report_content`. */
export function toDbReport(
  reason: ReportReason,
  details: string,
): { reason: DbReportReason; details: string | null } {
  const text = details.trim();
  if (reason === "confusing_clue") {
    return {
      reason: "other",
      details: text === "" ? CONFUSING_CLUE_PREFIX : `${CONFUSING_CLUE_PREFIX}: ${text}`,
    };
  }
  return { reason, details: text === "" ? null : text };
}

/**
 * Denúncia de mensagem/pessoa (chat.md › Denunciar) — constantes e conversões puras, SEM Zod: o Sheet (cliente)
 * importa daqui; o schema da Server Action fica em `./schema.ts`.
 * Motivos da UI → enum `report_reason` do banco (contrato O3-FE-03 §5): ofensa → `harassment`, conteúdo sexual ou
 * violento → `sexual`, dados pessoais → `other` com o prefixo "[dados pessoais] " em `details`.
 */
export const CHAT_REPORT_REASONS = [
  { value: "offense", label: "Ofensa ou assédio" },
  { value: "spam", label: "Spam ou propaganda" },
  { value: "scam", label: "Golpe ou link suspeito" },
  { value: "sexual_violent", label: "Conteúdo sexual ou violento" },
  { value: "personal_data", label: "Dados pessoais expostos" },
  { value: "other", label: "Outro" },
] as const;

export type ChatReportReason = (typeof CHAT_REPORT_REASONS)[number]["value"];
export type DbChatReportReason = "harassment" | "spam" | "scam" | "hate" | "sexual" | "other";

export const CHAT_REPORT_DETAILS_MAX = 300;
export const PERSONAL_DATA_PREFIX = "[dados pessoais] ";

export const CHAT_REPORT_TEXT = Object.freeze({
  question: "Qual o problema?",
  details: "Conte mais (opcional)",
  submit: "Enviar denúncia",
  note: "A pessoa não fica sabendo quem denunciou.",
  reasonRequired: "Escolha um motivo.",
  success: "Denúncia enviada. Obrigado por ajudar a manter o chat seguro.",
  duplicateMessage: "Você já denunciou esta mensagem.",
  duplicateUser: "Você já denunciou esta pessoa.",
  network: "Não deu para enviar. Verifique sua conexão e tente de novo.",
  detailsTooLong: `Use no máximo ${CHAT_REPORT_DETAILS_MAX} caracteres.`,
});

const TO_DB: Record<ChatReportReason, DbChatReportReason> = {
  offense: "harassment",
  spam: "spam",
  scam: "scam",
  sexual_violent: "sexual",
  personal_data: "other",
  other: "other",
};

export function toDbChatReport(
  reason: ChatReportReason,
  details: string,
): { reason: DbChatReportReason; details: string | null } {
  const text = details.trim();
  if (reason === "personal_data") {
    return { reason: "other", details: `${PERSONAL_DATA_PREFIX}${text}`.trim() };
  }
  return { reason: TO_DB[reason], details: text === "" ? null : text };
}

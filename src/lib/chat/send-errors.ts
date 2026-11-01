import { GENERIC_ERROR_MESSAGE } from "@/lib/errors";

/**
 * Erro do `insert` em `messages` (trigger `messages_before_insert`, erros.md §2.5) → estado do composer, com a
 * microcopy de docs/design/ux/chat.md › Sala. Módulo puro. Em toda recusa do servidor o texto volta ao composer.
 */
export const SEND_ERROR_TEXT = Object.freeze({
  profanity: "Sua mensagem tem uma palavra que não é permitida aqui. Edite e tente de novo.",
  rateMinute: "Você enviou muitas mensagens em pouco tempo. Espere um minuto e tente de novo.",
  rateDay: "Você chegou ao limite de mensagens de hoje. Volte amanhã.",
  tooLong: "A mensagem passou de 500 caracteres. Encurte e tente de novo.",
  contact: "Por segurança, não compartilhe links nem contatos no chat.",
  empty: "Escreva uma mensagem.",
  dmUnavailable: "Não é possível enviar mensagens para esta pessoa.",
  forbidden: "Você não participa desta conversa.",
  generic: GENERIC_ERROR_MESSAGE,
});

/** Espera depois de `CHAT_RATE_MINUTE` (janela do limite: 60 s). */
export const RATE_MINUTE_WAIT_MS = 60_000;

export type SendFailure =
  /** Falha de rede antes da resposta: bolha "Não enviada. Toque para tentar de novo." */
  | { kind: "network" }
  /** Recusa com alerta acima do composer; o texto volta ao campo. */
  | { kind: "alert"; message: string }
  | { kind: "rate-minute"; message: string; retryAt: number }
  | { kind: "rate-day"; message: string }
  | { kind: "suspended" }
  | { kind: "dm-unavailable"; message: string }
  | { kind: "forbidden"; message: string }
  | { kind: "banned" }
  | { kind: "auth" };

type ErrorLike = { code?: unknown; message?: unknown } | null | undefined;

const NETWORK_HINT =
  /failed to fetch|networkerror|network request failed|load failed|fetch failed/i;

export function classifySendError(error: ErrorLike, now: number): SendFailure {
  const code = typeof error?.code === "string" ? error.code : "";
  const message = typeof error?.message === "string" ? error.message.trim() : "";

  if (code === "P0001") {
    switch (message) {
      case "CHAT_PROFANITY":
        return { kind: "alert", message: SEND_ERROR_TEXT.profanity };
      case "CHAT_TOO_LONG":
        return { kind: "alert", message: SEND_ERROR_TEXT.tooLong };
      case "CHAT_CONTACT_BLOCKED":
        return { kind: "alert", message: SEND_ERROR_TEXT.contact };
      case "CHAT_EMPTY":
        return { kind: "alert", message: SEND_ERROR_TEXT.empty };
      case "CHAT_RATE_MINUTE":
        return {
          kind: "rate-minute",
          message: SEND_ERROR_TEXT.rateMinute,
          retryAt: now + RATE_MINUTE_WAIT_MS,
        };
      case "CHAT_RATE_DAY":
        return { kind: "rate-day", message: SEND_ERROR_TEXT.rateDay };
      case "CHAT_SUSPENDED":
        return { kind: "suspended" };
      case "DM_UNAVAILABLE":
        return { kind: "dm-unavailable", message: SEND_ERROR_TEXT.dmUnavailable };
      case "CHAT_ROOM_FORBIDDEN":
        return { kind: "forbidden", message: SEND_ERROR_TEXT.forbidden };
      case "ACCOUNT_BANNED":
        return { kind: "banned" };
      case "AUTH_REQUIRED":
        return { kind: "auth" };
      default:
        return { kind: "alert", message: SEND_ERROR_TEXT.generic };
    }
  }
  if (code === "42501") return { kind: "forbidden", message: SEND_ERROR_TEXT.forbidden };
  if (code === "PGRST301") return { kind: "auth" };
  if (code === "" && (message === "" || NETWORK_HINT.test(message))) return { kind: "network" };
  return { kind: "alert", message: SEND_ERROR_TEXT.generic };
}

/** Segundos que faltam até poder enviar de novo (arredonda para cima; nunca negativo). */
export function secondsUntil(retryAt: number, now: number): number {
  return Math.max(0, Math.ceil((retryAt - now) / 1000));
}

/** "Enviar em 42 s". */
export function retryLabel(seconds: number): string {
  return `Enviar em ${seconds} s`;
}

/** Contador do composer (a partir de 400): "{n}/500" ou, acima do limite, "Passou {k} caracteres". */
export function counterText(length: number, max: number): string {
  if (length > max) {
    const over = length - max;
    return `${length}/${max} · Passou ${over} ${over === 1 ? "caractere" : "caracteres"}`;
  }
  return `${length}/${max}`;
}

/** Faixa anunciada do contador: só ao passar de 450 e de 500 (chat.md › Acessibilidade). */
export function counterThreshold(length: number, max: number): 0 | 1 | 2 {
  if (length > max) return 2;
  if (length > max - 50) return 1;
  return 0;
}

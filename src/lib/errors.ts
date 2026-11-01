/**
 * Tradução dos erros do banco para PT-BR (contrato: docs/dados/erros.md v1.3). Módulo puro.
 * Regra SR-FE-27: nunca devolver `error.message` cru do Postgres/PostgREST/GoTrue ao usuário.
 */

export const GENERIC_ERROR_MESSAGE = "Algo deu errado. Tente de novo.";

/** Mensagens dos códigos `P0001` (erros.md §2). As que têm dado variável usam o texto sem o dado. */
export const DB_ERROR_MESSAGES: Readonly<Record<string, string>> = Object.freeze({
  // 2.1 Gerais
  AUTH_REQUIRED: "Entre na sua conta para continuar.",
  FORBIDDEN: "Você não tem permissão para fazer isso.",
  NOT_FOUND: "Não encontramos o que você procurou.",
  INVALID_ARGUMENT: "Algo deu errado com o pedido. Tente de novo.",
  // 2.2 Conta e moderação
  ACCOUNT_BANNED: "Sua conta está bloqueada. Fale com o suporte.",
  TERMS_NOT_ACCEPTED: "Aceite os Termos e confirme que tem 18 anos ou mais.",
  REAUTH_REQUIRED: "Confirme sua senha para excluir a conta.",
  DISPLAY_NAME_INVALID: "Use de 2 a 20 letras, números, espaço, _ . ou -.",
  DISPLAY_NAME_RESERVED: "Esse nome é reservado. Escolha outro.",
  DISPLAY_NAME_PROFANITY: "Escolha outro nome — esse não é permitido.",
  LAST_ADMIN: "Não é possível: este é o último administrador.",
  TARGET_IS_SELF: "Você não pode alterar o seu próprio papel.",
  TARGET_IS_ADMIN: "Não é possível banir ou suspender um administrador.",
  SETTINGS_INVALID: "Configuração inválida. Confira os valores.",
  AUDIT_LOG_IMMUTABLE: GENERIC_ERROR_MESSAGE, // erro de operação; não aparece no app
  // 2.3 Jogo e progresso
  GAME_TYPE_INVALID: "Este jogo não está disponível agora.",
  STAGE_NOT_AVAILABLE: "Esta etapa não está disponível.",
  STAGE_LOCKED: "Conclua a etapa anterior para desbloquear esta.",
  SESSION_RATE_LIMITED: "Muitas partidas seguidas. Respire e volte daqui a pouco.",
  SESSION_NOT_FOUND: "Não encontramos esta partida. Comece de novo.",
  SESSION_ALREADY_CLOSED: "Esta partida já foi encerrada.",
  // 2.4 Turmas
  CLASS_NOT_MEMBER: "Você não está em nenhuma turma.",
  CLASS_NAME_TAKEN: "Já existe uma turma com esse nome.",
  INVITE_CODE_EXHAUSTED: "Não foi possível gerar o código. Tente de novo.",
  // 2.5 Chat
  CHAT_SUSPENDED: "Seu chat está suspenso no momento.", // com data: chatSuspendedMessage()
  CHAT_ROOM_FORBIDDEN: "Você não participa desta conversa.",
  DM_UNAVAILABLE: "Não é possível conversar com esta pessoa.",
  DM_DAILY_LIMIT: "Você já iniciou muitas conversas hoje. Tente amanhã.",
  CHAT_CONTACT_BLOCKED: "Por segurança, não compartilhe links nem contatos no chat.",
  CHAT_EMPTY: "Escreva uma mensagem.",
  CHAT_TOO_LONG: "Mensagem longa demais (máx. 500 caracteres).",
  CHAT_RATE_MINUTE: "Calma! Espere um pouco antes de enviar de novo.",
  CHAT_RATE_DAY: "Você atingiu o limite de mensagens de hoje.",
  CHAT_PROFANITY: "Sua mensagem tem palavras não permitidas.",
  DM_SELF: "Você não pode conversar com você mesmo.",
  // 2.6 Denúncias
  REPORT_RATE_LIMITED: "Você já enviou muitas denúncias. Tente mais tarde.",
  ALREADY_REPORTED: "Você já denunciou isso. Nossa equipe vai analisar.",
});

/** Erros nativos (erros.md §1.3), tratados como genéricos. */
const NATIVE_ERROR_MESSAGES: Readonly<Record<string, string>> = Object.freeze({
  "42501": "Você não tem permissão para isso.",
  "23505": "Isso já foi feito.",
  "23514": "Confira os dados e tente de novo.",
  PGRST301: "Sua sessão expirou. Entre de novo para continuar.",
});

type DbErrorLike = { code?: string | null; message?: string | null } | null | undefined;

function hasOwn(record: Readonly<Record<string, string>>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

export function translateDbError(error: DbErrorLike): string {
  if (!error) return GENERIC_ERROR_MESSAGE;
  const code = typeof error.code === "string" ? error.code : "";
  const message = typeof error.message === "string" ? error.message.trim() : "";

  if (code === "P0001") {
    return hasOwn(DB_ERROR_MESSAGES, message)
      ? (DB_ERROR_MESSAGES[message] ?? GENERIC_ERROR_MESSAGE)
      : GENERIC_ERROR_MESSAGE;
  }
  if (hasOwn(NATIVE_ERROR_MESSAGES, code))
    return NATIVE_ERROR_MESSAGES[code] ?? GENERIC_ERROR_MESSAGE;
  if (code.startsWith("PGRST")) return GENERIC_ERROR_MESSAGE;
  return GENERIC_ERROR_MESSAGE;
}

/** Código estável `P0001` do erro, ou `null` (útil para mapear o campo do formulário). */
export function dbErrorCode(error: DbErrorLike): string | null {
  if (!error || error.code !== "P0001" || typeof error.message !== "string") return null;
  const message = error.message.trim();
  return hasOwn(DB_ERROR_MESSAGES, message) ? message : null;
}

const DATE_TIME_FORMAT = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

/** "Seu chat está suspenso até {data}." com `profiles.suspended_until` (ISO). */
export function chatSuspendedMessage(suspendedUntil: string | null | undefined): string {
  const date = suspendedUntil ? new Date(suspendedUntil) : null;
  if (!date || Number.isNaN(date.getTime()))
    return DB_ERROR_MESSAGES.CHAT_SUSPENDED ?? GENERIC_ERROR_MESSAGE;
  return `Seu chat está suspenso até ${DATE_TIME_FORMAT.format(date)}.`;
}

// ---------------------------------------------------------------------------------------------
// Estados em jsonb (erros.md §3) — sem raise
// ---------------------------------------------------------------------------------------------

export const GAME_SESSION_REJECT_MESSAGES: Readonly<Record<string, string>> = Object.freeze({
  SESSION_EXPIRED: "A partida expirou. Comece de novo.",
  INVALID_COUNTS: "Não conseguimos validar esta partida.",
  TOO_FAST: "Rápido demais! Jogue com calma para ganhar XP.",
  INVALID_WORD_RESULTS: "Não conseguimos validar esta partida.",
});

/** Mensagem de `complete_game_session` para `status` failed/rejected; `null` quando concluída. */
export function gameSessionResultMessage(
  result: { status?: unknown; reason?: unknown } | null | undefined,
): string | null {
  if (!result) return GENERIC_ERROR_MESSAGE;
  if (result.status === "completed") return null;
  if (result.status === "failed") return "Acabaram as vidas! Tente de novo.";
  if (result.status === "rejected") {
    const reason = typeof result.reason === "string" ? result.reason : "";
    return hasOwn(GAME_SESSION_REJECT_MESSAGES, reason)
      ? (GAME_SESSION_REJECT_MESSAGES[reason] ?? GENERIC_ERROR_MESSAGE)
      : "Não conseguimos validar esta partida.";
  }
  return GENERIC_ERROR_MESSAGE;
}

type JoinClassResult = {
  status?: unknown;
  same_class?: unknown;
  class?: { name?: unknown } | null;
  retry_after_seconds?: unknown;
};

function className(result: JoinClassResult): string {
  const name = result.class?.name;
  return typeof name === "string" && name.trim() !== "" ? name : "sua turma";
}

/** Mensagem de `join_class_by_code` (erros.md §3.2), com interpolação de {name} e {minutos}. */
export function joinClassResultMessage(result: JoinClassResult | null | undefined): string {
  if (!result) return GENERIC_ERROR_MESSAGE;
  switch (result.status) {
    case "joined":
      return `Bem-vindo à ${className(result)}!`;
    case "invalid_code":
      return "Código inválido. Confira com seu professor ou admin.";
    case "already_member":
      return result.same_class === true
        ? "Você já está nesta turma."
        : `Você já está na ${className(result)}. Saia dela para entrar em outra.`;
    case "rate_limited": {
      const seconds =
        typeof result.retry_after_seconds === "number" ? result.retry_after_seconds : 3600;
      const minutes = Math.max(1, Math.ceil(seconds / 60));
      return `Muitas tentativas. Tente de novo em ${minutes} min.`;
    }
    default:
      return GENERIC_ERROR_MESSAGE;
  }
}

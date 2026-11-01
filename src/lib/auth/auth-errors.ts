import { GENERIC_ERROR_MESSAGE } from "@/lib/errors";

/**
 * Tradução dos erros do Supabase Auth (GoTrue) para PT-BR (módulo puro). Decide por `error.code`/`status`,
 * nunca pelo texto: `error.message` cru nunca chega ao usuário (SR-FE-27). Mensagens neutras: nada revela se
 * um e-mail tem conta (SR-FE-10).
 */
export type AuthErrorContext =
  "signIn" | "signUp" | "mfa" | "passwordReset" | "updatePassword" | "reauthenticate";

export type AuthErrorLike =
  | {
      code?: unknown;
      status?: unknown;
      name?: unknown;
      message?: unknown;
      reasons?: unknown;
    }
  | null
  | undefined;

export type TranslatedAuthError = {
  message: string;
  /** Campo do formulário ao qual o erro pertence (quando houver). */
  field?: "email" | "password" | "code";
  /** Sessão inexistente/expirada (a tela troca para "entre de novo" ou "link expirado"). */
  sessionExpired?: boolean;
};

export const AUTH_ERROR_MESSAGES = Object.freeze({
  invalidCredentials: "E-mail ou senha inválidos. Confira e tente de novo.",
  wrongPassword: "Senha incorreta.",
  signUpRefused: "Não foi possível criar a conta com esses dados. Se você já tem conta, entre.",
  termsNotAccepted: "Aceite os Termos e confirme que tem 18 anos ou mais.",
  passwordTooShort: "A senha precisa ter pelo menos 8 caracteres.",
  passwordCommon: "Essa senha é fácil de adivinhar. Escolha outra.",
  samePassword: "Escolha uma senha diferente da atual.",
  emailInvalid: "Digite um e-mail válido, como voce@exemplo.com.",
  rateLimited: "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.",
  rateLimitedShort: "Muitas tentativas. Espere alguns minutos.",
  tooManyRequests: "Muitos pedidos seguidos. Tente de novo em alguns minutos.",
  mfaInvalid: "Código incorreto ou expirado. Confira o app e tente de novo.",
  sessionExpired: "Sua sessão expirou. Entre de novo para continuar.",
  serviceUnavailable: "Não deu para conectar agora. Tente de novo em instantes.",
  generic: GENERIC_ERROR_MESSAGE,
});

const RATE_LIMIT_CODES = new Set([
  "over_request_rate_limit",
  "over_email_send_rate_limit",
  "over_sms_send_rate_limit",
]);
const SESSION_CODES = new Set([
  "session_not_found",
  "session_expired",
  "refresh_token_not_found",
  "refresh_token_already_used",
  "bad_jwt",
  "no_authorization",
  "reauthentication_needed",
]);
const MFA_CODES = new Set([
  "mfa_verification_failed",
  "mfa_challenge_expired",
  "mfa_verification_rejected",
  "mfa_factor_not_found",
  "mfa_ip_address_mismatch",
  "insufficient_aal",
]);

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/**
 * `TERMS_NOT_ACCEPTED` do trigger `handle_new_user`: o GoTrue responde HTTP 500 com o código do Postgres e o
 * supabase-js entrega um `AuthRetryableFetchError` (status 500) — é o único caso em que o código só vem no texto.
 */
export function isTermsNotAccepted(error: AuthErrorLike): boolean {
  if (!error) return false;
  return text(error.message).includes("TERMS_NOT_ACCEPTED") || text(error.code) === "P0001";
}

/** Limite de tentativas/envios do Auth (429 ou código `over_*_rate_limit`). */
export function isRateLimitError(error: AuthErrorLike): boolean {
  if (!error) return false;
  return RATE_LIMIT_CODES.has(text(error.code)) || error.status === 429;
}

function rateLimitMessage(context: AuthErrorContext): string {
  if (context === "passwordReset") return AUTH_ERROR_MESSAGES.tooManyRequests;
  if (context === "mfa" || context === "reauthenticate")
    return AUTH_ERROR_MESSAGES.rateLimitedShort;
  return AUTH_ERROR_MESSAGES.rateLimited;
}

function weakPassword(error: NonNullable<AuthErrorLike>): TranslatedAuthError {
  const reasons = Array.isArray(error.reasons) ? error.reasons : [];
  return {
    message: reasons.includes("length")
      ? AUTH_ERROR_MESSAGES.passwordTooShort
      : AUTH_ERROR_MESSAGES.passwordCommon,
    field: "password",
  };
}

export function translateAuthError(
  error: AuthErrorLike,
  context: AuthErrorContext,
): TranslatedAuthError {
  if (!error) return { message: AUTH_ERROR_MESSAGES.generic };

  const code = text(error.code);
  const status = typeof error.status === "number" ? error.status : undefined;
  const name = text(error.name);

  if (context === "signUp" && isTermsNotAccepted(error)) {
    return { message: AUTH_ERROR_MESSAGES.termsNotAccepted };
  }

  if (isRateLimitError(error)) return { message: rateLimitMessage(context) };

  switch (code) {
    case "invalid_credentials":
    case "email_not_confirmed":
    case "user_not_found":
    case "user_banned":
      // Neutras de propósito: nunca dizer se o e-mail existe, não confirmou ou foi bloqueado no Auth.
      return context === "reauthenticate"
        ? { message: AUTH_ERROR_MESSAGES.wrongPassword, field: "password" }
        : { message: AUTH_ERROR_MESSAGES.invalidCredentials };
    case "user_already_exists":
    case "email_exists":
    case "signup_disabled":
    case "email_provider_disabled":
      return { message: AUTH_ERROR_MESSAGES.signUpRefused };
    case "weak_password":
      return weakPassword(error);
    case "same_password":
      return { message: AUTH_ERROR_MESSAGES.samePassword, field: "password" };
    case "email_address_invalid":
    case "email_address_not_authorized":
      // No cadastro e no login, o mesmo texto do formato (não revela regra do provedor).
      return context === "passwordReset"
        ? { message: AUTH_ERROR_MESSAGES.generic }
        : { message: AUTH_ERROR_MESSAGES.emailInvalid, field: "email" };
    case "validation_failed":
      return { message: AUTH_ERROR_MESSAGES.generic };
  }

  if (MFA_CODES.has(code)) return { message: AUTH_ERROR_MESSAGES.mfaInvalid, field: "code" };
  if (SESSION_CODES.has(code) || name === "AuthSessionMissingError") {
    return { message: AUTH_ERROR_MESSAGES.sessionExpired, sessionExpired: true };
  }

  // Sem resposta do Auth (rede do servidor, 5xx): AuthRetryableFetchError.
  if (
    name === "AuthRetryableFetchError" ||
    status === 0 ||
    (status !== undefined && status >= 500)
  ) {
    return { message: AUTH_ERROR_MESSAGES.serviceUnavailable };
  }

  // Login com credencial inválida em versões antigas do GoTrue (sem `code`): 400 genérico → neutro.
  if (context === "signIn" && status === 400)
    return { message: AUTH_ERROR_MESSAGES.invalidCredentials };
  if (context === "reauthenticate" && status === 400) {
    return { message: AUTH_ERROR_MESSAGES.wrongPassword, field: "password" };
  }

  return { message: AUTH_ERROR_MESSAGES.generic };
}

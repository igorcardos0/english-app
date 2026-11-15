/**
 * Configuração dos fluxos de conta (módulo puro: roda no servidor e no cliente).
 */

/**
 * Recuperação de senha por e-mail. Desligada enquanto o projeto usa o SMTP embutido do Supabase, que só entrega
 * para a equipe (o aluno não recebe nada): a tela mostra uma mensagem honesta em vez de prometer um e-mail.
 * Ligue com `NEXT_PUBLIC_PASSWORD_RECOVERY_ENABLED=true` só depois de configurar o SMTP próprio — docs/infra/smtp.md §6.
 */
export const PASSWORD_RECOVERY_EMAIL_ENABLED: boolean =
  process.env.NEXT_PUBLIC_PASSWORD_RECOVERY_ENABLED === "true";

/** Política de senha (D-A8, SR-FE-12): mínimo 8, sem regra de composição; 72 é o limite do bcrypt no Auth. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

/** Rota que troca o código/token dos links de e-mail por sessão (`src/app/(auth)/auth/callback/route.ts`). */
export const AUTH_CALLBACK_PATH = "/auth/callback";

/**
 * Avisos aceitos em `/entrar?aviso=` (allow-list). O valor do parâmetro nunca é exibido: só a chave conhecida
 * vira um texto fixo; qualquer outra coisa é ignorada.
 */
export const SIGN_IN_NOTICES = Object.freeze({
  saiu: { kind: "toast", message: "Você saiu da conta." },
  "conta-excluida": {
    kind: "toast",
    message: "Sua conta foi excluída. Obrigado por estudar com a gente.",
  },
  "link-invalido": {
    kind: "alert",
    message: "Esse link expirou ou já foi usado. Entre com seu e-mail e senha.",
  },
} as const);

export type SignInNoticeKey = keyof typeof SIGN_IN_NOTICES;
export type SignInNotice = (typeof SIGN_IN_NOTICES)[SignInNoticeKey];

/** Chave do aviso de `/entrar` ou `null` (lista fechada; arrays e valores desconhecidos → `null`). */
export function signInNoticeKey(value: unknown): SignInNoticeKey | null {
  if (typeof value !== "string") return null;
  return Object.prototype.hasOwnProperty.call(SIGN_IN_NOTICES, value)
    ? (value as SignInNoticeKey)
    : null;
}

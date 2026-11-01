import { z } from "@/lib/zod";

import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/lib/auth/config";

import { isCommonPassword } from "./common-passwords";

/**
 * Schemas dos formulários de conta (módulo puro). O MESMO schema valida no cliente (envio + campo tocado)
 * e na Server Action. Objetos são `strict`: chave desconhecida é recusada (SR-FE-06). Mensagens = auth.md.
 */

export const EMAIL_MAX_LENGTH = 254;

export const AUTH_MESSAGES = Object.freeze({
  emailRequired: "Digite seu e-mail.",
  emailInvalid: "Digite um e-mail válido, como voce@exemplo.com.",
  passwordRequired: "Digite sua senha.",
  newPasswordRequired: "Crie uma senha.",
  passwordTooShort: `A senha precisa ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`,
  passwordTooLong: `Use no máximo ${PASSWORD_MAX_LENGTH} caracteres.`,
  passwordCommon: "Essa senha é fácil de adivinhar. Escolha outra.",
  passwordMismatch: "As senhas não são iguais.",
  repeatPasswordRequired: "Repita a nova senha.",
  termsRequired: "Para criar a conta, aceite os Termos de uso e a Política de privacidade.",
  adultRequired: "Para criar a conta, confirme que você tem 18 anos ou mais.",
  totpRequired: "Digite o código de 6 dígitos.",
  totpInvalid: "O código tem 6 números.",
  currentPasswordRequired: "Digite sua senha atual.",
  deleteConfirmation: "Digite EXCLUIR, em letras maiúsculas.",
} as const);

/** Texto exato que a pessoa digita para excluir a conta. */
export const DELETE_CONFIRMATION_WORD = "EXCLUIR";

export const emailSchema = z
  .string({ error: AUTH_MESSAGES.emailRequired })
  .trim()
  .min(1, { error: AUTH_MESSAGES.emailRequired, abort: true })
  .max(EMAIL_MAX_LENGTH, { error: AUTH_MESSAGES.emailInvalid, abort: true })
  .pipe(z.email({ error: AUTH_MESSAGES.emailInvalid }))
  .transform((value) => value.toLowerCase());

/** Senha de login/reautenticação: só exige que exista (a política vale no cadastro e na troca). */
export const currentPasswordSchema = (requiredMessage: string = AUTH_MESSAGES.passwordRequired) =>
  z
    .string({ error: requiredMessage })
    .min(1, { error: requiredMessage, abort: true })
    .max(1024, { error: AUTH_MESSAGES.passwordTooLong });

/**
 * Senha nova (cadastro e redefinição — SR-FE-12): 8 a 72 caracteres, sem regra de composição, aceita colar e
 * frases longas (64+), recusa a lista local de senhas comuns. Espaços são preservados (fazem parte da senha).
 */
export const newPasswordSchema = (requiredMessage: string = AUTH_MESSAGES.newPasswordRequired) =>
  z
    .string({ error: requiredMessage })
    .min(1, { error: requiredMessage, abort: true })
    .min(PASSWORD_MIN_LENGTH, { error: AUTH_MESSAGES.passwordTooShort, abort: true })
    .max(PASSWORD_MAX_LENGTH, { error: AUTH_MESSAGES.passwordTooLong, abort: true })
    .refine((value) => !isCommonPassword(value), { error: AUTH_MESSAGES.passwordCommon });

/** Caixa de seleção obrigatória: `true` (cliente) ou `"on"` (FormData). Nunca pré-marcada (SR-FE-29). */
const requiredCheckbox = (message: string) =>
  z.union([z.literal(true), z.literal("on")], { error: message }).transform((): true => true);

/** `?voltar=` repassado pelo formulário (o destino final ainda passa por `safeRedirectPath`). */
const redirectField = z.string().max(2048).optional();

export const signInSchema = z.strictObject({
  email: emailSchema,
  password: currentPasswordSchema(),
  voltar: redirectField,
});

export const signUpSchema = z.strictObject({
  email: emailSchema,
  password: newPasswordSchema(),
  termsAccepted: requiredCheckbox(AUTH_MESSAGES.termsRequired),
  adultConfirmed: requiredCheckbox(AUTH_MESSAGES.adultRequired),
  /** Código de turma vindo da landing (`?codigo=`), levado até o passo 4 do onboarding. */
  codigo: z.string().max(32).optional(),
  /** `?foco=codigo` da landing: abre o passo 4 com o foco no campo do código. */
  foco: z.literal("codigo").optional(),
});

/** Código TOTP de 6 dígitos (aceita colar com espaços: "123 456"). */
export const totpCodeSchema = z
  .string({ error: AUTH_MESSAGES.totpRequired })
  .transform((value) => value.replace(/\s+/g, ""))
  .pipe(
    z
      .string()
      .min(1, { error: AUTH_MESSAGES.totpRequired, abort: true })
      .regex(/^\d{6}$/, { error: AUTH_MESSAGES.totpInvalid }),
  );

export const verifyMfaSchema = z.strictObject({
  code: totpCodeSchema,
  voltar: redirectField,
});

export const passwordResetRequestSchema = z.strictObject({ email: emailSchema });

export const updatePasswordSchema = z
  .strictObject({
    password: newPasswordSchema(AUTH_MESSAGES.newPasswordRequired),
    confirmPassword: z
      .string({ error: AUTH_MESSAGES.repeatPasswordRequired })
      .min(1, { error: AUTH_MESSAGES.repeatPasswordRequired }),
  })
  .refine((value) => value.password === value.confirmPassword, {
    error: AUTH_MESSAGES.passwordMismatch,
    path: ["confirmPassword"],
  });

/** Exclusão de conta (SR-FE-18): senha atual não vazia + confirmação exatamente "EXCLUIR" (sem trim). */
export const deleteAccountSchema = z.strictObject({
  password: currentPasswordSchema(AUTH_MESSAGES.currentPasswordRequired),
  confirmation: z.literal(DELETE_CONFIRMATION_WORD, { error: AUTH_MESSAGES.deleteConfirmation }),
});

/** Uuid de fator MFA vindo do formulário (ainda conferido contra `listFactors()` do próprio usuário). */
export const factorIdSchema = z.uuid({ error: "Fator inválido." });

export const enrollTotpVerifySchema = z.strictObject({
  factorId: factorIdSchema,
  code: totpCodeSchema,
  voltar: redirectField,
});

export const disableTotpSchema = z.strictObject({
  factorId: factorIdSchema,
  code: totpCodeSchema,
});

export type SignInField = keyof z.input<typeof signInSchema>;
export type SignUpField = keyof z.input<typeof signUpSchema>;
export type VerifyMfaField = keyof z.input<typeof verifyMfaSchema>;
export type PasswordResetField = keyof z.input<typeof passwordResetRequestSchema>;
export type UpdatePasswordField = keyof z.input<typeof updatePasswordSchema>;
export type DeleteAccountField = keyof z.input<typeof deleteAccountSchema>;
export type EnrollTotpField = keyof z.input<typeof enrollTotpVerifySchema>;

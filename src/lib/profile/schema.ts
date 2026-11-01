import { z } from "@/lib/zod";

import { AVATAR_KEYS } from "@/lib/avatars";

/**
 * Validação do perfil (mesmas regras do banco — docs/dados/modelo.md §5.1). Módulo puro: roda no
 * formulário (cliente) e de novo na Server Action (servidor). Mensagens = microcopy do onboarding.
 */
export const DISPLAY_NAME_MIN = 2;
export const DISPLAY_NAME_MAX = 20;
export const DAILY_GOALS = [5, 10, 15] as const;
export type DailyGoalMinutes = (typeof DAILY_GOALS)[number];

// Igual ao CHECK `profiles_display_name_charset`: latinas com acento, dígitos, espaço, _ . -
const DISPLAY_NAME_PATTERN = /^[A-Za-z0-9À-ÖØ-öø-ɏ _.-]+$/;

/** Normaliza como o trigger do banco (NFKC, espaços colapsados, sem bordas) e valida. */
export const displayNameSchema = z
  .string({ error: "Digite um nome." })
  .transform((value) => value.normalize("NFKC").replace(/\s+/g, " ").trim())
  .pipe(
    z
      .string()
      .min(1, { error: "Digite um nome.", abort: true })
      .min(DISPLAY_NAME_MIN, { error: "Use pelo menos 2 caracteres.", abort: true })
      .max(DISPLAY_NAME_MAX, { error: "Use no máximo 20 caracteres.", abort: true })
      .regex(DISPLAY_NAME_PATTERN, { error: "Use letras, números e espaços." }),
  );

export const avatarKeySchema = z
  .string({ error: "Escolha um avatar da lista." })
  .refine((value) => AVATAR_KEYS.includes(value), { error: "Escolha um avatar da lista." });

/** Aceita número ou string de formulário ("10"); só 5, 10 ou 15. */
export const dailyGoalSchema = z
  .union(
    [
      z.number(),
      z
        .string()
        .trim()
        .regex(/^\d{1,2}$/)
        .transform(Number),
    ],
    {
      error: "Escolha 5, 10 ou 15 minutos.",
    },
  )
  .pipe(
    z.union([z.literal(5), z.literal(10), z.literal(15)], {
      error: "Escolha 5, 10 ou 15 minutos.",
    }),
  );

/** Patch do próprio perfil: chaves desconhecidas recusadas (SR-FE-06), ao menos uma alteração. */
export const profilePatchSchema = z
  .strictObject({
    displayName: displayNameSchema.optional(),
    avatarKey: avatarKeySchema.optional(),
    dailyGoalMinutes: dailyGoalSchema.optional(),
    completeOnboarding: z.boolean().optional(),
  })
  .refine(
    (patch) =>
      patch.displayName !== undefined ||
      patch.avatarKey !== undefined ||
      patch.dailyGoalMinutes !== undefined ||
      patch.completeOnboarding === true,
    { error: "Nada para salvar." },
  );

export type ProfilePatch = z.output<typeof profilePatchSchema>;

import { z } from "@/lib/zod";

import { AVATAR_KEYS } from "@/lib/avatars";

import { DISPLAY_NAME_MESSAGES, validateDisplayName } from "./display-name";

/**
 * Validação do perfil no servidor (Server Actions) — mesmas regras do banco (docs/dados/modelo.md §5.1).
 * As regras do nome e as constantes ficam em `./display-name` (sem Zod), que é o que os componentes cliente importam.
 */
export {
  DAILY_GOALS,
  DISPLAY_NAME_MAX,
  DISPLAY_NAME_MIN,
  normalizeDisplayName,
  validateDisplayName,
  type DailyGoalMinutes,
} from "./display-name";

/** Normaliza como o trigger do banco (NFKC, espaços colapsados, sem bordas) e valida. */
export const displayNameSchema = z
  .string({ error: DISPLAY_NAME_MESSAGES.required })
  .transform((value, ctx) => {
    const result = validateDisplayName(value);
    if (!result.success) {
      ctx.addIssue({ code: "custom", message: result.message });
      return z.NEVER;
    }
    return result.data;
  });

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

import { z } from "@/lib/zod";

import { CLASS_CODE_MESSAGES, validateClassCode } from "./code";

/**
 * Schemas Zod do código de turma (só servidor/Server Actions). As constantes e a normalização ficam em
 * `./code` (sem Zod), reexportadas aqui por compatibilidade: componentes cliente importam de `./code`.
 */
export {
  CLASS_CODE_LENGTH,
  CLASS_CODE_MESSAGES,
  CLASS_CODE_PATTERN,
  normalizeClassCode,
  parseClassCode,
  parseInviteCodeStrict,
  validateClassCode,
} from "./code";

export const classCodeSchema = z
  .string({ error: CLASS_CODE_MESSAGES.required })
  .transform((value, ctx) => {
    const result = validateClassCode(value);
    if (!result.success) {
      ctx.addIssue({ code: "custom", message: result.message });
      return z.NEVER;
    }
    return result.data;
  });

export const joinClassSchema = z.strictObject({ code: classCodeSchema });

import "server-only";

import { EMBLEM_COLORS, EMBLEM_SYMBOLS } from "@/lib/emblems";
import { z } from "@/lib/zod";

import { daysBetween } from "./format";
import {
  MESSAGE_REASON_MAX,
  PART_OF_SPEECH_VALUES,
  REASON_MAX,
  REASON_MIN,
  SUSPENSION_MAX_DAYS,
} from "./labels";

/**
 * Schemas das Server Actions admin (SR-FE-06): `.strict()` em tudo (chave desconhecida = recusa), ids `guid`,
 * tamanhos máximos e "Motivo" 5..300 (obrigatório onde a RPC exige; opcional nas RPCs com `p_reason` default null).
 * Só o servidor importa (Zod fora do bundle do cliente — contrato §4); as constantes do cliente vêm de `./labels`.
 */
export const REASON_MESSAGES = Object.freeze({
  required: "Escreva o motivo.",
  tooShort: `Use pelo menos ${REASON_MIN} caracteres.`,
  tooLong: `Use no máximo ${REASON_MAX} caracteres.`,
  messageTooLong: `Use no máximo ${MESSAGE_REASON_MAX} caracteres.`,
});

const id = z.guid();

export const reasonSchema = z
  .string({ error: REASON_MESSAGES.required })
  .trim()
  .min(REASON_MIN, { error: REASON_MESSAGES.tooShort })
  .max(REASON_MAX, { error: REASON_MESSAGES.tooLong });

/**
 * "Motivo (opcional)" das RPCs com `p_reason text default null` (contrato §16): ausente ou só espaços = sem motivo
 * (`undefined`); com texto, 5..300 aparado (a RPC aceita até 500).
 */
export const optionalReasonSchema = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined))
  .pipe(
    z
      .string()
      .min(REASON_MIN, { error: REASON_MESSAGES.tooShort })
      .max(REASON_MAX, { error: REASON_MESSAGES.tooLong })
      .optional(),
  );

const messageReason = z
  .string({ error: REASON_MESSAGES.required })
  .trim()
  .min(REASON_MIN, { error: REASON_MESSAGES.tooShort })
  .max(MESSAGE_REASON_MAX, { error: REASON_MESSAGES.messageTooLong });

// --------------------------------------------------------------------------------- Pessoas
export const setRoleSchema = z.strictObject({
  userId: id,
  role: z.enum(["student", "admin"]),
  reason: optionalReasonSchema,
});

export const moveUsersSchema = z.strictObject({
  userIds: z.array(id).min(1).max(200),
  classId: id.nullable(),
  reason: optionalReasonSchema,
});

export const suspendUserSchema = z
  .strictObject({
    userId: id,
    until: z.iso.datetime({ offset: true }),
    reason: reasonSchema,
  })
  .refine(
    (input) => {
      const until = Date.parse(input.until);
      const now = Date.now();
      return until > now && until <= now + SUSPENSION_MAX_DAYS * 86_400_000;
    },
    { error: `Escolha uma data entre amanhã e ${SUSPENSION_MAX_DAYS} dias.`, path: ["until"] },
  );

export const userIdSchema = z.strictObject({ userId: id });

export const banUserSchema = z.strictObject({ userId: id, reason: reasonSchema });

export const deleteUserSchema = z.strictObject({
  userId: id,
  confirmName: z.string().trim().min(1).max(40),
  reason: optionalReasonSchema,
});

// --------------------------------------------------------------------------------- Turmas
export const CLASS_NAME_MESSAGES = Object.freeze({
  required: "Dê um nome à turma.",
  length: "Use de 3 a 30 caracteres.",
});

const className = z
  .string()
  .trim()
  .min(1, { error: CLASS_NAME_MESSAGES.required, abort: true })
  .min(3, { error: CLASS_NAME_MESSAGES.length })
  .max(30, { error: CLASS_NAME_MESSAGES.length });

export const createClassSchema = z.strictObject({
  name: className,
  symbol: z.enum(EMBLEM_SYMBOLS),
  color: z.enum(EMBLEM_COLORS),
});

export const updateClassSchema = z.strictObject({
  classId: id,
  name: className,
  symbol: z.enum(EMBLEM_SYMBOLS),
  color: z.enum(EMBLEM_COLORS),
});

export const regenerateInviteCodeSchema = z.strictObject({
  classId: id,
  reason: optionalReasonSchema,
});

// --------------------------------------------------------------------------------- Conteúdo
export const setPublishedSchema = z.strictObject({
  entity: z.enum(["level", "stage", "word", "sentence"]),
  id,
  published: z.boolean(),
  reason: optionalReasonSchema,
});

export const WORD_MESSAGES = Object.freeze({
  en: "Preencha o inglês.",
  pt: "Preencha o português.",
  enLength: "Use no máximo 40 caracteres.",
  ptLength: "Use no máximo 60 caracteres.",
  example: "Preencha a frase (até 160 caracteres).",
  exampleOnce: "A frase em inglês precisa conter a palavra exatamente uma vez.",
  distractors: "Os distratores precisam ser diferentes da palavra e entre si.",
  clue: "A pista tem de 3 a 60 caracteres.",
  emoji: "Código de emoji não encontrado.",
});

const EMOJI_CODE = /^[0-9a-f]{4,6}(-[0-9a-f]{4,6})*$/;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Quantas vezes `word` aparece como palavra inteira em `sentence` (sem diferenciar caixa). */
export function countWholeWord(sentence: string, word: string): number {
  const target = word.trim();
  if (!target) return 0;
  const pattern = new RegExp(
    `(^|[^\\p{L}\\p{N}'])${escapeRegExp(target)}(?=$|[^\\p{L}\\p{N}'])`,
    "giu",
  );
  return [...sentence.matchAll(pattern)].length;
}

const example = z
  .string()
  .trim()
  .min(1, { error: WORD_MESSAGES.example })
  .max(160, { error: WORD_MESSAGES.example });

const distractor = z.string().trim().min(1, { error: WORD_MESSAGES.distractors }).max(60);

export const updateWordSchema = z
  .strictObject({
    wordId: id,
    en: z
      .string()
      .trim()
      .min(1, { error: WORD_MESSAGES.en })
      .max(40, { error: WORD_MESSAGES.enLength }),
    pt: z
      .string()
      .trim()
      .min(1, { error: WORD_MESSAGES.pt })
      .max(60, { error: WORD_MESSAGES.ptLength }),
    partOfSpeech: z.enum(PART_OF_SPEECH_VALUES as [string, ...string[]]),
    emoji: z
      .string()
      .trim()
      .toLowerCase()
      .max(40)
      .transform((value) => (value === "" ? null : value))
      .refine((value) => value === null || EMOJI_CODE.test(value), { error: WORD_MESSAGES.emoji }),
    exampleEn: example,
    examplePt: example,
    distractorsEn: z.tuple([distractor, distractor, distractor]),
    distractorsPt: z.tuple([distractor, distractor, distractor]),
    crosswordClue: z
      .string()
      .trim()
      .min(3, { error: WORD_MESSAGES.clue })
      .max(60, { error: WORD_MESSAGES.clue }),
  })
  .superRefine((input, ctx) => {
    if (countWholeWord(input.exampleEn, input.en) !== 1) {
      ctx.addIssue({ code: "custom", message: WORD_MESSAGES.exampleOnce, path: ["exampleEn"] });
    }
    for (const [field, answer] of [
      ["distractorsEn", input.en],
      ["distractorsPt", input.pt],
    ] as const) {
      const values = [answer, ...input[field]].map((value) => value.toLocaleLowerCase("pt-BR"));
      if (new Set(values).size !== values.length) {
        ctx.addIssue({ code: "custom", message: WORD_MESSAGES.distractors, path: [field] });
      }
    }
  });

const reportStatus = z.enum(["open", "resolved", "dismissed"]);

export const resolveContentReportsSchema = z.strictObject({
  ids: z.array(id).min(1).max(100),
  status: reportStatus,
  note: reasonSchema,
});

// --------------------------------------------------------------------------------- Moderação
export const resolveReportsSchema = z.strictObject({
  reportIds: z.array(id).min(1).max(100),
  status: reportStatus,
  note: reasonSchema,
});

export const deleteMessageSchema = z.strictObject({
  messageId: id,
  reason: messageReason,
  /** Denúncias do grupo que passam a "resolvidas" com o mesmo motivo. */
  reportIds: z.array(id).max(100).default([]),
});

export const restoreMessageSchema = z.strictObject({
  messageId: id,
  /** Denúncias reabertas junto (Desfazer). Exige nota porque `admin_resolve_report` grava texto. */
  reportIds: z.array(id).max(100).default([]),
  note: reasonSchema.optional(),
});

// --------------------------------------------------------------------------------- Configurações
export const SETTINGS_MESSAGES = Object.freeze({
  seasonDates: "Informe as duas datas.",
  seasonOrder: "O fim precisa ser depois do início.",
  seasonLength: "A temporada precisa ter pelo menos 7 dias.",
  perMinute: "Use um número entre 1 e 60.",
  perDay: "Use um número entre 10 e 2.000.",
  perDayGreater: "O limite por dia precisa ser maior que o por minuto.",
});

const day = z.iso.date({ error: SETTINGS_MESSAGES.seasonDates });

export const settingsPatchSchema = z.discriminatedUnion("section", [
  z
    .strictObject({
      section: z.literal("season"),
      seasonStart: day,
      seasonEnd: day,
      reason: optionalReasonSchema,
    })
    .superRefine((input, ctx) => {
      const length = daysBetween(input.seasonStart, input.seasonEnd);
      if (length <= 0) {
        ctx.addIssue({
          code: "custom",
          message: SETTINGS_MESSAGES.seasonOrder,
          path: ["seasonEnd"],
        });
      } else if (length < 6) {
        ctx.addIssue({
          code: "custom",
          message: SETTINGS_MESSAGES.seasonLength,
          path: ["seasonEnd"],
        });
      }
    }),
  z.strictObject({
    section: z.literal("goal"),
    defaultDailyGoal: z.union([z.literal(5), z.literal(10), z.literal(15)]),
    reason: optionalReasonSchema,
  }),
  z
    .strictObject({
      section: z.literal("chat"),
      perMinute: z
        .int({ error: SETTINGS_MESSAGES.perMinute })
        .min(1, { error: SETTINGS_MESSAGES.perMinute })
        .max(60, { error: SETTINGS_MESSAGES.perMinute }),
      perDay: z
        .int({ error: SETTINGS_MESSAGES.perDay })
        .min(10, { error: SETTINGS_MESSAGES.perDay })
        .max(2000, { error: SETTINGS_MESSAGES.perDay }),
      reason: optionalReasonSchema,
    })
    .refine((input) => input.perDay > input.perMinute, {
      error: SETTINGS_MESSAGES.perDayGreater,
      path: ["perDay"],
    }),
  z.strictObject({
    section: z.literal("tutor"),
    enabled: z.boolean(),
    reason: optionalReasonSchema,
  }),
]);

export type SettingsPatchInput = z.input<typeof settingsPatchSchema>;

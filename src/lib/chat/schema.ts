import { z } from "@/lib/zod";

import {
  CHAT_REPORT_DETAILS_MAX,
  CHAT_REPORT_REASONS,
  CHAT_REPORT_TEXT,
  type ChatReportReason,
} from "./report-reasons";

/** Schemas das Server Actions do chat. Só o servidor importa este arquivo (ele traz o Zod). */
const REASON_VALUES = CHAT_REPORT_REASONS.map((r) => r.value) as [
  ChatReportReason,
  ...ChatReportReason[],
];

export const personIdSchema = z.strictObject({ personId: z.guid() });

export const chatReportSchema = z.strictObject({
  target: z.enum(["message", "user"]),
  targetId: z.guid(),
  reason: z.enum(REASON_VALUES, { error: CHAT_REPORT_TEXT.reasonRequired }),
  details: z
    .string()
    .trim()
    .max(CHAT_REPORT_DETAILS_MAX, { error: CHAT_REPORT_TEXT.detailsTooLong })
    .optional()
    .default(""),
});

export type ChatReportInput = z.input<typeof chatReportSchema>;

/** Data ISO vinda do próprio banco (`created_at`/`last_message_at`) e guardada no aparelho. */
const isoInstant = z
  .string()
  .max(40)
  .refine((value) => !Number.isNaN(Date.parse(value)));

/** Não lidas: o mapa "visto até" e a linha de base vivem no localStorage do aparelho (`lib/chat/unread.ts`). */
export const chatUnreadSchema = z.strictObject({
  seen: z
    .record(z.guid(), isoInstant)
    .refine((map) => Object.keys(map).length <= 200, { error: "seen grande demais" }),
  baseline: isoInstant,
});

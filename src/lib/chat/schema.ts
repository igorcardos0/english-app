import { z } from "@/lib/zod";

import {
  CHAT_REPORT_DETAILS_MAX,
  CHAT_REPORT_REASONS,
  CHAT_REPORT_TEXT,
  type ChatReportReason,
} from "./report-reasons";
import { PEOPLE_SEARCH_MAX, PEOPLE_SEARCH_MIN } from "./types";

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

/** Busca de pessoas: 2..40 caracteres depois de aparar e juntar espaços (o mesmo critério da RPC). */
export const peopleSearchSchema = z.strictObject({
  query: z
    .string()
    .max(200)
    .transform((value) => value.replace(/\s+/g, " ").trim())
    .pipe(z.string().min(PEOPLE_SEARCH_MIN).max(PEOPLE_SEARCH_MAX)),
});

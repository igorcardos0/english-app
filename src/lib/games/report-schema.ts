import { z } from "@/lib/zod";

import {
  REPORT_DETAILS_MAX,
  REPORT_MESSAGES,
  REPORT_REASONS,
  toGameCode,
  type ReportReason,
} from "./report-reasons";

/**
 * Schema da Server Action de report (RF-25). Só o servidor importa este arquivo (ele traz o Zod);
 * constantes e conversões puras ficam em `./report-reasons.ts` (usadas também pelo Sheet no cliente).
 */
export {
  REPORT_DETAILS_MAX,
  REPORT_MESSAGES,
  REPORT_REASONS,
  toDbReport,
  toGameCode,
  type DbReportReason,
  type ReportReason,
} from "./report-reasons";

const REASON_VALUES = REPORT_REASONS.map((r) => r.value) as [ReportReason, ...ReportReason[]];
const GAME_CODE_PATTERN = /^[a-z][a-z_]{1,39}$/;

const optionalId = z.guid().nullable();

export const reportContentSchema = z
  .strictObject({
    wordId: optionalId,
    sentenceId: optionalId,
    stageId: optionalId,
    gameCode: z
      .string()
      .max(40)
      .transform(toGameCode)
      .pipe(z.string().regex(GAME_CODE_PATTERN))
      .nullable(),
    reason: z.enum(REASON_VALUES, { error: REPORT_MESSAGES.reasonRequired }),
    details: z
      .string()
      .trim()
      .max(REPORT_DETAILS_MAX, { error: REPORT_MESSAGES.detailsTooLong })
      .optional()
      .default(""),
  })
  .refine(
    (input) =>
      input.wordId !== null ||
      input.sentenceId !== null ||
      input.stageId !== null ||
      input.gameCode !== null,
    { error: REPORT_MESSAGES.failed },
  );

export type ReportContentInput = z.input<typeof reportContentSchema>;

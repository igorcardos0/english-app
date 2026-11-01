"use client";

import { useId, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { InlineAlert } from "@/components/ui/inline-alert";
import { RadioGroup } from "@/components/ui/radio-group";
import { INPUT_CLASSES } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { reportChatAction } from "@/lib/chat/actions";
import {
  CHAT_REPORT_DETAILS_MAX,
  CHAT_REPORT_REASONS,
  CHAT_REPORT_TEXT,
  type ChatReportReason,
} from "@/lib/chat/report-reasons";
import { cn } from "@/lib/utils/cn";

export type ReportTarget =
  | { type: "message"; id: string; personName: string; personId: string | null; quote: string }
  | { type: "user"; id: string; personName: string; personId: string };

export type ReportSheetProps = {
  target: ReportTarget | null;
  onClose(): void;
  /** Toast pós-denúncia oferece "Bloquear {nome}" (chat.md › Denunciar). */
  onRequestBlock?(target: ReportTarget): void;
};

const REASON_OPTIONS = CHAT_REPORT_REASONS.map((r) => ({ value: r.value, label: r.label }));

/**
 * Sheet "Denunciar mensagem" / "Denunciar {nome}" (chat.md › Denunciar). Dialog nativo (sheet inferior no mobile,
 * Dialog `size.dialog` no desktop). O formulário reinicia a cada abertura (só monta com um alvo).
 */
export function ReportSheet({ target, onClose, onRequestBlock }: ReportSheetProps) {
  const [pending, startTransition] = useTransition();
  const title =
    target?.type === "message" ? "Denunciar mensagem" : `Denunciar ${target?.personName ?? ""}`;
  return (
    <Dialog open={target !== null} onClose={onClose} dismissible={!pending} title={title}>
      {target ? (
        <ReportForm
          key={`${target.type}-${target.id}`}
          target={target}
          pending={pending}
          startTransition={startTransition}
          onDone={onClose}
          onRequestBlock={onRequestBlock}
        />
      ) : null}
    </Dialog>
  );
}

function ReportForm({
  target,
  pending,
  startTransition,
  onDone,
  onRequestBlock,
}: {
  target: ReportTarget;
  pending: boolean;
  startTransition: (action: () => Promise<void>) => void;
  onDone(): void;
  onRequestBlock?(target: ReportTarget): void;
}) {
  const toast = useToast();
  const detailsId = useId();
  const counterId = useId();
  const errorId = useId();
  const [reason, setReason] = useState<ChatReportReason | undefined>(undefined);
  const [details, setDetails] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const submit = () => {
    if (pending) return;
    if (!reason) {
      setFieldError(CHAT_REPORT_TEXT.reasonRequired);
      return;
    }
    setFieldError(null);
    setFailure(null);
    startTransition(async () => {
      let result: Awaited<ReturnType<typeof reportChatAction>>;
      try {
        result = await reportChatAction({
          target: target.type,
          targetId: target.id,
          reason,
          details,
        });
      } catch {
        setFailure(CHAT_REPORT_TEXT.network);
        return;
      }
      if (result.ok) {
        const canBlock = onRequestBlock && target.personId;
        toast.show(
          CHAT_REPORT_TEXT.success,
          canBlock
            ? {
                variant: "success",
                action: {
                  label: `Bloquear ${target.personName}`,
                  onClick: () => onRequestBlock(target),
                },
              }
            : { variant: "success" },
        );
        onDone();
      } else if (result.reason === "duplicate") {
        toast.show(result.message, { variant: "info" });
        onDone();
      } else {
        setFailure(result.message);
      }
    });
  };

  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {target.type === "message" ? (
        <blockquote
          lang="en"
          className="line-clamp-3 rounded-md border-l-(length:--bt-border-width-pixel) border-strong bg-surface-sunken px-3 py-2 type-body-sm whitespace-pre-wrap text-fg"
        >
          {target.quote}
        </blockquote>
      ) : null}

      <RadioGroup
        name="chat-report-reason"
        legend={CHAT_REPORT_TEXT.question}
        options={REASON_OPTIONS}
        value={reason}
        onValueChange={(value) => {
          setReason(value);
          setFieldError(null);
        }}
        disabled={pending}
      />
      {fieldError ? (
        <p id={errorId} role="alert" className="flex items-start gap-1 type-body-sm text-fg-danger">
          <Icon name="warning" />
          <span>{fieldError}</span>
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor={detailsId} className="type-label text-fg">
            {CHAT_REPORT_TEXT.details}
          </label>
          <span id={counterId} className="type-caption text-fg-muted">
            {details.length}/{CHAT_REPORT_DETAILS_MAX}
          </span>
        </div>
        <textarea
          id={detailsId}
          name="details"
          rows={3}
          maxLength={CHAT_REPORT_DETAILS_MAX}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
          aria-describedby={counterId}
          disabled={pending}
          className={cn(INPUT_CLASSES, "resize-none py-3")}
        />
      </div>

      {failure ? (
        <InlineAlert
          variant="danger"
          role="alert"
          action={
            <Button variant="secondary" size="sm" type="submit" iconStart="refresh">
              Tentar de novo
            </Button>
          }
        >
          {failure}
        </InlineAlert>
      ) : null}

      <Button
        type="submit"
        variant="danger"
        fullWidth
        loading={pending}
        aria-describedby={fieldError ? errorId : undefined}
      >
        {pending ? "Enviando…" : CHAT_REPORT_TEXT.submit}
      </Button>
      <p className="type-caption text-fg-muted">{CHAT_REPORT_TEXT.note}</p>
    </form>
  );
}

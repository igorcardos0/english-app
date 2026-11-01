"use client";

import { useId, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { RadioGroup } from "@/components/ui/radio-group";
import { INPUT_CLASSES } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { reportContentAction } from "@/lib/games/report-actions";
import {
  REPORT_DETAILS_MAX,
  REPORT_MESSAGES,
  REPORT_REASONS,
  type ReportReason,
} from "@/lib/games/report-reasons";
import { rememberReported, wasReported } from "@/lib/games/reported-content";
import { cn } from "@/lib/utils/cn";

export type ReportTarget = {
  wordId: string | null;
  sentenceId: string | null;
  en: string;
  pt: string;
};

export type ReportContentSheetProps = {
  open: boolean;
  onClose(): void;
  /** Palavras (ou frases) do item; com mais de uma, o Sheet começa por "Qual palavra?". */
  targets: readonly ReportTarget[];
  stageId: string | null;
  /** `game_types.code` (ou o slug do jogo, convertido pela ação). */
  gameCode: string;
};

const REASON_OPTIONS = REPORT_REASONS.map((r) => ({ value: r.value, label: r.label }));

/**
 * Sheet "Reportar erro nesta palavra" (RF-25; jogos/README.md › "Reportar erro"; contrato O2-FE-02 §7.6).
 * Dialog nativo (sheet inferior no mobile). O motor pausa a partida enquanto está aberto.
 * O estado do formulário reinicia a cada abertura (o conteúdo só monta com `open`).
 */
export function ReportContentSheet({
  open,
  onClose,
  targets,
  stageId,
  gameCode,
}: ReportContentSheetProps) {
  const [pending, startTransition] = useTransition();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissible={!pending}
      title="Reportar erro nesta palavra"
    >
      {open ? (
        <ReportForm
          targets={targets}
          stageId={stageId}
          gameCode={gameCode}
          pending={pending}
          startTransition={startTransition}
          onDone={onClose}
        />
      ) : null}
    </Dialog>
  );
}

type FormProps = Omit<ReportContentSheetProps, "open" | "onClose"> & {
  pending: boolean;
  startTransition: (action: () => Promise<void>) => void;
  onDone(): void;
};

function targetLabel(target: ReportTarget, index: number): string {
  return target.wordId ?? target.sentenceId ?? `item-${index}`;
}

function ReportForm({ targets, stageId, gameCode, pending, startTransition, onDone }: FormProps) {
  const toast = useToast();
  const detailsId = useId();
  const counterId = useId();
  const errorId = useId();
  const [targetIndex, setTargetIndex] = useState(0);
  const [reason, setReason] = useState<ReportReason | undefined>(undefined);
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | null>(null);

  const target = targets[targetIndex] ?? targets[0];
  // Memória do aparelho: o formulário só monta com o Sheet aberto (no cliente, depois de uma ação do aluno).
  const alreadyReported = target ? wasReported(target) : false;

  if (!target) {
    return <p className="type-body text-fg-muted">{REPORT_MESSAGES.failed}</p>;
  }

  const submit = () => {
    if (pending) return;
    if (!reason) {
      setError(REPORT_MESSAGES.reasonRequired);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await reportContentAction({
        wordId: target.wordId,
        sentenceId: target.sentenceId,
        stageId,
        gameCode,
        reason,
        details,
      });
      if (result.ok) {
        rememberReported(target);
        toast.show(REPORT_MESSAGES.success, { variant: "success" });
        onDone();
      } else {
        // Dados preservados no formulário; a mensagem fica perto do botão e no Toast.
        setError(result.message);
        toast.show(result.message, { variant: "error" });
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
      {targets.length > 1 ? (
        <RadioGroup
          name="report-target"
          legend="Qual palavra?"
          options={targets.map((t, index) => ({
            value: targetLabel(t, index),
            label: (
              <>
                <span lang="en">{t.en}</span> — {t.pt}
              </>
            ),
          }))}
          value={targetLabel(target, targetIndex)}
          onValueChange={(value) => {
            const index = targets.findIndex((t, i) => targetLabel(t, i) === value);
            if (index >= 0) setTargetIndex(index);
          }}
          disabled={pending}
        />
      ) : null}

      <p className="type-body text-fg">
        <span lang="en" className="font-extrabold">
          {target.en}
        </span>{" "}
        — {target.pt}
      </p>

      {alreadyReported ? (
        <>
          <p role="status" className="flex items-start gap-2 type-body text-fg-muted">
            <Icon name="check" />
            <span>{REPORT_MESSAGES.duplicate}</span>
          </p>
          <Button variant="secondary" fullWidth onClick={onDone}>
            Entendi
          </Button>
        </>
      ) : (
        <>
          <RadioGroup
            name="report-reason"
            legend="O que está errado?"
            options={REASON_OPTIONS}
            value={reason}
            onValueChange={(value) => {
              setReason(value);
              setError(null);
            }}
            disabled={pending}
          />

          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor={detailsId} className="type-label text-fg">
                Conte mais (opcional)
              </label>
              <span id={counterId} className="type-caption text-fg-muted">
                {details.length}/{REPORT_DETAILS_MAX}
              </span>
            </div>
            <textarea
              id={detailsId}
              name="details"
              rows={3}
              maxLength={REPORT_DETAILS_MAX}
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              aria-describedby={counterId}
              disabled={pending}
              className={cn(INPUT_CLASSES, "resize-none py-3")}
            />
          </div>

          {error ? (
            <p
              id={errorId}
              role="alert"
              className="flex items-start gap-1 type-body-sm text-fg-danger"
            >
              <Icon name="warning" />
              <span>{error}</span>
            </p>
          ) : null}

          <Button
            type="submit"
            fullWidth
            loading={pending}
            aria-describedby={error ? errorId : undefined}
          >
            Enviar
          </Button>
        </>
      )}
    </form>
  );
}

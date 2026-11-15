"use client";

import { useState, type ReactNode } from "react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TextField } from "@/components/ui/text-field";
import { REASON_MAX } from "@/lib/admin/labels";
import { reasonError } from "@/lib/admin/reason";

import { TextAreaField } from "./text-area-field";

export type ReasonConfirmDialogProps = {
  open: boolean;
  onCancel: () => void;
  /** Recebe o motivo (aparado; "" quando `withReason=false` ou motivo opcional vazio). Devolva `true` para fechar. */
  onConfirm: (reason: string) => Promise<boolean> | boolean;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  confirmVariant?: "danger" | "primary";
  /** Pede o "Motivo" (só onde a RPC grava texto — contrato §5). */
  withReason?: boolean;
  /** Motivo opcional (RPCs com `p_reason` default null): rótulo "(opcional)", vazio vale; com texto, 5..máx. */
  reasonOptional?: boolean;
  reasonLabel?: string;
  reasonMax?: number;
  /** Confirmação digitada (Excluir conta: o nome de exibição). */
  typedConfirmation?: { label: string; expected: string };
  /** Campos extras acima do motivo (prazo, Select de turma…). */
  children?: ReactNode;
  /** Os campos extras são válidos (habilita o botão). */
  extraValid?: boolean;
  loading?: boolean;
};

/**
 * ConfirmDialog do admin (componentes.md › ConfirmDialog, variantes "com motivo" e "confirmação digitada").
 * O motivo é validado aqui (5..máx.; opcional com `reasonOptional`) e de novo no servidor; em erro o Dialog fica
 * aberto com o texto mantido.
 */
export function ReasonConfirmDialog({
  open,
  onCancel,
  onConfirm,
  title,
  description,
  confirmLabel,
  confirmVariant = "danger",
  withReason = true,
  reasonOptional = false,
  reasonLabel = reasonOptional ? "Motivo (opcional)" : "Motivo",
  reasonMax = REASON_MAX,
  typedConfirmation,
  children,
  extraValid = true,
  loading = false,
}: ReasonConfirmDialogProps) {
  const [reason, setReason] = useState("");
  const [typed, setTyped] = useState("");
  const [touched, setTouched] = useState(false);

  const error = withReason ? reasonError(reason, reasonMax, reasonOptional) : null;
  const typedOk = !typedConfirmation || typed.trim() === typedConfirmation.expected;

  function reset() {
    setReason("");
    setTyped("");
    setTouched(false);
  }

  async function confirm() {
    setTouched(true);
    if (error || !typedOk || !extraValid) return;
    const close = await onConfirm(withReason ? reason.trim() : "");
    if (close) reset();
  }

  return (
    <ConfirmDialog
      open={open}
      onCancel={() => {
        reset();
        onCancel();
      }}
      onConfirm={confirm}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      confirmVariant={confirmVariant}
      loading={loading}
      confirmDisabled={!typedOk || !extraValid}
    >
      <div className="flex flex-col gap-4">
        {children}
        {withReason ? (
          <TextAreaField
            label={reasonLabel}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            onBlur={() => setTouched(true)}
            maxLength={reasonMax}
            showCounter
            required={!reasonOptional}
            error={touched ? error : null}
            help={
              reasonOptional
                ? `Até ${reasonMax} caracteres. Vai para a auditoria.`
                : `Entre 5 e ${reasonMax} caracteres. Vai para a auditoria.`
            }
          />
        ) : null}
        {typedConfirmation ? (
          <TextField
            label={typedConfirmation.label}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        ) : null}
      </div>
    </ConfirmDialog>
  );
}

"use client";

import type { ReactNode } from "react";

import { Button, type ButtonVariant } from "./button";
import { Dialog } from "./dialog";

export type ConfirmDialogProps = {
  open: boolean;
  /** Cancelar (botão, Esc ou scrim). Ignorado enquanto `loading`. */
  onCancel: () => void;
  onConfirm: () => void;
  /** A pergunta ("Sair da conta?"). */
  title: ReactNode;
  /** A consequência. */
  description?: ReactNode;
  children?: ReactNode;
  /** Verbo da ação ("Sair", "Sair sem salvar"). */
  confirmLabel: string;
  cancelLabel?: string;
  /** `danger` para destrutivo/irreversível (padrão). */
  confirmVariant?: Extract<ButtonVariant, "danger" | "primary">;
  /** Ação em andamento: botão de confirmar em loading, nada fecha. */
  loading?: boolean;
  /** Desabilita a confirmação (ex.: confirmação digitada ainda não bate). */
  confirmDisabled?: boolean;
};

/**
 * Confirmação de ação destrutiva (componentes.md › ConfirmDialog): foco inicial em "Cancelar",
 * Esc cancela, o foco volta ao gatilho. Variantes "com motivo" e "confirmação digitada" usam `children`.
 */
export function ConfirmDialog({
  open,
  onCancel,
  onConfirm,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel = "Cancelar",
  confirmVariant = "danger",
  loading = false,
  confirmDisabled = false,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!loading) onCancel();
      }}
      role="alertdialog"
      title={title}
      description={description}
      hideCloseButton
      dismissible={!loading}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading} data-autofocus="">
            {cancelLabel}
          </Button>
          <Button
            variant={confirmVariant}
            onClick={onConfirm}
            loading={loading}
            disabled={confirmDisabled}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Dialog>
  );
}

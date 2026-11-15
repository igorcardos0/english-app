"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

import { IconButton } from "./icon-button";

export type DialogProps = {
  open: boolean;
  /** Pedido de fechar (Esc, scrim, botão fechar). O pai decide e passa `open=false`. */
  onClose: () => void;
  title: ReactNode;
  /** Texto de apoio abaixo do título (`aria-describedby`). */
  description?: ReactNode;
  children?: ReactNode;
  /** Ações do rodapé (primária por último no desktop; no mobile empilha com a primária em cima). */
  footer?: ReactNode;
  /** Sem botão fechar no canto (ConfirmDialog e celebração). */
  hideCloseButton?: boolean;
  /** Fechar pelo scrim (padrão: sim). Desligue durante envio. */
  dismissible?: boolean;
  /** `alertdialog` para confirmações de ação destrutiva (ConfirmDialog). */
  role?: "dialog" | "alertdialog";
  className?: string;
};

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Modal acessível sobre `<dialog>` nativo (A14): `showModal()` torna o resto da página inerte, Esc fecha,
 * o foco inicial vai para `[data-autofocus]` (ou o 1º elemento interativo) e volta ao gatilho ao fechar.
 * No mobile abre como sheet inferior; a partir de `sm`, centralizado com largura `size.dialog`.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  hideCloseButton = false,
  dismissible = true,
  role,
  className,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      // Foco inicial: [data-autofocus] → opção marcada → 1º interativo do corpo → 1º interativo (A14).
      const target =
        dialog.querySelector<HTMLElement>("[data-autofocus]") ??
        dialog.querySelector<HTMLElement>("[data-dialog-body] input:checked") ??
        dialog.querySelector<HTMLElement>(`[data-dialog-body] :is(${FOCUSABLE})`) ??
        dialog.querySelector<HTMLElement>(FOCUSABLE);
      target?.focus();
    } else if (!open && dialog.open) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
      returnFocusRef.current?.focus();
      returnFocusRef.current = null;
    }
  }, [open]);

  // Desmontado ainda aberto (ex.: fim da fila de celebrações): devolve o foco ao gatilho do mesmo jeito.
  useEffect(() => {
    const dialog = dialogRef.current;
    return () => {
      if (dialog?.open) returnFocusRef.current?.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      role={role === "alertdialog" ? "alertdialog" : undefined}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        // Esc: o pai fecha (mantém `open` como fonte da verdade).
        event.preventDefault();
        if (dismissible) onCloseRef.current();
      }}
      onClick={(event) => {
        if (dismissible && event.target === event.currentTarget) onCloseRef.current();
      }}
      className={cn(
        "z-(--bt-z-modal) m-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-sheet-bg) p-0 text-fg shadow-pixel-md",
        "sm:m-auto sm:max-w-dialog sm:rounded-(--bt-card-radius)",
        "pb-[env(safe-area-inset-bottom)]",
        className,
      )}
    >
      <div className="flex flex-col gap-4 p-(--bt-card-padding)">
        <div className="flex items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1 pt-2">
            <h2 id={titleId} className="type-h3 text-fg">
              {title}
            </h2>
            {description ? (
              <div id={descriptionId} className="type-body text-fg-muted">
                {description}
              </div>
            ) : null}
          </div>
          {hideCloseButton ? null : (
            <IconButton
              label="Fechar"
              glyph="close"
              onClick={() => onCloseRef.current()}
              disabled={!dismissible}
            />
          )}
        </div>
        {children ? <div data-dialog-body="">{children}</div> : null}
        {footer ? (
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">{footer}</div>
        ) : null}
      </div>
    </dialog>
  );
}

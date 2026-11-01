import { useId, type InputHTMLAttributes, type ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

import { Icon } from "./icon";

export const INPUT_CLASSES =
  "block w-full min-h-(--bt-input-height) rounded-(--bt-input-radius) border-pixel border-(--bt-input-border) bg-(--bt-input-bg) px-4 type-body text-(--bt-input-fg) " +
  "placeholder:text-(--bt-input-placeholder) focus:border-(--bt-input-border-focus) " +
  "aria-invalid:border-(--bt-input-border-error) disabled:cursor-not-allowed disabled:bg-disabled disabled:text-fg-disabled read-only:bg-surface-sunken";

export type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className"> & {
  /** Rótulo visível (placeholder não é rótulo — A9). */
  label: string;
  /** Texto de ajuda abaixo do campo (`aria-describedby`). */
  help?: ReactNode;
  /** Mensagem de erro: borda danger + glifo warning + `aria-invalid` (A9). */
  error?: string | null;
  /** Mostra "{n}/{maxLength}" à direita do rótulo (exige `maxLength` e `value`). */
  showCounter?: boolean;
  /** Elemento dentro do campo, à direita (ex.: botão mostrar senha do PasswordField). */
  endAdornment?: ReactNode;
  id?: string;
  className?: string;
};

/** Campo de texto (componentes.md › TextField). Funciona em Server e Client Components. */
export function TextField({
  label,
  help,
  error,
  showCounter = false,
  endAdornment,
  id,
  className,
  maxLength,
  value,
  ...inputProps
}: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? `campo-${autoId}`;
  const helpId = help ? `${inputId}-ajuda` : undefined;
  const errorId = error ? `${inputId}-erro` : undefined;
  const describedBy = [errorId, helpId].filter(Boolean).join(" ") || undefined;
  const length = typeof value === "string" ? value.length : 0;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={inputId} className="type-label text-fg">
          {label}
        </label>
        {showCounter && maxLength ? (
          <span aria-hidden="true" className="type-caption text-fg-muted">
            {length}/{maxLength}
          </span>
        ) : null}
      </div>
      <div className="relative">
        <input
          id={inputId}
          className={cn(INPUT_CLASSES, endAdornment ? "pr-14" : undefined)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          maxLength={maxLength}
          value={value}
          {...inputProps}
        />
        {endAdornment ? (
          <div className="absolute inset-y-0 right-1 flex items-center">{endAdornment}</div>
        ) : null}
      </div>
      {error ? (
        <p id={errorId} className="flex items-start gap-1 type-body-sm text-fg-danger">
          <Icon name="warning" />
          <span>{error}</span>
        </p>
      ) : null}
      {help ? (
        <p id={helpId} className="type-body-sm text-fg-muted">
          {help}
        </p>
      ) : null}
    </div>
  );
}

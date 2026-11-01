import { useId, type InputHTMLAttributes, type ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

import { Icon } from "./icon";

export type CheckboxProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "id" | "className"
> & {
  /** Rótulo clicável (pode conter links, ex.: "Li e aceito os Termos"). */
  label: ReactNode;
  help?: ReactNode;
  error?: string | null;
  id?: string;
  className?: string;
};

/**
 * Caixa de seleção nativa (componentes.md › Checkbox): caixa `size.icon-sm` num alvo de 44, marcada em
 * `color.bg.brand` + glifo check. Espaço alterna; `aria-invalid` + erro ligado por `aria-describedby`.
 */
export function Checkbox({ label, help, error, id, className, ...inputProps }: CheckboxProps) {
  const autoId = useId();
  const inputId = id ?? `caixa-${autoId}`;
  const helpId = help ? `${inputId}-ajuda` : undefined;
  const errorId = error ? `${inputId}-erro` : undefined;
  const describedBy = [errorId, helpId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div className="flex items-start gap-3">
        {/* O alvo de 44 px inteiro também marca a caixa (A2). */}
        <label
          htmlFor={inputId}
          className="relative inline-flex size-touch-target shrink-0 cursor-pointer items-center justify-center"
        >
          <input
            id={inputId}
            type="checkbox"
            className={cn(
              "peer size-icon-sm cursor-pointer appearance-none rounded-sm border-pixel border-strong bg-surface",
              "checked:border-line-brand checked:bg-brand aria-invalid:border-line-danger disabled:cursor-not-allowed disabled:bg-disabled",
            )}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            {...inputProps}
          />
          <span className="pointer-events-none absolute inset-0 hidden items-center justify-center text-fg-on-brand peer-checked:flex">
            <Icon name="check" />
          </span>
        </label>
        <label htmlFor={inputId} className="cursor-pointer py-2.5 type-body text-fg">
          {label}
        </label>
      </div>
      {error ? (
        <p id={errorId} className="flex items-start gap-1 pl-14 type-body-sm text-fg-danger">
          <Icon name="warning" />
          <span>{error}</span>
        </p>
      ) : null}
      {help ? (
        <p id={helpId} className="pl-14 type-body-sm text-fg-muted">
          {help}
        </p>
      ) : null}
    </div>
  );
}

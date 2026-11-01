import { useId, type ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

type SwitchProps = {
  label: ReactNode;
  description?: ReactNode;
  checked: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  /** Ícone decorativo à esquerda (padrão ListItem). */
  leading?: ReactNode;
  className?: string;
};

/**
 * Interruptor (componentes.md › Switch): `role="switch"` + `aria-checked`, Espaço/Enter alternam,
 * estado também em texto ("Ligado"/"Desligado") — cor nunca sozinha. A linha toda é o alvo.
 */
export function Switch({
  label,
  description,
  checked,
  onCheckedChange,
  disabled = false,
  leading,
  className,
}: SwitchProps) {
  const id = useId();
  const labelId = `${id}-rotulo`;
  const descriptionId = description ? `${id}-descricao` : undefined;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelId}
      aria-describedby={descriptionId}
      disabled={disabled}
      onClick={onCheckedChange ? () => onCheckedChange(!checked) : undefined}
      className={cn(
        "flex w-full min-h-touch-target-comfortable cursor-pointer items-center gap-3 px-4 py-3 text-left",
        "transition-colors duration-(--bt-duration-fast) hover:bg-surface-raised disabled:cursor-not-allowed disabled:hover:bg-transparent",
        className,
      )}
    >
      {leading ? <span className="flex shrink-0 items-center text-fg-muted">{leading}</span> : null}
      <span className="flex min-w-0 flex-1 flex-col">
        <span id={labelId} className="type-body font-bold text-fg">
          {label}
        </span>
        {description ? (
          <span id={descriptionId} className="type-body-sm text-fg-muted">
            {description}
          </span>
        ) : null}
      </span>
      <span aria-hidden="true" className="type-caption text-fg-muted">
        {checked ? "Ligado" : "Desligado"}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex h-7 w-12 shrink-0 items-center rounded-sm border-pixel p-0.5 transition-colors duration-(--bt-duration-fast)",
          checked ? "border-line-brand bg-brand" : "border-strong bg-disabled",
          disabled && "opacity-60",
        )}
      >
        <span
          className={cn(
            "size-5 rounded-sm bg-surface shadow-pixel-sm transition-transform duration-(--bt-duration-fast) ease-pixel",
            checked && "translate-x-5",
          )}
        />
      </span>
    </button>
  );
}

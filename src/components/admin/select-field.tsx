import { useId, type SelectHTMLAttributes } from "react";

import { Icon } from "@/components/ui/icon";
import { INPUT_CLASSES } from "@/components/ui/text-field";
import { cn } from "@/lib/utils/cn";

export type SelectOption = { value: string; label: string; disabled?: boolean };

type SelectFieldProps = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  "id" | "className" | "children"
> & {
  label: string;
  options: readonly SelectOption[];
  /** Opção vazia no topo ("Selecionar turma"). */
  placeholder?: string;
  help?: string;
  error?: string | null;
  hideLabel?: boolean;
  id?: string;
  className?: string;
};

/** Select nativo (componentes.md › Select: `<select>` nativo é aceitável) com rótulo visível e glifo chevron-down. */
export function SelectField({
  label,
  options,
  placeholder,
  help,
  error,
  hideLabel = false,
  id,
  className,
  ...rest
}: SelectFieldProps) {
  const autoId = useId();
  const fieldId = id ?? `selecao-${autoId}`;
  const helpId = help ? `${fieldId}-ajuda` : undefined;
  const errorId = error ? `${fieldId}-erro` : undefined;
  const describedBy = [errorId, helpId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <label htmlFor={fieldId} className={cn("type-label text-fg", hideLabel && "sr-only")}>
        {label}
      </label>
      <div className="relative">
        <select
          id={fieldId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(INPUT_CLASSES, "cursor-pointer appearance-none pr-12")}
          {...rest}
        >
          {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-fg-muted">
          <Icon name="chevron-down" />
        </span>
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

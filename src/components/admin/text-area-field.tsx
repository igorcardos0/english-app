import { useId, type TextareaHTMLAttributes } from "react";

import { Icon } from "@/components/ui/icon";
import { INPUT_CLASSES } from "@/components/ui/text-field";
import { cn } from "@/lib/utils/cn";

type TextAreaFieldProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id" | "className"> & {
  label: string;
  help?: string;
  error?: string | null;
  /** Mostra "{n}/{maxLength}" (exige `maxLength` e `value`). */
  showCounter?: boolean;
  id?: string;
  className?: string;
};

/** TextField `multiline` (componentes.md › TextField): rótulo visível, ajuda e erro ligados por `aria-describedby`. */
export function TextAreaField({
  label,
  help,
  error,
  showCounter = false,
  id,
  className,
  maxLength,
  value,
  rows = 3,
  ...rest
}: TextAreaFieldProps) {
  const autoId = useId();
  const fieldId = id ?? `area-${autoId}`;
  const helpId = help ? `${fieldId}-ajuda` : undefined;
  const errorId = error ? `${fieldId}-erro` : undefined;
  const describedBy = [errorId, helpId].filter(Boolean).join(" ") || undefined;
  const length = typeof value === "string" ? value.length : 0;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={fieldId} className="type-label text-fg">
          {label}
        </label>
        {showCounter && maxLength ? (
          <span aria-hidden="true" className="type-caption text-fg-muted">
            {length}/{maxLength}
          </span>
        ) : null}
      </div>
      <textarea
        id={fieldId}
        rows={rows}
        maxLength={maxLength}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(INPUT_CLASSES, "py-3")}
        {...rest}
      />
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

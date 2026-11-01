import { useId, type ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

import { Icon, type GlyphName } from "./icon";

export type RadioOption<T extends string> = {
  value: T;
  label: ReactNode;
  /** Texto de apoio (cards) ou rótulo acessível mais completo ("10 minutos por dia, regular"). */
  description?: ReactNode;
  glyph?: GlyphName;
  disabled?: boolean;
};

type BaseProps<T extends string> = {
  /** Nome do grupo (também o `name` enviado no formulário). */
  name: string;
  /** Rótulo do grupo (`<legend>`). */
  legend: ReactNode;
  /** Esconde o legend visualmente (continua lido pelo leitor de tela). */
  hideLegend?: boolean;
  options: ReadonlyArray<RadioOption<T>>;
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  disabled?: boolean;
  className?: string;
};

/*
 * Rádios nativos: setas movem e selecionam, Tab entra/sai do grupo e o formulário recebe o valor — sem JS.
 * O <input> fica visualmente oculto; o cartão mostra seleção (borda pixel brand + fundo subtle + check) e foco.
 */
function useGroupIds(name: string) {
  const id = useId();
  return `${name}-${id}`;
}

export type RadioGroupProps<T extends string> = BaseProps<T> & {
  /** `cards` (meta diária, aparência) empilhados; `inline` lado a lado a partir de `sm`. */
  layout?: "cards" | "inline";
};

/** Opções exclusivas em cartões (componentes.md › RadioGroup). */
export function RadioGroup<T extends string>({
  name,
  legend,
  hideLegend = false,
  options,
  value,
  defaultValue,
  onValueChange,
  disabled,
  layout = "cards",
  className,
}: RadioGroupProps<T>) {
  const groupId = useGroupIds(name);
  return (
    <fieldset className={cn("min-w-0", className)} disabled={disabled}>
      <legend className={cn("mb-2 type-label text-fg", hideLegend && "sr-only")}>{legend}</legend>
      <div className={cn("grid gap-2", layout === "inline" && "sm:auto-cols-fr sm:grid-flow-col")}>
        {options.map((option) => {
          const optionId = `${groupId}-${option.value}`;
          return (
            <label
              key={option.value}
              htmlFor={optionId}
              className={cn(
                "group relative flex min-h-touch-target-comfortable cursor-pointer items-center gap-3 rounded-md border-pixel border-default bg-surface px-4 py-3",
                "transition-colors duration-(--bt-duration-fast) hover:bg-surface-raised",
                "has-[:checked]:border-line-brand has-[:checked]:bg-brand-subtle",
                "has-[:focus-visible]:focus-ring",
                "has-[:disabled]:cursor-not-allowed has-[:disabled]:bg-disabled has-[:disabled]:text-fg-disabled",
              )}
            >
              <input
                id={optionId}
                type="radio"
                name={name}
                value={option.value}
                className="sr-only"
                disabled={option.disabled}
                {...(value !== undefined ? { checked: value === option.value } : {})}
                {...(defaultValue !== undefined
                  ? { defaultChecked: defaultValue === option.value }
                  : {})}
                onChange={onValueChange ? () => onValueChange(option.value) : undefined}
                readOnly={value !== undefined && !onValueChange}
              />
              {option.glyph ? <Icon name={option.glyph} /> : null}
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="type-body font-extrabold text-fg">{option.label}</span>
                {option.description ? (
                  <span className="type-body-sm text-fg-muted">{option.description}</span>
                ) : null}
              </span>
              <span className="invisible text-fg-brand group-has-[:checked]:visible">
                <Icon name="check" />
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Filtro exclusivo de 2–3 opções em trilho (componentes.md › SegmentedControl). */
export function SegmentedControl<T extends string>({
  name,
  legend,
  hideLegend = true,
  options,
  value,
  defaultValue,
  onValueChange,
  disabled,
  className,
}: BaseProps<T>) {
  const groupId = useGroupIds(name);
  return (
    <fieldset className={cn("min-w-0", className)} disabled={disabled}>
      <legend className={cn("mb-2 type-label text-fg", hideLegend && "sr-only")}>{legend}</legend>
      <div className="flex gap-1 rounded-pill bg-(--bt-tab-bg) p-1">
        {options.map((option) => {
          const optionId = `${groupId}-${option.value}`;
          return (
            <label
              key={option.value}
              htmlFor={optionId}
              className={cn(
                "relative flex min-h-touch-target flex-1 cursor-pointer items-center justify-center gap-2 rounded-pill px-3 type-label text-(--bt-tab-fg)",
                "transition-colors duration-(--bt-duration-fast)",
                "has-[:checked]:bg-(--bt-tab-bg-selected) has-[:checked]:text-(--bt-tab-fg-selected) has-[:checked]:shadow-pixel-sm",
                "has-[:focus-visible]:focus-ring",
                "has-[:disabled]:cursor-not-allowed has-[:disabled]:text-fg-disabled",
              )}
            >
              <input
                id={optionId}
                type="radio"
                name={name}
                value={option.value}
                className="sr-only"
                disabled={option.disabled}
                {...(value !== undefined ? { checked: value === option.value } : {})}
                {...(defaultValue !== undefined
                  ? { defaultChecked: defaultValue === option.value }
                  : {})}
                onChange={onValueChange ? () => onValueChange(option.value) : undefined}
                readOnly={value !== undefined && !onValueChange}
              />
              {option.glyph ? <Icon name={option.glyph} /> : null}
              <span>{option.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

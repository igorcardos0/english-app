"use client";

import Link from "next/link";
import { useRef, type KeyboardEvent, type MouseEvent } from "react";

import { Icon, type GlyphName } from "@/components/ui/icon";
import { cn } from "@/lib/utils/cn";

export type SegmentOption<T extends string> = {
  value: T;
  label: string;
  href: string;
  glyph?: GlyphName;
};

type SegmentedControlProps<T extends string> = {
  /** Nome acessível do grupo. */
  label: string;
  options: readonly SegmentOption<T>[];
  value: T;
  /** Navega (dentro de uma transição do pai). Sem JS, o link funciona sozinho. */
  onSelect: (option: SegmentOption<T>) => void;
  className?: string;
};

/**
 * SegmentedControl (componentes.md): `role="radiogroup"` com `role="radio"` (setas movem e selecionam; roving tabindex).
 * Cada segmento é um link real para a URL do filtro (filtros na URL, ranking-turmas.md) — o nome acessível vem do texto
 * visível (sem `aria-label` divergente, contrato §9). Altura ≥ touch target.
 */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onSelect,
  className,
}: SegmentedControlProps<T>) {
  const refs = useRef(new Map<T, HTMLAnchorElement>());

  function select(option: SegmentOption<T>) {
    if (option.value !== value) onSelect(option);
  }

  function onClick(event: MouseEvent<HTMLAnchorElement>, option: SegmentOption<T>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
      return;
    event.preventDefault();
    select(option);
  }

  function onKeyDown(event: KeyboardEvent<HTMLAnchorElement>, index: number) {
    const last = options.length - 1;
    let next: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown")
      next = index === last ? 0 : index + 1;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp")
      next = index === 0 ? last : index - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    else if (event.key === " ") {
      event.preventDefault();
      const current = options[index];
      if (current) select(current);
      return;
    }
    if (next === null) return;
    event.preventDefault();
    const option = options[next];
    if (!option) return;
    refs.current.get(option.value)?.focus();
    select(option);
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("flex w-full gap-1 rounded-pill bg-(--bt-tab-bg) p-1", className)}
    >
      {options.map((option, index) => {
        const checked = option.value === value;
        return (
          <Link
            key={option.value}
            ref={(node) => {
              if (node) refs.current.set(option.value, node);
              else refs.current.delete(option.value);
            }}
            href={option.href}
            scroll={false}
            prefetch={false}
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={(event) => onClick(event, option)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              "inline-flex min-h-touch-target min-w-0 flex-1 items-center justify-center gap-1.5 rounded-pill px-2 text-center type-label",
              "transition-colors duration-(--bt-duration-fast) focus-visible:outline-offset-1",
              checked
                ? "bg-(--bt-tab-bg-selected) text-(--bt-tab-fg-selected) shadow-pixel-sm"
                : "text-(--bt-tab-fg) hover:text-fg",
            )}
          >
            {option.glyph ? (
              <span aria-hidden="true" className="shrink-0">
                <Icon name={option.glyph} />
              </span>
            ) : null}
            <span className="min-w-0">{option.label}</span>
          </Link>
        );
      })}
    </div>
  );
}

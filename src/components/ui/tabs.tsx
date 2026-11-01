"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

export type TabItem<T extends string> = { value: T; label: string };

type TabsProps<T extends string> = {
  /** `aria-label` do tablist. */
  label: string;
  /** Ids estáveis: `${idPrefix}-tab-${value}` e `${idPrefix}-panel-${value}`. */
  idPrefix: string;
  items: readonly TabItem<T>[];
  value: T;
  onValueChange: (value: T) => void;
  className?: string;
};

export function tabId(idPrefix: string, value: string): string {
  return `${idPrefix}-tab-${value}`;
}

export function panelId(idPrefix: string, value: string): string {
  return `${idPrefix}-panel-${value}`;
}

/**
 * Abas (componentes.md › Tabs): padrão WAI-ARIA com roving tabindex — só a aba ativa está na ordem do Tab;
 * ←/→ movem (com volta), Home/End vão às pontas; ativação automática (mover já seleciona).
 */
export function Tabs<T extends string>({
  label,
  idPrefix,
  items,
  value,
  onValueChange,
  className,
}: TabsProps<T>) {
  const refs = useRef(new Map<T, HTMLButtonElement>());

  function focusAndSelect(next: T) {
    onValueChange(next);
    refs.current.get(next)?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = items.length - 1;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = index === last ? 0 : index + 1;
    else if (event.key === "ArrowLeft") nextIndex = index === 0 ? last : index - 1;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = last;
    if (nextIndex === null) return;
    event.preventDefault();
    const next = items[nextIndex];
    if (next) focusAndSelect(next.value);
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      aria-orientation="horizontal"
      className={cn(
        "flex max-w-full gap-1 overflow-x-auto rounded-md bg-(--bt-tab-bg) p-1",
        className,
      )}
    >
      {items.map((item, index) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            ref={(node) => {
              if (node) refs.current.set(item.value, node);
              else refs.current.delete(item.value);
            }}
            type="button"
            role="tab"
            id={tabId(idPrefix, item.value)}
            aria-selected={selected}
            aria-controls={panelId(idPrefix, item.value)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onValueChange(item.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              "flex min-h-touch-target shrink-0 cursor-pointer items-center justify-center rounded-sm border-pixel border-transparent px-4 type-label whitespace-nowrap text-(--bt-tab-fg)",
              "transition-colors duration-(--bt-duration-fast) focus-visible:focus-ring",
              selected &&
                "border-line-brand bg-(--bt-tab-bg-selected) text-(--bt-tab-fg-selected) shadow-pixel-sm",
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

/** Painel de uma aba. Os inativos ficam `hidden` (fora da árvore de acessibilidade) mas montados. */
export function TabPanel({
  idPrefix,
  value,
  active,
  children,
}: {
  idPrefix: string;
  value: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <div
      role="tabpanel"
      id={panelId(idPrefix, value)}
      aria-labelledby={tabId(idPrefix, value)}
      hidden={!active}
      tabIndex={0}
      className="focus-visible:focus-ring rounded-md"
    >
      {children}
    </div>
  );
}

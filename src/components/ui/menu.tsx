"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils/cn";

import { Icon, type GlyphName } from "./icon";
import { IconButton } from "./icon-button";

export type MenuItem = {
  id: string;
  /** Texto visível = nome acessível (sem `aria-label` divergente). */
  label: string;
  onSelect: () => void;
  glyph?: GlyphName;
  /** Texto `color.fg.danger`. */
  destructive?: boolean;
  disabled?: boolean;
};

export type MenuProps = {
  /** Nome acessível do botão gatilho, ex.: "Mais ações para Ana". */
  label: string;
  items: readonly MenuItem[];
  /** Padrão `more-vertical`. */
  triggerGlyph?: GlyphName;
  /** Lado do gatilho em que o popover se alinha (padrão `end`). */
  align?: "start" | "end";
  className?: string;
};

/** ≥ md abre como popover; abaixo, como sheet inferior (componentes.md › Menu). */
const POPOVER_QUERY = "(min-width: 48rem)";
const GAP_PX = 4;

type Placement =
  | { mode: "sheet" }
  | { mode: "popover"; top?: number; bottom?: number; left?: number; right?: number };

function computePlacement(trigger: HTMLElement, align: "start" | "end"): Placement {
  if (typeof window.matchMedia !== "function" || !window.matchMedia(POPOVER_QUERY).matches) {
    return { mode: "sheet" };
  }
  const rect = trigger.getBoundingClientRect();
  const below = window.innerHeight - rect.bottom;
  const vertical =
    below >= rect.top
      ? { top: rect.bottom + GAP_PX }
      : { bottom: window.innerHeight - rect.top + GAP_PX };
  const horizontal =
    align === "end" ? { right: window.innerWidth - rect.right } : { left: rect.left };
  return { mode: "popover", ...vertical, ...horizontal };
}

/**
 * Menu de ações de contexto (padrão WAI-ARIA "menu button"): gatilho IconButton com `aria-haspopup="menu"` e
 * `aria-expanded`; lista `role="menu"` com `menuitem`s; setas, Home/End e letra inicial movem o foco; Enter/Espaço
 * escolhe; Esc e Tab fecham, e o foco volta ao gatilho. No mobile abre como sheet inferior com scrim.
 */
export function Menu({
  label,
  items,
  triggerGlyph = "more-vertical",
  align = "end",
  className,
}: MenuProps) {
  const [placement, setPlacement] = useState<Placement | null>(null);
  const open = placement !== null;
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  /** Camada do menu em portal no `main#conteudo` (ou `<body>`): fora do contexto de empilhamento de quem usa o Menu. */
  const layerRef = useRef<HTMLDivElement>(null);
  /** Item que recebe o foco ao abrir: "first" (clique/Enter/↓) ou "last" (↑). */
  const initialFocus = useRef<"first" | "last">("first");
  const menuId = useId();

  const trigger = useCallback(
    () => rootRef.current?.querySelector<HTMLButtonElement>("button[aria-haspopup]") ?? null,
    [],
  );

  const enabledItems = useCallback(
    () =>
      Array.from(
        listRef.current?.querySelectorAll<HTMLButtonElement>(
          '[role="menuitem"]:not([aria-disabled="true"])',
        ) ?? [],
      ),
    [],
  );

  const close = useCallback(
    (returnFocus: boolean) => {
      setPlacement(null);
      if (returnFocus) trigger()?.focus();
    },
    [trigger],
  );

  function openMenu(focus: "first" | "last") {
    const button = trigger();
    if (!button) return;
    initialFocus.current = focus;
    setPlacement(computePlacement(button, align));
  }

  // Foco inicial no 1º (ou último) item habilitado assim que a lista existe.
  useLayoutEffect(() => {
    if (!open) return;
    const list = enabledItems();
    const target = initialFocus.current === "last" ? list.at(-1) : list[0];
    (target ?? listRef.current)?.focus();
  }, [open, enabledItems]);

  // Fecha ao tocar fora e ao redimensionar. Ao rolar (ex.: a lista do chat recebe mensagem), o popover acompanha o
  // gatilho e fecha só se ele sair da tela; o sheet (fixo, com scrim) não muda.
  const sheet = placement?.mode === "sheet";
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !layerRef.current?.contains(target)) close(false);
    }
    function onScroll(event: Event) {
      if (sheet || listRef.current?.contains(event.target as Node)) return;
      const button = trigger();
      const rect = button?.getBoundingClientRect();
      if (!button || !rect || rect.bottom < 0 || rect.top > window.innerHeight) {
        close(false);
        return;
      }
      setPlacement(computePlacement(button, align));
    }
    const onResize = () => close(false);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open, sheet, close, trigger, align]);

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      openMenu("first");
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      openMenu("last");
    }
  }

  function onListKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const list = enabledItems();
    if (list.length === 0) return;
    const index = list.indexOf(document.activeElement as HTMLButtonElement);
    const focusAt = (next: number) => list[(next + list.length) % list.length]?.focus();
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        focusAt(index + 1);
        return;
      case "ArrowUp":
        event.preventDefault();
        focusAt(index < 0 ? list.length - 1 : index - 1);
        return;
      case "Home":
        event.preventDefault();
        focusAt(0);
        return;
      case "End":
        event.preventDefault();
        focusAt(list.length - 1);
        return;
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        close(true);
        return;
      case "Tab":
        close(false);
        return;
      default:
        if (event.key.length === 1 && /\S/.test(event.key)) {
          const letter = event.key.toLocaleLowerCase("pt-BR");
          const ordered = [...list.slice(index + 1), ...list.slice(0, index + 1)];
          ordered
            .find((item) => item.textContent?.trim().toLocaleLowerCase("pt-BR").startsWith(letter))
            ?.focus();
        }
    }
  }

  function select(item: MenuItem) {
    if (item.disabled) return;
    close(true);
    item.onSelect();
  }

  const popoverStyle: CSSProperties | undefined =
    placement?.mode === "popover"
      ? {
          top: placement.top,
          bottom: placement.bottom,
          left: placement.left,
          right: placement.right,
        }
      : undefined;

  return (
    <div ref={rootRef} className={cn("relative inline-flex", className)}>
      <IconButton
        label={label}
        glyph={triggerGlyph}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => (open ? close(false) : openMenu("first"))}
        onKeyDown={onTriggerKeyDown}
      />
      {open
        ? createPortal(
            <div ref={layerRef}>
              {placement.mode === "sheet" ? (
                <div
                  aria-hidden="true"
                  className="fixed inset-0 z-(--bt-z-overlay) bg-(--bt-sheet-scrim)"
                  onClick={() => close(true)}
                />
              ) : null}
              <div
                ref={listRef}
                id={menuId}
                role="menu"
                aria-label={label}
                tabIndex={-1}
                onKeyDown={onListKeyDown}
                style={popoverStyle}
                className={cn(
                  "fixed z-(--bt-z-overlay) flex flex-col border-hairline border-default bg-surface-raised p-1 text-fg shadow-pixel-md",
                  placement.mode === "sheet"
                    ? "inset-x-0 bottom-0 max-h-[90dvh] overflow-y-auto rounded-t-(--bt-card-radius) px-2 pt-3 pb-[calc(env(safe-area-inset-bottom)+var(--bt-space-2))]"
                    : "max-h-[60dvh] min-w-56 overflow-y-auto rounded-md",
                )}
              >
                {placement.mode === "sheet" ? (
                  <span
                    aria-hidden="true"
                    className="mx-auto mb-2 h-1 w-10 shrink-0 rounded-pill bg-strong"
                  />
                ) : null}
                {items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    aria-disabled={item.disabled || undefined}
                    onClick={() => select(item)}
                    className={cn(
                      "flex min-h-touch-target-comfortable w-full items-center gap-3 rounded-sm px-3 text-left type-body font-bold",
                      "hover:bg-surface-sunken focus-visible:bg-surface-sunken",
                      "aria-disabled:cursor-not-allowed aria-disabled:text-fg-disabled",
                      item.destructive ? "text-fg-danger" : "text-fg",
                    )}
                  >
                    {item.glyph ? <Icon name={item.glyph} /> : null}
                    <span className="min-w-0 flex-1">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>,
            document.getElementById("conteudo") ?? document.body,
          )
        : null}
    </div>
  );
}

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils/cn";

import { Icon, type GlyphName } from "./icon";

export type ToastVariant = "success" | "error" | "info";

export type ToastOptions = {
  variant?: ToastVariant;
  /** Ação opcional (link-botão). Toast com ação não some sozinho. */
  action?: { label: string; onClick: () => void };
};

type ToastItem = {
  id: number;
  message: string;
  variant: ToastVariant;
  action?: ToastOptions["action"];
};

export type ToastApi = {
  /** Mostra um Toast (fila: no máximo 1 visível). */
  show: (message: string, options?: ToastOptions) => void;
  dismiss: () => void;
};

const ToastContext = createContext<ToastApi | null>(null);

const GLYPH: Record<ToastVariant, GlyphName> = { success: "check", error: "warning", info: "info" };
const FALLBACK_VISIBLE_MS = 6000;

/** `duration.toast-visible` (tempo de leitura; não zera com movimento reduzido). */
function visibleDuration(): number {
  if (typeof window === "undefined") return FALLBACK_VISIBLE_MS;
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue("--bt-duration-toast-visible")
    .trim();
  const ms = raw.endsWith("ms")
    ? Number.parseFloat(raw)
    : raw.endsWith("s")
      ? Number.parseFloat(raw) * 1000
      : Number.NaN;
  return Number.isFinite(ms) && ms > 0 ? ms : FALLBACK_VISIBLE_MS;
}

/**
 * Provedor de Toasts + região `aria-live="polite"` global (A5). Monte uma vez por layout de área
 * (`(app)`, admin; a rodada 2 pode montar em `(auth)`). Erros bloqueantes não usam Toast (InlineAlert).
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const [paused, setPaused] = useState(false);
  const current = queue[0];

  const dismiss = useCallback(() => {
    setPaused(false);
    setQueue((items) => items.slice(1));
  }, []);

  const show = useCallback((message: string, options: ToastOptions = {}) => {
    const item: ToastItem = {
      id: nextId.current++,
      message,
      variant: options.variant ?? "success",
      action: options.action,
    };
    setQueue((items) => [...items, item]);
  }, []);

  useEffect(() => {
    if (!current || current.action || paused) return;
    const timer = window.setTimeout(dismiss, visibleDuration());
    return () => window.clearTimeout(timer);
  }, [current, paused, dismiss]);

  const api = useMemo<ToastApi>(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext value={api}>
      {children}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={cn(
          "pointer-events-none fixed inset-x-0 z-(--bt-z-toast) flex justify-center px-gutter",
          "bottom-[calc(var(--bt-size-bottom-nav)+env(safe-area-inset-bottom)+var(--bt-space-4))]",
          "lg:inset-x-auto lg:right-6 lg:bottom-6 lg:justify-end",
        )}
      >
        {current ? (
          <div
            key={current.id}
            className="pointer-events-auto flex w-full max-w-dialog items-center gap-3 rounded-md bg-(--bt-toast-bg) py-2 pr-1 pl-4 text-(--bt-toast-fg) shadow-pixel-md"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
          >
            <Icon name={GLYPH[current.variant]} />
            <p className="min-w-0 flex-1 py-2 type-body-sm">{current.message}</p>
            {current.action ? (
              <button
                type="button"
                className="min-h-touch-target rounded-md px-3 type-label text-(--bt-toast-fg) underline"
                onClick={() => {
                  current.action?.onClick();
                  dismiss();
                }}
              >
                {current.action.label}
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Fechar aviso"
              className="inline-flex size-touch-target shrink-0 items-center justify-center rounded-md text-(--bt-toast-fg)"
              onClick={dismiss}
            >
              <Icon name="close" />
            </button>
          </div>
        ) : null}
      </div>
    </ToastContext>
  );
}

/** Hook dos Toasts: `const toast = useToast(); toast.show("Meta atualizada.")`. */
export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast() precisa de <ToastProvider> acima na árvore.");
  return context;
}

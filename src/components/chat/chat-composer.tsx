"use client";

import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type Ref,
} from "react";

import { IconButton } from "@/components/ui/icon-button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { INPUT_CLASSES } from "@/components/ui/text-field";
import { COUNTER_FROM, CHAT_TEXT, MESSAGE_MAX_LENGTH } from "@/lib/chat/types";
import { counterText, counterThreshold } from "@/lib/chat/send-errors";
import { cn } from "@/lib/utils/cn";

export type ChatComposerHandle = {
  /** Devolve o texto recusado ao campo (só se o aluno não começou outro). */
  restore(text: string): void;
  focus(): void;
};

export type ChatComposerProps = {
  ref?: Ref<ChatComposerHandle>;
  /** Rascunho por sala neste aparelho (localStorage). */
  draftKey: string;
  onSubmit(text: string): void;
  /** Erro do último envio (InlineAlert `role="alert"` acima do campo). */
  alert?: string | null;
  /** Campo inteiro desativado (ex.: limite do dia), com o motivo em texto. */
  disabledReason?: string | null;
  /** Só o envio desativado (ex.: sem conexão, contagem do limite por minuto), com o motivo em texto. */
  sendBlockedReason?: string | null;
  /** ↑ com o campo vazio foca a última mensagem. */
  onArrowUpEmpty?(): void;
};

const MAX_LINES = 5;
const DRAFT_PREFIX = "bt-chat-draft:";
/** Enter envia só com teclado físico, a partir de `md` (no teclado virtual, Enter quebra linha). */
const PHYSICAL_KEYBOARD_QUERY = "(min-width: 48rem) and (hover: hover) and (pointer: fine)";

const noopSubscribe = () => () => {};

function readDraft(key: string): string {
  try {
    return window.localStorage.getItem(DRAFT_PREFIX + key) ?? "";
  } catch {
    return "";
  }
}

function writeDraft(key: string, text: string) {
  try {
    if (text.trim() === "") window.localStorage.removeItem(DRAFT_PREFIX + key);
    else window.localStorage.setItem(DRAFT_PREFIX + key, text.slice(0, MESSAGE_MAX_LENGTH * 2));
  } catch {
    // sem armazenamento: o rascunho só vive na tela
  }
}

function enterSends(): boolean {
  return (
    typeof window.matchMedia === "function" && window.matchMedia(PHYSICAL_KEYBOARD_QUERY).matches
  );
}

/**
 * ChatComposer (componentes.md, chat.md › Sala): textarea "Mensagem" que cresce de 1 a 5 linhas, contador a partir
 * de 400 (anunciado só ao passar de 450 e de 500), IconButton "Enviar mensagem". Estados que desativam explicam o
 * motivo em texto ligado por `aria-describedby`. Sobe com o teclado (safe area no rodapé).
 */
export function ChatComposer({
  ref,
  draftKey,
  onSubmit,
  alert,
  disabledReason,
  sendBlockedReason,
  onArrowUpEmpty,
}: ChatComposerProps) {
  // Rascunho lido depois da hidratação (o servidor não conhece o aparelho): sem divergência de HTML.
  const storedDraft = useSyncExternalStore(
    noopSubscribe,
    () => readDraft(draftKey),
    () => "",
  );
  const [edited, setEdited] = useState<string | null>(null);
  const text = edited ?? storedDraft;
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fieldId = useId();
  const counterId = useId();
  const reasonId = useId();
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => writeDraft(draftKey, text), 300);
    return () => window.clearTimeout(timer);
  }, [draftKey, text]);

  // Cresce até 5 linhas; depois rola por dentro.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const style = window.getComputedStyle(el);
    const line = Number.parseFloat(style.lineHeight) || 24;
    const padding =
      (Number.parseFloat(style.paddingTop) || 0) + (Number.parseFloat(style.paddingBottom) || 0);
    const max = line * MAX_LINES + padding;
    el.style.height = `${Math.min(el.scrollHeight, max)}px`;
    el.style.overflowY = el.scrollHeight > max ? "auto" : "hidden";
  }, [text]);

  function change(value: string) {
    // Anúncio do contador só ao cruzar 450 e 500 (subindo).
    const before = counterThreshold(text.length, MESSAGE_MAX_LENGTH);
    const after = counterThreshold(value.length, MESSAGE_MAX_LENGTH);
    if (after > before) {
      setAnnouncement(
        after === 2
          ? `Passou do limite de ${MESSAGE_MAX_LENGTH} caracteres.`
          : `Faltam ${MESSAGE_MAX_LENGTH - value.length} caracteres.`,
      );
    }
    setEdited(value);
  }

  const submit = useCallback(() => {
    if (disabledReason || sendBlockedReason) return;
    const body = text.trim();
    if (body === "" || text.length > MESSAGE_MAX_LENGTH) return;
    onSubmit(body);
    setEdited("");
    writeDraft(draftKey, "");
  }, [disabledReason, sendBlockedReason, text, onSubmit, draftKey]);

  useImperativeHandle(
    ref,
    () => ({
      restore(value: string) {
        setEdited((current) => ((current ?? storedDraft).trim() === "" ? value : current));
      },
      focus() {
        textareaRef.current?.focus();
      },
    }),
    [storedDraft],
  );

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      if (enterSends()) {
        event.preventDefault();
        submit();
      }
      return;
    }
    if (event.key === "Escape") {
      event.currentTarget.blur();
      return;
    }
    if (event.key === "ArrowUp" && text === "" && onArrowUpEmpty) {
      event.preventDefault();
      onArrowUpEmpty();
    }
  }

  const length = text.length;
  const showCounter = length >= COUNTER_FROM;
  const over = length > MESSAGE_MAX_LENGTH;
  const reason = disabledReason ?? sendBlockedReason ?? null;
  const describedBy = [showCounter ? counterId : null, reason ? reasonId : null]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="flex flex-col gap-2 border-t-(length:--bt-border-width-default) border-default bg-canvas px-gutter pt-3 pb-[calc(env(safe-area-inset-bottom)+var(--bt-space-3))]">
      {alert ? (
        <InlineAlert variant="danger" role="alert">
          {alert}
        </InlineAlert>
      ) : null}
      <form
        className="flex items-end gap-2"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <label htmlFor={fieldId} className="sr-only">
            {CHAT_TEXT.composerLabel}
          </label>
          <textarea
            ref={textareaRef}
            id={fieldId}
            name="mensagem"
            lang="en"
            rows={1}
            value={text}
            placeholder={CHAT_TEXT.composerPlaceholder}
            onChange={(event) => change(event.target.value)}
            onKeyDown={onKeyDown}
            disabled={Boolean(disabledReason)}
            aria-invalid={over || undefined}
            aria-describedby={describedBy || undefined}
            autoComplete="off"
            className={cn(INPUT_CLASSES, "resize-none py-2.5")}
          />
        </div>
        <IconButton
          type="submit"
          label={CHAT_TEXT.send}
          glyph="send"
          variant="secondary"
          disabled={Boolean(reason) || over}
          aria-describedby={reason ? reasonId : undefined}
        />
      </form>
      {showCounter || reason ? (
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          {reason ? (
            <p id={reasonId} className="type-body-sm text-fg-muted">
              {reason}
            </p>
          ) : (
            <span />
          )}
          {showCounter ? (
            <p
              id={counterId}
              className={cn("ml-auto type-caption", over ? "text-fg-danger" : "text-fg-muted")}
            >
              {counterText(length, MESSAGE_MAX_LENGTH)}
            </p>
          ) : null}
        </div>
      ) : null}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

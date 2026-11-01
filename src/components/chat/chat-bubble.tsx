"use client";

import { useRef, type PointerEvent } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { Menu, type MenuItem } from "@/components/ui/menu";
import { CHAT_TEXT, type ChatMessage } from "@/lib/chat/types";
import { formatTime } from "@/lib/chat/timeline";
import { cn } from "@/lib/utils/cn";

export type BubbleAuthor = { name: string; avatarKey: string; removed: boolean };

export type ChatBubbleProps = {
  message: ChatMessage;
  own: boolean;
  author: BubbleAuthor;
  /** 1ª de um grupo do mesmo autor (< 5 min): mostra Avatar + nome (só de outras pessoas). */
  firstOfGroup: boolean;
  /** Itens do Menu da mensagem (vazio = sem Menu). */
  menuItems: readonly MenuItem[];
  onRetry?(message: ChatMessage): void;
};

const LONG_PRESS_MS = 500;

/**
 * ChatBubble (componentes.md › ChatBubble): `own` à direita, `other` à esquerda, `removed` (moderação) e
 * `author-removed`. Conteúdo é **texto puro** renderizado pelo React — quebras de linha preservadas, URL nunca vira
 * link (SR-FE-15). Cada mensagem é um `article` "{autor}, {hora}" focável pelas setas (roving na lista).
 * Toque longo (500 ms) abre o Menu.
 */
export function ChatBubble({
  message,
  own,
  author,
  firstOfGroup,
  menuItems,
  onRetry,
}: ChatBubbleProps) {
  const articleRef = useRef<HTMLElement>(null);
  const pressTimer = useRef<number | null>(null);
  const removed = message.deletedAt !== null;
  const time = formatTime(message.createdAt);
  const authorLabel = own ? CHAT_TEXT.you : author.removed ? CHAT_TEXT.removedUser : author.name;
  const showAuthor = !own && firstOfGroup;

  function cancelPress() {
    if (pressTimer.current !== null) window.clearTimeout(pressTimer.current);
    pressTimer.current = null;
  }

  function onPointerDown(event: PointerEvent) {
    if (event.pointerType !== "touch" || menuItems.length === 0) return;
    cancelPress();
    pressTimer.current = window.setTimeout(() => {
      articleRef.current?.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
    }, LONG_PRESS_MS);
  }

  return (
    <article
      ref={articleRef}
      tabIndex={-1}
      aria-label={`${authorLabel}, ${time}`}
      data-message-id={message.id}
      className={cn(
        "group flex items-start gap-2 rounded-md outline-offset-2",
        own ? "flex-row-reverse" : "flex-row",
        firstOfGroup ? "mt-3" : "mt-1",
      )}
    >
      {own ? null : showAuthor ? (
        <Avatar avatarKey={author.avatarKey} removed={author.removed} size="sm" className="mt-5" />
      ) : (
        <span
          aria-hidden="true"
          className="w-[calc(var(--bt-size-avatar-sm)+2*var(--bt-border-width-pixel))] shrink-0"
        />
      )}
      <div
        className={cn("flex max-w-[80%] min-w-0 flex-col gap-1", own ? "items-end" : "items-start")}
      >
        {showAuthor ? (
          <p className="type-caption font-extrabold text-fg-muted">{authorLabel}</p>
        ) : null}
        <div
          onPointerDown={onPointerDown}
          onPointerUp={cancelPress}
          onPointerLeave={cancelPress}
          onPointerCancel={cancelPress}
          className={cn(
            "flex max-w-full flex-col gap-1 rounded-md border-hairline px-3 py-2",
            removed
              ? "border-default bg-transparent text-(--bt-chat-bubble-removed-fg)"
              : own
                ? "border-transparent bg-(--bt-chat-bubble-own-bg) text-(--bt-chat-bubble-own-fg)"
                : "border-transparent bg-(--bt-chat-bubble-other-bg) text-(--bt-chat-bubble-other-fg)",
            message.status === "failed" && "border-pixel border-line-danger",
          )}
        >
          {removed ? (
            <p className="flex items-center gap-2 type-body-sm italic">
              <Icon name="shield" />
              <span>{CHAT_TEXT.removed}</span>
            </p>
          ) : (
            <p lang="en" className="type-body break-words whitespace-pre-wrap">
              {message.body}
            </p>
          )}
          <p className="flex items-center justify-end gap-1 type-caption">
            {message.status === "sending" ? (
              <span>{CHAT_TEXT.sending}</span>
            ) : message.status === "failed" ? null : (
              <>
                <span>{time}</span>
                {own ? <Icon name="check" /> : null}
              </>
            )}
          </p>
        </div>
        {message.status === "failed" && onRetry ? (
          <button
            type="button"
            onClick={() => onRetry(message)}
            className="flex min-h-touch-target items-center gap-1 rounded-md px-2 type-body-sm font-bold text-fg-danger"
          >
            <Icon name="warning" />
            <span>{CHAT_TEXT.failed}</span>
          </button>
        ) : null}
      </div>
      {menuItems.length > 0 ? (
        <Menu
          label={`Ações da mensagem de ${authorLabel}, ${time}`}
          items={menuItems}
          className="opacity-0 transition-opacity duration-(--bt-duration-fast) group-focus-within:opacity-100 group-hover:opacity-100 has-[[aria-expanded=true]]:opacity-100 [@media(hover:none)]:opacity-100"
        />
      ) : null}
    </article>
  );
}

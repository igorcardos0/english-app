"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";

import { Avatar } from "@/components/ui/avatar";
import { ComingSoonBadge } from "@/components/ui/badge";
import { IllustratedIcon } from "@/components/ui/brand-image";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Emblem } from "@/components/ui/emblem";
import { Icon } from "@/components/ui/icon";
import { InlineAlert } from "@/components/ui/inline-alert";
import type { ChatListRoom } from "@/lib/chat/queries";
import { formatPreviewTime } from "@/lib/chat/timeline";
import { badgeText, unreadPhrase } from "@/lib/chat/unread";
import { cn } from "@/lib/utils/cn";

import { useChatUnread } from "./use-chat-unread";

export type ChatRoomListProps = {
  rooms: readonly ChatListRoom[];
  /** Suspensão do chat (InlineAlert warning no topo). */
  suspendedText?: string | null;
  /** id prefixo dos headings (a lista aparece 2× no DOM em /chat: página < lg e coluna ≥ lg). */
  idPrefix: string;
};

const ITEM =
  "relative flex min-h-touch-target-comfortable w-full items-center gap-3 rounded-md px-3 py-2 text-left text-fg no-underline " +
  "transition-colors duration-(--bt-duration-fast) hover:bg-surface-raised";

function GroupTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="px-3 type-label text-fg-muted uppercase">
      {children}
    </h2>
  );
}

/**
 * Lista de salas (chat.md › Lista): grupos Salas · Privadas · Outros, cada item é um único link (nome acessível
 * vindo do conteúdo: título, não lidas, prévia, hora). ↑/↓ movem entre os itens (roving tabindex); Tab sai.
 * Não lidas são do aparelho, calculadas depois da hidratação (badge em posição reservada à direita).
 */
const noopSubscribe = () => () => {};

/** Relógio do aparelho com resolução de 1 min (snapshot estável entre renderizações). */
let minuteCache = 0;
function clientMinute(): number {
  const t = Date.now();
  if (t - minuteCache >= 60_000) minuteCache = t;
  return minuteCache;
}

export function ChatRoomList({ rooms, suspendedText, idPrefix }: ChatRoomListProps) {
  const pathname = usePathname();
  const unread = useChatUnread();
  // Horas relativas ("ontem") só no cliente, com o relógio do aparelho (evita divergência de hidratação).
  const now = useSyncExternalStore(noopSubscribe, clientMinute, () => null);
  const [active, setActive] = useState(0);
  const [newOpen, setNewOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const general = rooms.filter((r) => r.kind === "general");
  const classRoom = rooms.find((r) => r.kind === "class");
  const direct = rooms.filter((r) => r.kind === "direct");

  const ordered = [...general, ...(classRoom ? [classRoom] : []), ...direct];
  const tutorIndex = ordered.length;

  function links(): HTMLAnchorElement[] {
    return Array.from(listRef.current?.querySelectorAll<HTMLAnchorElement>("a[data-room]") ?? []);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    const list = links();
    const index = list.indexOf(document.activeElement as HTMLAnchorElement);
    if (index < 0) return;
    event.preventDefault();
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? list.length - 1
          : Math.min(list.length - 1, Math.max(0, index + (event.key === "ArrowDown" ? 1 : -1)));
    setActive(next);
    list[next]?.focus();
  }

  function item(room: ChatListRoom, index: number) {
    const count = unread?.perRoom[room.id] ?? 0;
    const current = pathname === room.href;
    const leading =
      room.kind === "general" ? (
        <span className="inline-flex size-avatar-sm shrink-0 items-center justify-center rounded-md bg-brand-subtle text-fg-brand">
          <Icon name="hash" />
        </span>
      ) : room.kind === "class" ? (
        <Emblem symbol={room.emblem?.symbol} color={room.emblem?.color} size="sm" />
      ) : (
        <Avatar avatarKey={room.avatarKey} removed={room.removed} size="sm" />
      );
    return (
      <li key={room.id}>
        <Link
          href={room.href}
          data-room=""
          tabIndex={index === active ? 0 : -1}
          onFocus={() => setActive(index)}
          aria-current={current ? "page" : undefined}
          className={cn(ITEM, current && "bg-brand-subtle")}
        >
          {leading}
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 truncate type-body font-bold">{room.title}</span>
              {room.previewAt && now !== null ? (
                <span className="shrink-0 type-caption text-fg-muted">
                  <span className="sr-only">, </span>
                  {formatPreviewTime(room.previewAt, now)}
                </span>
              ) : null}
            </span>
            {room.preview ? (
              <span className="truncate type-body-sm text-fg-muted">
                <span className="sr-only">, última: </span>
                {room.preview}
              </span>
            ) : null}
          </span>
          {count > 0 ? (
            <span className="inline-flex min-w-6 shrink-0 items-center justify-center rounded-pill bg-(--bt-badge-new-bg) px-1.5 type-caption font-extrabold text-(--bt-badge-new-fg)">
              <span aria-hidden="true">{badgeText(count)}</span>
              <span className="sr-only">, {unreadPhrase(count)}</span>
            </span>
          ) : null}
        </Link>
      </li>
    );
  }

  return (
    <div ref={listRef} onKeyDown={onKeyDown} className="flex flex-col gap-(--bt-space-stack-md)">
      {suspendedText ? <InlineAlert variant="warning">{suspendedText}</InlineAlert> : null}

      <section aria-labelledby={`${idPrefix}-salas`} className="flex flex-col gap-1">
        <GroupTitle id={`${idPrefix}-salas`}>Salas</GroupTitle>
        <ul className="flex flex-col gap-1">
          {general.map((room, i) => item(room, i))}
          {classRoom ? (
            item(classRoom, general.length)
          ) : (
            <li className={cn(ITEM, "hover:bg-transparent")}>
              <span className="inline-flex size-avatar-sm shrink-0 items-center justify-center rounded-md bg-surface-sunken text-fg-muted">
                <Icon name="users" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="type-body font-bold text-fg-muted">Minha turma</span>
                <span className="type-body-sm text-fg-muted">
                  Entre numa turma para conversar com ela.{" "}
                  <Link href="/turma/entrar" className="font-bold text-fg-link underline">
                    Entrar numa turma
                  </Link>
                </span>
              </span>
            </li>
          )}
        </ul>
      </section>

      <section aria-labelledby={`${idPrefix}-privadas`} className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <GroupTitle id={`${idPrefix}-privadas`}>Privadas</GroupTitle>
          <Button variant="ghost" size="sm" iconStart="plus" onClick={() => setNewOpen(true)}>
            Nova
          </Button>
        </div>
        {direct.length === 0 ? (
          <p className="px-3 type-body-sm text-fg-muted">Nenhuma conversa privada ainda.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {direct.map((room, i) => item(room, general.length + (classRoom ? 1 : 0) + i))}
          </ul>
        )}
      </section>

      <section aria-labelledby={`${idPrefix}-outros`} className="flex flex-col gap-1">
        <GroupTitle id={`${idPrefix}-outros`}>Outros</GroupTitle>
        <ul className="flex flex-col gap-1">
          <li>
            <Link
              href="/tutor"
              data-room=""
              tabIndex={tutorIndex === active ? 0 : -1}
              onFocus={() => setActive(tutorIndex)}
              className={ITEM}
            >
              <IllustratedIcon path="features/ai-tutor" size={32} />
              <span className="min-w-0 flex-1 truncate type-body font-bold">Tutor de IA</span>
              <ComingSoonBadge />
              <Icon name="chevron-right" className="text-fg-muted" />
            </Link>
          </li>
        </ul>
      </section>

      <Dialog
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Nova mensagem privada"
        footer={
          <>
            <Button variant="secondary" onClick={() => setNewOpen(false)}>
              Fechar
            </Button>
            <ButtonLink href="/ranking" onClick={() => setNewOpen(false)}>
              Ir para o ranking
            </ButtonLink>
          </>
        }
      >
        <p className="type-body text-fg">
          Você também pode abrir o perfil de alguém no ranking e tocar em Enviar mensagem.
        </p>
      </Dialog>
    </div>
  );
}

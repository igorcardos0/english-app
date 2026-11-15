"use client";

import type { RoomKind } from "@/lib/chat/types";
import { badgeText, roomPhrase } from "@/lib/chat/unread";

import { useChatUnread, useSeedChatUnread } from "./use-chat-unread";

export type HomeChatRoom = {
  id: string;
  kind: RoomKind;
  title: string;
  /** Não lidas do servidor no render (0..100). */
  unreadCount: number;
};

/** "{n} novas na {sala}[ e mais {m} em outras conversas]." ou a frase padrão. */
export function homeChatText(
  rooms: readonly HomeChatRoom[],
  perRoom: Readonly<Record<string, number>> | null,
): string {
  let best: { room: HomeChatRoom; count: number } | null = null;
  let total = 0;
  for (const room of rooms) {
    const count = perRoom ? (perRoom[room.id] ?? 0) : room.unreadCount;
    total += count;
    if (count > 0 && (!best || count > best.count)) best = { room, count };
  }
  if (!best) return "Nenhuma mensagem nova. Pratique inglês conversando com outros alunos.";
  const others = total - best.count;
  return `${badgeText(best.count)} ${best.count === 1 ? "nova" : "novas"} na ${roomPhrase(best.room)}${
    others > 0 ? ` e mais ${badgeText(others)} em outras conversas` : ""
  }.`;
}

/**
 * Linha de atividade do card "Chat" do Início (inicio.md: "{n} novas na {sala}"). As não lidas vêm do servidor no
 * SSR (sem CLS e sem esperar a hidratação) e semeiam o estado da aba (header e trilho sem nova consulta); depois,
 * vale o estado da aba (uma sala lida some na hora).
 */
export function HomeChatActivity({ rooms }: { rooms: readonly HomeChatRoom[] }) {
  const unread = useChatUnread();
  useSeedChatUnread(rooms);
  return (
    <p className="min-h-[1lh] type-body-sm text-fg-muted">
      {homeChatText(rooms, unread?.perRoom ?? null)}
    </p>
  );
}

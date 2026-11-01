"use client";

import type { RoomKind } from "@/lib/chat/types";

import { useChatUnread } from "./use-chat-unread";

export type HomeChatRoom = {
  id: string;
  kind: RoomKind;
  title: string;
  lastMessageAt: string | null;
};

function roomPhrase(room: HomeChatRoom): string {
  if (room.kind === "general") return "sala geral";
  if (room.kind === "class") return "sala da turma";
  return `conversa com ${room.title}`;
}

/**
 * Linha de atividade do card "Chat" do Início (inicio.md: "{n} novas na {sala}"). Não lidas são do aparelho e
 * aparecem depois da hidratação; até lá (e sem novas) a frase padrão ocupa a mesma linha (sem CLS).
 */
export function HomeChatActivity({ rooms }: { rooms: readonly HomeChatRoom[] }) {
  const unread = useChatUnread();
  let best: { room: HomeChatRoom; count: number } | null = null;
  for (const room of rooms) {
    const count = unread?.perRoom[room.id] ?? 0;
    if (count > 0 && (!best || count > best.count)) best = { room, count };
  }
  const total = unread?.total ?? 0;
  const text = best
    ? `${best.count > 9 ? "9+" : best.count} ${best.count === 1 ? "nova" : "novas"} na ${roomPhrase(best.room)}${
        total > best.count ? ` e mais ${total - best.count} em outras conversas` : ""
      }.`
    : "Nenhuma mensagem nova. Pratique inglês conversando com outros alunos.";
  return <p className="min-h-[1lh] type-body-sm text-fg-muted">{text}</p>;
}

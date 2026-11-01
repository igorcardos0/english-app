import type { Metadata } from "next";

import { ChatForbidden, ChatRoomScreen } from "@/components/chat/chat-room-screen";
import { getGeneralRoomId } from "@/lib/chat/queries";

export const metadata: Metadata = { title: "Geral · Chat" };

/** Sala geral (chat.md › Sala): todo aluno autenticado não banido. */
export default async function GeneralRoomPage() {
  const roomId = await getGeneralRoomId();
  if (!roomId) return <ChatForbidden />;
  return (
    <ChatRoomScreen
      room={{ id: roomId, kind: "general", title: "Geral" }}
      emptyText="Ninguém falou nada ainda. Que tal dizer Hi?"
    />
  );
}

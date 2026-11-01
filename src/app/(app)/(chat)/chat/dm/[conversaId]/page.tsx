import type { Metadata } from "next";

import { ChatForbidden, ChatRoomScreen } from "@/components/chat/chat-room-screen";
import { getDirectRoom } from "@/lib/chat/queries";

export const metadata: Metadata = { title: "Conversa privada · Chat" };

/** Conversa privada (chat.md › Sala): só os 2 participantes. Sala alheia ou inexistente → sem permissão. */
export default async function DirectRoomPage({
  params,
}: {
  params: Promise<{ conversaId: string }>;
}) {
  const { conversaId } = await params;
  const room = await getDirectRoom(conversaId);
  if (room.status !== "ok") return <ChatForbidden />;
  return (
    <ChatRoomScreen
      room={{ id: conversaId, kind: "direct", title: "Conversa privada" }}
      otherUserId={room.otherUserId}
      emptyText={(name) => `Diga oi para ${name} em inglês.`}
    />
  );
}

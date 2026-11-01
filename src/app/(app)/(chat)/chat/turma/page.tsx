import type { Metadata } from "next";

import { ChatForbidden, ChatRoomScreen } from "@/components/chat/chat-room-screen";
import { getMyClass } from "@/lib/chat/queries";

export const metadata: Metadata = { title: "Minha turma · Chat" };

/** Sala da turma (chat.md › Sala): só membros. Sem turma → "Você não participa desta conversa.". */
export default async function ClassRoomPage() {
  const myClass = await getMyClass();
  if (!myClass?.roomId) return <ChatForbidden />;
  const members =
    myClass.members === null
      ? null
      : `${myClass.members} ${myClass.members === 1 ? "aluno" : "alunos"}`;
  return (
    <ChatRoomScreen
      room={{ id: myClass.roomId, kind: "class", title: myClass.name, subtitle: members }}
      emptyText="Comece a conversa da turma em inglês."
    />
  );
}

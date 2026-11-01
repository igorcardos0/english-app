import { IllustratedIcon } from "@/components/ui/brand-image";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { getMyChatRooms } from "@/lib/chat/queries";

import { HomeChatActivity } from "./home-chat-activity";

/**
 * Card "Chat" do Início (inicio.md, RF-04): última atividade + "Abrir chat". Server Component sem props; busca os
 * próprios dados (`get_my_chat_rooms`, memorizado por requisição). As não lidas são deste aparelho (contrato
 * O3-FE-03 §8 item 2) e entram no cliente depois da hidratação.
 */
export async function HomeChatCard() {
  const rooms = (await getMyChatRooms()) ?? [];
  return (
    <Card aria-labelledby="inicio-chat">
      <div className="flex items-start gap-3">
        <IllustratedIcon path="features/chat" size={64} className="shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <CardTitle id="inicio-chat">Chat</CardTitle>
          <HomeChatActivity
            rooms={rooms.map((r) => ({
              id: r.id,
              kind: r.kind,
              title: r.kind === "direct" ? (r.otherDisplayName ?? "usuário removido") : r.title,
              lastMessageAt: r.lastMessageAt,
            }))}
          />
          <ButtonLink href="/chat" variant="secondary" className="self-start">
            Abrir chat
          </ButtonLink>
        </div>
      </div>
    </Card>
  );
}

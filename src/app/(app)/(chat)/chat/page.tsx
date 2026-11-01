import type { Metadata } from "next";

import { ChatRoomList } from "@/components/chat/chat-room-list";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { RetryButton } from "@/components/study/retry-button";
import { getChatListData, getChatModeration } from "@/lib/chat/queries";
import { chatSuspendedMessage } from "@/lib/errors";

export const metadata: Metadata = { title: "Chat" };

/**
 * Lista de salas (chat.md › Lista; RF-12). Sub-rota: o `h1` "Chat" está no AppHeader. < lg a lista é esta página
 * (com a BottomNav); ≥ lg a lista fica na coluna do layout e aqui aparece "Escolha uma conversa".
 */
export default async function ChatListPage() {
  const [list, moderation] = await Promise.all([getChatListData(), getChatModeration()]);
  const suspendedText = moderation.suspendedUntil
    ? `${chatSuspendedMessage(moderation.suspendedUntil)} Você pode ler, mas não pode enviar mensagens.`
    : null;

  return (
    <>
      <div className="mx-auto flex w-full max-w-app flex-1 flex-col gap-(--bt-space-stack-md) px-gutter pt-4 pb-[calc(var(--bt-size-bottom-nav)+env(safe-area-inset-bottom)+var(--bt-space-6))] lg:hidden">
        {list ? (
          <ChatRoomList rooms={list.rooms} idPrefix="lista" suspendedText={suspendedText} />
        ) : (
          <ErrorState
            description="Não deu para carregar suas conversas."
            action={<RetryButton />}
          />
        )}
      </div>
      <div className="hidden flex-1 items-center justify-center px-gutter lg:flex">
        {list ? (
          <EmptyState
            mascot="happy"
            title="Escolha uma conversa"
            description="Abra a sala geral, a da sua turma ou uma conversa privada para praticar inglês."
          />
        ) : (
          <ErrorState
            description="Não deu para carregar suas conversas."
            action={<RetryButton />}
          />
        )}
      </div>
    </>
  );
}

import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { ChatChrome } from "@/components/chat/chat-chrome";
import { ChatRoomList } from "@/components/chat/chat-room-list";
import { SideRail } from "@/components/layout/main-nav";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/empty-state";
import { SkipLink } from "@/components/ui/skip-link";
import { signOutAction } from "@/lib/auth/actions";
import { getMyProfile } from "@/lib/auth/dal";
import { getChatListData, getChatModeration } from "@/lib/chat/queries";
import { chatSuspendedMessage } from "@/lib/errors";

/**
 * Grupo `(chat)` — `/chat` e as salas (chat.md; navegacao.md §6 e §9). Mesmo gate de onboarding de `(main)`.
 * < lg: a lista é a página `/chat` (com AppHeader e BottomNav) e cada sala abre em modo foco.
 * ≥ lg: trilho lateral + 2 colunas em `size.container-landing` — lista de salas (1/3) + sala aberta (2/3).
 * O Realtime é só da sala aberta (a lista não assina nada).
 */
export default async function ChatLayout({ children }: Readonly<{ children: ReactNode }>) {
  const profile = await getMyProfile();

  if (!profile) {
    return (
      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-app flex-1 flex-col justify-center px-gutter py-section"
      >
        <ErrorState
          headingLevel={1}
          title="Não deu para carregar seu perfil"
          description="Verifique sua conexão e tente de novo. Se continuar, saia e entre de novo na sua conta."
          action={
            <form action={signOutAction}>
              <Button type="submit" variant="secondary">
                Sair
              </Button>
            </form>
          }
        />
      </main>
    );
  }

  if (!profile.onboardedAt) redirect("/onboarding");

  const [list, moderation] = await Promise.all([getChatListData(), getChatModeration()]);

  return (
    <div className="flex min-h-dvh flex-1 flex-col lg:h-dvh lg:min-h-0 lg:flex-none lg:overflow-hidden lg:pl-side-rail">
      <SkipLink />
      <SideRail />
      <ChatChrome>
        <div className="mx-auto flex w-full max-w-landing flex-1 flex-col lg:grid lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:grid-rows-[minmax(0,1fr)] lg:gap-6 lg:px-gutter">
          <aside aria-label="Conversas" className="hidden min-h-0 overflow-y-auto py-4 lg:block">
            {list ? (
              <ChatRoomList
                rooms={list.rooms}
                idPrefix="coluna"
                suspendedText={
                  moderation.suspendedUntil
                    ? `${chatSuspendedMessage(moderation.suspendedUntil)} Você pode ler, mas não pode enviar mensagens.`
                    : null
                }
              />
            ) : null}
          </aside>
          <main
            id="conteudo"
            tabIndex={-1}
            className="flex min-h-0 min-w-0 flex-1 flex-col lg:border-x-(length:--bt-border-width-default) lg:border-default"
          >
            {children}
          </main>
        </div>
      </ChatChrome>
    </div>
  );
}

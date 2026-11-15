import { BackLink } from "@/components/layout/app-header";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { RetryButton } from "@/components/study/retry-button";
import { getMyProfile } from "@/lib/auth/dal";
import {
  getChatModeration,
  getFastTalkerState,
  getMyBlockedIds,
  getPublicProfiles,
  getRecentMessages,
  getRoomUnreadCount,
} from "@/lib/chat/queries";
import { CHAT_TEXT, type RoomKind } from "@/lib/chat/types";

import { ChatRoom } from "./chat-room";

export type ChatRoomScreenProps = {
  room: { id: string; kind: RoomKind; title: string; subtitle?: string | null };
  /** DM: id da outra pessoa (`null` = excluiu a conta). */
  otherUserId?: string | null;
  emptyText: string | ((otherName: string) => string);
};

/**
 * Sala (Server Component): carrega em paralelo as últimas 50 mensagens, os bloqueios, a moderação, o contador do
 * fast-talker e as não lidas da sala (`get_my_chat_rooms`, memorizado por requisição — o layout já chamou); depois os
 * perfis dos autores (`get_public_profiles`). Entrega à folha cliente `ChatRoom`.
 */
export async function ChatRoomScreen({ room, otherUserId, emptyText }: ChatRoomScreenProps) {
  const [me, recent, blockedIds, moderation, fastTalker, unreadCount] = await Promise.all([
    getMyProfile(),
    getRecentMessages(room.id),
    getMyBlockedIds(),
    getChatModeration(),
    getFastTalkerState(),
    getRoomUnreadCount(room.id),
  ]);

  if (!me || !recent) {
    return (
      <div className="flex h-dvh flex-col lg:h-full">
        <div className="flex min-h-header items-center gap-2 px-2 pt-[env(safe-area-inset-top)] sm:px-gutter lg:hidden">
          <BackLink href="/chat" />
        </div>
        <div className="flex flex-1 items-center justify-center px-gutter">
          <ErrorState
            headingLevel={1}
            description={CHAT_TEXT.loadFailed}
            action={<RetryButton />}
          />
        </div>
      </div>
    );
  }

  const senderIds = recent.messages.map((m) => m.senderId).filter((id) => id !== null);
  const profiles =
    (await getPublicProfiles(otherUserId ? [...senderIds, otherUserId] : senderIds)) ?? new Map();
  const otherProfile = otherUserId ? profiles.get(otherUserId) : undefined;
  const other =
    room.kind === "direct"
      ? otherProfile
        ? {
            id: otherProfile.id,
            displayName: otherProfile.displayName,
            avatarKey: otherProfile.avatarKey,
          }
        : { id: null, displayName: CHAT_TEXT.removedUser, avatarKey: "" }
      : null;
  const title = room.kind === "direct" ? (other?.displayName ?? room.title) : room.title;

  return (
    <ChatRoom
      key={room.id}
      room={{ ...room, title }}
      me={{ id: me.id, displayName: me.displayName, avatarKey: me.avatarKey }}
      other={other}
      initialMessages={recent.messages}
      initialHasMore={recent.hasMore}
      profiles={[...profiles.values()]}
      blockedIds={blockedIds}
      moderation={moderation}
      fastTalker={fastTalker}
      unreadCount={unreadCount}
      emptyText={typeof emptyText === "function" ? emptyText(title) : emptyText}
    />
  );
}

/** Sem permissão (turma sem ser membro, DM de outros): Bit `thinking` + "Voltar ao chat". */
export function ChatForbidden() {
  return (
    <div className="flex h-dvh flex-col lg:h-full">
      <div className="flex min-h-header items-center gap-2 px-2 pt-[env(safe-area-inset-top)] sm:px-gutter lg:hidden">
        <BackLink href="/chat" />
      </div>
      <div className="flex flex-1 items-center justify-center px-gutter">
        <EmptyState
          mascot="thinking"
          headingLevel={1}
          title={CHAT_TEXT.forbidden}
          action={
            <ButtonLink href="/chat" variant="secondary">
              {CHAT_TEXT.backToChat}
            </ButtonLink>
          }
        />
      </div>
    </div>
  );
}

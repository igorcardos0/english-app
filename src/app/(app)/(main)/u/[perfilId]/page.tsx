import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { ProfileActions } from "@/components/chat/profile-actions";
import { SubRouteTitle } from "@/components/study/sub-route-title";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/dal";
import { getChatModeration, getMyBlockedIds, getPublicProfiles } from "@/lib/chat/queries";
import { isUuid } from "@/lib/chat/types";
import { chatSuspendedMessage } from "@/lib/errors";

export const metadata: Metadata = { title: "Perfil" };

/**
 * Perfil público (perfil-configuracoes.md › Perfil público) com o que o banco permite hoje — nome e avatar via
 * `get_public_profiles` (contrato O3-FE-03 §8 item 3). Sub-rota: o `h1` (nome) está no AppHeader via
 * `SubRouteTitle`. Nunca mostra e-mail. O próprio id → `/perfil`; inválido/inexistente → 404.
 */
export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ perfilId: string }>;
}) {
  const user = await requireUser();
  const { perfilId } = await params;
  if (!isUuid(perfilId)) notFound();
  if (perfilId.toLowerCase() === user.id.toLowerCase()) redirect("/perfil");

  const [profiles, blockedIds, moderation] = await Promise.all([
    getPublicProfiles([perfilId]),
    getMyBlockedIds(),
    getChatModeration(),
  ]);
  const person = profiles?.get(perfilId);
  if (!person) notFound();

  return (
    <>
      <SubRouteTitle title={person.displayName} />
      <Card aria-label={`Perfil de ${person.displayName}`}>
        <div className="flex flex-col items-center gap-4 text-center">
          <Avatar avatarKey={person.avatarKey} size="lg" />
          <p className="type-h2 text-fg">{person.displayName}</p>
          <ProfileActions
            personId={person.id}
            name={person.displayName}
            blockedByMe={blockedIds.includes(person.id)}
            suspendedText={
              moderation.suspendedUntil ? chatSuspendedMessage(moderation.suspendedUntil) : null
            }
          />
        </div>
      </Card>
    </>
  );
}

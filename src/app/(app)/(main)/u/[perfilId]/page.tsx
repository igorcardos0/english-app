import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { ProfileActions } from "@/components/chat/profile-actions";
import { RetryButton } from "@/components/study/retry-button";
import { SubRouteTitle } from "@/components/study/sub-route-title";
import { Avatar } from "@/components/ui/avatar";
import { BrandImage, IllustratedIcon } from "@/components/ui/brand-image";
import { Card, CardTitle } from "@/components/ui/card";
import { Emblem } from "@/components/ui/emblem";
import { ErrorState } from "@/components/ui/empty-state";
import { achievementArt, findAchievement } from "@/lib/achievements";
import { requireUser } from "@/lib/auth/dal";
import { getChatModeration, getPublicProfilePage } from "@/lib/chat/queries";
import { isUuid } from "@/lib/chat/types";
import { chatSuspendedMessage } from "@/lib/errors";

export const metadata: Metadata = { title: "Perfil" };

/**
 * Perfil público (perfil-configuracoes.md › Perfil público): Avatar, nome, "Nível {n}", emblema e nome da turma e as
 * conquistas desbloqueadas — `get_public_profile` (O3-DA-03 §G), sem XP, datas ou e-mail. Sub-rota: o `h1` (nome)
 * está no AppHeader via `SubRouteTitle`. O próprio id → `/perfil`; inválido, inexistente ou banido → 404.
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

  const [person, moderation] = await Promise.all([
    getPublicProfilePage(perfilId),
    getChatModeration(),
  ]);
  if (person === "error") {
    return (
      <ErrorState
        title="Não deu para carregar o perfil"
        description="Verifique sua conexão e tente de novo."
        action={<RetryButton />}
      />
    );
  }
  if (!person) notFound();

  const achievements = person.achievements
    .map((code) => findAchievement(code))
    .filter((item) => item !== undefined);

  return (
    <>
      <SubRouteTitle title={person.displayName} />
      <div className="flex flex-col gap-(--bt-space-stack-md) lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <Card aria-label={`Perfil de ${person.displayName}`}>
          <div className="flex flex-col items-center gap-4 text-center">
            <Avatar avatarKey={person.avatarKey} size="lg" />
            <p className="max-w-full truncate type-h2 text-fg">{person.displayName}</p>
            <div className="flex flex-col items-center gap-2">
              <p className="inline-flex items-center gap-2 type-body text-fg">
                <IllustratedIcon path="gamification/level-badge" size={40} />
                <span>Nível {person.level}</span>
              </p>
              {person.group ? (
                <p className="inline-flex items-center gap-2 type-body-sm text-fg">
                  <Emblem
                    symbol={person.group.emblemSymbol}
                    color={person.group.emblemColor}
                    size="sm"
                  />
                  <span>{person.group.name}</span>
                </p>
              ) : (
                <p className="type-body-sm text-fg-muted">Sem turma</p>
              )}
            </div>
            <ProfileActions
              personId={person.id}
              name={person.displayName}
              blockedByMe={person.blockedByMe}
              suspendedText={
                moderation.suspendedUntil ? chatSuspendedMessage(moderation.suspendedUntil) : null
              }
            />
          </div>
        </Card>

        <Card aria-labelledby="perfil-publico-conquistas" className="flex flex-col gap-4">
          <CardTitle id="perfil-publico-conquistas">Conquistas</CardTitle>
          {achievements.length === 0 ? (
            <p className="type-body text-fg-muted">
              {person.displayName} ainda não tem conquistas.
            </p>
          ) : (
            <ul
              className="grid grid-cols-3 gap-3 sm:grid-cols-5"
              aria-label="Conquistas desbloqueadas"
            >
              {achievements.map((item) => (
                <li
                  key={item.code}
                  className="flex min-w-0 flex-col items-center gap-1 text-center"
                >
                  <BrandImage src={achievementArt(item.code, true)} width={48} height={48} />
                  <span className="line-clamp-2 type-caption text-fg">{item.title}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

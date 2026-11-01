import type { Metadata } from "next";
import Link from "next/link";

import { Avatar } from "@/components/ui/avatar";
import { BrandImage } from "@/components/ui/brand-image";
import { Card, CardTitle } from "@/components/ui/card";
import { ListGroup, ListItemLink } from "@/components/ui/list-item";
import { MascotBubble } from "@/components/ui/mascot-bubble";
import { Icon } from "@/components/ui/icon";
import { getMyProfile } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Perfil" };

const ACHIEVEMENT_PREVIEW = [
  "first-lesson",
  "streak-7-days",
  "words-100",
  "perfect-round",
  "fast-talker",
] as const;

/** Perfil (RF-13) — identidade + atalho para Configurações; estatísticas e conquistas como estado vazio (Onda 2). */
export default async function ProfilePage() {
  const profile = await getMyProfile();
  const name = profile?.displayName ?? "";

  return (
    <>
      <section
        aria-label="Identidade"
        className="flex flex-col items-center gap-3 pt-2 text-center"
      >
        <Link href="/perfil/configuracoes" aria-label="Trocar avatar" className="rounded-md">
          <Avatar avatarKey={profile?.avatarKey} size="lg" />
        </Link>
        <h1 tabIndex={-1} className="max-w-full truncate type-h1 text-fg">
          {name}
        </h1>
      </section>

      <Card aria-labelledby="estatisticas">
        <CardTitle id="estatisticas">Estatísticas</CardTitle>
        <p className="mt-2 type-body text-fg-muted">
          Sequência de dias, palavras aprendidas e etapas concluídas aparecem aqui depois da sua
          primeira etapa.
        </p>
      </Card>

      <Card aria-labelledby="conquistas">
        <div className="flex items-baseline justify-between gap-2">
          <CardTitle id="conquistas">Conquistas</CardTitle>
          <span className="type-number-sm text-fg-muted">0/10</span>
        </div>
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Conquistas bloqueadas">
          {ACHIEVEMENT_PREVIEW.map((code) => (
            <li key={code} className="relative">
              <BrandImage src={`/brand/achievements/${code}-locked.svg`} width={64} height={64} />
              <span className="absolute right-0 bottom-0 inline-flex rounded-sm bg-surface text-fg-muted">
                <Icon name="lock" />
              </span>
              <span className="sr-only">Bloqueada</span>
            </li>
          ))}
        </ul>
        <MascotBubble pose="thinking" className="mt-4">
          Sua primeira conquista vem ao concluir uma etapa.
        </MascotBubble>
      </Card>

      <ListGroup>
        <li>
          <ListItemLink
            href="/perfil/configuracoes"
            title="Configurações"
            subtitle="Nome, avatar, meta diária, tema e conta"
            leading={<Icon name="sliders" />}
          />
        </li>
      </ListGroup>
    </>
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { RankingList } from "@/components/ranking/ranking-list";
import { RetryButton } from "@/components/home/retry-button";
import { IllustratedIcon } from "@/components/ui/brand-image";
import { ButtonLink } from "@/components/ui/button";
import { Emblem } from "@/components/ui/emblem";
import { ErrorState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/ui/stat-card";
import { getClassmateIds, getMyClass, getPublicProfiles } from "@/lib/classes/queries";
import { getRanking } from "@/lib/ranking/data";
import { formatXp, ordinal, tiedRanks, type RankingEntry } from "@/lib/ranking/format";

export const metadata: Metadata = { title: "Minha turma" };

/**
 * Minha turma (ranking-turmas.md › Minha turma). Sub-rota: o h1 "Minha turma" está no AppHeader (contrato §2.8).
 * Sem turma → `/turma/entrar`. Estatísticas da semana: `get_ranking('classes','week','sum'|'avg')` (linha `is_me`);
 * colegas: `get_ranking('people','week','sum',100,true)` + membros sem XP (RLS de `class_members` + `get_public_profiles`).
 * Não há "Sair da turma" para o aluno no MVP (ranking-turmas.md: só o admin move ou remove).
 */
export default async function MyClassPage() {
  const mine = await getMyClass();
  if (mine.ok && !mine.group) redirect("/turma/entrar");

  if (!mine.ok || !mine.group) {
    return (
      <ErrorState
        title="Não deu para carregar sua turma."
        description="Verifique sua conexão e tente de novo."
        action={<RetryButton />}
      />
    );
  }
  const group = mine.group;

  const [sum, avg, people, memberIds] = await Promise.all([
    getRanking("classes", "week", "sum", 100, false),
    getRanking("classes", "week", "avg", 100, false),
    getRanking("people", "week", "sum", 100, true),
    getClassmateIds(group.id),
  ]);

  if (!sum.ok || !avg.ok || !people.ok) {
    return (
      <ErrorState
        title="Não deu para carregar sua turma."
        description="Verifique sua conexão e tente de novo."
        action={<RetryButton />}
      />
    );
  }

  const weekSum = sum.rows.find((row) => row.isMe) ?? null;
  const weekAvg = avg.rows.find((row) => row.isMe) ?? null;
  const members = weekSum?.members ?? memberIds?.length ?? 0;

  // Colegas com XP na semana (posição interna) + quem ainda não pontuou (0 XP, sem posição).
  const ranked = people.rows.filter((row) => row.rank !== null);
  const rankedIds = new Set(ranked.map((row) => row.id));
  const missing = (memberIds ?? []).filter((id) => !rankedIds.has(id));
  const profiles = await getPublicProfiles(missing);
  const me = people.rows.find((row) => row.isMe);
  const zero: RankingEntry[] = profiles.map((profile) => ({
    rank: null,
    id: profile.id,
    name: profile.name,
    avatarKey: profile.avatarKey,
    emblemSymbol: null,
    emblemColor: null,
    xp: 0,
    members: null,
    isMe: profile.id === me?.id,
  }));
  const colleagues = [...ranked, ...zero];
  const ctx = { scope: "people" as const, average: false, tied: tiedRanks(ranked) };

  return (
    <div className="flex flex-col gap-(--bt-space-stack-lg)">
      <section aria-labelledby="turma-nome" className="flex items-center gap-4">
        <Emblem symbol={group.emblemSymbol} color={group.emblemColor} size="md" />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="turma-nome" className="type-h2 break-words text-fg">
            {group.name}
          </h2>
          <p className="type-body-sm text-fg-muted">
            {members} {members === 1 ? "aluno" : "alunos"}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-3 gap-2">
        <StatCard
          icon={<IllustratedIcon path="gamification/medal-gold" size={40} />}
          value={weekSum?.rank ? ordinal(weekSum.rank) : "—"}
          label="na semana"
          hint={weekSum?.rank ? undefined : "Sua turma ainda não pontuou nesta semana."}
        />
        <StatCard
          icon={<IllustratedIcon path="gamification/lightning" size={40} />}
          value={formatXp(weekSum?.xp ?? 0)}
          label="XP na semana"
        />
        <StatCard
          icon={<IllustratedIcon path="gamification/star" size={40} />}
          value={formatXp(weekAvg?.xp ?? 0)}
          label="XP por aluno"
        />
      </div>

      <div className="flex flex-col gap-2">
        <ButtonLink href="/chat/turma" fullWidth iconStart="message">
          Chat da turma
        </ButtonLink>
        <ButtonLink
          href="/ranking?aba=turmas&periodo=semana&modo=soma"
          variant="secondary"
          fullWidth
        >
          Ver ranking
        </ButtonLink>
      </div>

      <section aria-labelledby="turma-colegas" className="flex flex-col gap-2">
        <h2 id="turma-colegas" className="type-h2 text-fg">
          Colegas nesta semana
        </h2>
        {ranked.length === 0 ? (
          <p className="type-body-sm text-fg-muted">Ninguém pontuou nesta semana ainda.</p>
        ) : null}
        <RankingList entries={colleagues} ctx={ctx} start={1} label="Colegas nesta semana" />
        <p className="type-caption text-fg-muted">Só o admin pode mudar você de turma.</p>
      </section>
    </div>
  );
}

import type { Metadata } from "next";
import type { ReactNode } from "react";

import { RetryButton } from "@/components/home/retry-button";
import { PageTitle } from "@/components/layout/page-title";
import { PodiumConfetti } from "@/components/ranking/podium-confetti";
import { RankingFrame } from "@/components/ranking/ranking-frame";
import { PinnedRow, Podium, RankingList } from "@/components/ranking/ranking-list";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Emblem } from "@/components/ui/emblem";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { MascotBubble } from "@/components/ui/mascot-bubble";
import { getHomeSummary } from "@/lib/progress/home";
import { stageCardState } from "@/lib/progress/home-state";
import { getRanking, getSeason, RANKING_MAX, RANKING_PAGE } from "@/lib/ranking/data";
import {
  parseRankingFilters,
  rankingAnnouncement,
  rankingHref,
  toRankingRpc,
} from "@/lib/ranking/filters";
import { ordinal, splitRanking, tiedRanks, xpText, type RankingEntry } from "@/lib/ranking/format";
import { periodCaption, periodKey, periodPhrase } from "@/lib/ranking/period";

export const metadata: Metadata = { title: "Ranking" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** "Jogar agora" do vazio = etapa atual (mesmo destino do "Continuar" do Início). */
async function playHref(): Promise<string> {
  const result = await getHomeSummary();
  if (!result.ok) return "/estudar";
  const stage = stageCardState(result.summary);
  return stage.kind === "path-done" ? "/jogos" : stage.href;
}

/** Card "Sua turma" (aba Turmas) ou o convite para entrar numa turma. */
function MyClassCard({ me, average }: { me: RankingEntry | null; average: boolean }) {
  if (!me) {
    return (
      <Card aria-labelledby="ranking-sem-turma" className="flex flex-col gap-3">
        <CardTitle id="ranking-sem-turma">Você ainda não tem turma</CardTitle>
        <p className="type-body-sm text-fg-muted">
          Tem um código? Entre numa turma para disputar junto.
        </p>
        <ButtonLink
          href="/turma/entrar"
          variant="secondary"
          iconStart="users"
          className="self-start"
        >
          Entrar numa turma
        </ButtonLink>
      </Card>
    );
  }
  return (
    <Card variant="highlight" aria-labelledby="ranking-sua-turma" className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Emblem symbol={me.emblemSymbol} color={me.emblemColor} size="sm" />
        <div className="flex min-w-0 flex-col">
          <CardTitle id="ranking-sua-turma" className="break-words">
            Sua turma: {me.name}
          </CardTitle>
          <p className="type-body-sm text-fg">
            {me.rank ? `${ordinal(me.rank)} lugar · ` : "Sem pontos neste período · "}
            <span className="type-number-sm">{xpText(me.xp, average)}</span>
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <ButtonLink href="/chat/turma" size="sm" iconStart="message">
          Chat da turma
        </ButtonLink>
        <ButtonLink href="/turma" size="sm" variant="secondary">
          Ver turma
        </ButtonLink>
      </div>
    </Card>
  );
}

/**
 * Ranking (RF-10/RF-11; ranking-turmas.md › Ranking). Server Component: filtros na URL
 * (`?aba=&periodo=&modo=`, valores fora da lista → padrão) → `get_ranking`. Pódio dos 3 primeiros, lista a partir
 * do 4º, linha "você"/"sua turma" destacada e fixa quando está fora do topo. JS no cliente: só os filtros e o confete.
 */
export default async function RankingPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const filters = parseRankingFilters(params);
  const limit = params.limite === String(RANKING_MAX) ? RANKING_MAX : RANKING_PAGE;
  const rpc = toRankingRpc(filters);
  const now = new Date();

  const [result, season] = await Promise.all([
    getRanking(rpc.scope, rpc.period, rpc.mode, limit, false),
    getSeason(),
  ]);

  const caption = periodCaption(filters.period, now, season);
  const scope = rpc.scope;
  const average = rpc.mode === "avg";

  let content: ReactNode;
  let myRank: number | null = null;

  if (!result.ok) {
    content = (
      <ErrorState
        title="Não deu para carregar o ranking."
        description="Verifique sua conexão e tente de novo."
        action={<RetryButton />}
      />
    );
  } else {
    const { podium, list, me, pinned } = splitRanking(result.rows, limit);
    myRank = me?.rank ?? null;
    const ctx = { scope, average, tied: tiedRanks(result.rows) };
    const empty = podium.length === 0;
    const meOnPodium = me !== null && podium.some((entry) => entry.id === me.id);
    const ranked = result.rows.filter((row) => row.rank !== null).length;

    content = (
      <>
        {filters.tab === "turmas" ? <MyClassCard me={me} average={average} /> : null}
        {empty ? (
          <EmptyState
            mascot="thinking"
            title={`Ninguém pontuou ainda ${periodPhrase(filters.period)}`}
            description="Jogue uma partida e apareça no topo."
            action={<ButtonLink href={await playHref()}>Jogar agora</ButtonLink>}
          />
        ) : (
          <>
            <Podium
              entries={podium}
              ctx={ctx}
              confetti={
                <PodiumConfetti
                  periodKey={`${filters.tab}-${filters.mode}-${periodKey(filters.period, now, season)}`}
                />
              }
            />
            {meOnPodium ? (
              <MascotBubble pose="trophy">
                {scope === "people"
                  ? "Você está no pódio! Segura essa posição."
                  : "Sua turma está no pódio! Continuem estudando."}
              </MascotBubble>
            ) : null}
            <RankingList
              entries={list}
              ctx={ctx}
              start={4}
              label={scope === "people" ? "Demais posições" : "Demais turmas"}
              footer={
                ranked >= limit && limit < RANKING_MAX ? (
                  <ButtonLink
                    href={`${rankingHref(filters)}&limite=${RANKING_MAX}`}
                    variant="ghost"
                    scroll={false}
                    className="self-center"
                  >
                    Ver mais
                  </ButtonLink>
                ) : null
              }
            />
            {pinned ? <PinnedRow entry={pinned} ctx={ctx} /> : null}
          </>
        )}
      </>
    );
  }

  return (
    <>
      <PageTitle>Ranking</PageTitle>
      <p role="status" className="sr-only">
        {rankingAnnouncement(filters, myRank)}
      </p>
      <RankingFrame filters={filters} caption={caption}>
        {content}
      </RankingFrame>
    </>
  );
}

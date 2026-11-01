import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { GamePlayer } from "@/games/engine/game-player";
import { gameName } from "@/lib/games";
import { loadStagePlay } from "@/lib/study/play";

type Params = { slug: string };
type Search = { etapa?: string | string[] };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  return { title: gameName(slug) };
}

/** Jogo livre (modo `free`, modo foco): só etapa desbloqueada e compatível; senão volta para `/jogos/[slug]`. */
export default async function FreeGamePage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<Search>;
}) {
  const [{ slug }, search] = await Promise.all([params, searchParams]);
  const etapa = typeof search.etapa === "string" ? search.etapa : "";
  const load = await loadStagePlay(etapa, slug, "free");
  if (!load.ok) redirect(load.redirectTo);
  return <GamePlayer key={etapa} {...load.props} />;
}

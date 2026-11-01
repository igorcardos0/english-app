import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { GamePlayer } from "@/games/engine/game-player";
import { gameName } from "@/lib/games";
import { loadStagePlay } from "@/lib/study/play";

type Params = { etapaId: string; slug: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  return { title: gameName(slug) };
}

/** Partida da etapa (modo `stage`, modo foco). Jogo fora dos 3 sugeridos ou etapa bloqueada → volta para a etapa. */
export default async function StageGamePage({ params }: { params: Promise<Params> }) {
  const { etapaId, slug } = await params;
  const load = await loadStagePlay(etapaId, slug, "stage");
  if (!load.ok) redirect(load.redirectTo);
  return <GamePlayer {...load.props} />;
}

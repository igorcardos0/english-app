import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { GamePlayer } from "@/games/engine/game-player";
import { loadReviewPlay } from "@/lib/study/play";

export const metadata: Metadata = { title: "Revisão" };

type Search = { jogo?: string | string[] };

/** Sessão de revisão (`?jogo=quick-quiz|match-pairs`): até 10 palavras de `due_reviews`, modo `review`. */
export default async function ReviewGamePage({ searchParams }: { searchParams: Promise<Search> }) {
  const { jogo } = await searchParams;
  const load = await loadReviewPlay(typeof jogo === "string" ? jogo : undefined);
  if (!load.ok) redirect(load.redirectTo);
  const key = load.props.content.words.map((w) => w.id).join(",");
  return <GamePlayer key={key} {...load.props} />;
}

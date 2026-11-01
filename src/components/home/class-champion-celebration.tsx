"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

import { CelebrationQueue } from "@/games/engine/celebrations";
import { markCelebrated, wasCelebrated } from "@/lib/progress/celebrated";

import { CLASS_CHAMPION_CODE } from "./class-champion";

let decision: boolean | null = null;

/** Decide uma vez por carregamento da página: ainda não celebrada neste aparelho → celebra e já grava a marca. */
function shouldCelebrate(): boolean {
  if (decision !== null) return decision;
  decision = !wasCelebrated(CLASS_CHAMPION_CODE);
  if (decision) markCelebrated(CLASS_CHAMPION_CODE);
  return decision;
}

/** Só para testes: esquece a decisão do carregamento atual. */
export function resetClassChampionForTests(): void {
  decision = null;
}

const noopSubscribe = () => () => {};

/**
 * Conquista social "Turma campeã" no Início (contrato §2.7): celebra uma vez por aparelho, com o mesmo Dialog da Onda 2
 * (`CelebrationQueue`: confete Lottie que respeita `prefers-reduced-motion` e o "Reduzir animações"). A decisão roda
 * só no navegador (localStorage) e a marca é gravada ao abrir — recarregar não repete.
 */
export function ClassChampionCelebration({ title }: { title: string }) {
  const router = useRouter();
  const celebrate = useSyncExternalStore(noopSubscribe, shouldCelebrate, () => false);
  const [closed, setClosed] = useState(false);

  if (!celebrate || closed) return null;
  return (
    <CelebrationQueue
      queue={[{ kind: "achievement", code: CLASS_CHAMPION_CODE, title }]}
      onDone={({ seeAchievements }) => {
        setClosed(true);
        if (seeAchievements) router.push("/perfil/conquistas");
      }}
    />
  );
}

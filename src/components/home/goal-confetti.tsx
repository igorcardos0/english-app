"use client";

import { useSyncExternalStore } from "react";

import { LottieEffect } from "@/components/ui/lottie-effect";
import { brtDay } from "@/lib/progress/home-state";

export const GOAL_CELEBRATED_KEY = "bt-goal-celebrated";

let decision: boolean | null = null;

/**
 * "Meta batida nesta visita": a 1ª vez que o Início mostra a meta batida no dia (fuso de Brasília) neste aparelho.
 * Decide uma vez por carregamento da página e grava o dia, para o confete não repetir a cada volta ao Início.
 */
function shouldCelebrate(): boolean {
  if (decision !== null) return decision;
  const today = brtDay(new Date());
  try {
    decision = window.localStorage.getItem(GOAL_CELEBRATED_KEY) !== today;
    if (decision) window.localStorage.setItem(GOAL_CELEBRATED_KEY, today);
  } catch {
    decision = false;
  }
  return decision;
}

/** Só para testes: esquece a decisão do carregamento atual. */
export function resetGoalConfettiForTests(): void {
  decision = null;
}

const noopSubscribe = () => () => {};

/** `bit-confetti` em `size.art-sm` sobre o anel (decorativo; com movimento reduzido o LottieEffect não renderiza). */
export function GoalConfetti() {
  const celebrate = useSyncExternalStore(noopSubscribe, shouldCelebrate, () => false);
  if (!celebrate) return null;
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex justify-center">
      <LottieEffect name="bit-confetti" size="sm" reducedMotion="hide" />
    </span>
  );
}

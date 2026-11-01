"use client";

import { useSyncExternalStore } from "react";

import { LottieEffect } from "@/components/ui/lottie-effect";

export const PODIUM_CONFETTI_KEY = "bt-ranking-confetti";

const decisions = new Map<string, boolean>();

/** 1ª vez que este aparelho vê o pódio deste período/filtro → confete. Decide uma vez por carregamento. */
function shouldCelebrate(key: string): boolean {
  const known = decisions.get(key);
  if (known !== undefined) return known;
  let decision = false;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(PODIUM_CONFETTI_KEY) ?? "[]");
    const seen = Array.isArray(parsed) ? parsed.filter((v) => typeof v === "string") : [];
    decision = !seen.includes(key);
    if (decision) {
      window.localStorage.setItem(PODIUM_CONFETTI_KEY, JSON.stringify([...seen, key].slice(-30)));
    }
  } catch {
    decision = false;
  }
  decisions.set(key, decision);
  return decision;
}

const noopSubscribe = () => () => {};

/** `bit-confetti` em `size.art-sm` sobre o 1º lugar (decorativo; movimento reduzido: nada). */
export function PodiumConfetti({ periodKey }: { periodKey: string }) {
  const celebrate = useSyncExternalStore(
    noopSubscribe,
    () => shouldCelebrate(periodKey),
    () => false,
  );
  if (!celebrate) return null;
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -inset-4 flex items-center justify-center"
    >
      <LottieEffect name="bit-confetti" size="sm" reducedMotion="hide" />
    </span>
  );
}

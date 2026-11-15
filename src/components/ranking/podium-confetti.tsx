"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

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

/** `true` depois do `load` e de um momento ocioso: o player (~46 KB gzip) nunca entra na janela do LCP (QA-LH-02). */
function useAfterLoadIdle(enabled: boolean): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let idleId: number | undefined;
    let timeoutId: number | undefined;
    const schedule = () => {
      if (typeof window.requestIdleCallback === "function") {
        idleId = window.requestIdleCallback(() => setReady(true), { timeout: 2000 });
      } else {
        timeoutId = window.setTimeout(() => setReady(true), 300);
      }
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      window.removeEventListener("load", schedule);
      if (idleId !== undefined) window.cancelIdleCallback(idleId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [enabled]);
  return ready;
}

/** `bit-confetti` em `size.art-sm` sobre o 1º lugar (decorativo; movimento reduzido: nada). */
export function PodiumConfetti({ periodKey }: { periodKey: string }) {
  const celebrate = useSyncExternalStore(
    noopSubscribe,
    () => shouldCelebrate(periodKey),
    () => false,
  );
  const ready = useAfterLoadIdle(celebrate);
  if (!celebrate || !ready) return null;
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -inset-4 flex items-center justify-center"
    >
      <LottieEffect name="bit-confetti" size="sm" reducedMotion="hide" />
    </span>
  );
}

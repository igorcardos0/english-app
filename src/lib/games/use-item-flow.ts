"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { FeedbackOptions, GameEngineApi } from "@/games/engine/types";

/** `duration.slow` (valor de referência de src/styles/tokens.css): espera depois de um acerto antes do próximo item. */
export const ADVANCE_AFTER_CORRECT_MS = 320;

export type ItemOutcome = { correct: boolean; choice: number | null };

type Options = {
  itemIds: readonly string[];
  api: GameEngineApi;
  inactive: boolean;
  /** Frase do Bit a cada item novo (faixa do mascote). */
  idleSay?: string;
};

/**
 * Fluxo de um item por vez dos jogos de opções (README › Jogando): acerto → avança sozinho depois de `duration.slow`;
 * erro → espera "Próxima". Avisa o motor do item visível (`setCurrentItem`) e põe o foco no enunciado a cada item
 * novo, quando o tabuleiro está ativo (contrato §3.1 › Foco).
 */
export function useItemFlow({ itemIds, api, inactive, idleSay }: Options) {
  const [index, setIndex] = useState(0);
  const [outcome, setOutcome] = useState<ItemOutcome | null>(null);
  const promptRef = useRef<HTMLElement | null>(null);
  const focusedIndex = useRef<number | null>(null);
  const total = itemIds.length;
  const id = itemIds[index] ?? null;
  const isLast = index >= total - 1;

  useEffect(() => {
    api.setCurrentItem(id);
    if (idleSay) api.say("info", idleSay);
  }, [api, id, idleSay]);

  useEffect(() => {
    if (inactive || focusedIndex.current === index) return;
    focusedIndex.current = index;
    promptRef.current?.focus();
  }, [index, inactive]);

  const goNext = useCallback(() => {
    if (isLast) return;
    setOutcome(null);
    setIndex((i) => i + 1);
  }, [isLast]);

  useEffect(() => {
    if (!outcome?.correct || inactive || isLast) return;
    const timer = window.setTimeout(goNext, ADVANCE_AFTER_CORRECT_MS);
    return () => window.clearTimeout(timer);
  }, [outcome, inactive, isLast, goNext]);

  const resolve = useCallback(
    (correct: boolean, choice: number | null, feedback?: FeedbackOptions) => {
      if (outcome || inactive || id === null) return false;
      setOutcome({ correct, choice });
      api.resolveItem(id, correct, feedback);
      return true;
    },
    [api, id, inactive, outcome],
  );

  /** Ref de callback do enunciado (`tabIndex={-1}`), que recebe o foco a cada item novo. */
  const setPrompt = useCallback((el: HTMLElement | null) => {
    promptRef.current = el;
  }, []);

  return { index, total, isLast, outcome, resolve, next: goNext, setPrompt };
}

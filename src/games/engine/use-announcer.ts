"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { announceDelayMs } from "./logic";

/**
 * Região aria-live única do jogo (jogos/README.md › Acessibilidade): nunca dois anúncios em menos de 1 s;
 * enquanto espera, o último pedido vence. Texto repetido ganha um espaço invisível para ser lido de novo.
 */
export function useAnnouncer() {
  const [text, setText] = useState("");
  const lastAt = useRef<number | null>(null);
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flip = useRef(false);

  const flush = useCallback(() => {
    timer.current = null;
    const next = pending.current;
    pending.current = null;
    if (next === null) return;
    lastAt.current = Date.now();
    flip.current = !flip.current;
    setText(flip.current ? next : `${next} `);
  }, []);

  const announce = useCallback(
    (message: string) => {
      if (!message) return;
      pending.current = message;
      if (timer.current) return;
      const delay = announceDelayMs(lastAt.current, Date.now());
      if (delay === 0) flush();
      else timer.current = setTimeout(flush, delay);
    },
    [flush],
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return { text, announce };
}

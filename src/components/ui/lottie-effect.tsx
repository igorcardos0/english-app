"use client";

import type { AnimationItem, LottiePlayer } from "lottie-web";
import { type ReactNode, useEffect, useRef } from "react";

import { IllustratedIcon } from "@/components/ui/brand-image";
import type { LottieName } from "@/games/engine/types";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils/cn";

export type LottieSize = "sm" | "md" | "lg";
/** `"last-frame"` = último quadro parado; `"hide"` = não renderiza; nó = estático no lugar da animação. */
export type LottieReducedMotion = "last-frame" | "hide" | ReactNode;

export type LottieEffectProps = {
  name: LottieName;
  /** Caixa reservada `size.art-sm|md|lg` (64/128/192 px): nenhum CLS ao carregar. */
  size?: LottieSize;
  loop?: boolean;
  /** Fim da animação (sem loop). Com movimento reduzido: logo ("hide"/"last-frame") ou após `duration.base` (nó). */
  onComplete?: () => void;
  className?: string;
  /** Sobrescreve o padrão de LOTTIE_REDUCED_DEFAULT. */
  reducedMotion?: LottieReducedMotion;
};

const BOX_CLASS: Record<LottieSize, string> = {
  sm: "size-art-sm",
  md: "size-art-md",
  lg: "size-art-lg",
};
const BOX_PX: Record<LottieSize, number> = { sm: 64, md: 128, lg: 192 };

/** Valor de referência de `--bt-duration-base` (o token vai a 0 com movimento reduzido; o glifo fica visível por ele). */
export const LOTTIE_STATIC_VISIBLE_MS = 200;

/**
 * "Mapa de uso dos 8 Lottie" (docs/design/ux/jogos/README.md) — o que mostrar com movimento reduzido.
 * Os nós estáticos são os ícones ilustrados `check` (ações) e `heart-empty` (gamificação), no tamanho da caixa.
 */
export const LOTTIE_REDUCED_DEFAULT: Record<
  LottieName,
  "last-frame" | "hide" | "check" | "heart-empty"
> = {
  "correct-answer": "check",
  "glitch-error": "hide",
  "xp-coin-fly": "hide",
  "bit-confetti": "hide",
  "card-flip": "hide",
  "level-up": "last-frame",
  "heart-break": "heart-empty",
  "streak-fire-loop": "last-frame",
};

// ---------------------------------------------------------------------------------------------------------------
// Carga sob demanda (fora do bundle inicial): player light (sem expressões => sem eval) + JSON same-origin.
// Cache em memória por sessão da aba: um pedido por arquivo, o player uma vez só.
// ---------------------------------------------------------------------------------------------------------------

let playerPromise: Promise<LottiePlayer> | null = null;
const dataCache = new Map<LottieName, Promise<unknown>>();

function loadPlayer(): Promise<LottiePlayer> {
  playerPromise ??= import("lottie-web/build/player/lottie_light")
    .then((mod) => mod.default)
    .catch((error: unknown) => {
      playerPromise = null; // próxima tentativa recarrega (ex.: rede caiu no meio)
      throw error;
    });
  return playerPromise;
}

function loadData(name: LottieName): Promise<unknown> {
  let pending = dataCache.get(name);
  if (!pending) {
    pending = fetch(`/brand/lottie/${name}.json`, { credentials: "same-origin" })
      .then((response) => {
        if (!response.ok) throw new Error(`lottie ${name}: HTTP ${response.status}`);
        return response.json() as Promise<unknown>;
      })
      .catch((error: unknown) => {
        dataCache.delete(name);
        throw error;
      });
    dataCache.set(name, pending);
  }
  return pending;
}

/** Aquece o cache (ex.: o motor no início da partida). Erros ficam silenciosos: o efeito só não aparece. */
export function prefetchLottie(name: LottieName): void {
  void Promise.all([loadPlayer(), loadData(name)]).catch(() => undefined);
}

/** Só para testes: zera os caches de módulo. */
export function resetLottieCacheForTests(): void {
  playerPromise = null;
  dataCache.clear();
}

function resolveReduced(
  name: LottieName,
  override: LottieReducedMotion | undefined,
  size: LottieSize,
) {
  if (override !== undefined) return override;
  const preset = LOTTIE_REDUCED_DEFAULT[name];
  if (preset === "check") return <IllustratedIcon path="actions/check" size={BOX_PX[size]} />;
  if (preset === "heart-empty") {
    return <IllustratedIcon path="gamification/heart-empty" size={BOX_PX[size]} />;
  }
  return preset;
}

/**
 * Efeito Lottie decorativo (`aria-hidden`, nunca bloqueia toque). Contrato O2-FE-02 §7.4.
 * Renderer `svg`, a animação é destruída no unmount; movimento reduzido conforme LOTTIE_REDUCED_DEFAULT.
 */
export function LottieEffect({
  name,
  size = "sm",
  loop = false,
  onComplete,
  className,
  reducedMotion,
}: LottieEffectProps) {
  const reduce = useReducedMotion();
  const containerRef = useRef<HTMLSpanElement>(null);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  });

  const reducedMode = reduce ? resolveReduced(name, reducedMotion, size) : null;
  const animate = !reduce || reducedMode === "last-frame";
  const staticNode = reduce && reducedMode !== "last-frame" && reducedMode !== "hide";

  // Movimento reduzido sem animação: "hide" termina na hora; nó estático termina após duration.base.
  useEffect(() => {
    if (!reduce || reducedMode === "last-frame") return;
    if (reducedMode === "hide") {
      onCompleteRef.current?.();
      return;
    }
    const timer = window.setTimeout(() => onCompleteRef.current?.(), LOTTIE_STATIC_VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [reduce, reducedMode]);

  useEffect(() => {
    if (!animate) return;
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    let animation: AnimationItem | null = null;
    const stillFrame = reduce; // só chega aqui reduzido no modo "last-frame"

    Promise.all([loadPlayer(), loadData(name)])
      .then(([player, data]) => {
        if (cancelled) return;
        animation = player.loadAnimation({
          container,
          renderer: "svg",
          loop: stillFrame ? false : loop,
          autoplay: !stillFrame,
          // Cópia: o player anota o objeto (o cache guarda o JSON original para outras instâncias).
          animationData: structuredClone(data),
          rendererSettings: { preserveAspectRatio: "xMidYMid meet" },
        });
        if (stillFrame) {
          const current = animation;
          const goToLast = () => current.goToAndStop(Math.max(0, current.totalFrames - 1), true);
          if (current.isLoaded) goToLast();
          else current.addEventListener("DOMLoaded", goToLast);
          onCompleteRef.current?.();
        } else if (!loop) {
          animation.addEventListener("complete", () => onCompleteRef.current?.());
        }
      })
      .catch(() => {
        // Efeito decorativo: sem rede/arquivo, a caixa fica vazia e a partida segue.
        if (!cancelled) onCompleteRef.current?.();
      });

    return () => {
      cancelled = true;
      animation?.destroy();
      animation = null;
    };
  }, [animate, name, loop, reduce]);

  if (reduce && reducedMode === "hide") return null;

  return (
    <span
      aria-hidden="true"
      data-lottie={name}
      className={cn(
        "pointer-events-none inline-flex shrink-0 items-center justify-center [&_svg]:[shape-rendering:crispEdges]",
        BOX_CLASS[size],
        className,
      )}
    >
      {staticNode ? (
        reducedMode
      ) : (
        // Contêiner só do player: o React nunca renderiza filhos aqui (o lottie é dono do conteúdo).
        <span ref={containerRef} className="block size-full" />
      )}
    </span>
  );
}

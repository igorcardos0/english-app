"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { GameTile, type GameTileState } from "@/components/games/game-tile";
import { cn } from "@/lib/utils/cn";

export type OptionGridOption = {
  label: ReactNode;
  /** Idioma do rótulo (opções em inglês levam `lang="en"`). */
  lang?: "en" | "pt";
  /** Estado visual (padrão `front`). */
  state?: GameTileState;
};

export type OptionGridProps = {
  /** 2 a 4 opções. */
  options: readonly OptionGridOption[];
  onChoose(index: number): void;
  /** Id do enunciado (o `radiogroup` é rotulado por ele). */
  labelledBy: string;
  /** Índice escolhido (aria-checked). */
  chosen?: number | null;
  /** Depois da resposta: nada mais é escolhido (as opções continuam legíveis e focáveis). */
  locked?: boolean;
  /** `list` = 1 coluna (2 × 2 a partir de `md`); `grid` = sempre 2 colunas; `row` = lado a lado (2 opções). */
  layout?: "list" | "grid" | "row";
  /** Mostrar o número do atalho (1–4) à esquerda. */
  showNumbers?: boolean;
  reducedMotion?: boolean;
  /** Recebe o elemento de cada opção (âncora do Lottie). */
  optionRef?(index: number, el: HTMLButtonElement | null): void;
  className?: string;
  optionClassName?: string;
};

const LAYOUT: Record<NonNullable<OptionGridProps["layout"]>, string> = {
  list: "grid-cols-1 md:grid-cols-2",
  grid: "grid-cols-2",
  row: "grid-cols-2",
};

/** Tecla 1–4 → índice da opção (ou null). Só para teclas sem modificador. */
export function optionIndexFromKey(
  event: { key: string; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean },
  count: number,
): number | null {
  if (event.altKey || event.ctrlKey || event.metaKey) return null;
  if (!/^[1-4]$/.test(event.key)) return null;
  const index = Number(event.key) - 1;
  return index < count ? index : null;
}

/**
 * Opções de jogo (contrato O2-FE-02 §7.3): 2–4 `GameTile shape="option"` num `radiogroup` com roving tabindex
 * (↑/← anterior, ↓/→ próxima, sem passar da borda; Espaço/Enter escolhe). As teclas 1–4 ficam no tabuleiro
 * (valem com o foco em qualquer ponto dele — use `optionIndexFromKey`).
 */
export function OptionGrid({
  options,
  onChoose,
  labelledBy,
  chosen = null,
  locked = false,
  layout = "list",
  showNumbers = true,
  reducedMotion = false,
  optionRef,
  className,
  optionClassName,
}: OptionGridProps) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.min(active, options.length - 1);

  const focusAt = (index: number) => {
    setActive(index);
    refs.current[index]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      focusAt(Math.min(options.length - 1, index + 1));
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      focusAt(Math.max(0, index - 1));
    } else if (event.key === "Home") {
      event.preventDefault();
      focusAt(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusAt(options.length - 1);
    }
  };

  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className={cn("grid gap-2", LAYOUT[layout], className)}
    >
      {options.map((option, index) => {
        const state = option.state ?? "front";
        return (
          <GameTile
            key={index}
            ref={(el) => {
              refs.current[index] = el;
              optionRef?.(index, el);
            }}
            role="radio"
            aria-checked={chosen === index}
            aria-disabled={locked || undefined}
            tabIndex={index === current ? 0 : -1}
            shape="option"
            state={state}
            reducedMotion={reducedMotion}
            className={cn(
              "w-full min-h-touch-target-comfortable",
              layout === "row" && "min-h-16 justify-center",
              optionClassName,
            )}
            onFocus={() => setActive(index)}
            onKeyDown={(event) => onKeyDown(event, index)}
            onClick={() => {
              if (!locked) onChoose(index);
            }}
          >
            {showNumbers ? (
              <span aria-hidden="true" className="w-5 shrink-0 type-number-sm text-current">
                {index + 1}
              </span>
            ) : null}
            <span
              lang={option.lang === "en" ? "en" : undefined}
              className="min-w-0 type-body font-extrabold break-words"
            >
              {option.label}
            </span>
          </GameTile>
        );
      })}
    </div>
  );
}

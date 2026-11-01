"use client";

import { useId } from "react";

import {
  EMBLEM_COLOR_LABELS,
  EMBLEM_COLORS,
  EMBLEM_SYMBOL_LABELS,
  EMBLEM_SYMBOLS,
  type EmblemColor,
  type EmblemSymbol,
} from "@/lib/emblems";
import { cn } from "@/lib/utils/cn";

import { Emblem } from "./emblem";

export type EmblemValue = { symbol: EmblemSymbol; color: EmblemColor };

type EmblemPickerProps = {
  value: EmblemValue;
  onChange: (value: EmblemValue) => void;
  disabled?: boolean;
  className?: string;
};

/** O rádio nativo cobre a opção inteira (transparente): o clique e o `check()` do Playwright caem nele. */
const INPUT =
  "absolute inset-0 z-10 m-0 size-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed";

const OPTION =
  "relative flex cursor-pointer flex-col items-center gap-1 rounded-md border-pixel border-default bg-surface p-2 text-center " +
  "transition-colors duration-(--bt-duration-fast) hover:bg-surface-raised " +
  "has-[:checked]:border-line-brand has-[:checked]:bg-brand-subtle has-[:focus-visible]:focus-ring " +
  "has-[:disabled]:cursor-not-allowed has-[:disabled]:bg-disabled";

/**
 * EmblemPicker (componentes.md): 2 `radiogroup` rotulados — "Símbolo" (grade 4 × 2) e "Cor" (3) — sobre rádios
 * nativos (setas movem e selecionam, Tab entra/sai do grupo) e prévia grande anunciada ("Foguete, colorido").
 * Só valores da allow-list de `@/lib/emblems` (SR-FE-16).
 */
export function EmblemPicker({ value, onChange, disabled = false, className }: EmblemPickerProps) {
  const id = useId();
  const symbolLabel = `${id}-simbolo`;
  const colorLabel = `${id}-cor`;
  const previewText = `${EMBLEM_SYMBOL_LABELS[value.symbol]}, ${EMBLEM_COLOR_LABELS[value.color].toLowerCase()}`;

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex flex-col gap-2">
        <span id={symbolLabel} className="type-label text-fg">
          Símbolo
        </span>
        <div role="radiogroup" aria-labelledby={symbolLabel} className="grid grid-cols-4 gap-2">
          {EMBLEM_SYMBOLS.map((symbol) => (
            <label key={symbol} className={OPTION}>
              <input
                type="radio"
                name={`${id}-symbol`}
                value={symbol}
                checked={value.symbol === symbol}
                disabled={disabled}
                onChange={() => onChange({ ...value, symbol })}
                className={INPUT}
              />
              <Emblem symbol={symbol} color={value.color} size="sm" />
              <span className="type-caption text-fg">{EMBLEM_SYMBOL_LABELS[symbol]}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span id={colorLabel} className="type-label text-fg">
          Cor
        </span>
        <div role="radiogroup" aria-labelledby={colorLabel} className="grid grid-cols-3 gap-2">
          {EMBLEM_COLORS.map((color) => (
            <label key={color} className={cn(OPTION, "min-h-touch-target justify-center")}>
              <input
                type="radio"
                name={`${id}-color`}
                value={color}
                checked={value.color === color}
                disabled={disabled}
                onChange={() => onChange({ ...value, color })}
                className={INPUT}
              />
              <span className="type-body-sm font-bold text-fg">{EMBLEM_COLOR_LABELS[color]}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-4 rounded-md bg-surface-sunken p-3">
        <Emblem symbol={value.symbol} color={value.color} size="lg" />
        <div className="flex flex-col">
          <span className="type-caption text-fg-muted">Prévia</span>
          <span aria-live="polite" className="type-body font-bold text-fg">
            {previewText}
          </span>
        </div>
      </div>
    </div>
  );
}

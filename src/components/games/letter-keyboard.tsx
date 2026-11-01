"use client";

import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";

import { GameTile, type GameTileState } from "@/components/games/game-tile";
import { Icon } from "@/components/ui/icon";
import { useRovingGrid } from "@/games/engine/use-roving-grid";
import { cn } from "@/lib/utils/cn";

export type LetterKeyState = "default" | "used-correct" | "used-wrong" | "disabled";

export const KEYBOARD_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
/** 7 colunas em qualquer largura: (328 − 6 × 2) / 7 = 45 px ≥ 44 px em 360 (hangman.md › Medidas). */
export const KEYBOARD_COLUMNS = 7;

const TILE_STATE: Record<LetterKeyState, GameTileState> = {
  default: "front",
  "used-correct": "correct",
  "used-wrong": "wrong",
  disabled: "disabled",
};

/** Alvo onde o aluno digita texto: atalhos de letra nunca valem ali (WCAG 2.1.4). */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (typeof HTMLElement === "undefined" || !(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

/** Letra A–Z (maiúscula) de um evento de teclado físico, ou null (modificadores, campo de texto, outra tecla). */
export function letterFromKeyEvent(
  event: Pick<KeyboardEvent, "key" | "altKey" | "ctrlKey" | "metaKey" | "target">,
): string | null {
  if (event.altKey || event.ctrlKey || event.metaKey || isTypingTarget(event.target)) return null;
  return /^[a-z]$/i.test(event.key) ? event.key.toUpperCase() : null;
}

function keyLabel(letter: string, state: LetterKeyState): string {
  if (state === "used-correct") return `${letter}, já usada, está na palavra`;
  if (state === "used-wrong") return `${letter}, já usada, não está na palavra`;
  if (state === "disabled") return `Letra ${letter}, indisponível`;
  return `Letra ${letter}`;
}

export type LetterKeyboardProps = {
  onKey(letter: string): void;
  /** Mostra a tecla Apagar (⌫) no fim. */
  onBackspace?(): void;
  /** Estado por letra (padrão "default"). */
  keyState?(letter: string): LetterKeyState;
  /** Slot extra depois das teclas (ex.: Dica), fora do roving. */
  extra?: ReactNode;
  /** Tudo inativo (pausa, fim, resposta revelada). */
  disabled?: boolean;
  reducedMotion?: boolean;
  label?: string;
  className?: string;
};

type KeyDef = { kind: "letter"; letter: string } | { kind: "backspace" };

/**
 * Teclado A–Z da tela (contrato O2-FE-02 §7.2; componentes.md › LetterKey): 7 colunas, teclas ≥ 45 × 48 px,
 * roving tabindex (setas, Home/End, Espaço/Enter). Teclas usadas ficam `aria-disabled` (continuam no roving e o
 * rótulo explica). O teclado físico é tratado pelo tabuleiro com `letterFromKeyEvent` (foco dentro do tabuleiro).
 */
export function LetterKeyboard({
  onKey,
  onBackspace,
  keyState,
  extra,
  disabled = false,
  reducedMotion = false,
  label = "Letras",
  className,
}: LetterKeyboardProps) {
  const keys: KeyDef[] = KEYBOARD_LETTERS.map((letter) => ({ kind: "letter", letter }));
  if (onBackspace) keys.push({ kind: "backspace" });
  const rows = Math.ceil(keys.length / KEYBOARD_COLUMNS);
  const at = (row: number, col: number) => keys[row * KEYBOARD_COLUMNS + col];

  const press = (def: KeyDef | undefined) => {
    if (!def || disabled) return;
    if (def.kind === "backspace") {
      onBackspace?.();
      return;
    }
    const state = keyState?.(def.letter) ?? "default";
    if (state === "default") onKey(def.letter);
  };

  const grid = useRovingGrid({
    rows,
    cols: KEYBOARD_COLUMNS,
    isCellDisabled: (row, col) => at(row, col) === undefined,
    onActivate: (row, col) => press(at(row, col)),
  });

  return (
    <div
      role="group"
      aria-label={label}
      className={cn("grid w-full grid-cols-7 gap-x-0.5 gap-y-1", className)}
    >
      {keys.map((def, index) => {
        const row = Math.floor(index / KEYBOARD_COLUMNS);
        const col = index % KEYBOARD_COLUMNS;
        const props = grid.getCellProps(row, col);
        const { onKeyDown, ...cellProps } = props;
        const handleKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => onKeyDown(event);
        if (def.kind === "backspace") {
          return (
            <GameTile
              key="backspace"
              {...cellProps}
              onKeyDown={handleKeyDown}
              shape="cell"
              state={disabled ? "disabled" : "front"}
              aria-label="Apagar"
              onClick={() => press(def)}
              reducedMotion={reducedMotion}
              className="h-touch-target-comfortable w-full min-w-0!"
            >
              <Icon name="undo" />
            </GameTile>
          );
        }
        const state = disabled ? "disabled" : (keyState?.(def.letter) ?? "default");
        return (
          <GameTile
            key={def.letter}
            {...cellProps}
            onKeyDown={handleKeyDown}
            shape="cell"
            state={TILE_STATE[state]}
            aria-label={keyLabel(def.letter, state)}
            aria-disabled={state !== "default" ? true : undefined}
            onClick={() => press(def)}
            reducedMotion={reducedMotion}
            className="h-touch-target-comfortable w-full min-w-0!"
          >
            <span aria-hidden="true">{def.letter}</span>
          </GameTile>
        );
      })}
      {extra ? <div className="col-span-full flex justify-end pt-1">{extra}</div> : null}
    </div>
  );
}

// Utilitários de teste dos tabuleiros: API do motor falsa (vi.fn) e navegação por teclado em grades com roving tabindex.
import { fireEvent } from "@testing-library/react";
import { vi } from "vitest";

import type { GameEngineApi } from "@/games/engine/types";

export type FakeApi = { [K in keyof GameEngineApi]: ReturnType<typeof vi.fn> } & GameEngineApi;

export function fakeApi(): FakeApi {
  return {
    resolveItem: vi.fn(),
    loseLife: vi.fn(),
    breakCombo: vi.fn(),
    announce: vi.fn(),
    say: vi.fn(),
    effect: vi.fn(),
    setCurrentItem: vi.fn(),
    openReport: vi.fn(),
    setTimer: vi.fn(),
    hintUsed: vi.fn(),
  } as FakeApi;
}

/** Elemento com foco (ou o que tem tabIndex 0 dentro do container). */
export function focused(container: HTMLElement): HTMLElement {
  const active = document.activeElement as HTMLElement | null;
  if (active && container.contains(active) && active.dataset.row !== undefined) return active;
  const start = container.querySelector<HTMLElement>('[tabindex="0"][data-row]');
  if (!start) throw new Error("grade sem célula focável");
  start.focus();
  return start;
}

/** Move o foco pelas setas até (row, col) e devolve o elemento. */
export function arrowTo(container: HTMLElement, row: number, col: number): HTMLElement {
  for (let guard = 0; guard < 40; guard += 1) {
    const el = focused(container);
    const r = Number(el.dataset.row);
    const c = Number(el.dataset.col);
    if (r === row && c === col) return el;
    const key = r < row ? "ArrowDown" : r > row ? "ArrowUp" : c < col ? "ArrowRight" : "ArrowLeft";
    fireEvent.keyDown(el, { key });
  }
  throw new Error(`não chegou em ${row},${col}`);
}

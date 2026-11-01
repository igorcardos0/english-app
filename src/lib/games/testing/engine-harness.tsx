// Motor falso para os testes de tabuleiro da frente O2-FE-02.3: implementa a semântica do contrato §3 (vidas, item
// resolvido uma vez, fim com todos os itens ou 0 vidas → inactive) e grava as chamadas da GameEngineApi (vi.fn).
import { render } from "@testing-library/react";
import { useSyncExternalStore, type ComponentType } from "react";
import { vi } from "vitest";

import type { GameBoardProps, GameEngineApi, GameMode, GameRound } from "@/games/engine/types";

export type HarnessState = {
  lives: number;
  ended: boolean;
  inactive: boolean;
  /** resultado gravado por item (correct && nunca perdeu vida) */
  results: Map<string, boolean>;
};

export function renderBoard<D>(
  Board: ComponentType<GameBoardProps<D>>,
  round: GameRound<D>,
  {
    mode = "stage" as GameMode,
    reducedMotion = true,
  }: { mode?: GameMode; reducedMotion?: boolean } = {},
) {
  let state: HarnessState = { lives: 5, ended: false, inactive: false, results: new Map() };
  const lostLife = new Set<string>();
  const listeners = new Set<() => void>();
  const set = (patch: Partial<HarnessState>) => {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  };
  const finishIfDone = () => {
    if (state.results.size >= round.items.length || state.lives <= 0) {
      set({ ended: true, inactive: true });
    }
  };

  const api = {
    resolveItem: vi.fn((itemId: string, correct: boolean) => {
      if (state.ended || state.results.has(itemId)) return;
      const results = new Map(state.results);
      results.set(itemId, correct && !lostLife.has(itemId));
      const lives = !correct && !lostLife.has(itemId) ? state.lives - 1 : state.lives;
      set({ results, lives });
      finishIfDone();
    }),
    loseLife: vi.fn((itemId: string | null) => {
      if (state.ended) return;
      if (itemId) lostLife.add(itemId);
      set({ lives: state.lives - 1 });
      finishIfDone();
    }),
    breakCombo: vi.fn(),
    announce: vi.fn(),
    say: vi.fn(),
    effect: vi.fn(),
    setCurrentItem: vi.fn(),
    openReport: vi.fn(),
    setTimer: vi.fn(),
    hintUsed: vi.fn(),
  } satisfies GameEngineApi;

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  function Harness() {
    const current = useSyncExternalStore(subscribe, () => state);
    return (
      <div data-testid="board">
        <Board
          round={round}
          api={api}
          inactive={current.inactive}
          lives={current.lives}
          reducedMotion={reducedMotion}
          mode={mode}
        />
      </div>
    );
  }

  const utils = render(<Harness />);
  return {
    ...utils,
    api,
    state: () => state,
    /** Simula pausa/retomada do motor. */
    setInactive: (inactive: boolean) => set({ inactive }),
  };
}

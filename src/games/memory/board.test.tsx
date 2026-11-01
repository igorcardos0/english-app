import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/ui/emoji-image", () => ({ EmojiImage: () => null }));

import { arrowTo, fakeApi } from "@/games/testing/board-harness";
import { stageFixture } from "@/games/testing/fixtures";

import { MemoryBoard } from "./board";
import { buildMemoryRound, type MemoryData } from "./logic";
import type { GameRound } from "@/games/engine/types";

const round = buildMemoryRound(stageFixture("l1-s01", "memory"), 2026) as GameRound<MemoryData>;
const cards = round.data.cards;
const COLS = 4; // jsdom: largura 0 → 4 colunas

function partner(index: number): number {
  const card = cards[index];
  return cards.find((c) => c.pairId === card?.pairId && c.index !== index)?.index ?? -1;
}

function renderBoard(api = fakeApi()) {
  const utils = render(
    <MemoryBoard round={round} api={api} inactive={false} lives={5} reducedMotion mode="stage" />,
  );
  return { api, ...utils };
}

const tile = (i: number) =>
  document.querySelector<HTMLButtonElement>(`[data-card-index="${i}"]`) as HTMLButtonElement;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("MemoryBoard — partida inteira", () => {
  it("só com cliques: vitória perfeita (6 pares, sem vida perdida)", () => {
    const { api } = renderBoard();
    const done = new Set<number>();
    for (const c of cards) {
      if (done.has(c.index)) continue;
      const p = partner(c.index);
      fireEvent.click(tile(c.index));
      fireEvent.click(tile(p));
      done.add(c.index).add(p);
    }
    expect(api.resolveItem).toHaveBeenCalledTimes(6);
    for (const item of round.items) {
      expect(api.resolveItem).toHaveBeenCalledWith(
        item.id,
        true,
        expect.objectContaining({ say: "Muito bem! Você encontrou um par!" }),
      );
    }
    expect(api.loseLife).not.toHaveBeenCalled();
    expect(screen.getAllByRole("button", { name: /par encontrado/ })).toHaveLength(12);
  });

  it("só com teclado (setas + Enter): vitória", () => {
    const { api, container } = renderBoard();
    const done = new Set<number>();
    for (const c of cards) {
      if (done.has(c.index)) continue;
      const p = partner(c.index);
      for (const i of [c.index, p]) {
        const el = arrowTo(container, Math.floor(i / COLS), i % COLS);
        fireEvent.keyDown(el, { key: "Enter" });
      }
      done.add(c.index).add(p);
    }
    expect(api.resolveItem).toHaveBeenCalledTimes(6);
    expect(api.loseLife).not.toHaveBeenCalled();
    expect(api.setCurrentItem).toHaveBeenCalled();
  });

  it("exploração sem custo quebra o combo; erro de memória custa vida no par da 1ª carta (derrota com 5)", () => {
    const { api } = renderBoard();
    const a = cards[0] as (typeof cards)[number];
    const b = cards.find((c) => c.pairId !== a.pairId) as (typeof cards)[number];
    // vê a e b sem custo
    fireEvent.click(tile(a.index));
    fireEvent.click(tile(b.index));
    expect(api.breakCombo).toHaveBeenCalledTimes(1);
    expect(api.announce).toHaveBeenLastCalledWith("Não é par.");
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(tile(a.index).getAttribute("aria-label")).toMatch(/fechada, era/);
    // 5 erros de memória: abre o par de `a` (já visto) e erra com `b`
    for (let k = 0; k < 5; k += 1) {
      fireEvent.click(tile(partner(a.index)));
      fireEvent.click(tile(b.index));
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    }
    expect(api.loseLife).toHaveBeenCalledTimes(5);
    expect(api.loseLife).toHaveBeenCalledWith(
      a.pairId,
      expect.objectContaining({
        announce: expect.stringMatching(/^Errado\. Você já tinha visto o par de/),
      }),
    );
    expect(api.resolveItem).not.toHaveBeenCalled();
  });

  it("inativo (pausa/fim): ignora toques e fecha as cartas abertas", () => {
    const api = fakeApi();
    const { rerender } = render(
      <MemoryBoard
        round={round}
        api={api}
        inactive={false}
        lives={5}
        reducedMotion={false}
        mode="free"
      />,
    );
    fireEvent.click(tile(0));
    expect(tile(0)).toHaveAttribute("data-state", "front");
    rerender(
      <MemoryBoard round={round} api={api} inactive lives={5} reducedMotion={false} mode="free" />,
    );
    expect(tile(0)).toHaveAttribute("data-state", "back");
    fireEvent.click(tile(1));
    expect(tile(1)).toHaveAttribute("data-state", "back");
    expect(screen.getByRole("grid", { name: "Cartas, 4 colunas e 3 linhas" })).toBeInTheDocument();
  });
});

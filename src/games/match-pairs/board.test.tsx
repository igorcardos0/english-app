import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GameRound } from "@/games/engine/types";
import { arrowTo, fakeApi } from "@/games/testing/board-harness";
import { reviewFixture, stageFixture } from "@/games/testing/fixtures";

import { MatchPairsBoard } from "./board";
import { buildMatchPairsRound, type MatchPairsData } from "./logic";

const round = buildMatchPairsRound(
  stageFixture("l3-s06", "match-pairs"),
  77,
) as GameRound<MatchPairsData>;

const tile = (side: "en" | "pt", id: string) =>
  document.querySelector<HTMLButtonElement>(
    `[data-side="${side}"][data-item="${id}"]`,
  ) as HTMLButtonElement;

function renderBoard(r = round, api = fakeApi()) {
  const utils = render(
    <MatchPairsBoard round={r} api={api} inactive={false} lives={5} reducedMotion mode="stage" />,
  );
  return { api, ...utils };
}

function nextRound() {
  act(() => {
    vi.advanceTimersByTime(700);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("MatchPairsBoard — partida inteira", () => {
  it("só com cliques: 2 rodadas, vitória perfeita", () => {
    const { api } = renderBoard();
    round.data.rounds.forEach((r, i) => {
      for (const id of r.left) {
        fireEvent.click(tile("en", id));
        fireEvent.click(tile("pt", id));
      }
      if (i < round.data.rounds.length - 1) nextRound();
    });
    expect(api.resolveItem).toHaveBeenCalledTimes(10);
    expect(api.loseLife).not.toHaveBeenCalled();
    expect(api.announce).toHaveBeenCalledWith("Rodada 2 de 2.");
    expect(api.resolveItem).toHaveBeenLastCalledWith(
      round.data.rounds[1]?.left.at(-1),
      true,
      expect.objectContaining({ announce: expect.stringMatching(/^Certo!/) }),
    );
  });

  it("só com teclado: Enter na coluna Inglês, → e ↑/↓ na Português, Espaço avalia", () => {
    const { api, container } = renderBoard();
    round.data.rounds.forEach((r, i) => {
      for (const id of r.left) {
        const en = arrowTo(container, r.left.indexOf(id), 0);
        fireEvent.keyDown(en, { key: "Enter" });
        const pt = arrowTo(container, r.right.indexOf(id), 1);
        fireEvent.keyDown(pt, { key: " " });
      }
      if (i < round.data.rounds.length - 1) nextRound();
    });
    expect(api.resolveItem).toHaveBeenCalledTimes(10);
    expect(api.loseLife).not.toHaveBeenCalled();
  });

  it("teclas 1–5 escolhem pela posição; Esc desseleciona sem pausar", () => {
    const { api, container } = renderBoard();
    const r = round.data.rounds[0];
    if (!r) throw new Error("rodada");
    const en = arrowTo(container, 0, 0);
    fireEvent.keyDown(en, { key: "1" });
    expect(tile("en", r.left[0] as string)).toHaveAttribute("aria-selected", "true");
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      tile("en", r.left[0] as string).dispatchEvent(esc);
    });
    expect(esc.defaultPrevented).toBe(true);
    expect(tile("en", r.left[0] as string)).toHaveAttribute("aria-selected", "false");
    // escolhe por número na coluna PT
    fireEvent.keyDown(en, { key: "Enter" });
    const pos = r.right.indexOf(r.left[0] as string) + 1;
    fireEvent.keyDown(arrowTo(container, 0, 1), { key: String(pos) });
    expect(api.resolveItem).toHaveBeenCalledWith(r.left[0], true, expect.anything());
  });

  it("erros custam vida no item do 1º selecionado (derrota com 5) e o par certo depois não reabre o erro", () => {
    const { api } = renderBoard();
    const r = round.data.rounds[0];
    if (!r) throw new Error("rodada");
    const [a, b] = r.left as [string, string];
    for (let k = 0; k < 5; k += 1) {
      fireEvent.click(tile("en", a));
      fireEvent.click(tile("pt", b));
      act(() => {
        vi.advanceTimersByTime(400);
      });
    }
    expect(api.loseLife).toHaveBeenCalledTimes(5);
    expect(api.loseLife).toHaveBeenCalledWith(
      a,
      expect.objectContaining({ announce: expect.stringMatching(/não é/) }),
    );
    fireEvent.click(tile("pt", a));
    fireEvent.click(tile("en", a));
    expect(api.resolveItem).toHaveBeenCalledWith(a, true, expect.anything());
    expect(screen.getAllByRole("option", { name: /par 1, certo/ })).toHaveLength(2);
  });

  it("revisão com 4 palavras: 1 rodada", () => {
    const small = buildMatchPairsRound(
      reviewFixture("match-pairs", 4),
      5,
    ) as GameRound<MatchPairsData>;
    const { api } = renderBoard(small);
    for (const id of small.data.rounds[0]?.left ?? []) {
      fireEvent.click(tile("pt", id));
      fireEvent.click(tile("en", id));
    }
    expect(api.resolveItem).toHaveBeenCalledTimes(4);
    expect(screen.getAllByRole("listbox")).toHaveLength(2);
  });
});

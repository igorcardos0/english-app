import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { GameEngineApi } from "@/games/engine/types";
import { stageFixture } from "@/games/testing/fixtures";

import { WS_NOT_STRAIGHT, WordSearchBoard } from "./board";
import game from "./index";
import { buildWordSearchRound, lineBetween, type Cell } from "./logic";

function mockApi() {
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
  } satisfies GameEngineApi;
}

const round = buildWordSearchRound(stageFixture("l1-s01", "word-search"), 31)!;
const { words } = round.data;

function setup(lives = 5, inactive = false) {
  const api = mockApi();
  const utils = render(
    <WordSearchBoard
      round={round}
      api={api}
      inactive={inactive}
      lives={lives}
      reducedMotion
      mode="stage"
    />,
  );
  const cell = (c: Cell) =>
    utils.container.querySelector<HTMLButtonElement>(
      `button[data-row="${c.row}"][data-col="${c.col}"]`,
    )!;
  return { api, cell, ...utils };
}

/** Move o foco com as setas (roving tabindex) até a célula. */
function moveTo(target: Cell) {
  const pos = () => {
    const el = document.activeElement as HTMLElement;
    return { row: Number(el.dataset.row), col: Number(el.dataset.col) };
  };
  while (pos().row !== target.row) {
    fireEvent.keyDown(document.activeElement!, {
      key: pos().row < target.row ? "ArrowDown" : "ArrowUp",
    });
  }
  while (pos().col !== target.col) {
    fireEvent.keyDown(document.activeElement!, {
      key: pos().col < target.col ? "ArrowRight" : "ArrowLeft",
    });
  }
}

/** Uma linha de 3 células que não é palavra da lista. */
function invalidLine(): [Cell, Cell] {
  const wordKeys = new Set(words.map((w) => w.cells.map((c) => `${c.row},${c.col}`).join("|")));
  for (let row = 0; row < 7; row += 1) {
    for (let col = 0; col + 2 < 7; col += 1) {
      const a = { row, col };
      const b = { row, col: col + 2 };
      const key = lineBetween(a, b)!
        .map((c) => `${c.row},${c.col}`)
        .join("|");
      if (!wordKeys.has(key)) return [a, b];
    }
  }
  throw new Error("sem linha inválida");
}

describe("WordSearchBoard", () => {
  it("is the module's board with a 7×7 grid and the PT list", () => {
    expect(game.slug).toBe("word-search");
    expect(game.Board).toBe(WordSearchBoard);
    expect(game.progressLabel?.(2, 6)).toBe("2/6 palavras");
    setup();
    expect(screen.getByRole("grid", { name: "Grade de letras, 7 por 7" })).toBeInTheDocument();
    expect(screen.getAllByRole("gridcell")).toHaveLength(49);
    for (const w of words) expect(screen.getByText(w.pt)).toBeInTheDocument();
  });

  it("plays the whole match with the keyboard only (victory)", () => {
    const { api } = setup();
    expect((document.activeElement as HTMLElement).dataset.row).toBe("0");
    words.forEach((word, i) => {
      moveTo(word.cells[0]!);
      fireEvent.keyDown(document.activeElement!, { key: " " });
      expect(api.say).toHaveBeenLastCalledWith("info", "Agora toque na última letra.");
      moveTo(word.cells.at(-1)!);
      fireEvent.keyDown(document.activeElement!, { key: "Enter" });
      expect(api.resolveItem).toHaveBeenCalledTimes(i + 1);
      expect(api.resolveItem).toHaveBeenLastCalledWith(
        word.itemId,
        true,
        expect.objectContaining({ say: `Achou ${word.en}!` }),
      );
    });
    expect(api.loseLife).not.toHaveBeenCalled();
    expect(api.resolveItem.mock.lastCall?.[2]).toMatchObject({
      announce: expect.stringContaining("Todas encontradas!"),
    });
    expect(api.setCurrentItem).toHaveBeenLastCalledWith(null);
  });

  it("plays the whole match with taps only, end-to-start too (victory), with a hint", () => {
    const { api, cell } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Dica 3" }));
    expect(api.hintUsed).toHaveBeenCalledTimes(1);
    expect(cell(words[0]!.cells[0]!)).toHaveAttribute("data-state", "hint");
    words.forEach((word, i) => {
      const [first, last] = [word.cells[0]!, word.cells.at(-1)!];
      if (i % 2) {
        fireEvent.click(cell(last));
        fireEvent.click(cell(first));
      } else {
        fireEvent.click(cell(first));
        fireEvent.click(cell(last));
      }
      expect(cell(first)).toHaveAttribute("data-state", "correct");
    });
    expect(api.resolveItem).toHaveBeenCalledTimes(words.length);
    for (const [, correct] of api.resolveItem.mock.calls) expect(correct).toBe(true);
    expect(screen.getAllByText(/./, { selector: "li span[lang=en]" })).toHaveLength(words.length);
  });

  it("invalid straight selections cost lives until the match is lost (defeat)", () => {
    const { api, cell, rerender } = setup();
    const [a, b] = invalidLine();
    let lives = 5;
    for (let i = 0; i < 5; i += 1) {
      fireEvent.click(cell(a));
      fireEvent.click(cell(b));
      expect(api.loseLife).toHaveBeenLastCalledWith(
        null,
        expect.objectContaining({
          announce: expect.stringContaining("Não é uma palavra da lista"),
        }),
      );
      lives -= 1;
      rerender(
        <WordSearchBoard
          round={round}
          api={api}
          inactive={lives === 0}
          lives={lives}
          reducedMotion
          mode="stage"
        />,
      );
    }
    expect(api.loseLife).toHaveBeenCalledTimes(5);
    expect(api.resolveItem).not.toHaveBeenCalled();
    fireEvent.click(cell(a));
    fireEvent.click(cell(b));
    expect(api.loseLife).toHaveBeenCalledTimes(5); // inativo
  });

  it("ignores non-straight and short selections; Esc and a 2nd tap cancel; D gives a hint", () => {
    const { api, cell } = setup();
    fireEvent.click(cell({ row: 0, col: 0 }));
    fireEvent.click(cell({ row: 1, col: 2 }));
    expect(api.say).toHaveBeenLastCalledWith("info", WS_NOT_STRAIGHT);
    fireEvent.click(cell({ row: 0, col: 0 }));
    fireEvent.click(cell({ row: 0, col: 1 }));
    fireEvent.click(cell({ row: 3, col: 3 }));
    fireEvent.click(cell({ row: 3, col: 3 }));
    expect(api.announce).toHaveBeenLastCalledWith("Seleção cancelada.");
    fireEvent.click(cell({ row: 2, col: 2 }));
    const outer = vi.fn();
    document.addEventListener("keydown", outer);
    fireEvent.keyDown(cell({ row: 2, col: 2 }), { key: "Escape" });
    expect(outer).not.toHaveBeenCalled(); // não chegou ao motor (não pausa)
    fireEvent.keyDown(cell({ row: 2, col: 2 }), { key: "Escape" });
    expect(outer).toHaveBeenCalledTimes(1); // sem seleção: o Esc segue para o motor
    document.removeEventListener("keydown", outer);
    fireEvent.keyDown(cell({ row: 2, col: 2 }), { key: "d" });
    expect(api.hintUsed).toHaveBeenCalledTimes(1);
    expect(api.loseLife).not.toHaveBeenCalled();
    expect(api.resolveItem).not.toHaveBeenCalled();
  });
});

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { GameEngineApi } from "@/games/engine/types";
import { stageFixture } from "@/games/testing/fixtures";

import { CrosswordBoard } from "./board";
import game from "./index";
import { buildCrosswordRound, type Cell } from "./logic";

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

const round = buildCrosswordRound(stageFixture("l3-s06", "crossword"), 1)!;
const { entries, solution } = round.data;
const key = (c: Cell) => `${c.row},${c.col}`;

function setup(lives = 5) {
  const api = mockApi();
  const utils = render(
    <CrosswordBoard
      round={round}
      api={api}
      inactive={false}
      lives={lives}
      reducedMotion
      mode="stage"
    />,
  );
  const cell = (c: Cell) =>
    utils.container.querySelector<HTMLButtonElement>(`[role=grid] button[data-cell="${key(c)}"]`) ??
    screen.getAllByRole("gridcell")[c.row * round.data.cols + c.col]!.querySelector("button")!;
  return { api, cell, ...utils };
}

/** Letras ainda livres de cada palavra, na ordem das palavras (as travadas por cruzamento já vêm prontas). */
function freeLettersInOrder(): string[] {
  const locked = new Set<string>();
  return entries.map((entry) => {
    const free = entry.cells.filter((c) => !locked.has(key(c)));
    entry.cells.forEach((c) => locked.add(key(c)));
    return free.map((c) => solution[c.row]![c.col]!).join("");
  });
}

const wrongLetter = (answer: string) => "QXZJKVWY".split("").find((l) => !answer.includes(l))!;

describe("CrosswordBoard", () => {
  it("is the module's board with numbered grid, blocks and the clue bar", () => {
    expect(game.slug).toBe("crossword");
    expect(game.Board).toBe(CrosswordBoard);
    expect(game.progressLabel?.(2, 7)).toBe("2/7 palavras");
    setup();
    expect(screen.getByRole("grid")).toBeInTheDocument();
    expect(screen.getAllByRole("gridcell", { name: "bloqueio" }).length).toBeGreaterThan(0);
    expect(screen.getByText(entries[0]!.clue)).toHaveAttribute("lang", "en");
    expect(screen.getByRole("button", { name: "Verificar palavra" })).toBeDisabled();
  });

  it("plays the whole match with the physical keyboard only (victory)", () => {
    const { api } = setup();
    expect(document.activeElement?.closest("[role=grid]")).not.toBeNull();
    freeLettersInOrder().forEach((letters, i) => {
      for (const letter of letters)
        fireEvent.keyDown(document.activeElement!, { key: letter.toLowerCase() });
      fireEvent.keyDown(document.activeElement!, { key: "Enter" });
      expect(api.resolveItem).toHaveBeenCalledTimes(i + 1);
      expect(api.resolveItem).toHaveBeenLastCalledWith(
        entries[i]!.itemId,
        true,
        expect.any(Object),
      );
    });
    expect(api.loseLife).not.toHaveBeenCalled();
  });

  it("plays the whole match with taps only (victory), with hint and translation", () => {
    const { api } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Ver tradução" }));
    expect(screen.getByText(`Em português: ${entries[0]!.pt}`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dica 2" }));
    expect(api.hintUsed).toHaveBeenCalledTimes(2);
    const letters = freeLettersInOrder();
    letters[0] = letters[0]!.slice(1); // a dica revelou a 1ª letra
    letters.forEach((word) => {
      for (const letter of word)
        fireEvent.click(screen.getByRole("button", { name: `Letra ${letter}` }));
      fireEvent.click(screen.getByRole("button", { name: "Verificar palavra" }));
    });
    expect(api.resolveItem).toHaveBeenCalledTimes(entries.length);
    for (const [, correct] of api.resolveItem.mock.calls) expect(correct).toBe(true);
    expect(screen.getByRole("button", { name: "Dica 1" })).toBeDisabled(); // tudo travado
  });

  it("1st wrong check costs a life, 2nd reveals; five wrong words lose the match (defeat)", () => {
    const { api, rerender } = setup();
    const first = entries[0]!;
    const z = wrongLetter(first.answer);
    for (let i = 0; i < first.length; i += 1)
      fireEvent.keyDown(document.activeElement!, { key: z });
    fireEvent.click(screen.getByRole("button", { name: "Verificar palavra" }));
    expect(api.loseLife).toHaveBeenLastCalledWith(first.itemId, expect.any(Object));
    fireEvent.click(screen.getByRole("button", { name: "Verificar palavra" }));
    expect(api.resolveItem).toHaveBeenLastCalledWith(
      first.itemId,
      false,
      expect.objectContaining({ answer: first.en }),
    );
    let lives = 4;
    // as próximas: só a 1ª verificação errada (cada uma custa 1 vida); › vai para a próxima pista
    for (let i = 1; lives > 0; i += 1) {
      const entry = entries[i]!;
      const letter = wrongLetter(entry.answer);
      const free = entry.cells.filter(
        (c) => !entries.slice(0, i).some((e) => e.cells.some((x) => key(x) === key(c))),
      );
      // preenche as casas da palavra i (o cursor já está nela) com uma letra que não está na resposta
      free.forEach(() => fireEvent.click(screen.getByRole("button", { name: `Letra ${letter}` })));
      fireEvent.click(screen.getByRole("button", { name: "Verificar palavra" }));
      lives -= 1;
      rerender(
        <CrosswordBoard
          round={round}
          api={api}
          inactive={lives === 0}
          lives={lives}
          reducedMotion
          mode="stage"
        />,
      );
      if (lives > 0) fireEvent.click(screen.getByRole("button", { name: "Próxima pista" }));
    }
    expect(api.loseLife).toHaveBeenCalledTimes(5);
    fireEvent.click(screen.getAllByRole("button", { name: /^Letra / })[0]!);
    expect(api.announce).not.toHaveBeenLastCalledWith("A.");
  });

  it("navigates with arrows, Space, Tab and the clue list; Backspace erases", () => {
    const { api } = setup();
    const start = document.activeElement as HTMLElement;
    fireEvent.keyDown(start, { key: "ArrowRight" });
    expect(document.activeElement).not.toBe(start);
    fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(start);
    fireEvent.keyDown(start, { key: "a" });
    fireEvent.keyDown(document.activeElement!, { key: "Backspace" });
    fireEvent.keyDown(document.activeElement!, { key: "Backspace" });
    expect(start).toHaveAccessibleName(/vazia$/);
    fireEvent.keyDown(document.activeElement!, { key: " " });
    fireEvent.keyDown(document.activeElement!, { key: "Tab" });
    expect(api.setCurrentItem).toHaveBeenLastCalledWith(expect.any(String));
    fireEvent.keyDown(document.activeElement!, { key: "Tab", shiftKey: true });
    fireEvent.click(screen.getByRole("button", { name: "Todas as pistas" }));
    expect(screen.getByRole("heading", { name: "Horizontais" })).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: new RegExp(entries.at(-1)!.clue.slice(0, 10)) }),
    );
    expect(api.setCurrentItem).toHaveBeenLastCalledWith(entries.at(-1)!.itemId);
    fireEvent.click(screen.getByRole("button", { name: "Pista anterior" }));
    expect(api.setCurrentItem).toHaveBeenLastCalledWith(entries.at(-2)!.itemId);
  });
});

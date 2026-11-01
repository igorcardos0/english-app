import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GameEngineApi } from "@/games/engine/types";
import { stageFixture } from "@/games/testing/fixtures";

import { SCRAMBLE_ADVANCE_MS, ScrambleBoard } from "./board";
import game from "./index";
import { buildScrambleRound } from "./logic";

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

const round = buildScrambleRound(stageFixture("l3-s06", "word-scramble"), 77)!;
const words = round.data.words;
const board = () => screen.getByTestId("scramble-board");
const advance = () => act(() => vi.advanceTimersByTime(SCRAMBLE_ADVANCE_MS));

function setup() {
  const api = mockApi();
  const utils = render(
    <ScrambleBoard round={round} api={api} inactive={false} lives={5} reducedMotion mode="free" />,
  );
  return { api, ...utils };
}

describe("ScrambleBoard", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("is the module's board", () => {
    expect(game.slug).toBe("word-scramble");
    expect(game.Board).toBe(ScrambleBoard);
    expect(game.progressLabel?.(1, 6)).toBe("1/6 palavras");
    expect(game.buildRound(stageFixture("l5-s12", "word-scramble"), 3)).not.toBeNull();
  });

  it("plays the whole match with the keyboard only (victory)", () => {
    const { api } = setup();
    expect(document.activeElement).toBe(board());
    words.forEach((word, i) => {
      expect(screen.getByText(word.pt)).toBeInTheDocument();
      for (const letter of word.answer) fireEvent.keyDown(document.activeElement!, { key: letter });
      expect(
        screen.getByRole("img", { name: `Resposta: ${word.answer.split("").join(", ")}` }),
      ).toBeInTheDocument();
      fireEvent.keyDown(document.activeElement!, { key: "Enter" });
      expect(api.resolveItem).toHaveBeenCalledTimes(i + 1);
      expect(api.resolveItem).toHaveBeenLastCalledWith(word.itemId, true, expect.any(Object));
      advance();
    });
    expect(api.announce).toHaveBeenCalledWith(expect.stringMatching(/^[A-Z], posição 1 de \d\.$/));
  });

  it("plays the whole match with taps only (victory), with Apagar, Limpar, Embaralhar and Dica", () => {
    const { api } = setup();
    const first = words[0]!;
    fireEvent.click(screen.getAllByRole("button", { name: `Letra ${first.answer[0]}` })[0]!);
    fireEvent.click(screen.getByRole("button", { name: "Apagar" }));
    fireEvent.click(screen.getAllByRole("button", { name: /^Letra / })[0]!);
    fireEvent.click(screen.getByRole("button", { name: "Limpar" }));
    fireEvent.click(screen.getByRole("button", { name: "Embaralhar" }));
    fireEvent.click(screen.getByRole("button", { name: "Dica 3" }));
    expect(api.hintUsed).toHaveBeenCalledTimes(1);
    expect(api.say).toHaveBeenCalledWith(
      "hint",
      `Uma ajudinha: a próxima letra é ${first.answer[0]}.`,
    );
    words.forEach((word, i) => {
      const start = i === 0 ? 1 : 0; // a dica já pôs a 1ª letra
      for (const letter of word.answer.slice(start)) {
        fireEvent.click(screen.getAllByRole("button", { name: `Letra ${letter}` })[0]!);
      }
      fireEvent.click(screen.getByRole("button", { name: "Verificar" }));
      advance();
    });
    expect(api.resolveItem).toHaveBeenCalledTimes(words.length);
    for (const [, correct] of api.resolveItem.mock.calls) expect(correct).toBe(true);
  });

  it("wrong order costs the word and loses the match (defeat)", () => {
    const { api, rerender } = setup();
    let lives = 5;
    for (let i = 0; i < 5; i += 1) {
      const word = words[i]!;
      // a ordem do banco nunca é a palavra certa
      for (const letter of word.bank) fireEvent.keyDown(document.activeElement!, { key: letter });
      fireEvent.keyDown(document.activeElement!, { key: "Backspace" });
      fireEvent.keyDown(document.activeElement!, { key: word.bank.at(-1)! });
      expect(screen.getByRole("button", { name: "Verificar" })).toBeEnabled();
      fireEvent.click(screen.getByRole("button", { name: "Verificar" }));
      expect(api.resolveItem).toHaveBeenLastCalledWith(
        word.itemId,
        false,
        expect.objectContaining({ answer: word.en }),
      );
      lives -= 1;
      rerender(
        <ScrambleBoard
          round={round}
          api={api}
          inactive={lives === 0}
          lives={lives}
          reducedMotion
          mode="free"
        />,
      );
      if (lives > 0) fireEvent.click(screen.getByRole("button", { name: /Próxima/ }));
    }
    expect(api.resolveItem).toHaveBeenCalledTimes(5);
    fireEvent.keyDown(board(), { key: "A" });
    expect(api.resolveItem).toHaveBeenCalledTimes(5);
  });

  it("Delete clears, Verificar stays disabled until all slots are filled", () => {
    setup();
    const word = words[0]!;
    fireEvent.keyDown(board(), { key: word.answer[0]! });
    expect(screen.getByRole("button", { name: "Verificar" })).toBeDisabled();
    expect(screen.getByText("Preencha todas as casas para verificar.")).toBeVisible();
    fireEvent.keyDown(board(), { key: "Delete" });
    expect(screen.getByRole("img", { name: /^Resposta: vazia/ })).toBeInTheDocument();
    fireEvent.keyDown(board(), { key: "Enter" });
  });

  it("moves between bank letters with the arrows", () => {
    setup();
    const tiles = screen.getAllByRole("button", { name: /^Letra / });
    tiles[0]!.focus();
    fireEvent.keyDown(tiles[0]!, { key: "ArrowRight" });
    expect(document.activeElement).toBe(tiles[1]);
    fireEvent.keyDown(tiles[1]!, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(tiles[0]);
    fireEvent.keyDown(tiles[0]!, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(tiles[0]);
  });
});

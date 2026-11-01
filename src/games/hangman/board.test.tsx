import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GameEngineApi } from "@/games/engine/types";
import { stageFixture } from "@/games/testing/fixtures";

import { HANGMAN_ADVANCE_MS, HangmanBoard } from "./board";
import game from "./index";
import { buildHangmanRound } from "./logic";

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

const round = buildHangmanRound(stageFixture("l1-s01", "hangman"), 2026)!;
const words = round.data.words;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

function setup(props: Partial<{ inactive: boolean; lives: number }> = {}) {
  const api = mockApi();
  const utils = render(
    <HangmanBoard
      round={round}
      api={api}
      inactive={props.inactive ?? false}
      lives={props.lives ?? 5}
      reducedMotion
      mode="stage"
    />,
  );
  return { api, ...utils };
}

const board = () => screen.getByTestId("hangman-board");
const advance = () => act(() => vi.advanceTimersByTime(HANGMAN_ADVANCE_MS));

describe("HangmanBoard", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("is the module's board and declares the rule", () => {
    expect(game.slug).toBe("hangman");
    expect(game.Board).toBe(HangmanBoard);
    expect(game.rule).toContain("energia do Bit");
    expect(game.progressLabel?.(2, 6)).toBe("2/6 palavras");
    expect(game.buildRound(stageFixture("l3-s06", "hangman"), 1)).not.toBeNull();
  });

  it("plays the whole match with the physical keyboard only (victory)", () => {
    const { api } = setup();
    expect(document.activeElement).toBe(board());
    words.forEach((word, i) => {
      expect(api.setCurrentItem).toHaveBeenLastCalledWith(word.itemId);
      expect(screen.getByText(word.pt)).toBeInTheDocument();
      for (const letter of new Set(word.answer)) {
        fireEvent.keyDown(document.activeElement!, { key: letter.toLowerCase() });
      }
      expect(api.resolveItem).toHaveBeenCalledTimes(i + 1);
      expect(api.resolveItem).toHaveBeenLastCalledWith(word.itemId, true, expect.any(Object));
      advance();
    });
    expect(api.loseLife).not.toHaveBeenCalled();
    expect(api.announce).toHaveBeenCalledWith(expect.stringMatching(/^Tem [A-Z]: posiç/));
  });

  it("plays the whole match with taps only (victory), using a hint", () => {
    const { api } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Dica 3" }));
    expect(api.hintUsed).toHaveBeenCalledTimes(1);
    expect(api.say).toHaveBeenCalledWith("hint", "Uma ajudinha: revelei uma letra.");
    words.forEach((word) => {
      for (const letter of new Set(word.answer)) {
        const key = screen.queryByRole("button", { name: `Letra ${letter}` });
        // a letra revelada pela dica já está usada (rótulo muda): só toca as que faltam
        if (key) fireEvent.click(key);
      }
      advance();
    });
    expect(api.resolveItem).toHaveBeenCalledTimes(words.length);
    for (const [, correct] of api.resolveItem.mock.calls) expect(correct).toBe(true);
    expect(screen.getByRole("button", { name: "Dica 2" })).toBeInTheDocument();
  });

  it("spends energy on wrong letters, reveals the word and loses the match (defeat)", () => {
    const { api, rerender } = setup();
    let lives = 5;
    for (let i = 0; i < 5; i += 1) {
      const word = words[i]!;
      const wrong = ALPHABET.filter((l) => !word.answer.includes(l)).slice(0, 6);
      wrong.forEach((letter, k) => {
        fireEvent.click(screen.getByRole("button", { name: `Letra ${letter}` }));
        if (k === 0) {
          expect(
            screen.getByRole("button", { name: `${letter}, já usada, não está na palavra` }),
          ).toHaveAttribute("aria-disabled", "true");
        }
      });
      expect(api.resolveItem).toHaveBeenLastCalledWith(
        word.itemId,
        false,
        expect.objectContaining({ answer: word.en }),
      );
      expect(screen.getByText("Resposta certa:")).toBeInTheDocument();
      lives -= 1;
      rerender(
        <HangmanBoard
          round={round}
          api={api}
          inactive={lives === 0}
          lives={lives}
          reducedMotion
          mode="stage"
        />,
      );
      if (lives > 0) fireEvent.click(screen.getByRole("button", { name: /Próxima/ }));
    }
    expect(api.resolveItem).toHaveBeenCalledTimes(5);
    expect(api.announce).toHaveBeenCalledWith(expect.stringContaining("Energia baixa: 2 de 6"));
    fireEvent.keyDown(board(), { key: "a" });
    expect(api.resolveItem).toHaveBeenCalledTimes(5); // inativo: ignora entrada
  });

  it("ignores input while inactive and repeated letters", () => {
    const { api, rerender } = setup({ inactive: true });
    fireEvent.keyDown(board(), { key: "a" });
    fireEvent.click(screen.getAllByRole("button", { name: /^Letra/ })[0]!);
    expect(api.announce).not.toHaveBeenCalled();
    rerender(
      <HangmanBoard
        round={round}
        api={api}
        inactive={false}
        lives={5}
        reducedMotion
        mode="stage"
      />,
    );
    const missing = ALPHABET.find((l) => !words[0]!.answer.includes(l))!;
    fireEvent.keyDown(board(), { key: missing });
    fireEvent.keyDown(board(), { key: missing });
    fireEvent.keyDown(board(), { key: "1", ctrlKey: false });
    fireEvent.keyDown(board(), { key: "a", ctrlKey: true });
    expect(api.announce).toHaveBeenCalledTimes(1);
  });
});

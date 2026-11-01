import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GameEngineApi } from "@/games/engine/types";
import { stageFixture } from "@/games/testing/fixtures";

import { TYPE_ADVANCE_MS, TypeTranslationBoard } from "./board";
import game from "./index";
import { buildTypeTranslationRound } from "./logic";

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

const round = buildTypeTranslationRound(stageFixture("l5-s12", "type-translation"), 9)!;
const words = round.data.words;
const field = () => screen.getByLabelText("Em inglês") as HTMLInputElement;
const advance = () => act(() => vi.advanceTimersByTime(TYPE_ADVANCE_MS));

function setup(lives = 5) {
  const api = mockApi();
  const utils = render(
    <TypeTranslationBoard
      round={round}
      api={api}
      inactive={false}
      lives={lives}
      reducedMotion
      mode="stage"
    />,
  );
  return { api, ...utils };
}

/** Enter no campo = envio implícito do formulário (o jsdom não faz o envio implícito sozinho). */
const pressEnter = () => {
  fireEvent.keyDown(field(), { key: "Enter" });
  fireEvent.submit(field().form!);
};

describe("TypeTranslationBoard", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("is the module's board", () => {
    expect(game.slug).toBe("type-translation");
    expect(game.Board).toBe(TypeTranslationBoard);
    expect(game.rule).toContain("Maiúsculas e acentos não contam");
    expect(game.buildRound(stageFixture("l1-s01", "type-translation"), 1)).not.toBeNull();
  });

  it("has a real text field configured for English", () => {
    setup();
    const input = field();
    expect(document.activeElement).toBe(input);
    expect(input).toHaveAttribute("lang", "en");
    expect(input).toHaveAttribute("autocapitalize", "none");
    expect(input).toHaveAttribute("autocorrect", "off");
    expect(input).toHaveAttribute("spellcheck", "false");
    expect(input).toHaveAttribute("enterkeyhint", "done");
    expect(screen.getByRole("button", { name: "Verificar" })).toBeDisabled();
    expect(screen.getByText("Digite sua resposta para verificar.")).toBeInTheDocument();
  });

  it("plays the whole match with the keyboard only (victory, case/space tolerant)", () => {
    const { api } = setup();
    words.forEach((word, i) => {
      expect(screen.getByText(word.pt)).toBeInTheDocument();
      fireEvent.change(field(), { target: { value: `  ${word.en.toUpperCase()} ` } });
      pressEnter();
      expect(api.resolveItem).toHaveBeenCalledTimes(i + 1);
      expect(api.resolveItem).toHaveBeenLastCalledWith(word.itemId, true, expect.any(Object));
      advance();
    });
  });

  it("plays the whole match with taps only, with a near miss and a hint", () => {
    const { api } = setup();
    const long = words.findIndex((w, i) => i > 0 && w.en.length >= 6);
    expect(long).toBeGreaterThan(0);
    words.forEach((word, i) => {
      if (i === 0) {
        fireEvent.click(screen.getByRole("button", { name: "Dica 3" }));
        expect(field().value).toBe(word.en[0]!.toLowerCase());
        expect(api.hintUsed).toHaveBeenCalledTimes(1);
        fireEvent.change(field(), { target: { value: word.en.slice(1) } }); // prefixo fica
        expect(field().value).toBe(word.en.toLowerCase());
      } else {
        const typed = i === long ? word.en.slice(0, -1) : word.en;
        fireEvent.change(field(), { target: { value: typed } });
      }
      fireEvent.click(screen.getByRole("button", { name: "Verificar" }));
      expect(api.resolveItem).toHaveBeenLastCalledWith(word.itemId, true, expect.any(Object));
      if (i === long) {
        expect(screen.getByText(/A grafia certa é/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: /Próxima/ }));
      } else {
        advance();
      }
    });
    expect(api.resolveItem).toHaveBeenCalledTimes(words.length);
    expect(api.say).toHaveBeenCalledWith("info", "Como se escreve em inglês?");
  });

  it("a wrong answer costs a life; Esc only leaves the field (defeat)", () => {
    const { api, rerender } = setup();
    let lives = 5;
    for (let i = 0; i < 5; i += 1) {
      const word = words[i]!;
      fireEvent.change(field(), { target: { value: "zzzz" } });
      pressEnter();
      expect(api.resolveItem).toHaveBeenLastCalledWith(
        word.itemId,
        false,
        expect.objectContaining({ answer: word.en }),
      );
      expect(field()).toHaveAttribute("aria-invalid", "true");
      lives -= 1;
      rerender(
        <TypeTranslationBoard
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
    const outer = vi.fn();
    document.addEventListener("keydown", outer);
    fireEvent.keyDown(field(), { key: "Escape" });
    expect(outer).not.toHaveBeenCalled();
    document.removeEventListener("keydown", outer);
  });
});

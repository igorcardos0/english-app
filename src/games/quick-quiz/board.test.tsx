import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stageFixture, reviewFixture } from "@/games/testing/fixtures";
import { ADVANCE_AFTER_CORRECT_MS } from "@/lib/games/use-item-flow";
import { renderBoard } from "@/lib/games/testing/engine-harness";
import { GAME_TIMER_STORAGE_KEY } from "@/lib/games/timer-preference";

import { QuizBoard } from "./board";
import { buildQuizRound, type QuizData } from "./logic";
import type { GameRound } from "@/games/engine/types";

function round(seed = 1, content = stageFixture("l3-s06", "quick-quiz")): GameRound<QuizData> {
  const built = buildQuizRound(content, seed);
  if (!built) throw new Error("round");
  return built;
}

function options() {
  return within(screen.getByRole("radiogroup")).getAllByRole("radio");
}

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("QuizBoard", () => {
  it("plays a whole round with the keyboard only (1–4) and wins", () => {
    const r = round(4);
    const { api, state } = renderBoard(QuizBoard, r);

    r.data.questions.forEach((q, index) => {
      expect(api.setCurrentItem).toHaveBeenLastCalledWith(q.itemId);
      const prompt = screen.getByText(q.prompt).closest("p") as HTMLElement;
      expect(document.activeElement).toBe(prompt);
      fireEvent.keyDown(prompt, { key: String(q.answerIndex + 1) });
      expect(api.resolveItem).toHaveBeenLastCalledWith(
        q.itemId,
        true,
        expect.objectContaining({ announce: expect.stringMatching(/^Certo! /) }),
      );
      if (index < r.data.questions.length - 1) {
        act(() => {
          vi.advanceTimersByTime(ADVANCE_AFTER_CORRECT_MS);
        });
      }
    });

    expect(api.resolveItem).toHaveBeenCalledTimes(10);
    expect(state().ended).toBe(true);
    expect(state().lives).toBe(5);
    expect([...state().results.values()].every(Boolean)).toBe(true);
  });

  it("plays a whole round with clicks, revealing wrong answers until it is lost", () => {
    const r = round(9);
    const { api, state } = renderBoard(QuizBoard, r);

    for (let index = 0; index < 5; index += 1) {
      const q = r.data.questions[index];
      if (!q) throw new Error("question");
      const wrong = (q.answerIndex + 1) % q.options.length;
      fireEvent.click(options()[wrong] as HTMLElement);
      expect(api.resolveItem).toHaveBeenLastCalledWith(
        q.itemId,
        false,
        expect.objectContaining({ answer: q.options[q.answerIndex] }),
      );
      expect(options()[wrong]).toHaveAttribute("data-state", "wrong");
      expect(options()[q.answerIndex]).toHaveAttribute("data-state", "correct");
      // Escolher de novo não conta.
      fireEvent.click(options()[q.answerIndex] as HTMLElement);
      expect(api.resolveItem).toHaveBeenCalledTimes(index + 1);
      if (index < 4) {
        expect(screen.getByText("Resposta certa:")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
      }
    }
    expect(state().lives).toBe(0);
    expect(state().ended).toBe(true);
  });

  it("wins by clicking the right options", () => {
    const r = round(2);
    const { api, state } = renderBoard(QuizBoard, r);
    r.data.questions.forEach((q) => {
      fireEvent.click(options()[q.answerIndex] as HTMLElement);
      act(() => {
        vi.advanceTimersByTime(ADVANCE_AFTER_CORRECT_MS);
      });
    });
    expect(api.resolveItem).toHaveBeenCalledTimes(10);
    expect(state().ended).toBe(true);
  });

  it("counts the time, warns at 3 s once and fails the question when time runs out", () => {
    const r = round(5);
    const { api } = renderBoard(QuizBoard, r);
    expect(api.setTimer).toHaveBeenLastCalledWith(10);
    act(() => {
      vi.advanceTimersByTime(7000);
    });
    expect(api.setTimer).toHaveBeenLastCalledWith(3);
    expect(api.announce).toHaveBeenCalledWith("Faltam 3 segundos.");
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    const q = r.data.questions[0];
    expect(api.setTimer).toHaveBeenLastCalledWith(0);
    expect(api.resolveItem).toHaveBeenCalledWith(
      q?.itemId,
      false,
      expect.objectContaining({
        say: "O tempo acabou. Olha a resposta.",
        announce: expect.stringMatching(/^Tempo esgotado\. A resposta certa é .+\. 4 vidas\.$/),
      }),
    );
    expect(api.announce.mock.calls.filter(([t]) => t === "Faltam 3 segundos.")).toHaveLength(1);
  });

  it("freezes the timer while paused", () => {
    const { api, setInactive } = renderBoard(QuizBoard, round(6));
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(api.setTimer).toHaveBeenLastCalledWith(8);
    act(() => setInactive(true));
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(api.setTimer).toHaveBeenLastCalledWith(8);
    expect(api.resolveItem).not.toHaveBeenCalled();
    // Pausado: escolha ignorada.
    fireEvent.click(options()[0] as HTMLElement);
    expect(api.resolveItem).not.toHaveBeenCalled();
    act(() => setInactive(false));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(api.setTimer).toHaveBeenLastCalledWith(7);
  });

  it("doubles the time or hides the timer by preference", () => {
    window.localStorage.setItem(GAME_TIMER_STORAGE_KEY, "double");
    const first = renderBoard(QuizBoard, round(1));
    expect(first.api.setTimer).toHaveBeenLastCalledWith(20);
    first.unmount();

    window.localStorage.setItem(GAME_TIMER_STORAGE_KEY, "off");
    const second = renderBoard(QuizBoard, round(1));
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(second.api.setTimer.mock.calls.every(([value]) => value === null)).toBe(true);
    expect(second.api.resolveItem).not.toHaveBeenCalled();
  });

  it("opens the report for the current item from the revealed answer", () => {
    const r = round(3);
    const { api } = renderBoard(QuizBoard, r);
    const q = r.data.questions[0];
    if (!q) throw new Error("question");
    fireEvent.click(options()[(q.answerIndex + 1) % 4] as HTMLElement);
    fireEvent.click(screen.getByRole("button", { name: "Reportar erro" }));
    expect(api.openReport).toHaveBeenCalledWith([q.itemId]);
  });

  it("marks the English word and the English options with lang=en", () => {
    const r = round(1);
    renderBoard(QuizBoard, r);
    const q0 = r.data.questions[0];
    expect(screen.getByText(q0?.prompt ?? "")).toHaveAttribute("lang", "en");
    expect(screen.getByRole("radiogroup")).toHaveAccessibleName(/O que significa/);
  });

  it("plays a review round with one word", () => {
    const r = round(1, reviewFixture("quick-quiz", 1));
    const { api, state } = renderBoard(QuizBoard, r, { mode: "review" });
    const q = r.data.questions[0];
    fireEvent.keyDown(screen.getByRole("radiogroup"), { key: String((q?.answerIndex ?? 0) + 1) });
    expect(api.resolveItem).toHaveBeenCalledTimes(1);
    expect(state().ended).toBe(true);
  });
});

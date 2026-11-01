import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GameRound } from "@/games/engine/types";
import { stageFixture } from "@/games/testing/fixtures";
import { renderBoard } from "@/lib/games/testing/engine-harness";
import { ADVANCE_AFTER_CORRECT_MS } from "@/lib/games/use-item-flow";

import { TrueFalseBoard } from "./board";
import { buildTrueFalseRound, type TrueFalseData } from "./logic";

function round(seed: number, key: "l1-s01" | "l3-s06" | "l5-s12" = "l1-s01") {
  const built = buildTrueFalseRound(stageFixture(key, "true-false"), seed);
  if (!built) throw new Error("round");
  return built as GameRound<TrueFalseData>;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("TrueFalseBoard", () => {
  it("plays a whole round with the keyboard (V/F and 1/2) and wins", () => {
    const r = round(3, "l5-s12");
    const { api, state } = renderBoard(TrueFalseBoard, r);
    r.data.statements.forEach((s, index) => {
      const target = document.activeElement as HTMLElement;
      expect(target).toHaveTextContent(s.en);
      const key = index % 2 === 0 ? (s.isTrue ? "v" : "f") : s.isTrue ? "1" : "2";
      fireEvent.keyDown(target, { key });
      expect(api.resolveItem).toHaveBeenLastCalledWith(
        s.itemId,
        true,
        expect.objectContaining({ announce: `Certo! ${s.en} significa ${s.correctPt}.` }),
      );
      act(() => {
        vi.advanceTimersByTime(ADVANCE_AFTER_CORRECT_MS);
      });
    });
    expect(api.resolveItem).toHaveBeenCalledTimes(10);
    expect(state().ended).toBe(true);
    expect(state().lives).toBe(5);
  });

  it("plays with clicks: wrong answers reveal the right translation, and the round is lost", () => {
    const r = round(8, "l3-s06");
    const { api, state } = renderBoard(TrueFalseBoard, r);
    for (let index = 0; index < 5; index += 1) {
      const s = r.data.statements[index];
      if (!s) throw new Error("statement");
      fireEvent.click(screen.getByRole("radio", { name: s.isTrue ? "Falso" : "Verdadeiro" }));
      expect(api.resolveItem).toHaveBeenLastCalledWith(
        s.itemId,
        false,
        expect.objectContaining({ answer: s.correctPt }),
      );
      expect(screen.getByText("Resposta certa:")).toBeInTheDocument();
      if (index < 4) fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    }
    expect(state().lives).toBe(0);
    expect(state().ended).toBe(true);
  });

  it("has text buttons, not only icons, and reads the statement", () => {
    const r = round(1);
    renderBoard(TrueFalseBoard, r);
    expect(screen.getByRole("radio", { name: "Verdadeiro" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Falso" })).toBeInTheDocument();
    expect(screen.getByRole("radiogroup")).toHaveAccessibleName(
      /significa .*Verdadeiro ou falso\?/,
    );
  });

  it("wins with clicks", () => {
    const r = round(2, "l1-s01");
    const { state } = renderBoard(TrueFalseBoard, r);
    for (const s of r.data.statements) {
      fireEvent.click(screen.getByRole("radio", { name: s.isTrue ? "Verdadeiro" : "Falso" }));
      act(() => {
        vi.advanceTimersByTime(ADVANCE_AFTER_CORRECT_MS);
      });
    }
    expect(state().ended).toBe(true);
    expect([...state().results.values()].every(Boolean)).toBe(true);
  });
});

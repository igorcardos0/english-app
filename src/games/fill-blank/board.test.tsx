import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stageFixture } from "@/games/testing/fixtures";
import { renderBoard } from "@/lib/games/testing/engine-harness";
import { ADVANCE_AFTER_CORRECT_MS } from "@/lib/games/use-item-flow";

import { FillBlankBoard } from "./board";
import { buildFillBlankRound } from "./logic";

function round(seed: number, key: "l1-s01" | "l3-s06" | "l5-s12") {
  const built = buildFillBlankRound(stageFixture(key, "fill-blank"), seed);
  if (!built) throw new Error("round");
  return built;
}

const options = () => within(screen.getByRole("radiogroup")).getAllByRole("radio");

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("FillBlankBoard", () => {
  it("plays a whole round with the keyboard and wins", () => {
    const r = round(1, "l3-s06");
    const { api, state } = renderBoard(FillBlankBoard, r);
    r.data.sentences.forEach((s) => {
      const prompt = document.activeElement as HTMLElement;
      expect(prompt).toHaveAttribute("lang", "en");
      expect(prompt).toHaveTextContent("lacuna");
      fireEvent.keyDown(prompt, { key: String(s.answerIndex + 1) });
      expect(api.resolveItem).toHaveBeenLastCalledWith(
        s.itemId,
        true,
        expect.objectContaining({ announce: `Certo! ${s.en}` }),
      );
      expect(prompt).toHaveTextContent(s.en);
      act(() => {
        vi.advanceTimersByTime(ADVANCE_AFTER_CORRECT_MS);
      });
    });
    expect(api.resolveItem).toHaveBeenCalledTimes(5);
    expect(state().ended).toBe(true);
    expect(state().lives).toBe(5);
  });

  it("plays a whole round with clicks, with errors revealing the full sentence", () => {
    const r = round(4, "l5-s12");
    const { api, state } = renderBoard(FillBlankBoard, r);
    r.data.sentences.forEach((s, index) => {
      const wrongFirst = index % 2 === 0;
      const pick = wrongFirst ? (s.answerIndex + 1) % 4 : s.answerIndex;
      fireEvent.click(options()[pick] as HTMLElement);
      if (wrongFirst) {
        expect(api.resolveItem).toHaveBeenLastCalledWith(
          s.itemId,
          false,
          expect.objectContaining({
            answer: s.answerText,
            announce: expect.stringContaining(`A resposta é ${s.answerText}: ${s.en}`),
          }),
        );
        expect(screen.getByText("Resposta certa:")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
      } else {
        act(() => {
          vi.advanceTimersByTime(ADVANCE_AFTER_CORRECT_MS);
        });
      }
    });
    expect(api.resolveItem).toHaveBeenCalledTimes(5);
    expect(state().lives).toBe(2);
    expect(state().ended).toBe(true);
  });

  it("shows the Portuguese sentence and English options", () => {
    const r = round(2, "l1-s01");
    renderBoard(FillBlankBoard, r);
    const s = r.data.sentences[0];
    expect(screen.getByText(s?.pt ?? "")).toBeInTheDocument();
    for (const option of options()) expect(option.querySelector("[lang=en]")).not.toBeNull();
  });
});

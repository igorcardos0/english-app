import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stageFixture } from "@/games/testing/fixtures";
import { renderBoard } from "@/lib/games/testing/engine-harness";
import { ADVANCE_AFTER_CORRECT_MS } from "@/lib/games/use-item-flow";

import { PictureWordBoard } from "./board";
import { buildPictureWordRound } from "./logic";

function round(seed: number, key: "l1-s01" | "l3-s06" | "l5-s12") {
  const built = buildPictureWordRound(stageFixture(key, "picture-word"), seed);
  if (!built) throw new Error("round");
  return built;
}

const options = () => within(screen.getByRole("radiogroup")).getAllByRole("radio");

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("PictureWordBoard", () => {
  it("plays a whole round with the keyboard (1–4 and P) and wins", () => {
    const r = round(2, "l1-s01");
    const { api, state } = renderBoard(PictureWordBoard, r);
    r.data.pictures.forEach((p, index) => {
      const prompt = document.activeElement as HTMLElement;
      expect(prompt.tagName).toBe("FIGURE");
      expect(within(prompt).getByRole("img")).toHaveAttribute("alt", `Imagem: ${p.pt}`);
      if (index === 0) {
        fireEvent.keyDown(prompt, { key: "p" });
        expect(api.hintUsed).toHaveBeenCalledTimes(1);
        expect(api.announce).toHaveBeenLastCalledWith(`Em português: ${p.pt}.`);
        // A mesma imagem não gasta outra dica.
        fireEvent.keyDown(prompt, { key: "P" });
        expect(api.hintUsed).toHaveBeenCalledTimes(1);
      }
      fireEvent.keyDown(prompt, { key: String(p.answerIndex + 1) });
      expect(api.resolveItem).toHaveBeenLastCalledWith(
        p.itemId,
        true,
        expect.objectContaining({ announce: `Certo! ${p.en}, ${p.pt}.` }),
      );
      act(() => {
        vi.advanceTimersByTime(ADVANCE_AFTER_CORRECT_MS);
      });
    });
    expect(api.resolveItem).toHaveBeenCalledTimes(6);
    expect(state().ended).toBe(true);
  });

  it("plays with clicks and taps, limits the hint to 3 and reveals wrong answers", () => {
    const r = round(5, "l5-s12");
    const { api, state } = renderBoard(PictureWordBoard, r);
    r.data.pictures.forEach((p) => {
      const hint = screen.getByRole("button", { name: /Ver em português|Sem dicas/ });
      fireEvent.click(hint);
      fireEvent.click(options()[(p.answerIndex + 1) % 4] as HTMLElement);
      expect(api.resolveItem).toHaveBeenLastCalledWith(
        p.itemId,
        false,
        expect.objectContaining({ answer: p.en }),
      );
      expect(screen.getByText("Resposta certa:")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    });
    expect(api.hintUsed).toHaveBeenCalledTimes(Math.min(3, r.items.length));
    expect(state().lives).toBe(5 - r.items.length);
    expect(state().ended).toBe(true);
  });

  it("wins with clicks on a stage with 4 pictures", () => {
    const r = round(1, "l3-s06");
    const { state } = renderBoard(PictureWordBoard, r);
    expect(r.items).toHaveLength(4);
    r.data.pictures.forEach((p) => {
      fireEvent.click(options()[p.answerIndex] as HTMLElement);
      act(() => {
        vi.advanceTimersByTime(ADVANCE_AFTER_CORRECT_MS);
      });
    });
    expect(state().ended).toBe(true);
    expect([...state().results.values()].every(Boolean)).toBe(true);
  });
});

import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stageFixture } from "@/games/testing/fixtures";
import { renderBoard } from "@/lib/games/testing/engine-harness";
import { ADVANCE_AFTER_CORRECT_MS } from "@/lib/games/use-item-flow";

import { SentenceOrderBoard } from "./board";
import { buildSentenceOrderRound, type OrderSentence } from "./logic";

function round(seed: number, key: "l1-s01" | "l3-s06" | "l5-s12") {
  const built = buildSentenceOrderRound(stageFixture(key, "sentence-order"), seed);
  if (!built) throw new Error("round");
  return built;
}

const bank = () => within(screen.getByRole("group", { name: "Palavras disponíveis" }));
const answerGroup = () => screen.getByRole("group", { name: /^Sua resposta/ });

/** Toca nos blocos do banco na ordem certa (blocos com o mesmo texto são intercambiáveis). */
function tapInOrder(sentence: OrderSentence) {
  for (const text of sentence.answer) {
    fireEvent.click(bank().getAllByRole("button", { name: text })[0] as HTMLElement);
  }
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("SentenceOrderBoard", () => {
  it("plays a whole round by taps and wins", () => {
    const r = round(1, "l1-s01");
    const { api, state } = renderBoard(SentenceOrderBoard, r);
    r.data.sentences.forEach((s) => {
      expect(screen.getByText(s.pt)).toBeInTheDocument();
      const verify = screen.getByRole("button", { name: "Verificar" });
      expect(verify).toBeDisabled();
      expect(screen.getByText("Use todas as palavras para verificar.")).toBeInTheDocument();
      tapInOrder(s);
      expect(answerGroup()).toHaveAccessibleName(`Sua resposta: ${s.answer.join(", ")}`);
      fireEvent.click(screen.getByRole("button", { name: "Verificar" }));
      expect(api.resolveItem).toHaveBeenLastCalledWith(
        s.itemId,
        true,
        expect.objectContaining({ announce: `Certo! ${s.en}` }),
      );
      act(() => {
        vi.advanceTimersByTime(ADVANCE_AFTER_CORRECT_MS);
      });
    });
    expect(api.resolveItem).toHaveBeenCalledTimes(4);
    expect(state().ended).toBe(true);
    expect(state().lives).toBe(5);
  });

  it("plays a whole round with the keyboard only (arrows, Space, Alt+arrows, Backspace, Enter) and loses lives", () => {
    const r = round(3, "l3-s06");
    const { api, state } = renderBoard(SentenceOrderBoard, r);
    r.data.sentences.forEach((s, index) => {
      const n = s.blocks.length;
      // Move todos os blocos do banco com Espaço (o foco segue no banco).
      for (let k = 0; k < n; k += 1) {
        const first = bank().getAllByRole("button")[0] as HTMLElement;
        first.focus();
        fireEvent.click(first); // Espaço/Enter num <button> dispara click
      }
      expect(api.announce).toHaveBeenCalledWith(expect.stringMatching(/, posição \d+ de \d+\.$/));
      // Backspace devolve o último; Espaço no banco recoloca.
      fireEvent.keyDown(document.activeElement as HTMLElement, { key: "Backspace" });
      expect(bank().getAllByRole("button")).toHaveLength(1);
      fireEvent.click(bank().getAllByRole("button")[0] as HTMLElement);
      // Alt+→ no 1º bloco da resposta troca a ordem.
      const answerButtons = within(answerGroup()).getAllByRole("button");
      (answerButtons[0] as HTMLElement).focus();
      fireEvent.keyDown(answerButtons[0] as HTMLElement, { key: "ArrowRight" });
      fireEvent.keyDown(answerButtons[0] as HTMLElement, { key: "ArrowRight", altKey: true });
      const focused = document.activeElement as HTMLElement;
      // Enter com o banco vazio = Verificar.
      fireEvent.keyDown(focused, { key: "Enter" });
      const correct = (api.resolveItem.mock.calls.at(-1) as [string, boolean])[1];
      expect(api.resolveItem).toHaveBeenCalledTimes(index + 1);
      if (correct) {
        act(() => {
          vi.advanceTimersByTime(ADVANCE_AFTER_CORRECT_MS);
        });
      } else {
        expect(screen.getByText("Resposta certa:")).toBeInTheDocument();
        if (index < r.items.length - 1) {
          const next = screen.getByRole("button", { name: "Próxima" });
          expect(document.activeElement).toBe(next);
          fireEvent.click(next);
        }
      }
    });
    expect(api.resolveItem).toHaveBeenCalledTimes(4);
    expect(state().ended).toBe(true);
  });

  it("costs a life for each wrong sentence and shows the right one", () => {
    const r = round(5, "l5-s12");
    const { api, state } = renderBoard(SentenceOrderBoard, r);
    r.data.sentences.forEach((s, index) => {
      // Monta na ordem embaralhada do banco (≠ da certa).
      for (let k = 0; k < s.blocks.length; k += 1) {
        fireEvent.click(bank().getAllByRole("button")[0] as HTMLElement);
      }
      fireEvent.click(screen.getByRole("button", { name: "Verificar" }));
      expect(api.resolveItem).toHaveBeenLastCalledWith(
        s.itemId,
        false,
        expect.objectContaining({ answer: s.en }),
      );
      expect(
        within(answerGroup())
          .getAllByRole("button")
          .some((b) => b.dataset.state === "wrong"),
      ).toBe(true);
      if (index < 3) fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    });
    expect(state().lives).toBe(1);
    expect(state().ended).toBe(true);
  });

  it("uses up to 3 hints, clears and undoes", () => {
    const r = round(2, "l1-s01");
    const { api } = renderBoard(SentenceOrderBoard, r);
    const s = r.data.sentences[0] as OrderSentence;
    fireEvent.click(screen.getByRole("button", { name: "Dica 3" }));
    expect(api.hintUsed).toHaveBeenCalledTimes(1);
    expect(within(answerGroup()).getAllByRole("button")[0]).toHaveTextContent(
      s.answer[0] as string,
    );
    fireEvent.click(screen.getByRole("button", { name: "Limpar" }));
    expect(within(answerGroup()).queryAllByRole("button")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Dica 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Dica 1" }));
    expect(screen.getByRole("button", { name: "Sem dicas" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Apagar" }));
    expect(within(answerGroup()).getAllByRole("button")).toHaveLength(1);
    // Tocar num bloco da resposta devolve ao banco.
    fireEvent.click(within(answerGroup()).getAllByRole("button")[0] as HTMLElement);
    expect(bank().getAllByRole("button")).toHaveLength(s.blocks.length);
  });
});

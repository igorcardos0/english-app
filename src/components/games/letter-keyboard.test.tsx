import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { isTypingTarget, LetterKeyboard, letterFromKeyEvent } from "./letter-keyboard";

describe("LetterKeyboard", () => {
  it("renders A–Z in a labelled group, plus Apagar and the extra slot", () => {
    render(
      <LetterKeyboard
        onKey={() => undefined}
        onBackspace={() => undefined}
        extra={<button>Dica 3</button>}
      />,
    );
    const group = screen.getByRole("group", { name: "Letras" });
    expect(group).toHaveClass("grid-cols-7");
    expect(screen.getAllByRole("button", { name: /^Letra [A-Z]$/ })).toHaveLength(26);
    expect(screen.getByRole("button", { name: "Apagar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dica 3" })).toBeInTheDocument();
  });

  it("calls onKey for free keys and ignores used or disabled ones", () => {
    const onKey = vi.fn();
    const onBackspace = vi.fn();
    const { rerender } = render(
      <LetterKeyboard
        onKey={onKey}
        onBackspace={onBackspace}
        keyState={(l) => (l === "A" ? "used-correct" : l === "B" ? "used-wrong" : "default")}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Letra C" }));
    expect(onKey).toHaveBeenCalledWith("C");
    const used = screen.getByRole("button", { name: "A, já usada, está na palavra" });
    expect(used).toHaveAttribute("aria-disabled", "true");
    expect(used).toHaveAttribute("data-state", "correct");
    fireEvent.click(used);
    fireEvent.click(screen.getByRole("button", { name: "B, já usada, não está na palavra" }));
    expect(onKey).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Apagar" }));
    expect(onBackspace).toHaveBeenCalledTimes(1);
    rerender(<LetterKeyboard onKey={onKey} onBackspace={onBackspace} disabled />);
    fireEvent.click(screen.getByRole("button", { name: "Letra D, indisponível" }));
    fireEvent.click(screen.getByRole("button", { name: "Apagar" }));
    expect(onKey).toHaveBeenCalledTimes(1);
    expect(onBackspace).toHaveBeenCalledTimes(1);
  });

  it("uses a roving tabindex: arrows move, Enter/Space press", () => {
    const onKey = vi.fn();
    render(<LetterKeyboard onKey={onKey} />);
    const a = screen.getByRole("button", { name: "Letra A" });
    expect(a).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("button", { name: "Letra B" })).toHaveAttribute("tabindex", "-1");
    a.focus();
    fireEvent.keyDown(a, { key: "ArrowRight" });
    expect(document.activeElement).toHaveAccessibleName("Letra B");
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(document.activeElement).toHaveAccessibleName("Letra I");
    fireEvent.keyDown(document.activeElement!, { key: "Enter" });
    expect(onKey).toHaveBeenCalledWith("I");
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(document.activeElement).toHaveAccessibleName("Letra W");
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    expect(document.activeElement).toHaveAccessibleName("Letra Z"); // a última linha tem 5 teclas
  });
});

describe("letterFromKeyEvent", () => {
  const div = document.createElement("div");
  const input = document.createElement("input");

  it("returns the uppercase letter for plain A–Z keys", () => {
    const base = { altKey: false, ctrlKey: false, metaKey: false, target: div };
    expect(letterFromKeyEvent({ ...base, key: "d" })).toBe("D");
    expect(letterFromKeyEvent({ ...base, key: "Q" })).toBe("Q");
    expect(letterFromKeyEvent({ ...base, key: "1" })).toBeNull();
    expect(letterFromKeyEvent({ ...base, key: "Enter" })).toBeNull();
    expect(letterFromKeyEvent({ ...base, key: "ç" })).toBeNull();
    expect(letterFromKeyEvent({ ...base, key: "a", ctrlKey: true })).toBeNull();
    expect(letterFromKeyEvent({ ...base, key: "a", metaKey: true })).toBeNull();
  });

  it("never fires inside text fields (WCAG 2.1.4)", () => {
    expect(
      letterFromKeyEvent({
        key: "a",
        altKey: false,
        ctrlKey: false,
        metaKey: false,
        target: input,
      }),
    ).toBeNull();
    expect(isTypingTarget(input)).toBe(true);
    expect(isTypingTarget(document.createElement("textarea"))).toBe(true);
    expect(isTypingTarget(div)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

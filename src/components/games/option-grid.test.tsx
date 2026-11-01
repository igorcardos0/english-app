import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { OptionGrid, optionIndexFromKey } from "./option-grid";

const OPTIONS = [
  { label: "dog", lang: "en" as const },
  { label: "cat" },
  { label: "house" },
  { label: "apple" },
];

describe("OptionGrid", () => {
  it("renders a labelled radiogroup with roving tabindex and chooses on click", () => {
    const onChoose = vi.fn();
    render(
      <>
        <p id="q">O que significa</p>
        <OptionGrid labelledBy="q" options={OPTIONS} onChoose={onChoose} chosen={1} />
      </>,
    );
    expect(screen.getByRole("radiogroup")).toHaveAccessibleName("O que significa");
    const radios = screen.getAllByRole("radio");
    expect(radios.map((r) => r.getAttribute("tabindex"))).toEqual(["0", "-1", "-1", "-1"]);
    expect(radios[1]).toHaveAttribute("aria-checked", "true");
    expect(radios[0]?.querySelector("[lang=en]")).toHaveTextContent("dog");
    fireEvent.click(radios[2] as HTMLElement);
    expect(onChoose).toHaveBeenCalledWith(2);
  });

  it("moves with the arrows without passing the edges and Home/End", () => {
    render(<OptionGrid labelledBy="q" options={OPTIONS} onChoose={() => {}} />);
    const radios = screen.getAllByRole("radio");
    (radios[0] as HTMLElement).focus();
    fireEvent.keyDown(radios[0] as HTMLElement, { key: "ArrowUp" });
    expect(document.activeElement).toBe(radios[0]);
    fireEvent.keyDown(radios[0] as HTMLElement, { key: "ArrowDown" });
    expect(document.activeElement).toBe(radios[1]);
    fireEvent.keyDown(radios[1] as HTMLElement, { key: "ArrowRight" });
    expect(document.activeElement).toBe(radios[2]);
    fireEvent.keyDown(radios[2] as HTMLElement, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(radios[1]);
    fireEvent.keyDown(radios[1] as HTMLElement, { key: "End" });
    expect(document.activeElement).toBe(radios[3]);
    fireEvent.keyDown(radios[3] as HTMLElement, { key: "ArrowDown" });
    expect(document.activeElement).toBe(radios[3]);
    fireEvent.keyDown(radios[3] as HTMLElement, { key: "Home" });
    expect(document.activeElement).toBe(radios[0]);
    fireEvent.keyDown(radios[0] as HTMLElement, { key: "ArrowDown", ctrlKey: true });
    expect(document.activeElement).toBe(radios[0]);
  });

  it("ignores choices when locked", () => {
    const onChoose = vi.fn();
    render(<OptionGrid labelledBy="q" options={OPTIONS} onChoose={onChoose} locked />);
    fireEvent.click(screen.getAllByRole("radio")[0] as HTMLElement);
    expect(onChoose).not.toHaveBeenCalled();
    expect(screen.getAllByRole("radio")[0]).toHaveAttribute("aria-disabled", "true");
  });

  it("maps 1–4 to option indexes", () => {
    expect(optionIndexFromKey({ key: "1" }, 4)).toBe(0);
    expect(optionIndexFromKey({ key: "4" }, 4)).toBe(3);
    expect(optionIndexFromKey({ key: "3" }, 2)).toBeNull();
    expect(optionIndexFromKey({ key: "5" }, 4)).toBeNull();
    expect(optionIndexFromKey({ key: "a" }, 4)).toBeNull();
    expect(optionIndexFromKey({ key: "1", altKey: true }, 4)).toBeNull();
  });
});

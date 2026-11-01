import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { EmblemPicker, type EmblemValue } from "./emblem-picker";

function Harness({ initial = { symbol: "stars", color: "full" } as EmblemValue }) {
  const [value, setValue] = useState<EmblemValue>(initial);
  return (
    <>
      <EmblemPicker value={value} onChange={setValue} />
      <output data-testid="value">{`${value.symbol}-${value.color}`}</output>
    </>
  );
}

describe("EmblemPicker", () => {
  it("has two labelled radiogroups with 8 symbols and 3 colors", () => {
    render(<Harness />);
    const symbols = screen.getByRole("radiogroup", { name: "Símbolo" });
    const colors = screen.getByRole("radiogroup", { name: "Cor" });
    expect(within(symbols).getAllByRole("radio")).toHaveLength(8);
    expect(within(colors).getAllByRole("radio")).toHaveLength(3);
    expect(screen.getByRole("radio", { name: "Coroa" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Colorido" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Estrelas" })).toBeChecked();
  });

  it("changes the value and announces the preview", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("radio", { name: "Foguete" }));
    fireEvent.click(screen.getByRole("radio", { name: "Marinho" }));
    expect(screen.getByTestId("value")).toHaveTextContent("rocket-navy");
    const preview = screen.getByText("Foguete, marinho");
    expect(preview).toHaveAttribute("aria-live", "polite");
  });

  it("uses native radios sharing a name per group (arrow keys move and select)", () => {
    render(<Harness />);
    const names = new Set(
      within(screen.getByRole("radiogroup", { name: "Símbolo" }))
        .getAllByRole("radio")
        .map((radio) => radio.getAttribute("name")),
    );
    expect(names.size).toBe(1);
    const colorName = screen.getByRole("radio", { name: "Cinza" }).getAttribute("name");
    expect(colorName).not.toBe([...names][0]);
  });

  it("only renders emblems from the allow-list", () => {
    const { container } = render(<Harness />);
    for (const img of container.querySelectorAll("img")) {
      expect(img.getAttribute("src")).toMatch(
        /^\/brand\/emblems\/(crown|flame|lightning|mountain|planet|rocket|stars|wave)-(full|gray|navy)\.svg$/,
      );
    }
  });
});

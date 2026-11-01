import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import { ToastProvider } from "@/components/ui/toast";
import { GAME_TIMER_STORAGE_KEY } from "@/lib/games/timer-preference";

import { GameTimerSetting } from "./game-settings";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
beforeEach(() => window.localStorage.clear());

describe("GameTimerSetting", () => {
  it("shows the current value and saves the choice on this device", () => {
    render(
      <ToastProvider>
        <GameTimerSetting />
      </ToastProvider>,
    );
    const row = screen.getByRole("button", { name: /Mais tempo nos jogos com cronômetro/ });
    expect(row).toHaveTextContent("Padrão");
    fireEvent.click(row);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Vale para o Quiz relâmpago.")).toBeInTheDocument();
    for (const label of ["Padrão", "Tempo em dobro", "Sem cronômetro"]) {
      expect(within(dialog).getByRole("radio", { name: label })).toBeInTheDocument();
    }
    fireEvent.click(within(dialog).getByRole("radio", { name: "Sem cronômetro" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Salvar" }));
    expect(window.localStorage.getItem(GAME_TIMER_STORAGE_KEY)).toBe("off");
    expect(screen.getByRole("button", { name: /Mais tempo/ })).toHaveTextContent("Sem cronômetro");
    expect(screen.getByText("Preferência salva neste aparelho.")).toBeInTheDocument();
  });

  it("cancel keeps the stored value", () => {
    window.localStorage.setItem(GAME_TIMER_STORAGE_KEY, "double");
    render(
      <ToastProvider>
        <GameTimerSetting />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Mais tempo/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Padrão" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(window.localStorage.getItem(GAME_TIMER_STORAGE_KEY)).toBe("double");
  });
});

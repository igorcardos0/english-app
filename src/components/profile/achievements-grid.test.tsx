import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import { achievementViews } from "@/lib/progress/achievements-view";

import { AchievementsGrid, SEEN_STORAGE_KEY } from "./achievements-grid";
import { AchievementsPreview, ProfileStats } from "./profile-sections";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
beforeEach(() => window.localStorage.clear());

const VIEWS = achievementViews([{ code: "first-lesson", unlockedAt: "2026-11-01T15:00:00Z" }]);

describe("AchievementsGrid", () => {
  it("lists the 10 achievements with state in text, marks the new one and remembers it as seen", async () => {
    const { unmount } = render(<AchievementsGrid views={VIEWS} />);
    const buttons = within(screen.getByRole("list", { name: "Conquistas" })).getAllByRole("button");
    expect(buttons).toHaveLength(10);
    // nome = só o texto visível (WCAG 2.5.3 Label in Name); o complemento vai na descrição
    expect(buttons[0]).toHaveAccessibleName(/^Primeira lição\s*01\/11\/2026\s*Nova$/);
    expect(buttons[0]).toHaveAccessibleDescription("Desbloqueada.");
    expect(buttons[1]).toHaveAccessibleName(/^Sequência de 7 dias\s*Bloqueada$/);
    expect(buttons[1]).toHaveAccessibleDescription("Jogue 7 dias seguidos.");
    expect(screen.getByText("Nova")).toBeInTheDocument();
    expect(screen.getAllByText("Bloqueada")).toHaveLength(9);
    expect(JSON.parse(window.localStorage.getItem(SEEN_STORAGE_KEY) ?? "[]")).toEqual([
      "first-lesson",
    ]);
    unmount();
    await new Promise((resolve) => setTimeout(resolve, 0)); // a próxima visita relê o aparelho
    render(<AchievementsGrid views={VIEWS} />);
    expect(screen.queryByText("Nova")).toBeNull();
  });

  it("moves with the arrows (roving tabindex) and opens the detail", () => {
    render(<AchievementsGrid views={VIEWS} />);
    const buttons = within(screen.getByRole("list", { name: "Conquistas" })).getAllByRole("button");
    expect(buttons[0]).toHaveAttribute("tabindex", "0");
    (buttons[0] as HTMLElement).focus();
    fireEvent.keyDown(buttons[0] as HTMLElement, { key: "ArrowRight" });
    expect(document.activeElement).toBe(buttons[1]);
    fireEvent.keyDown(buttons[1] as HTMLElement, { key: "ArrowDown" });
    expect(document.activeElement).toBe(buttons[4]); // 3 colunas no jsdom (sem matchMedia "sm")
    fireEvent.keyDown(buttons[4] as HTMLElement, { key: "End" });
    expect(document.activeElement).toBe(buttons[9]);
    fireEvent.keyDown(buttons[9] as HTMLElement, { key: "ArrowRight" });
    expect(document.activeElement).toBe(buttons[9]);
    fireEvent.keyDown(buttons[9] as HTMLElement, { key: "Home" });
    expect(document.activeElement).toBe(buttons[0]);

    fireEvent.click(buttons[0] as HTMLElement);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "Primeira lição" })).toBeInTheDocument();
    expect(within(dialog).getByText("Conclua sua primeira etapa.")).toBeInTheDocument();
    expect(within(dialog).getByText("Desbloqueada em 01/11/2026")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(buttons[9] as HTMLElement);
    expect(within(screen.getByRole("dialog")).getByText("Bloqueada")).toBeInTheDocument();
  });
});

describe("profile sections", () => {
  it("shows 4 stat cards in a list with the words hint", () => {
    render(<ProfileStats current={3} longest={12} wordsLearned={1200} stagesCompleted={null} />);
    const items = within(screen.getByRole("list", { name: "Estatísticas" })).getAllByRole(
      "listitem",
    );
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveTextContent("3, dias seguidos");
    expect(items[2]).toHaveTextContent("1.200, palavras aprendidas");
    expect(items[3]).toHaveTextContent("—, etapas concluídas");
    expect(
      screen.getByText("Palavras que você acertou em várias revisões seguidas."),
    ).toBeInTheDocument();
  });

  it("previews the achievements with the count and the empty text", () => {
    const { unmount } = render(<AchievementsPreview views={achievementViews([])} />);
    expect(screen.getByText("0 de 10 desbloqueadas")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver todas" })).toHaveAttribute(
      "href",
      "/perfil/conquistas",
    );
    expect(
      screen.getByText("Sua primeira conquista vem ao concluir uma etapa."),
    ).toBeInTheDocument();
    unmount();
    render(<AchievementsPreview views={VIEWS} />);
    expect(screen.getByText("1/10")).toBeInTheDocument();
    expect(screen.queryByText("Sua primeira conquista vem ao concluir uma etapa.")).toBeNull();
  });
});

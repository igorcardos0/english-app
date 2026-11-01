import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { StudyLevel } from "@/lib/study/normalize";
import { gameBySlug } from "@/lib/games";

import { defaultStageId, isGameAvailable, stageChoices } from "./availability";
import { GameCard } from "./game-card";
import { NO_WORDS_TEXT, StagePicker } from "./stage-picker";

const stage = (id: string, position: number, over: Partial<StudyLevel["stages"][number]> = {}) => ({
  id,
  key: id,
  position,
  title: `Título ${id}`,
  unlocked: true,
  completed: false,
  gamesCompleted: 0,
  gameTypesCompleted: [],
  compatibleGames: ["hangman", "memory"] as StudyLevel["stages"][number]["compatibleGames"],
  ...over,
});

const levels: StudyLevel[] = [
  {
    id: "l1",
    code: "L1",
    position: 1,
    cefr: "A1",
    title: "Primeiros passos",
    description: "",
    stages: [
      stage("s1", 1, { completed: true }),
      stage("s2", 2, { compatibleGames: ["memory"] }),
      stage("s3", 3, { unlocked: false }),
    ],
  },
  {
    id: "l2",
    code: "L2",
    position: 2,
    cefr: "A1",
    title: "Dia a dia",
    description: "",
    stages: [stage("s4", 1, { unlocked: false })],
  },
];

describe("hub › availability", () => {
  it("a game is available with an unlocked compatible stage", () => {
    expect(isGameAvailable(levels, "hangman")).toBe(true);
    expect(isGameAvailable(levels, "crossword")).toBe(false);
  });

  it("groups only unlocked stages by level and disables incompatible ones", () => {
    const groups = stageChoices(levels, "hangman");
    expect(groups).toHaveLength(1);
    expect(groups[0]!.legend).toBe("Nível 1 · Primeiros passos");
    expect(groups[0]!.stages.map((s) => [s.label, s.disabled])).toEqual([
      ["Etapa 1", false],
      ["Etapa 2", true],
    ]);
  });

  it("pre-selects the current stage when compatible, else the last compatible", () => {
    expect(defaultStageId(levels, "memory")).toBe("s2");
    expect(defaultStageId(levels, "hangman")).toBe("s1");
    expect(defaultStageId(levels, "crossword")).toBeNull();
  });
});

describe("hub › GameCard", () => {
  it("links to the stage chooser; name = visible text (WCAG 2.5.3): name + rule", () => {
    render(<GameCard game={gameBySlug("hangman")!} />);
    const link = screen.getByRole("link", {
      name: /^Forca\s*Descubra a palavra letra por letra\.$/,
    });
    expect(link).toHaveAttribute("href", "/jogos/hangman");
  });

  it("unavailable stays focusable and explains why", () => {
    render(<GameCard game={gameBySlug("crossword")!} unavailable />);
    const link = screen.getByRole("link", {
      name: /^Palavras cruzadas.*Indisponível:\s*Desbloqueie mais etapas$/,
    });
    expect(link).toHaveAttribute("href", "/jogos/crossword");
    expect(screen.getByText("Desbloqueie mais etapas")).toBeInTheDocument();
  });
});

describe("hub › StagePicker", () => {
  afterEach(() => window.localStorage.clear());

  it("pre-selects, disables incompatible stages and links to the free game", () => {
    render(
      <StagePicker slug="hangman" groups={stageChoices(levels, "hangman")} defaultStageId="s1" />,
    );
    expect(screen.getByRole("radio", { name: /Etapa 1/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /Etapa 2/ })).toBeDisabled();
    expect(screen.getByText(NO_WORDS_TEXT)).toBeInTheDocument();
    const play = screen.getByRole("link", { name: "Jogar" });
    expect(play).toHaveAttribute("href", "/jogos/hangman/jogar?etapa=s1");
    fireEvent.click(play);
    expect(window.localStorage.getItem("bt-jogos-etapa:hangman")).toBe("s1");
  });

  it("remembers the last stage used in this game", () => {
    window.localStorage.setItem("bt-jogos-etapa:memory", "s2");
    render(
      <StagePicker slug="memory" groups={stageChoices(levels, "memory")} defaultStageId="s1" />,
    );
    expect(screen.getByRole("radio", { name: /Etapa 2/ })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: /Etapa 1/ }));
    expect(screen.getByRole("link", { name: "Jogar" })).toHaveAttribute(
      "href",
      "/jogos/memory/jogar?etapa=s1",
    );
  });

  it("has a disabled Jogar when nothing is compatible", () => {
    render(
      <StagePicker
        slug="crossword"
        groups={stageChoices(levels, "crossword")}
        defaultStageId={null}
      />,
    );
    expect(screen.getByRole("button", { name: "Jogar" })).toBeDisabled();
  });
});

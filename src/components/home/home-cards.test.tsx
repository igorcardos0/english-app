import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { homeSummarySchema, toHomeSummary, type HomeSummary } from "@/lib/progress/schema";
import { NEW_STUDENT_ROW } from "@/lib/progress/test-data";

vi.mock("@/components/ui/lottie-effect", () => ({
  LottieEffect: ({ name }: { name: string }) => <span data-testid={`lottie-${name}`} />,
}));

const { ClassCard, GoalCard, ReviewsCard, StageCard, StreakRiskAlert } =
  await import("./home-cards");
const { GOAL_CELEBRATED_KEY, resetGoalConfettiForTests } = await import("./goal-confetti");

function summary(patch: (row: typeof NEW_STUDENT_ROW) => unknown = (r) => r): HomeSummary {
  const row = structuredClone(NEW_STUDENT_ROW);
  return toHomeSummary(homeSummarySchema.parse(patch(row) ?? row));
}

beforeEach(() => {
  window.localStorage.clear();
  resetGoalConfettiForTests();
});

describe("home cards", () => {
  it("first access: start the first stage with the welcome bubble", () => {
    render(<StageCard summary={summary()} />);
    expect(
      screen.getByRole("heading", { name: "Comece pelo Nível 1 · Etapa 1" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Bem-vindo, Ana!/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Começar" })).toHaveAttribute(
      "href",
      "/estudar/etapa/s1",
    );
  });

  it("continue: shows the segmented progress of the 3 games", () => {
    const s = summary((r) => {
      r.continue.stage_position = 2;
      r.continue.games_completed = 1;
      return r;
    });
    render(<StageCard summary={s} />);
    expect(
      screen.getByRole("heading", { name: "Continuar: Nível 1 · Etapa 2" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "1 de 3 jogos");
    expect(screen.getByRole("link", { name: "Continuar" })).toHaveAttribute(
      "href",
      "/estudar/etapa/s1",
    );
  });

  it("path done: goes to the games hub", () => {
    render(<StageCard summary={summary((r) => ({ ...r, continue: null }))} />);
    expect(screen.getByRole("heading", { name: "Você concluiu a trilha!" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir para Jogos" })).toHaveAttribute("href", "/jogos");
  });

  it("goal card links to the settings and labels the ring", () => {
    render(<GoalCard summary={summary((r) => ({ ...r, today: { ...r.today, minutes: 7 } }))} />);
    expect(screen.getByRole("link", { name: "Meta do dia" })).toHaveAttribute(
      "href",
      "/perfil/configuracoes#cfg-estudo",
    );
    expect(screen.getByRole("img", { name: "Meta do dia: 7 de 10 minutos" })).toBeInTheDocument();
    expect(screen.queryByTestId("lottie-bit-confetti")).toBeNull();
  });

  it("celebrates the reached goal once per day on this device", () => {
    const reached = summary((r) => ({
      ...r,
      today: { ...r.today, minutes: 12, goal_reached: true },
    }));
    const { unmount } = render(<GoalCard summary={reached} />);
    expect(screen.getByTestId("lottie-bit-confetti")).toBeInTheDocument();
    expect(screen.getByText("Meta batida!")).toBeInTheDocument();
    expect(window.localStorage.getItem(GOAL_CELEBRATED_KEY)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    unmount();
    resetGoalConfettiForTests();
    render(<GoalCard summary={reached} />);
    expect(screen.queryByTestId("lottie-bit-confetti")).toBeNull();
  });

  it("reviews: link with items, positive empty state without action", () => {
    const { unmount } = render(
      <ReviewsCard summary={summary((r) => ({ ...r, reviews_due: 3 }))} isNew={false} />,
    );
    expect(screen.getByRole("link", { name: "3 revisões pendentes" })).toHaveAttribute(
      "href",
      "/revisao",
    );
    unmount();
    render(<ReviewsCard summary={summary()} isNew />);
    expect(screen.getByRole("heading", { name: "Nenhuma revisão hoje" })).toBeInTheDocument();
    expect(
      screen.getByText("Suas revisões aparecem depois das primeiras etapas."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("no class: invitation links to /turma/entrar (no 'Em breve')", () => {
    render(<ClassCard summary={summary()} />);
    expect(screen.getByRole("heading", { name: "Estude com uma turma" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Entrar numa turma" })).toHaveAttribute(
      "href",
      "/turma/entrar",
    );
    expect(screen.queryByText("Em breve")).toBeNull();
  });

  it("class with weekly rank", () => {
    const s = summary((r) => ({
      ...r,
      class: {
        id: "c",
        name: "Turma Relâmpago",
        emblem_symbol: "rocket",
        emblem_color: "full",
        week_rank: 2,
        week_xp: 8420,
        members: 4,
      },
    }));
    render(<ClassCard summary={s} emblem={{ symbol: "rocket", color: "full" }} />);
    const card = screen
      .getByRole("heading", { name: "Turma Relâmpago" })
      .closest("section") as HTMLElement;
    expect(within(card).getByText(/2º lugar na semana/)).toHaveTextContent("8.420 XP");
    expect(within(card).getByRole("link", { name: "Turma Relâmpago" })).toHaveAttribute(
      "href",
      "/turma",
    );
    expect(within(card).getByRole("link", { name: "Chat da turma" })).toHaveAttribute(
      "href",
      "/chat/turma",
    );
    expect(card.querySelector('img[src="/brand/emblems/rocket-full.svg"]')).not.toBeNull();
  });

  it("streak alerts: warning and freeze variants with 'Jogar agora'", () => {
    const { unmount } = render(
      <StreakRiskAlert alert={{ kind: "risk", days: 12 }} playHref="/x" />,
    );
    expect(
      screen.getByText(
        "Sua sequência de 12 dias termina à meia-noite. Uma partida já garante o dia.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Jogar agora" })).toHaveAttribute("href", "/x");
    expect(screen.queryByRole("alert")).toBeNull();
    unmount();
    render(<StreakRiskAlert alert={{ kind: "freeze", freezes: 2 }} playHref="/x" />);
    expect(screen.getByText(/Você tem 2 protetores de sequência/)).toBeInTheDocument();
  });
});

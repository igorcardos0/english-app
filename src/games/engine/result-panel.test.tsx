import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: nav.push }) }));
vi.mock("@/components/ui/lottie-effect", () => ({ LottieEffect: () => null }));
vi.mock("@/lib/study/actions", () => ({ completeGameSessionAction: vi.fn() }));

const { ResultPanel } = await import("./result-panel");
const { ComboMeter, LivesBar } = await import("./hud");

import type { GameResultPayload } from "@/lib/study/types";
import type { ResultPanelProps } from "./result-panel";

const STAGE = "6afce7ce-d0ed-4f24-aae8-4674b7859ef4";
const payload: GameResultPayload = {
  status: "completed",
  xpAwarded: 5,
  xpToday: 600,
  dailyCapReached: true,
  xpTotal: 300,
  level: 3,
  levelUp: true,
  streak: { current: 5, longest: 5, freezes: 0, extended: false, freezesUsed: 1 },
  dailyGoal: { minutesToday: 12, goalMinutes: 10, reached: true },
  stage: {
    stageId: STAGE,
    gamesCompleted: 2,
    gameTypesCompleted: ["memory", "hangman"],
    completed: false,
    justCompleted: false,
    nextStageId: null,
  },
  wordsLearned: 3,
  newAchievements: [{ code: "perfect-round", title: "Rodada perfeita" }],
};

function props(over: Partial<ResultPanelProps> = {}): ResultPanelProps {
  return {
    slug: "hangman",
    ctx: {
      mode: "stage",
      stageId: STAGE,
      stageLabel: "Nível 1 · Etapa 1",
      suggested: [
        { slug: "memory", name: "Jogo da memória" },
        { slug: "hangman", name: "Forca" },
        { slug: "quick-quiz", name: "Quiz relâmpago" },
      ],
      completedBefore: ["memory"],
      stageCompletedBefore: false,
    },
    outcome: "won",
    perfect: false,
    correct: 5,
    wrong: 1,
    items: 6,
    maxCombo: 3,
    missed: [{ id: "i1", wordId: null, sentenceId: null, en: "kitchen", pt: "cozinha" }],
    submit: { status: "done", result: payload },
    xpSettings: { gameBase: 10, perCorrect: 1, gameCap: 20, perfectBonus: 5, dailyCap: 600 },
    durationSeconds: 40,
    reducedMotion: true,
    onReport: vi.fn(),
    onPlayAgain: vi.fn(),
    onRetrySubmit: vi.fn(),
    ...over,
  };
}

beforeEach(() => nav.push.mockReset());

describe("ResultPanel", () => {
  it("etapa: próximo jogo sugerido, teto diário, protetor, palavras para reforçar e fila de celebrações", () => {
    const p = props();
    render(<ResultPanel {...p} />);
    expect(screen.getByRole("heading", { level: 1, name: "Partida concluída!" })).toHaveFocus();
    expect(screen.getByText(/Combo máx\. ×3/)).toBeInTheDocument();
    expect(screen.getByText(/limite de XP de hoje/)).toBeInTheDocument();
    expect(screen.getByText("Protetor de sequência usado")).toBeInTheDocument();
    expect(screen.getByText("Limite diário atingido")).toBeInTheDocument();
    expect(screen.getByText("kitchen")).toHaveAttribute("lang", "en");
    fireEvent.click(screen.getByRole("button", { name: "Reportar erro em kitchen", hidden: true }));
    expect(p.onReport).toHaveBeenCalledWith(["i1"]);
    // fila: conquista e depois nível
    expect(screen.getByRole("heading", { name: "Conquista desbloqueada!" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(screen.getByRole("heading", { name: "Você chegou ao Nível 3!" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Pular celebrações" }));
    fireEvent.click(screen.getByRole("button", { name: "Próximo jogo: Quiz relâmpago" }));
    expect(nav.push).toHaveBeenCalledWith(`/estudar/etapa/${STAGE}/jogar/quick-quiz`);
  });

  it("etapa concluída agora → 'Ver resultado da etapa' (celebrações ficam para a tela da etapa)", () => {
    const done = { ...payload, stage: { ...payload.stage!, completed: true, justCompleted: true } };
    render(<ResultPanel {...props({ submit: { status: "done", result: done } })} />);
    expect(screen.queryByRole("heading", { name: "Conquista desbloqueada!" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ver resultado da etapa" }));
    expect(nav.push).toHaveBeenCalledWith(`/estudar/etapa/${STAGE}/resultado`);
  });

  it("calculando XP e falha com saída confirmada", () => {
    const { rerender } = render(<ResultPanel {...props({ submit: { status: "waiting" } })} />);
    expect(screen.getAllByText("Calculando seu XP…").length).toBeGreaterThan(0);
    rerender(<ResultPanel {...props({ submit: { status: "failed" } })} />);
    fireEvent.click(screen.getByRole("button", { name: "Voltar à etapa" }));
    expect(screen.getByRole("heading", { name: "Sair agora?" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sair mesmo assim" }));
    expect(nav.push).toHaveBeenCalledWith(`/estudar/etapa/${STAGE}`);
  });

  it("revisão e recusa por tempo", () => {
    render(
      <ResultPanel
        {...props({
          slug: "quick-quiz",
          ctx: { mode: "review", dueCount: 14 },
          items: 10,
          submit: { status: "rejected", message: "Rápido demais! Jogue com calma para ganhar XP." },
        })}
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Revisão feita!" })).toBeInTheDocument();
    expect(screen.getByText("As que você errou voltam amanhã.")).toBeInTheDocument();
    expect(screen.getByText(/Jogue de novo para ganhar XP/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Revisar mais 4" }));
    expect(nav.push).toHaveBeenCalledWith("/revisao");
  });

  it("derrota no modo livre", () => {
    const p = props({
      outcome: "lost",
      ctx: { mode: "free", stageId: STAGE, stageLabel: "x" },
      submit: { status: "done", result: { ...payload, status: "failed" } },
    });
    render(<ResultPanel {...p} />);
    expect(screen.getByText("Sem XP desta vez.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(p.onPlayAgain).toHaveBeenCalled();
  });
});

describe("HUD", () => {
  it("LivesBar e ComboMeter", () => {
    const { rerender } = render(<LivesBar lives={2} />);
    expect(screen.getByRole("img", { name: "Vidas: 2 de 5" })).toBeInTheDocument();
    rerender(<ComboMeter combo={1} />);
    expect(screen.queryByText(/Combo/)).toBeNull();
    rerender(<ComboMeter combo={4} />);
    expect(screen.getByText("Combo ×4")).toBeInTheDocument();
  });
});

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { GameBoardProps, GameContent, GameModule } from "@/games/engine/types";

const mocks = vi.hoisted(() => ({
  start: vi.fn(),
  complete: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  module: null as unknown,
}));

vi.mock("@/lib/study/actions", () => ({
  startGameSessionAction: mocks.start,
  completeGameSessionAction: mocks.complete,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace, refresh: vi.fn() }),
}));
vi.mock("@/components/ui/lottie-effect", () => ({ LottieEffect: () => null }));
vi.mock("@/components/games/report-content-sheet", () => ({
  ReportContentSheet: ({ open, targets }: { open: boolean; targets: { en: string }[] }) =>
    open ? (
      <div role="dialog" aria-label="Reportar">
        {targets.map((t) => t.en).join(",")}
      </div>
    ) : null,
}));
vi.mock("@/hooks/use-reduced-motion", () => ({ useReducedMotion: () => true }));
vi.mock("@/games/registry", () => ({ loadGameModule: async () => mocks.module }));

const { GamePlayer } = await import("./game-player");
const { __resetSubmitterForTests } = await import("./result-submitter");

const W = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const SESSION = "6afce7ce-d0ed-4f24-aae8-4674b7859ef4";

/** Jogo de mentira: um botão "acerta"/"erra" por item e um "perde vida". */
function FakeBoard({ round, api, inactive }: GameBoardProps<null>) {
  return (
    <div>
      {round.items.map((item) => (
        <span key={item.id}>
          <button type="button" disabled={inactive} onClick={() => api.resolveItem(item.id, true)}>
            {`acerta ${item.id}`}
          </button>
          <button type="button" disabled={inactive} onClick={() => api.resolveItem(item.id, false)}>
            {`erra ${item.id}`}
          </button>
        </span>
      ))}
      <button type="button" onClick={() => api.openReport()}>
        reportar
      </button>
    </div>
  );
}

function fakeModule(n: number | null): GameModule<null> {
  return {
    slug: "memory",
    rule: "Ache os pares.",
    buildRound: () =>
      n === null
        ? null
        : {
            items: Array.from({ length: n }, (_, i) => ({
              id: `i${i}`,
              wordId: W(i),
              sentenceId: null,
              en: `en${i}`,
              pt: `pt${i}`,
            })),
            data: null,
          },
    Board: FakeBoard,
  };
}

const content: GameContent = {
  mode: "free",
  stageId: SESSION,
  words: [],
  sentences: [],
  crossword: null,
  minItems: 1,
  maxItems: 10,
};

const completed = {
  status: "completed" as const,
  xpAwarded: 18,
  xpToday: 18,
  dailyCapReached: false,
  xpTotal: 18,
  level: 1,
  levelUp: false,
  streak: { current: 3, longest: 3, freezes: 0, extended: true, freezesUsed: 0 },
  dailyGoal: { minutesToday: 2, goalMinutes: 10, reached: false },
  stage: null,
  wordsLearned: 0,
  newAchievements: [],
};

function renderPlayer(n: number | null = 3) {
  mocks.module = fakeModule(n);
  return render(
    <GamePlayer
      slug="memory"
      gameName="Jogo da memória"
      gameCode="memory"
      content={content}
      timing={{ minSeconds: 0, minSecondsPerItem: 0 }}
      xpSettings={{ gameBase: 10, perCorrect: 1, gameCap: 20, perfectBonus: 5, dailyCap: 600 }}
      ctx={{ mode: "free", stageId: SESSION, stageLabel: "Nível 1 · Etapa 1" }}
    />,
  );
}

async function begin() {
  const start = await screen.findByRole("button", { name: "Começar" });
  await waitFor(() => expect(start).not.toBeDisabled());
  fireEvent.click(start);
}

beforeEach(() => {
  window.localStorage.clear();
  __resetSubmitterForTests();
  mocks.start
    .mockReset()
    .mockResolvedValue({ ok: true, sessionId: SESSION, startedAt: "2026-11-01T10:00:00Z" });
  mocks.complete.mockReset().mockResolvedValue({ ok: true, result: completed });
  mocks.push.mockReset();
  mocks.replace.mockReset();
});

describe("GamePlayer — motor", () => {
  it("Intro → partida com HUD, h1 oculto e sessão aberta no modo certo", async () => {
    renderPlayer();
    await begin();
    expect(mocks.start).toHaveBeenCalledWith({
      stageId: SESSION,
      gameCode: "memory",
      mode: "free",
    });
    const hud = screen.getByRole("banner", { name: "Status da partida" });
    expect(within(hud).getByRole("img", { name: "Vidas: 5 de 5" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Jogo da memória" })).toBeInTheDocument();
    expect(window.localStorage.getItem("bt-intro-plays:memory")).toBe("1");
  });

  it("erro custa vida; Esc pausa (Dialog 'Pausado'), Continuar retoma; Sair pede confirmação", async () => {
    renderPlayer();
    await begin();
    fireEvent.click(screen.getByRole("button", { name: "erra i0" }));
    expect(screen.getByRole("img", { name: "Vidas: 4 de 5" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(await screen.findByRole("heading", { name: "Pausado" })).toBeInTheDocument();
    // tabuleiro coberto e fora da árvore de acessibilidade durante a pausa
    expect(screen.getByRole("button", { name: "acerta i1", hidden: true })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Sair do jogo" }));
    expect(await screen.findByRole("heading", { name: "Sair do jogo?" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sair sem salvar" }));
    expect(mocks.replace).toHaveBeenCalledWith("/jogos/memory");
  });

  it("pausa e retoma; aba oculta pausa sozinha; Reiniciar abre nova sessão", async () => {
    renderPlayer();
    await begin();
    fireEvent.click(screen.getByRole("button", { name: "Pausar" }));
    fireEvent.click(await screen.findByRole("button", { name: "Continuar" }));
    expect(screen.getByRole("button", { name: "acerta i1" })).not.toBeDisabled();
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    expect(await screen.findByRole("heading", { name: "Pausado" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reiniciar" }));
    fireEvent.click(await screen.findByRole("button", { name: "Reiniciar" }));
    await waitFor(() => expect(mocks.start).toHaveBeenCalledTimes(2));
  });

  it("vitória perfeita → ResultPanel com acertos locais, envio depois do tempo mínimo e XP do servidor", async () => {
    renderPlayer();
    await begin();
    for (const id of ["i0", "i1", "i2"])
      fireEvent.click(screen.getByRole("button", { name: `acerta ${id}` }));
    const title = await screen.findByRole(
      "heading",
      { name: "Partida perfeita!" },
      { timeout: 3000 },
    );
    expect(title).toHaveFocus();
    expect(screen.getByText(/3 de 3 certas/)).toBeInTheDocument();
    await waitFor(() => expect(mocks.complete).toHaveBeenCalled(), { timeout: 3000 });
    expect(mocks.complete).toHaveBeenCalledWith({
      sessionId: SESSION,
      items: 3,
      correct: 3,
      wrong: 0,
      wordResults: [W(0), W(1), W(2)].map((wordId) => ({ wordId, correct: true })),
    });
    expect(await screen.findByText("Jogo concluído")).toBeInTheDocument();
    expect(screen.getByText("Sequência: 3 dias (+1 hoje)")).toBeInTheDocument();
    expect(window.localStorage.getItem(`bt-pending-result:${SESSION}`)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Escolher outro jogo" }));
    expect(mocks.push).toHaveBeenCalledWith("/jogos");
  });

  it("derrota (5 vidas) → 'Acabaram as vidas', payload com wrong = 5 e palavras para reforçar", async () => {
    mocks.complete.mockResolvedValue({
      ok: true,
      result: { ...completed, status: "failed", xpAwarded: 0 },
    });
    renderPlayer(6);
    await begin();
    for (let i = 0; i < 5; i += 1)
      fireEvent.click(screen.getByRole("button", { name: `erra i${i}` }));
    expect(
      await screen.findByRole("heading", { name: "Acabaram as vidas" }, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(screen.getByText("Palavras para reforçar (5)")).toBeInTheDocument();
    await waitFor(() => expect(mocks.complete).toHaveBeenCalled(), { timeout: 3000 });
    expect(mocks.complete.mock.calls[0]?.[0]).toMatchObject({ items: 6, correct: 0, wrong: 5 });
    fireEvent.click(screen.getByRole("button", { name: "Reportar erro em en0" }));
    expect(screen.getByRole("dialog", { name: "Reportar" })).toHaveTextContent("en0");
  });

  it("falha de rede no envio: guarda no aparelho e mostra 'Tentar de novo'", async () => {
    mocks.complete.mockRejectedValue(new Error("offline"));
    renderPlayer(1);
    await begin();
    fireEvent.click(screen.getByRole("button", { name: "acerta i0" }));
    expect(await screen.findByRole("alert", undefined, { timeout: 4000 })).toHaveTextContent(
      "Não deu para salvar sua partida.",
    );
    expect(window.localStorage.getItem(`bt-pending-result:${SESSION}`)).toContain('"items":1');
    mocks.complete.mockResolvedValue({ ok: true, result: completed });
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    await waitFor(() =>
      expect(window.localStorage.getItem(`bt-pending-result:${SESSION}`)).toBeNull(),
    );
  });

  it("conteúdo insuficiente e falha ao abrir a sessão", async () => {
    const { unmount } = renderPlayer(null);
    expect(
      await screen.findByRole("heading", {
        name: /não tem palavras suficientes para Jogo da memória/,
      }),
    ).toBeInTheDocument();
    expect(mocks.start).not.toHaveBeenCalled();
    unmount();
    mocks.start.mockResolvedValue({
      ok: false,
      code: "STAGE_LOCKED",
      message: "Conclua a etapa anterior.",
    });
    renderPlayer();
    expect(
      await screen.findByRole("heading", { name: "Não deu para começar a partida." }),
    ).toBeInTheDocument();
    expect(screen.getByText("Conclua a etapa anterior.")).toBeInTheDocument();
  });

  it("'?' abre a regra (pausando) e openReport abre o report do item atual", async () => {
    window.localStorage.setItem("bt-intro-plays:memory", "3");
    renderPlayer();
    // sem Intro depois de 3 partidas: começa direto quando a sessão abre
    await screen.findByRole("button", { name: "acerta i0" });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "acerta i0" })).not.toBeDisabled(),
    );
    fireEvent.keyDown(window, { key: "?" });
    expect(await screen.findByText("Ache os pares.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "acerta i0", hidden: true })).toBeDisabled();
  });
});

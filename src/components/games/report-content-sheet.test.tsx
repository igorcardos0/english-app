import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/ui/toast";
import { REPORTED_STORAGE_KEY } from "@/lib/games/reported-content";

const mocks = vi.hoisted(() => ({ action: vi.fn() }));
vi.mock("@/lib/games/report-actions", () => ({ reportContentAction: mocks.action }));

const { ReportContentSheet } = await import("./report-content-sheet");

const DOG = {
  wordId: "a1b2c3d4-0000-4000-8000-000000000001",
  sentenceId: null,
  en: "dog",
  pt: "cachorro",
};
const CAT = {
  wordId: "a1b2c3d4-0000-4000-8000-000000000002",
  sentenceId: null,
  en: "cat",
  pt: "gato",
};
const STAGE = "a1b2c3d4-0000-4000-8000-000000000003";
const FAILED = "Não deu para enviar agora. Tente de novo.";

beforeAll(() => {
  // jsdom não implementa showModal/close.
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});

beforeEach(() => {
  mocks.action.mockReset().mockResolvedValue({ ok: true });
  window.localStorage.clear();
});

function wrap(ui: ReactNode) {
  return render(<ToastProvider>{ui}</ToastProvider>);
}

function sheet(props: Partial<Parameters<typeof ReportContentSheet>[0]> = {}) {
  return (
    <ReportContentSheet
      open
      onClose={() => {}}
      targets={[DOG]}
      stageId={STAGE}
      gameCode="quick_quiz"
      {...props}
    />
  );
}

describe("ReportContentSheet", () => {
  it("shows the word, the reasons from the spec and sends the report", async () => {
    const onClose = vi.fn();
    wrap(sheet({ onClose }));

    expect(
      screen.getByRole("heading", { name: "Reportar erro nesta palavra" }),
    ).toBeInTheDocument();
    expect(screen.getByText("dog")).toHaveAttribute("lang", "en");
    expect(screen.queryByText("Qual palavra?")).toBeNull();
    for (const label of [
      "Tradução errada",
      "Palavra escrita errado",
      "Frase de exemplo estranha",
      "Imagem não combina",
      "Pista confusa",
      "Outro",
    ]) {
      expect(screen.getByRole("radio", { name: label })).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole("radio", { name: "Pista confusa" }));
    fireEvent.change(screen.getByLabelText("Conte mais (opcional)"), { target: { value: "hum" } });
    expect(screen.getByText("3/300")).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    });

    expect(mocks.action).toHaveBeenCalledWith({
      wordId: DOG.wordId,
      sentenceId: null,
      stageId: STAGE,
      gameCode: "quick_quiz",
      reason: "confusing_clue",
      details: "hum",
    });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(screen.getByText("Obrigado! Vamos revisar esta palavra.")).toBeInTheDocument();
    expect(window.localStorage.getItem(REPORTED_STORAGE_KEY)).toContain(DOG.wordId);
  });

  it("asks for a reason before sending", () => {
    wrap(sheet());
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Escolha o que está errado.");
    expect(mocks.action).not.toHaveBeenCalled();
  });

  it("starts with 'Qual palavra?' when the item has more than one word", async () => {
    wrap(sheet({ targets: [DOG, CAT], gameCode: "match_pairs" }));
    expect(screen.getByText("Qual palavra?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "cat — gato" }));
    fireEvent.click(screen.getByRole("radio", { name: "Tradução errada" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    });
    expect(mocks.action).toHaveBeenCalledWith(expect.objectContaining({ wordId: CAT.wordId }));
  });

  it("keeps the data and shows the error when sending fails", async () => {
    mocks.action.mockResolvedValue({ ok: false, message: FAILED });
    const onClose = vi.fn();
    wrap(sheet({ onClose }));
    fireEvent.click(screen.getByRole("radio", { name: "Outro" }));
    fireEvent.change(screen.getByLabelText("Conte mais (opcional)"), { target: { value: "abc" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    });
    expect(screen.getByRole("alert")).toHaveTextContent(FAILED);
    expect(screen.getByLabelText("Conte mais (opcional)")).toHaveValue("abc");
    expect(onClose).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(REPORTED_STORAGE_KEY)).toBeNull();
  });

  it("does not call the server again for a word already reported on this device", () => {
    window.localStorage.setItem(REPORTED_STORAGE_KEY, JSON.stringify([`w:${DOG.wordId}`]));
    const onClose = vi.fn();
    wrap(sheet({ onClose }));
    expect(screen.getByText("Você já reportou esta palavra. Obrigado!")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Entendi" }));
    expect(onClose).toHaveBeenCalled();
    expect(mocks.action).not.toHaveBeenCalled();
  });

  it("renders nothing inside the dialog while closed", () => {
    wrap(sheet({ open: false }));
    expect(screen.queryByRole("button", { name: "Enviar" })).toBeNull();
  });
});

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { reasonError } from "@/lib/admin/reason";

import { ReasonConfirmDialog } from "./reason-confirm-dialog";

beforeAll(() => {
  // jsdom não implementa showModal/close.
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});

describe("reasonError (5..300)", () => {
  it("validates like the server", () => {
    expect(reasonError("")).toBe("Escreva o motivo.");
    expect(reasonError("  abcd ")).toBe("Use pelo menos 5 caracteres.");
    expect(reasonError("abcde")).toBeNull();
    expect(reasonError("x".repeat(301))).toBe("Use no máximo 300 caracteres.");
    expect(reasonError("x".repeat(201), 200)).toBe("Use no máximo 200 caracteres.");
  });
  it("optional: empty is valid, text keeps the 5..max range", () => {
    expect(reasonError("", 300, true)).toBeNull();
    expect(reasonError("   ", 300, true)).toBeNull();
    expect(reasonError("abcd", 300, true)).toBe("Use pelo menos 5 caracteres.");
    expect(reasonError("abcde", 300, true)).toBeNull();
    expect(reasonError("x".repeat(301), 300, true)).toBe("Use no máximo 300 caracteres.");
  });
});

describe("ReasonConfirmDialog", () => {
  it("blocks confirmation until the reason has 5+ characters and sends it trimmed", async () => {
    const onConfirm = vi.fn(async () => true);
    render(
      <ReasonConfirmDialog
        open
        onCancel={() => {}}
        onConfirm={onConfirm}
        title="Banir Ana?"
        confirmLabel="Banir"
      />,
    );
    expect(screen.getByRole("alertdialog", { name: "Banir Ana?" })).toBeInTheDocument();
    const field = screen.getByRole("textbox", { name: "Motivo" });
    fireEvent.change(field, { target: { value: "abc" } });
    fireEvent.click(screen.getByRole("button", { name: "Banir" }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(await screen.findByText("Use pelo menos 5 caracteres.")).toBeInTheDocument();
    expect(field).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(field, { target: { value: "  Ofensas no chat  " } });
    fireEvent.click(screen.getByRole("button", { name: "Banir" }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith("Ofensas no chat"));
  });

  it("keeps the reason when the action fails (onConfirm returns false)", async () => {
    const onConfirm = vi.fn(async () => false);
    render(
      <ReasonConfirmDialog
        open
        onCancel={() => {}}
        onConfirm={onConfirm}
        title="Suspender?"
        confirmLabel="Suspender"
      />,
    );
    const field = screen.getByRole("textbox", { name: "Motivo" });
    fireEvent.change(field, { target: { value: "Spam repetido" } });
    fireEvent.click(screen.getByRole("button", { name: "Suspender" }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalled());
    expect(field).toHaveValue("Spam repetido");
  });

  it("without reason (RPC that does not store text) confirms directly", async () => {
    const onConfirm = vi.fn(async () => true);
    render(
      <ReasonConfirmDialog
        open
        withReason={false}
        onCancel={() => {}}
        onConfirm={onConfirm}
        title="Mover Ana para outra turma"
        confirmLabel="Mover"
      />,
    );
    expect(screen.queryByRole("textbox", { name: "Motivo" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Mover" }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith(""));
  });

  it("optional reason: confirms empty, validates when filled and sends it trimmed", async () => {
    const onConfirm = vi.fn(async () => false);
    render(
      <ReasonConfirmDialog
        open
        reasonOptional
        onCancel={() => {}}
        onConfirm={onConfirm}
        title="Mover Ana para outra turma"
        confirmLabel="Mover"
        confirmVariant="primary"
      />,
    );
    const field = screen.getByRole("textbox", { name: "Motivo (opcional)" });
    expect(field).not.toBeRequired();
    expect(screen.getByText("Até 300 caracteres. Vai para a auditoria.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mover" }));
    await waitFor(() => expect(onConfirm).toHaveBeenLastCalledWith(""));

    fireEvent.change(field, { target: { value: "abc" } });
    fireEvent.click(screen.getByRole("button", { name: "Mover" }));
    expect(await screen.findByText("Use pelo menos 5 caracteres.")).toBeInTheDocument();
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.change(field, { target: { value: "  Trocou de turno " } });
    fireEvent.click(screen.getByRole("button", { name: "Mover" }));
    await waitFor(() => expect(onConfirm).toHaveBeenLastCalledWith("Trocou de turno"));
  });

  it("requires the typed confirmation to match exactly", () => {
    render(
      <ReasonConfirmDialog
        open
        withReason={false}
        typedConfirmation={{ label: "Digite Ana Clara para confirmar", expected: "Ana Clara" }}
        onCancel={() => {}}
        onConfirm={() => true}
        title="Excluir a conta de Ana Clara?"
        confirmLabel="Excluir conta"
      />,
    );
    const button = screen.getByRole("button", { name: "Excluir conta" });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox", { name: "Digite Ana Clara para confirmar" }), {
      target: { value: "ana clara" },
    });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox", { name: "Digite Ana Clara para confirmar" }), {
      target: { value: "Ana Clara" },
    });
    expect(button).toBeEnabled();
  });
});

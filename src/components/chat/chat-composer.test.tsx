import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ChatComposer } from "./chat-composer";

function mockKeyboard(physical: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: physical,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  window.localStorage.clear();
  mockKeyboard(true);
});
afterEach(() => window.localStorage.clear());

function setup(props: Partial<Parameters<typeof ChatComposer>[0]> = {}) {
  const onSubmit = vi.fn();
  render(<ChatComposer draftKey="room-1" onSubmit={onSubmit} {...props} />);
  const field = screen.getByRole("textbox", { name: "Mensagem" });
  const send = screen.getByRole("button", { name: "Enviar mensagem" });
  return { onSubmit, field, send };
}

describe("ChatComposer", () => {
  it("rótulo 'Mensagem', placeholder em inglês e botão 'Enviar mensagem'", () => {
    const { field } = setup();
    expect(field).toHaveAttribute("placeholder", "Write in English…");
    expect(field).toHaveAttribute("lang", "en");
  });

  it("Enter envia com teclado físico; Shift+Enter não envia", () => {
    const { field, onSubmit } = setup();
    fireEvent.change(field, { target: { value: "Hello there" } });
    fireEvent.keyDown(field, { key: "Enter", shiftKey: true });
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledWith("Hello there");
    expect(field).toHaveValue("");
  });

  it("no teclado virtual (mobile), Enter quebra linha e só o botão envia", () => {
    mockKeyboard(false);
    const { field, send, onSubmit } = setup();
    fireEvent.change(field, { target: { value: "Hi" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(send);
    expect(onSubmit).toHaveBeenCalledWith("Hi");
  });

  it("texto só com espaços não envia", () => {
    const { field, send, onSubmit } = setup();
    fireEvent.change(field, { target: { value: "   " } });
    fireEvent.click(send);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("contador aparece a partir de 400 e acima de 500 bloqueia o envio", () => {
    const { field, send, onSubmit } = setup();
    fireEvent.change(field, { target: { value: "a".repeat(399) } });
    expect(screen.queryByText("399/500")).toBeNull();
    fireEvent.change(field, { target: { value: "a".repeat(432) } });
    expect(screen.getByText("432/500")).toBeInTheDocument();
    fireEvent.change(field, { target: { value: "a".repeat(503) } });
    expect(screen.getByText("503/500 · Passou 3 caracteres")).toHaveClass("text-fg-danger");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(send).toBeDisabled();
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onSubmit).not.toHaveBeenCalled();
    // Anúncio só ao passar de 500.
    expect(screen.getByRole("status")).toHaveTextContent("Passou do limite de 500 caracteres.");
  });

  it("envio desativado explica o motivo em texto ligado ao botão", () => {
    const { send, field } = setup({ sendBlockedReason: "Enviar em 42 s" });
    expect(send).toBeDisabled();
    const reason = screen.getByText("Enviar em 42 s");
    expect(send).toHaveAttribute("aria-describedby", reason.id);
    expect(field).not.toBeDisabled();
  });

  it("campo desativado (limite do dia) com o motivo", () => {
    const { field } = setup({
      disabledReason: "Você chegou ao limite de mensagens de hoje. Volte amanhã.",
    });
    expect(field).toBeDisabled();
    expect(
      screen.getByText("Você chegou ao limite de mensagens de hoje. Volte amanhã."),
    ).toBeInTheDocument();
  });

  it("alerta do último envio em role=alert", () => {
    setup({
      alert: "Sua mensagem tem uma palavra que não é permitida aqui. Edite e tente de novo.",
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Sua mensagem tem uma palavra que não é permitida aqui. Edite e tente de novo.",
    );
  });

  it("rascunho por sala volta ao abrir de novo", () => {
    window.localStorage.setItem("bt-chat-draft:room-1", "Draft text");
    const { field } = setup();
    expect(field).toHaveValue("Draft text");
  });
});

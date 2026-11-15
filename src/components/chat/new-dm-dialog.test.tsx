import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ search: vi.fn(), start: vi.fn() }));
vi.mock("@/lib/chat/actions", () => ({
  searchPeopleAction: mocks.search,
  startDirectMessageAction: mocks.start,
}));

const { NewDirectMessageDialog, SEARCH_DEBOUNCE_MS, resultsPhrase } =
  await import("./new-dm-dialog");

const ANA = "33333333-3333-4333-8333-333333333333";
const BRUNO = "44444444-4444-4444-8444-444444444444";
const REFUSED = "Não é possível conversar com esta pessoa.";

beforeEach(() => {
  vi.useFakeTimers();
  mocks.search.mockReset().mockResolvedValue({
    ok: true,
    people: [
      { id: ANA, displayName: "Ana Clara", avatarKey: "avatar-01" },
      { id: BRUNO, displayName: "Bruno Lima", avatarKey: "avatar-02" },
    ],
  });
  mocks.start.mockReset().mockResolvedValue({ ok: false, message: REFUSED });
});
afterEach(() => vi.useRealTimers());

function field() {
  return screen.getByRole("searchbox", { name: "Buscar pelo nome" });
}

function type(value: string) {
  fireEvent.change(field(), { target: { value } });
}

async function settle() {
  await act(async () => {
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
  });
  await act(async () => {
    await Promise.resolve();
  });
}

describe("NewDirectMessageDialog (Nova mensagem privada)", () => {
  it("menos de 2 letras: dica e nenhuma busca", async () => {
    render(<NewDirectMessageDialog open onClose={() => {}} />);
    type("a");
    await settle();
    expect(screen.getByText("Digite pelo menos 2 letras.")).toBeInTheDocument();
    expect(mocks.search).not.toHaveBeenCalled();
  });

  it("espera 300 ms depois de digitar e busca só o último termo, sem espaços sobrando", async () => {
    render(<NewDirectMessageDialog open onClose={() => {}} />);
    type("an");
    await act(async () => {
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 50);
    });
    type("  ana   c ");
    await settle();
    expect(mocks.search).toHaveBeenCalledTimes(1);
    expect(mocks.search).toHaveBeenCalledWith({ query: "ana c" });
    expect(screen.getByRole("button", { name: /Ana Clara/ })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("2 pessoas encontradas");
  });

  it("sem resultado e erro com Tentar de novo", async () => {
    mocks.search.mockResolvedValueOnce({ ok: true, people: [] });
    render(<NewDirectMessageDialog open onClose={() => {}} />);
    type("zz");
    await settle();
    expect(screen.getAllByText("Ninguém com esse nome.").length).toBeGreaterThan(0);

    mocks.search.mockResolvedValueOnce({ ok: false });
    type("zzz");
    await settle();
    expect(screen.getByText("Não deu para buscar agora.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    await settle();
    expect(mocks.search).toHaveBeenCalledTimes(3);
    expect(screen.getByRole("button", { name: /Bruno Lima/ })).toBeInTheDocument();
  });

  it("tocar numa pessoa abre a DM; a recusa aparece no diálogo", async () => {
    render(<NewDirectMessageDialog open onClose={() => {}} />);
    type("ana");
    await settle();
    fireEvent.click(screen.getByRole("button", { name: /Ana Clara/ }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(mocks.start).toHaveBeenCalledWith({ personId: ANA });
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByRole("alert")).toHaveTextContent(REFUSED);
  });

  it("↓ do campo vai para a 1ª pessoa e ↑/↓ andam na lista", async () => {
    render(<NewDirectMessageDialog open onClose={() => {}} />);
    type("ana");
    await settle();
    fireEvent.keyDown(field(), { key: "ArrowDown" });
    const ana = screen.getByRole("button", { name: /Ana Clara/ });
    const bruno = screen.getByRole("button", { name: /Bruno Lima/ });
    expect(ana).toHaveFocus();
    fireEvent.keyDown(ana, { key: "ArrowDown" });
    expect(bruno).toHaveFocus();
    fireEvent.keyDown(bruno, { key: "ArrowUp" });
    fireEvent.keyDown(ana, { key: "ArrowUp" });
    expect(field()).toHaveFocus();
  });

  it("frase de contagem", () => {
    expect(resultsPhrase(0)).toBe("Ninguém com esse nome.");
    expect(resultsPhrase(1)).toBe("1 pessoa encontrada");
    expect(resultsPhrase(5)).toBe("5 pessoas encontradas");
  });
});

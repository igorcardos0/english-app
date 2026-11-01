import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ pathname: "/estudar/etapa/abc" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

const { SubRouteTitle } = await import("@/components/study/sub-route-title");
const { getSubRoute, isNavItemActive } = await import("./app-routes");

function Header() {
  const sub = getSubRoute(nav.pathname);
  return <h1>{sub?.title}</h1>;
}

describe("getSubRoute", () => {
  it("rotas fixas novas da Onda 2", () => {
    expect(getSubRoute("/revisao")).toEqual({ title: "Revisão", backHref: "/estudar" });
    expect(getSubRoute("/perfil/conquistas/")).toEqual({
      title: "Conquistas",
      backHref: "/perfil",
    });
    expect(getSubRoute("/chat")?.backHref).toBe("/inicio");
  });

  it("/jogos/[slug] usa o nome do jogo; slug desconhecido usa 'Jogo'", () => {
    expect(getSubRoute("/jogos/word-scramble")).toEqual({
      title: "Palavra embaralhada",
      backHref: "/jogos",
    });
    expect(getSubRoute("/jogos/xyz")?.title).toBe("Jogo");
  });

  it("não casa raízes, rotas de jogo nem caminhos mais longos", () => {
    expect(getSubRoute("/jogos")).toBeNull();
    expect(getSubRoute("/estudar")).toBeNull();
    expect(getSubRoute("/estudar/etapa/abc/jogar/memory")).toBeNull();
    expect(getSubRoute("/jogos/memory/jogar")).toBeNull();
  });

  it("/estudar/etapa/[id] mostra o fallback e depois o título registrado pela página", () => {
    expect(getSubRoute("/estudar/etapa/abc")?.backHref).toBe("/estudar");
    const { rerender } = render(<Header />);
    expect(screen.getByRole("heading")).toHaveTextContent("Etapa");
    rerender(
      <>
        <Header />
        <SubRouteTitle title="Nível 2 · Etapa 5" />
      </>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("Nível 2 · Etapa 5");
    act(() => {
      rerender(<Header />);
    });
    expect(screen.getByRole("heading")).toHaveTextContent("Etapa");
  });

  it("sub-rotas da Onda 3 (turma, tutor, bloqueados, perfil público)", () => {
    expect(getSubRoute("/turma")).toEqual({ title: "Minha turma", backHref: "/ranking" });
    expect(getSubRoute("/turma/entrar")).toEqual({
      title: "Entrar numa turma",
      backHref: "/ranking",
    });
    expect(getSubRoute("/tutor")).toEqual({ title: "Tutor de IA", backHref: "/estudar" });
    expect(getSubRoute("/perfil/configuracoes/bloqueados")).toEqual({
      title: "Pessoas bloqueadas",
      backHref: "/perfil/configuracoes",
    });
    expect(getSubRoute("/u/0b6c1e9e-1111-4222-8333-444455556666")?.backHref).toBe("/ranking");
    expect(getSubRoute("/u/abc/extra")).toBeNull();
    // As salas de chat têm header próprio.
    expect(getSubRoute("/chat/geral")).toBeNull();
    expect(getSubRoute("/chat/dm/abc")).toBeNull();
  });

  it("/u/[id] mostra 'Perfil' e depois o nome registrado pela página", () => {
    nav.pathname = "/u/abc";
    const { rerender } = render(<Header />);
    expect(screen.getByRole("heading")).toHaveTextContent("Perfil");
    rerender(
      <>
        <Header />
        <SubRouteTitle title="Ana" />
      </>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("Ana");
    nav.pathname = "/estudar/etapa/abc";
  });

  it("/turma acende Ranking e /tutor acende Estudar", () => {
    expect(isNavItemActive("/turma", "/ranking")).toBe(true);
    expect(isNavItemActive("/turma/entrar", "/ranking")).toBe(true);
    expect(isNavItemActive("/tutor", "/estudar")).toBe(true);
    expect(isNavItemActive("/tutor", "/ranking")).toBe(false);
    expect(isNavItemActive("/turmas", "/ranking")).toBe(false);
    expect(isNavItemActive("/chat", "/inicio")).toBe(false);
  });

  it("aba Estudar acende nas sub-rotas da etapa", () => {
    expect(isNavItemActive("/estudar/etapa/abc", "/estudar")).toBe(true);
    expect(isNavItemActive("/revisao", "/estudar")).toBe(true);
    expect(isNavItemActive("/revisao", "/inicio")).toBe(false);
    expect(isNavItemActive("/revisaox", "/estudar")).toBe(false);
  });
});

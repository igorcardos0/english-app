import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { RankingEntry } from "@/lib/ranking/format";

import { PinnedRow, Podium, RankingList } from "./ranking-list";

const entry = (patch: Partial<RankingEntry>): RankingEntry => ({
  rank: 1,
  id: "id",
  name: "Ana",
  avatarKey: "avatar-02",
  emblemSymbol: "rocket",
  emblemColor: "full",
  xp: 100,
  members: 3,
  isMe: false,
  ...patch,
});

const people = { scope: "people" as const, average: false, tied: new Set<number>() };
const classes = { scope: "classes" as const, average: false, tied: new Set<number>() };

describe("Podium", () => {
  it("is an ordered list 1→3 in the DOM with accessible labels and medals", () => {
    render(
      <Podium
        entries={[
          entry({ id: "a", name: "Ana", xp: 12380 }),
          entry({ id: "b", name: "Beto", rank: 2, xp: 8420, isMe: true }),
          entry({ id: "c", name: "Caio", rank: 3, xp: 7950 }),
        ]}
        ctx={people}
      />,
    );
    const items = within(screen.getByRole("list", { name: "Pódio" })).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("1º lugar, Ana, 12.380 XP");
    expect(items[1]).toHaveTextContent("2º lugar, Beto, 8.420 XP, você");
    expect(screen.getByRole("link", { name: "2º lugar, Beto, 8.420 XP, você" })).toHaveAttribute(
      "href",
      "/perfil",
    );
    expect(screen.getByRole("link", { name: /Ana/ })).toHaveAttribute("href", "/u/a");
    expect(document.querySelectorAll('img[src*="medal-"]:not([src*="on-dark"])')).toHaveLength(3);
  });

  it("empty places show '—' and class rows are not links", () => {
    render(<Podium entries={[entry({ id: "t", name: "Turma Foguete" })]} ctx={classes} />);
    expect(screen.getByText("2º lugar vazio")).toBeInTheDocument();
    expect(screen.getByText("3º lugar vazio")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
    expect(document.querySelector('img[src="/brand/emblems/rocket-full.svg"]')).not.toBeNull();
  });
});

describe("RankingList and the 'você' row", () => {
  it("starts at 4, highlights the caller and marks ties", () => {
    render(
      <RankingList
        entries={[
          entry({ id: "d", rank: 4, name: "Duda" }),
          entry({ id: "e", rank: 4, name: "Eva", isMe: true }),
        ]}
        ctx={{ ...people, tied: new Set([4]) }}
        start={4}
        label="Demais posições"
      />,
    );
    const list = screen.getByRole("list", { name: "Demais posições" });
    expect(list).toHaveAttribute("start", "4");
    expect(screen.getByRole("link", { name: "empatado em 4º, Eva, 100 XP, você" })).toHaveClass(
      "bg-brand-subtle",
    );
  });

  it("pinned row: caller without XP in the period", () => {
    render(
      <PinnedRow
        entry={entry({ id: "me", rank: null, xp: 0, isMe: true, name: "Igor" })}
        ctx={people}
      />,
    );
    const link = screen.getByRole("link", { name: "Sem pontos neste período, Igor, 0 XP, você" });
    expect(link).toHaveAttribute("href", "/perfil");
    // espaçador invisível: nenhum 2º link nem texto duplicado na árvore de acessibilidade
    expect(screen.getAllByRole("link")).toHaveLength(1);
    // faixa fixa (como a BottomNav), não sticky — evita target-size do axe nas linhas cobertas
    expect(link.closest(".fixed")).not.toBeNull();
    expect(link.closest(".sticky")).toBeNull();
  });

  it("average mode shows XP per student", () => {
    render(
      <RankingList
        entries={[entry({ id: "t", rank: 4, name: "Turma Onda", xp: 468, members: 18 })]}
        ctx={{ ...classes, average: true }}
        start={4}
        label="Demais turmas"
      />,
    );
    expect(screen.getByText("4º lugar, Turma Onda, 468 XP por aluno")).toBeInTheDocument();
    expect(screen.getByText("468 XP/aluno")).toBeInTheDocument();
    expect(screen.getByText("18 alunos")).toBeInTheDocument();
  });
});

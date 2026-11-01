import { describe, expect, it } from "vitest";

import { parseRankingFilters, rankingAnnouncement, rankingHref, toRankingRpc } from "./filters";
import { rankingRowLabel, splitRanking, tiedRanks, type RankingEntry } from "./format";
import { periodCaption, periodKey } from "./period";

const entry = (patch: Partial<RankingEntry>): RankingEntry => ({
  rank: 1,
  id: "id",
  name: "Ana",
  avatarKey: "avatar-01",
  emblemSymbol: null,
  emblemColor: null,
  xp: 100,
  members: null,
  isMe: false,
  ...patch,
});

describe("ranking filters (URL → RPC)", () => {
  it("defaults and invalid values fall back", () => {
    expect(parseRankingFilters({})).toEqual({ tab: "pessoas", period: "semana", mode: "soma" });
    expect(parseRankingFilters({ aba: "x", periodo: "ano", modo: "media" })).toEqual({
      tab: "pessoas",
      period: "semana",
      mode: "soma", // modo só existe na aba Turmas
    });
    expect(
      parseRankingFilters({ aba: ["turmas", "pessoas"], periodo: "mes", modo: "media" }),
    ).toEqual({
      tab: "turmas",
      period: "mes",
      mode: "media",
    });
    expect(parseRankingFilters({ aba: "turmas", modo: "avg" }).mode).toBe("soma");
  });

  it("maps every combination to valid get_ranking params (people never avg)", () => {
    for (const aba of ["pessoas", "turmas"]) {
      for (const periodo of ["semana", "mes", "temporada"]) {
        for (const modo of ["soma", "media"]) {
          const rpc = toRankingRpc(parseRankingFilters({ aba, periodo, modo }));
          expect(["people", "classes"]).toContain(rpc.scope);
          expect(["week", "month", "season"]).toContain(rpc.period);
          if (rpc.scope === "people") expect(rpc.mode).toBe("sum");
        }
      }
    }
    expect(toRankingRpc({ tab: "turmas", period: "temporada", mode: "media" })).toEqual({
      scope: "classes",
      period: "season",
      mode: "avg",
    });
  });

  it("builds hrefs and the polite announcement", () => {
    const f = parseRankingFilters({ aba: "turmas", periodo: "semana", modo: "soma" });
    expect(rankingHref(f)).toBe("/ranking?aba=turmas&periodo=semana&modo=soma");
    expect(rankingHref(f, { tab: "pessoas" })).toBe("/ranking?aba=pessoas&periodo=semana");
    expect(rankingAnnouncement(f, 2)).toBe(
      "Ranking de turmas, semana, soma de XP. Sua turma está em 2º.",
    );
    expect(rankingAnnouncement(parseRankingFilters({}), null)).toBe("Ranking de pessoas, semana.");
  });
});

describe("ranking period caption (Brasília)", () => {
  // 2026-11-04 15:00 UTC = quarta 12:00 em Brasília (UTC−3, sem horário de verão).
  const wednesday = new Date("2026-11-04T15:00:00Z");
  it("week closes Monday 00:00", () => {
    expect(periodCaption("semana", wednesday, null)).toBe("Fecha em 5 dias · segunda, 00:00");
    // Domingo 23:30 em Brasília = segunda 02:30 UTC.
    expect(periodCaption("semana", new Date("2026-11-09T02:30:00Z"), null)).toBe(
      "Fecha hoje à meia-noite",
    );
  });
  it("month and season", () => {
    expect(periodCaption("mes", wednesday, null)).toBe("Fecha em 27 dias · 30/11");
    expect(
      periodCaption("temporada", wednesday, {
        name: "Temporada 1",
        start: "2026-10-01",
        end: "2026-12-31",
      }),
    ).toBe("Temporada 1: 01/10/2026 a 31/12/2026");
  });
  it("period key is stable inside the week", () => {
    expect(periodKey("semana", wednesday, null)).toBe("week-2026-11-02");
    expect(periodKey("semana", new Date("2026-11-09T02:30:00Z"), null)).toBe("week-2026-11-02");
    expect(periodKey("mes", wednesday, null)).toBe("2026-11");
  });
});

describe("ranking rows", () => {
  it("labels with position, name, XP and 'você'/tie", () => {
    expect(
      rankingRowLabel(entry({ rank: 4, name: "Turma Planeta", xp: 6100 }), {
        scope: "classes",
        average: false,
        tied: false,
      }),
    ).toBe("4º lugar, Turma Planeta, 6.100 XP");
    expect(
      rankingRowLabel(entry({ rank: 2, isMe: true }), {
        scope: "people",
        average: false,
        tied: true,
      }),
    ).toBe("empatado em 2º, Ana, 100 XP, você");
    expect(
      rankingRowLabel(entry({ rank: null, xp: 0, isMe: true }), {
        scope: "classes",
        average: true,
        tied: false,
      }),
    ).toBe("Sem pontos neste período, Ana, 0 XP por aluno, sua turma");
  });

  it("splits podium/list and pins the caller outside the top", () => {
    const rows = [1, 2, 2, 4, 5].map((rank, i) => entry({ rank, id: `p${i}` }));
    rows.push(entry({ rank: 37, id: "me", isMe: true }));
    const split = splitRanking(rows, 5);
    expect(split.podium.map((r) => r.id)).toEqual(["p0", "p1", "p2"]);
    expect(split.list.map((r) => r.id)).toEqual(["p3", "p4"]);
    expect(split.pinned?.id).toBe("me");
    expect(tiedRanks(rows).has(2)).toBe(true);

    const inTop = splitRanking([entry({ id: "me", isMe: true })], 50);
    expect(inTop.pinned).toBeNull();
    const noXp = splitRanking([entry({ rank: null, id: "me", isMe: true, xp: 0 })], 50);
    expect(noXp.podium).toEqual([]);
    expect(noXp.pinned?.id).toBe("me");
  });
});

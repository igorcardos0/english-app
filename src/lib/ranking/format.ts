/** Formatação do ranking (pt-BR). Módulo puro. */
const NUMBER = new Intl.NumberFormat("pt-BR");

export function formatXp(xp: number): string {
  return NUMBER.format(xp);
}

/** "2º" */
export function ordinal(rank: number): string {
  return `${rank}º`;
}

export type RankingEntry = {
  rank: number | null;
  id: string;
  name: string;
  avatarKey: string | null;
  emblemSymbol: string | null;
  emblemColor: string | null;
  xp: number;
  members: number | null;
  isMe: boolean;
};

export type RowLabelOptions = { scope: "people" | "classes"; average: boolean; tied: boolean };

/** "6.100 XP" ou "468 XP/aluno". */
export function xpText(xp: number, average: boolean): string {
  return average ? `${formatXp(xp)} XP/aluno` : `${formatXp(xp)} XP`;
}

/**
 * Rótulo da linha (ranking-turmas.md › Acessibilidade): "4º lugar, Turma Planeta, 6.100 XP" (+ ", você"/", sua turma").
 * Empate → "empatado em 2º". Sem posição → "Sem pontos neste período".
 */
export function rankingRowLabel(
  entry: Pick<RankingEntry, "rank" | "name" | "xp" | "isMe">,
  options: RowLabelOptions,
): string {
  const position = entry.rank
    ? options.tied
      ? `empatado em ${ordinal(entry.rank)}`
      : `${ordinal(entry.rank)} lugar`
    : "Sem pontos neste período";
  const xp = options.average ? `${formatXp(entry.xp)} XP por aluno` : `${formatXp(entry.xp)} XP`;
  const me = entry.isMe ? (options.scope === "people" ? ", você" : ", sua turma") : "";
  return `${position}, ${entry.name}, ${xp}${me}`;
}

/** Posições repetidas (empate) numa lista. */
export function tiedRanks(entries: readonly { rank: number | null }[]): ReadonlySet<number> {
  const seen = new Set<number>();
  const tied = new Set<number>();
  for (const { rank } of entries) {
    if (rank === null) continue;
    if (seen.has(rank)) tied.add(rank);
    seen.add(rank);
  }
  return tied;
}

/**
 * Divide o resultado de `get_ranking` em pódio (1º–3º por ordem de linha), lista (4º em diante) e a linha do chamador.
 * A linha do chamador fora do top (`is_me` depois do limite, ou `rank` null) vira `pinned`.
 */
export function splitRanking(
  rows: readonly RankingEntry[],
  limit: number,
): {
  podium: RankingEntry[];
  list: RankingEntry[];
  me: RankingEntry | null;
  pinned: RankingEntry | null;
} {
  const ranked = rows.filter((row) => row.rank !== null);
  const top = ranked.slice(0, limit);
  const me = rows.find((row) => row.isMe) ?? null;
  const meInTop = me !== null && top.some((row) => row.id === me.id);
  return {
    podium: top.slice(0, 3),
    list: top.slice(3),
    me,
    pinned: me && !meInTop ? me : null,
  };
}

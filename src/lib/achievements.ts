/**
 * Catálogo das 10 conquistas do MVP (contrato O2-FE-02 §7.7). Ordem = `achievements.sort_order` do banco;
 * textos = `docs/design/ux/perfil-configuracoes.md` › "as 10 conquistas" (iguais a `title_pt`/`description_pt` do seed).
 * Módulo puro: usado no Perfil, em `/perfil/conquistas` e no diálogo de conquista do resultado da partida.
 */
export type Achievement = { code: string; title: string; criterion: string };

export const ACHIEVEMENTS: readonly Achievement[] = Object.freeze([
  { code: "first-lesson", title: "Primeira lição", criterion: "Conclua sua primeira etapa." },
  { code: "streak-7-days", title: "Sequência de 7 dias", criterion: "Jogue 7 dias seguidos." },
  { code: "streak-30-days", title: "Sequência de 30 dias", criterion: "Jogue 30 dias seguidos." },
  {
    code: "words-100",
    title: "100 palavras",
    criterion: "Aprenda 100 palavras (caixa 3 ou mais na revisão).",
  },
  {
    code: "words-500",
    title: "500 palavras",
    criterion: "Aprenda 500 palavras (caixa 3 ou mais na revisão).",
  },
  {
    code: "perfect-round",
    title: "Rodada perfeita",
    criterion: "Termine um jogo sem nenhum erro.",
  },
  {
    code: "class-champion",
    title: "Turma campeã",
    criterion: "Sua turma terminou a semana em 1º lugar no ranking.",
  },
  {
    code: "early-bird",
    title: "Madrugador",
    criterion: "Conclua um jogo entre 5h e 8h (horário de Brasília).",
  },
  {
    code: "night-owl-mode",
    title: "Coruja",
    criterion: "Conclua um jogo entre 22h e 2h (horário de Brasília).",
  },
  { code: "fast-talker", title: "Bom de papo", criterion: "Envie 50 mensagens no chat." },
]);

const BY_CODE: ReadonlyMap<string, Achievement> = new Map(ACHIEVEMENTS.map((a) => [a.code, a]));

/** Conquista do catálogo pelo código, ou `undefined` para código desconhecido. */
export function findAchievement(code: string): Achievement | undefined {
  return BY_CODE.get(code);
}

/**
 * Arte pixel da conquista (`public/brand/achievements/<code>-<unlocked|locked>.svg`).
 * Só códigos do catálogo (allow-list, SR-FE-16): código desconhecido usa a arte bloqueada de `first-lesson`.
 */
export function achievementArt(code: string, unlocked: boolean): string {
  const safe = BY_CODE.has(code) ? code : "first-lesson";
  return `/brand/achievements/${safe}-${unlocked ? "unlocked" : "locked"}.svg`;
}

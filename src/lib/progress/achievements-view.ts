import { ACHIEVEMENTS, type Achievement } from "@/lib/achievements";

/** Conquista do catálogo × desbloqueio do aluno (Perfil e /perfil/conquistas). Módulo puro. */
export type AchievementView = Achievement & { unlocked: boolean; unlockedAt: string | null };

const FULL_DATE = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const SHORT_DATE = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
});

function validDate(iso: string | null): Date | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "12/11/2026" no fuso de Brasília. */
export function formatUnlockedDate(iso: string | null): string {
  const date = validDate(iso);
  return date ? FULL_DATE.format(date) : "";
}

/** As 10 do catálogo (ordem do banco) com o estado do aluno; códigos desconhecidos são ignorados. */
export function achievementViews(
  unlocked: readonly { code: string; unlockedAt: string }[],
): AchievementView[] {
  const byCode = new Map(unlocked.map((u) => [u.code, u.unlockedAt]));
  return ACHIEVEMENTS.map((a) => {
    const at = byCode.get(a.code) ?? null;
    return { ...a, unlocked: at !== null, unlockedAt: at };
  });
}

/** Linha do Perfil: desbloqueadas primeiro (mais recentes à esquerda), depois as bloqueadas na ordem do catálogo. */
export function previewRow(views: readonly AchievementView[], size = 5): AchievementView[] {
  const time = (v: AchievementView) => validDate(v.unlockedAt)?.getTime() ?? 0;
  const done = views.filter((v) => v.unlocked).sort((a, b) => time(b) - time(a));
  const locked = views.filter((v) => !v.unlocked);
  return [...done, ...locked].slice(0, size);
}

/**
 * Nome acessível do botão da grade: "Rodada perfeita, desbloqueada em 12/11" /
 * "Bom de papo, bloqueada: envie 50 mensagens no chat" (+ ", nova").
 */
export function achievementLabel(view: AchievementView, isNew = false): string {
  if (view.unlocked) {
    const date = validDate(view.unlockedAt);
    const when = date ? ` em ${SHORT_DATE.format(date)}` : "";
    return `${view.title}, desbloqueada${when}${isNew ? ", nova" : ""}`;
  }
  const criterion = view.criterion.charAt(0).toLocaleLowerCase("pt-BR") + view.criterion.slice(1);
  return `${view.title}, bloqueada: ${criterion.replace(/\.$/, "")}`;
}

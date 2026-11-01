import { ComingSoonBadge } from "@/components/ui/badge";
import { IllustratedIcon } from "@/components/ui/brand-image";
import { Card, CardTitle } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";

function daysBetween(fromIso: string, toIso: string): number {
  const from = Date.parse(`${fromIso}T00:00:00Z`);
  const to = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((to - from) / 86_400_000);
}

/** "Próximas revisões: amanhã (5)" / "em {d} dias (n)" (estudar.md › Revisão). */
export function nextReviewText(next: { date: string; count: number }, today: string): string {
  const d = daysBetween(today, next.date);
  return d <= 1
    ? `Próximas revisões: amanhã (${next.count})`
    : `Próximas revisões: em ${d} dias (${next.count})`;
}

export function reviewCountText(count: number): string {
  if (count <= 0) return "Nenhuma revisão hoje";
  if (count === 1) return "1 revisão pendente";
  return `${count >= 50 ? "50+" : count} revisões pendentes`;
}

/** Card interativo "Revisão" (estudar.md › Trilha): o card todo é o link do título. */
export function ReviewCard({ dueCount }: { dueCount: number | null }) {
  return (
    <Card variant="interactive" className="flex items-center gap-4">
      <IllustratedIcon path="features/review" size={64} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <CardTitle href="/revisao">Revisão</CardTitle>
        <p className="type-body-sm text-fg-muted">
          {dueCount === null
            ? "Reforce o que você já aprendeu."
            : dueCount > 0
              ? `${reviewCountText(dueCount)} · Reforce o que você já aprendeu.`
              : `${reviewCountText(dueCount)} · Você está em dia.`}
        </p>
      </div>
      <Icon name="chevron-right" className="text-fg-muted" />
    </Card>
  );
}

/**
 * Card "Tutor de IA · Em breve" (navegacao.md §3.2): card interativo cujo título leva a `/tutor` (tela explicativa,
 * sem formulário — tutor.md). O badge fica fora do link (o nome do link é só "Tutor de IA").
 */
export function TutorCard() {
  return (
    <Card variant="interactive" className="flex items-center gap-4">
      <IllustratedIcon path="features/ai-tutor" size={64} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle href="/tutor">Tutor de IA</CardTitle>
          <ComingSoonBadge />
        </div>
        <p className="type-body-sm text-fg-muted">
          Converse em inglês com uma IA que corrige você.
        </p>
      </div>
      <Icon name="chevron-right" className="text-fg-muted" />
    </Card>
  );
}

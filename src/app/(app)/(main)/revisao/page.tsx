import type { Metadata } from "next";

import { RetryButton } from "@/components/study/retry-button";
import { nextReviewText } from "@/components/study/study-cards";
import { ReviewChooser } from "@/components/study/review-chooser";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { Mascot } from "@/components/ui/brand-image";
import { REVIEW_SESSION_WORDS } from "@/lib/study/play";
import { appToday, getReviewOverview } from "@/lib/study/queries";

export const metadata: Metadata = { title: "Revisão" };

/**
 * Revisão espaçada (estudar.md › Revisão). Sub-rota de Estudar: o `h1` "Revisão" está no AppHeader.
 */
export default async function ReviewPage() {
  const res = await getReviewOverview();
  if (!res.ok) {
    return <ErrorState title="Não deu para carregar suas revisões." action={<RetryButton />} />;
  }
  const { dueCount, hasStudied, next } = res.overview;

  if (dueCount === 0) {
    return hasStudied ? (
      <EmptyState
        mascot="happy"
        title="Você está em dia!"
        description={
          <>
            <p>Nenhuma palavra para revisar agora. Que tal avançar na trilha?</p>
            {next ? <p className="mt-2 type-caption">{nextReviewText(next, appToday())}</p> : null}
          </>
        }
        action={<ButtonLink href="/estudar">Continuar a trilha</ButtonLink>}
      />
    ) : (
      <EmptyState
        mascot="thinking"
        title="Ainda não há o que revisar"
        description="As palavras que você aprende nas etapas aparecem aqui na hora certa."
        action={<ButtonLink href="/estudar">Começar a primeira etapa</ButtonLink>}
      />
    );
  }

  const sessionWords = Math.min(dueCount, REVIEW_SESSION_WORDS);
  return (
    <div className="flex flex-col gap-(--bt-space-stack-lg)">
      <div className="flex flex-col items-center gap-3 text-center">
        <Mascot pose="thinking" size="md" />
        <h2 className="type-h2 text-fg">
          {dueCount === 1
            ? "1 palavra para revisar"
            : `${dueCount >= 50 ? "50+" : dueCount} palavras para revisar`}
        </h2>
        <p className="type-body text-fg-muted">Revisar na hora certa ajuda a não esquecer.</p>
      </div>
      <ReviewChooser dueCount={dueCount} sessionWords={sessionWords} />
      {next ? (
        <p className="type-caption text-fg-muted">{nextReviewText(next, appToday())}</p>
      ) : null}
    </div>
  );
}

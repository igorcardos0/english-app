import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PublishedStatus } from "@/components/admin/content-parts";
import { PublishToggle } from "@/components/admin/publish-toggle";
import { WordEditor } from "@/components/admin/word-editor";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { InlineAlert } from "@/components/ui/inline-alert";
import { contentReportReasonLabel } from "@/lib/admin/labels";
import { getWord } from "@/lib/admin/queries/content";
import { UUID_PATTERN } from "@/lib/admin/queries/shared";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Editar palavra" };

type Params = Promise<{ id: string }>;

/** /admin/conteudo/palavra/[id] — editor de palavra (conteudo.md › Editor), página em todas as larguras. */
export default async function AdminWordPage({ params }: { params: Params }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();
  const word = await getWord(id);
  if (word === null) notFound();

  const back = (
    <Link
      href="/admin/conteudo"
      className="inline-flex min-h-touch-target items-center gap-1 type-label text-fg"
    >
      <Icon name="chevron-left" />
      <span>Conteúdo</span>
    </Link>
  );
  if (word === "error") {
    return (
      <>
        {back}
        <h1 tabIndex={-1} className="type-h1 text-fg">
          Editar palavra
        </h1>
        <Card>
          <EmptyState
            mascot={null}
            title="Não deu para carregar"
            description="Tente de novo em instantes."
          />
        </Card>
      </>
    );
  }

  return (
    <>
      {back}
      <div className="flex flex-wrap items-center gap-3">
        <h1 tabIndex={-1} className="min-w-0 flex-1 type-h1 text-fg">
          Editar palavra <span lang="en">{word.en}</span>
        </h1>
        <PublishedStatus published={word.published} />
        <PublishToggle
          entity="word"
          id={word.id}
          published={word.published}
          itemName={word.en}
          size="md"
        />
      </div>
      {word.stages.length > 0 ? (
        <p className="type-body-sm text-fg-muted">
          Em: {word.stages.map((s) => `Etapa ${s.position} · ${s.title}`).join(" | ")}
        </p>
      ) : null}
      {word.openReports.length > 0 ? (
        <InlineAlert
          variant="warning"
          title={`Reports abertos (${word.openReports.reduce((n, r) => n + r.count, 0)})`}
        >
          {word.openReports
            .map((r) => `${contentReportReasonLabel(r.reason, r.details)} (${r.count})`)
            .join(" · ")}{" "}
          <Link href="/admin/conteudo/erros" className="text-fg">
            ver
          </Link>
        </InlineAlert>
      ) : null}
      <Card>
        <WordEditor
          wordId={word.id}
          initial={{
            en: word.en,
            pt: word.pt,
            partOfSpeech: word.partOfSpeech,
            emoji: word.emoji ?? "",
            exampleEn: word.exampleEn,
            examplePt: word.examplePt,
            distractorsEn: [
              word.distractorsEn[0] ?? "",
              word.distractorsEn[1] ?? "",
              word.distractorsEn[2] ?? "",
            ],
            distractorsPt: [
              word.distractorsPt[0] ?? "",
              word.distractorsPt[1] ?? "",
              word.distractorsPt[2] ?? "",
            ],
            crosswordClue: word.crosswordClue,
          }}
        />
      </Card>
    </>
  );
}

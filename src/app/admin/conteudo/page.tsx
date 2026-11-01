import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import {
  AiGenerateButton,
  ContentSectionNav,
  PublishedStatus,
} from "@/components/admin/content-parts";
import { PublishToggle } from "@/components/admin/publish-toggle";
import { PageTitle } from "@/components/layout/page-title";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { InlineAlert } from "@/components/ui/inline-alert";
import { PART_OF_SPEECH_LABELS } from "@/lib/admin/labels";
import {
  countOpenContentReports,
  getStageCompat,
  getStageContent,
  listLevels,
  listStages,
  type LevelRow,
  type StageContent,
  type StageRow,
} from "@/lib/admin/queries/content";
import { UUID_PATTERN, type SearchParams } from "@/lib/admin/queries/shared";
import { requireAdmin } from "@/lib/auth/dal";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Conteúdo" };

const ITEM =
  "flex min-h-touch-target-comfortable w-full items-center gap-2 px-3 py-2 text-left no-underline hover:bg-surface-raised";

function first(value: string | string[] | undefined): string | null {
  const v = Array.isArray(value) ? value[0] : value;
  return v && UUID_PATTERN.test(v) ? v : null;
}

function Column({
  label,
  heading,
  children,
  hiddenOnMobile,
}: {
  label: string;
  heading: string;
  children: ReactNode;
  hiddenOnMobile: boolean;
}) {
  return (
    <nav
      aria-label={label}
      className={cn(
        "min-w-0 flex-col overflow-hidden rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg)",
        hiddenOnMobile ? "hidden lg:flex" : "flex",
      )}
    >
      <h2 className="border-b-(length:--bt-border-width-default) border-default bg-surface-sunken px-3 py-2 type-label text-fg">
        {heading}
      </h2>
      {children}
    </nav>
  );
}

function LevelsColumn({
  levels,
  levelId,
  hidden,
}: {
  levels: LevelRow[];
  levelId: string | null;
  hidden: boolean;
}) {
  return (
    <Column label="Níveis" heading="Níveis" hiddenOnMobile={hidden}>
      <ul className="divide-y divide-default">
        {levels.map((level) => (
          <li key={level.id}>
            <Link
              href={`/admin/conteudo?nivel=${level.id}`}
              aria-current={level.id === levelId ? "true" : undefined}
              className={cn(ITEM, level.id === levelId && "bg-brand-subtle")}
            >
              <span className="min-w-0 flex-1">
                <span className="block type-body font-bold text-fg">
                  Nível {level.position} · {level.cefr}
                </span>
                <span className="block truncate type-caption text-fg-muted">{level.title}</span>
              </span>
              <PublishedStatus published={level.published} />
              <Icon name="chevron-right" className="text-fg-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </Column>
  );
}

function StagesColumn({
  level,
  stages,
  stageId,
  hidden,
}: {
  level: LevelRow;
  stages: StageRow[] | null;
  stageId: string | null;
  hidden: boolean;
}) {
  return (
    <Column label="Etapas" heading={`Etapas · Nível ${level.position}`} hiddenOnMobile={hidden}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <Link
          href="/admin/conteudo"
          className="inline-flex min-h-touch-target items-center gap-1 type-label text-fg lg:hidden"
        >
          <Icon name="chevron-left" />
          Níveis
        </Link>
        <PublishedStatus published={level.published} />
        <PublishToggle
          entity="level"
          id={level.id}
          published={level.published}
          itemName={`Nível ${level.position}`}
        />
      </div>
      {stages === null ? (
        <InlineAlert variant="danger" className="m-3">
          Não deu para carregar as etapas.
        </InlineAlert>
      ) : (
        <ul className="divide-y divide-default">
          {stages.map((stage) => (
            <li key={stage.id}>
              <Link
                href={`/admin/conteudo?nivel=${level.id}&etapa=${stage.id}`}
                aria-current={stage.id === stageId ? "true" : undefined}
                className={cn(ITEM, stage.id === stageId && "bg-brand-subtle")}
              >
                <span className="w-6 shrink-0 type-number-sm text-fg">{stage.position}</span>
                <span className="min-w-0 flex-1 truncate type-body text-fg">{stage.title}</span>
                <PublishedStatus published={stage.published} />
                <Icon name="chevron-right" className="text-fg-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Column>
  );
}

async function WordsColumn({ content, levelId }: { content: StageContent; levelId: string }) {
  const { stage, words, sentences } = content;
  const compat = stage.published ? await getStageCompat(stage.id) : null;
  return (
    <Column
      label="Palavras"
      heading={`Etapa ${stage.position} · Palavras (${words.length})`}
      hiddenOnMobile={false}
    >
      <div className="flex flex-col gap-3 p-3">
        <Link
          href={`/admin/conteudo?nivel=${levelId}`}
          className="inline-flex min-h-touch-target items-center gap-1 type-label text-fg lg:hidden"
        >
          <Icon name="chevron-left" />
          Etapas
        </Link>
        <p className="type-body font-bold text-fg">{stage.title}</p>
        <div className="flex flex-wrap items-center gap-2">
          <PublishedStatus published={stage.published} />
          <PublishToggle
            entity="stage"
            id={stage.id}
            published={stage.published}
            itemName={`etapa ${stage.position}`}
          />
        </div>
        {compat ? (
          <p className="type-body-sm text-fg">
            Jogos compatíveis: {compat.compatible.length} de {compat.total}
            {compat.missing.length ? ` · Falta para: ${compat.missing.join(", ")}` : ""}
          </p>
        ) : (
          <p className="type-body-sm text-fg-muted">
            A compatibilidade com os jogos aparece quando a etapa e o nível estão publicados.
          </p>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] border-collapse text-left">
          <thead className="bg-surface-sunken">
            <tr>
              <th scope="col" className="px-3 py-2 type-label text-fg">
                EN
              </th>
              <th scope="col" className="px-3 py-2 type-label text-fg">
                PT
              </th>
              <th scope="col" className="px-3 py-2 type-label text-fg">
                Classe
              </th>
              <th scope="col" className="px-3 py-2 type-label text-fg">
                Status
              </th>
              <th scope="col" className="px-3 py-2 type-label text-fg">
                <span aria-hidden="true">
                  <Icon name="flag" />
                </span>
                <span className="sr-only">Reports abertos</span>
              </th>
              <th scope="col" className="px-3 py-2 type-label text-fg">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-default">
            {words.map((word) => (
              <tr key={word.id}>
                <td className="px-3 py-2">
                  <Link
                    lang="en"
                    href={`/admin/conteudo/palavra/${word.id}`}
                    className="type-body font-bold text-fg"
                  >
                    {word.en}
                  </Link>
                </td>
                <td className="px-3 py-2 type-body-sm text-fg">{word.pt}</td>
                <td className="px-3 py-2 type-body-sm text-fg">
                  {PART_OF_SPEECH_LABELS[word.partOfSpeech] ?? word.partOfSpeech}
                </td>
                <td className="px-3 py-2">
                  <PublishedStatus published={word.published} />
                </td>
                <td className="px-3 py-2 type-body-sm text-fg">{word.openReports || ""}</td>
                <td className="px-3 py-2">
                  <PublishToggle
                    entity="word"
                    id={word.id}
                    published={word.published}
                    itemName={word.en}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 className="border-y-(length:--bt-border-width-default) border-default bg-surface-sunken px-3 py-2 type-label text-fg">
        Frases da etapa ({sentences.length})
      </h3>
      <ul className="divide-y divide-default">
        {sentences.map((sentence) => (
          <li
            key={sentence.id}
            className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center"
          >
            <span className="min-w-0 flex-1">
              <span lang="en" className="block type-body text-fg">
                {sentence.en}
              </span>
              <span className="block type-body-sm text-fg-muted">{sentence.pt}</span>
            </span>
            <PublishedStatus published={sentence.published} />
            <PublishToggle
              entity="sentence"
              id={sentence.id}
              published={sentence.published}
              itemName={`frase ${sentence.position}`}
            />
          </li>
        ))}
      </ul>
    </Column>
  );
}

/** /admin/conteudo (RF-17, conteudo.md): Níveis → Etapas → Palavras/Frases em colunas (≥ lg) ou em pilha (mobile). */
export default async function AdminContentPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const levelId = first(params.nivel);
  const stageId = first(params.etapa);
  const [levels, openReports] = await Promise.all([listLevels(), countOpenContentReports()]);
  const level = levels?.find((l) => l.id === levelId) ?? null;
  const [stages, content] = await Promise.all([
    level ? listStages(level.id) : Promise.resolve(null),
    level && stageId ? getStageContent(stageId) : Promise.resolve(null),
  ]);
  const stageContent =
    content && content !== "error" && content.stage.levelId === level?.id ? content : null;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageTitle>Conteúdo</PageTitle>
        <AiGenerateButton />
      </div>
      <ContentSectionNav current="trilha" openReports={openReports} />

      {levels === null ? (
        <Card>
          <EmptyState
            mascot={null}
            title="Não deu para carregar"
            description="Não deu para carregar a trilha. Tente de novo."
          />
        </Card>
      ) : levels.length === 0 ? (
        <Card>
          <EmptyState
            mascot={null}
            title="Nenhum conteúdo carregado"
            description="Rode o importador do pacote de conteúdo."
          />
        </Card>
      ) : (
        <>
          {level ? (
            <p className="type-body-sm text-fg-muted">
              Nível {level.position}
              {stageContent ? ` › Etapa ${stageContent.stage.position}` : ""}
            </p>
          ) : null}
          <div className="grid gap-3 lg:grid-cols-[14rem_16rem_minmax(0,1fr)]">
            <LevelsColumn levels={levels} levelId={level?.id ?? null} hidden={level !== null} />
            {level ? (
              <StagesColumn
                level={level}
                stages={stages}
                stageId={stageContent?.stage.id ?? null}
                hidden={stageContent !== null}
              />
            ) : null}
            {level && stageContent ? (
              <WordsColumn content={stageContent} levelId={level.id} />
            ) : null}
            {level && content === "error" ? (
              <InlineAlert variant="danger">Não deu para carregar a etapa.</InlineAlert>
            ) : null}
          </div>
        </>
      )}
    </>
  );
}

import { TERMS_UPDATED_AT, TERMS_VERSION, type LegalDocumentContent } from "@/lib/legal/types";

/**
 * Layout de leitura de Termos/Privacidade (landing.md › Termos e Privacidade): coluna `size.container-reading`,
 * sumário "Nesta página" com âncoras (o foco vai para o h2), data e versão visíveis, "Voltar ao topo".
 */
export function LegalDocument({ content }: { content: LegalDocumentContent }) {
  return (
    <article className="mx-auto flex w-full max-w-reading flex-col gap-8 px-gutter py-section">
      <header id="topo" className="flex flex-col gap-2">
        <h1 tabIndex={-1} className="type-h1 text-fg">
          {content.title}
        </h1>
        <p className="type-caption text-fg-muted">
          Atualizado em {TERMS_UPDATED_AT} · Versão {TERMS_VERSION}
        </p>
        <p className="mt-2 type-body-lg text-fg">{content.intro}</p>
      </header>

      <nav
        aria-label="Nesta página"
        className="rounded-(--bt-card-radius) bg-surface-sunken p-(--bt-card-padding)"
      >
        <h2 className="mb-2 type-label text-fg-muted">Nesta página</h2>
        <ol className="flex flex-col gap-1">
          {content.sections.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="inline-flex min-h-touch-target items-center type-body text-fg-link underline"
              >
                {section.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {content.sections.map((section) => (
        <section key={section.id} aria-labelledby={section.id} className="flex flex-col gap-3">
          <h2 id={section.id} tabIndex={-1} className="type-h2 text-fg">
            {section.title}
          </h2>
          {section.blocks.map((block, index) =>
            block.kind === "p" ? (
              <p key={index} className="type-body-lg text-fg">
                {block.text}
              </p>
            ) : (
              <ul key={index} className="flex list-disc flex-col gap-2 pl-6 type-body-lg text-fg">
                {block.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ),
          )}
        </section>
      ))}

      <a
        href="#topo"
        className="inline-flex min-h-touch-target w-fit items-center type-label text-fg-link underline"
      >
        Voltar ao topo
      </a>
    </article>
  );
}

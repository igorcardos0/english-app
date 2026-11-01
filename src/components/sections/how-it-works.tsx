import { IllustratedIcon } from "@/components/ui/brand-image";

export type Step = { title: string; text: string; icon: string };

type HowItWorksProps = { id: string; title: string; steps: readonly Step[] };

/** "Como funciona": 3 passos numerados (ol de Cards), 3 colunas a partir de md. */
export function HowItWorks({ id, title, steps }: HowItWorksProps) {
  return (
    <section aria-labelledby={id} className="mx-auto w-full max-w-landing px-gutter py-section">
      <h2 id={id} tabIndex={-1} className="mb-6 type-h2 text-fg">
        {title}
      </h2>
      <ol className="grid gap-4 md:grid-cols-3">
        {steps.map((step, index) => (
          <li
            key={step.title}
            className="flex gap-4 rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg) p-(--bt-card-padding) shadow-(--bt-card-shadow) md:flex-col"
          >
            <div className="flex shrink-0 items-center gap-3">
              <span aria-hidden="true" className="type-number-lg text-fg-brand">
                {index + 1}
              </span>
              <IllustratedIcon path={step.icon} size={64} />
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <h3 className="type-h3 text-fg">{step.title}</h3>
              <p className="type-body text-fg-muted">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

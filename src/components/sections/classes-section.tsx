import { BrandImage } from "@/components/ui/brand-image";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils/cn";

type ClassesSectionProps = {
  id: string;
  title: string;
  text: string;
  bullets: readonly string[];
  cta: { label: string; href: string };
  podiumLabel: string;
};

/** Pódio em miniatura, ilustrativo (2º, 1º, 3º): emblemas sobre placa clara no escuro + colunas podium.*. */
const PODIUM = [
  { place: 2, emblem: "lightning-full", height: "h-12", color: "bg-(--bt-podium-silver)" },
  { place: 1, emblem: "rocket-full", height: "h-16", color: "bg-(--bt-podium-gold)" },
  { place: 3, emblem: "wave-full", height: "h-10", color: "bg-(--bt-podium-bronze)" },
] as const;

function PodiumMini({ label }: { label: string }) {
  return (
    <div role="img" aria-label={label} className="flex items-end justify-center gap-3">
      {PODIUM.map((step) => (
        <div key={step.place} aria-hidden="true" className="flex w-20 flex-col items-center gap-2">
          <span className="inline-flex rounded-md bg-(--bt-mascot-plate-bg) p-1">
            <BrandImage src={`/brand/emblems/${step.emblem}.svg`} width={64} height={64} />
          </span>
          <span
            className={cn(
              "flex w-full items-start justify-center rounded-t-md pt-1 type-number text-fg-on-xp",
              step.height,
              step.color,
            )}
          >
            {step.place}
          </span>
        </div>
      ))}
    </div>
  );
}

/** "Estude com sua turma": texto + bullets + CTA secundário | pódio (2 colunas a partir de lg). */
export function ClassesSection({
  id,
  title,
  text,
  bullets,
  cta,
  podiumLabel,
}: ClassesSectionProps) {
  return (
    <section
      aria-labelledby={id}
      className="mx-auto grid w-full max-w-landing gap-8 px-gutter py-section lg:grid-cols-2 lg:items-center"
    >
      <div className="flex flex-col gap-4">
        <h2 id={id} className="type-h2 text-fg">
          {title}
        </h2>
        <p className="type-body-lg text-fg-muted">{text}</p>
        <ul className="flex flex-col gap-2">
          {bullets.map((bullet) => (
            <li key={bullet} className="flex items-start gap-2 type-body text-fg">
              <span className="text-fg-success">
                <Icon name="check" />
              </span>
              {bullet}
            </li>
          ))}
        </ul>
        <ButtonLink
          href={cta.href}
          variant="secondary"
          fullWidth
          className="sm:w-auto sm:self-start"
        >
          {cta.label}
        </ButtonLink>
      </div>
      <PodiumMini label={podiumLabel} />
    </section>
  );
}

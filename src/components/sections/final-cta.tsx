import { Mascot } from "@/components/ui/brand-image";
import { ButtonLink } from "@/components/ui/button";

/** CTA final: card largo em `color.bg.brand`, botão secundário (contraste sobre a marca) + Bit troféu. */
export function FinalCta({
  id,
  title,
  cta,
}: {
  id: string;
  title: string;
  cta: { label: string; href: string };
}) {
  return (
    <section aria-labelledby={id} className="mx-auto w-full max-w-landing px-gutter py-section">
      <div className="flex flex-col items-center gap-6 rounded-(--bt-card-radius) bg-brand p-8 text-center text-fg-on-brand shadow-pixel-brand lg:flex-row lg:justify-between lg:text-left">
        <div className="flex flex-col items-center gap-5 lg:items-start">
          <h2 id={id} className="type-h2 text-fg-on-brand">
            {title}
          </h2>
          <ButtonLink href={cta.href} variant="secondary">
            {cta.label}
          </ButtonLink>
        </div>
        <Mascot pose="trophy" size="md" />
      </div>
    </section>
  );
}

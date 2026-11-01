import Link from "next/link";
import type { ReactNode } from "react";

import { BrandImage, Mascot } from "@/components/ui/brand-image";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { ProgressRing } from "@/components/ui/progress-ring";

type HeroProps = {
  title: string;
  subtitle: string;
  cta: { label: string; href: string };
  signIn: { prompt: string; label: string; href: string };
  /** Atalho para a seção "Como funciona" (só < 400 px, quando sai do header). */
  howItWorks: { label: string; href: string };
  /** Selos do desktop ("Grátis · Sem cartão · 5 minutos por dia"). */
  seals: readonly string[];
  /** Descrição da composição ilustrativa (role="img"). */
  previewLabel: string;
};

/** Pedaços de UI reais com dados fixos [PH], só ilustrativos (aria-hidden + inert, landing.md › Composição do hero). */
function HeroPreview({ label }: { label: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className="relative mx-auto w-full max-w-dialog lg:max-w-none"
    >
      <div aria-hidden="true" inert className="relative flex flex-col gap-4 py-4">
        {/* Recorte do StageCard "Continuar" */}
        <div className="w-full -rotate-2 rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg) p-(--bt-card-padding) shadow-pixel-md sm:w-4/5">
          <p className="type-h3 text-fg">Continuar: Nível 2 · Etapa 5</p>
          <div className="mt-3 flex gap-1">
            <span className="h-3 flex-1 rounded-sm bg-(--bt-progress-fill)" />
            <span className="h-3 flex-1 rounded-sm bg-(--bt-progress-track)" />
            <span className="h-3 flex-1 rounded-sm bg-(--bt-progress-track)" />
          </div>
          <p className="mt-2 type-body-sm text-fg-muted">1 de 3 jogos</p>
          <span className="mt-3 inline-flex min-h-(--bt-button-height-sm) items-center gap-2 rounded-(--bt-button-radius) border-pixel border-(--bt-button-primary-border) bg-(--bt-button-primary-bg) px-5 type-button text-(--bt-button-primary-fg) shadow-(--bt-button-primary-shadow)">
            Continuar
            <Icon name="chevron-right" />
          </span>
        </div>
        <div className="flex items-end justify-between gap-3">
          <div className="flex flex-col items-start gap-3">
            <div className="rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg) p-3 shadow-(--bt-card-shadow)">
              <ProgressRing value={7} max={10} unit="min" label="Meta do dia: 7 de 10 minutos" />
            </div>
            <span className="inline-flex items-center gap-1 rounded-pill bg-(--bt-badge-streak-bg) py-1 pr-3 pl-1 text-(--bt-badge-streak-fg)">
              <BrandImage
                src="/brand/icons/gamification/streak-flame.svg"
                darkSrc="/brand/icons/gamification/streak-flame-on-dark.svg"
                width={40}
                height={40}
              />
              <span className="type-number">12</span>
            </span>
          </div>
          {/* Bit feliz: art-md no celular estreito, art-lg a partir de sm */}
          <span className="sm:hidden">
            <Mascot pose="happy" size="md" />
          </span>
          <span className="hidden sm:block">
            <Mascot pose="happy" size="lg" />
          </span>
        </div>
        {/* Motivos pixel em 2× da grade nativa */}
        <BrandImage
          src="/brand/logo/motifs/motif-xp-coin.svg"
          width={48}
          height={48}
          className="absolute -top-2 right-2"
        />
        <BrandImage
          src="/brand/logo/motifs/motif-star.svg"
          width={48}
          height={48}
          className="absolute top-1/2 right-1/3"
        />
        <BrandImage
          src="/brand/logo/motifs/motif-heart.svg"
          width={50}
          height={50}
          className="absolute right-1/3 bottom-0"
        />
      </div>
    </div>
  );
}

/** Hero da landing: o `h1` é o LCP (texto, sem imagem raster grande). */
export function Hero({ title, subtitle, cta, signIn, howItWorks, seals, previewLabel }: HeroProps) {
  return (
    <section
      aria-labelledby="hero-titulo"
      className="mx-auto grid w-full max-w-landing gap-8 px-gutter pt-8 pb-section lg:grid-cols-2 lg:items-center lg:pt-16"
    >
      <div className="flex flex-col gap-5">
        <h1 id="hero-titulo" className="type-display text-balance text-fg">
          {title}
        </h1>
        <p className="type-body-lg text-fg-muted">{subtitle}</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <ButtonLink
            href={cta.href}
            variant="primary"
            iconEnd="chevron-right"
            fullWidth
            className="sm:w-auto"
          >
            {cta.label}
          </ButtonLink>
          <span className="hidden lg:block">
            <ButtonLink href={signIn.href} variant="secondary">
              {signIn.label}
            </ButtonLink>
          </span>
        </div>
        <p className="type-body text-fg lg:hidden">
          {signIn.prompt}{" "}
          <Link href={signIn.href} className="font-extrabold text-fg-link underline">
            {signIn.label}
          </Link>
        </p>
        <Link
          href={howItWorks.href}
          className="inline-flex min-h-touch-target w-fit items-center gap-1 type-label text-fg-link underline xs:hidden"
        >
          {howItWorks.label}
          <Icon name="chevron-down" />
        </Link>
        <SealList seals={seals} />
      </div>
      <HeroPreview label={previewLabel} />
    </section>
  );
}

function SealList({ seals }: { seals: readonly string[] }): ReactNode {
  return (
    <ul className="hidden flex-wrap items-center gap-x-2 type-body-sm text-fg-muted lg:flex">
      {seals.map((seal, index) => (
        <li key={seal} className="flex items-center gap-2">
          {index > 0 ? <span aria-hidden="true">·</span> : null}
          {seal}
        </li>
      ))}
    </ul>
  );
}

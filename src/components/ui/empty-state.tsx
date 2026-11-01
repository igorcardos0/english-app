import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

import { Mascot, type MascotPose } from "./brand-image";

export type EmptyStateProps = {
  title: ReactNode;
  description?: ReactNode;
  /** Pose do Bit (README §5). `null` = sem mascote (admin, formulários). */
  mascot?: MascotPose | null;
  /** Próximo passo (Button/ButtonLink primário) e, se houver, ação secundária. */
  action?: ReactNode;
  /** Selo ao lado do título (ex.: ComingSoonBadge). */
  badge?: ReactNode;
  /** Nível do título (padrão h2; a página já tem o h1). */
  headingLevel?: 1 | 2 | 3;
  /** id do título (para `aria-labelledby` de uma section). */
  titleId?: string;
  className?: string;
};

/** Estado vazio (componentes.md › EmptyState): mascote art-md, título h3-style, texto muted, 1 ação. */
export function EmptyState({
  title,
  description,
  mascot = "happy",
  action,
  badge,
  headingLevel = 2,
  titleId,
  className,
}: EmptyStateProps) {
  const Heading = headingLevel === 1 ? "h1" : headingLevel === 2 ? "h2" : "h3";
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-(--bt-space-stack-lg) py-6 text-center",
        className,
      )}
    >
      {mascot ? <Mascot pose={mascot} size="md" /> : null}
      <div className="flex max-w-reading flex-col items-center gap-2">
        {badge}
        <Heading
          id={titleId}
          tabIndex={headingLevel === 1 ? -1 : undefined}
          className="type-h3 text-fg"
        >
          {title}
        </Heading>
        {description ? <div className="type-body text-fg-muted">{description}</div> : null}
      </div>
      {action ? (
        <div className="flex w-full flex-col items-center gap-3 sm:w-auto">{action}</div>
      ) : null}
    </div>
  );
}

type ErrorStateProps = Omit<EmptyStateProps, "mascot" | "title" | "description"> & {
  title?: ReactNode;
  description?: ReactNode;
};

/** Erro de carregamento (componentes.md › ErrorState): Bit `sad-encouraging` + "Tentar de novo". */
export function ErrorState({
  title = "Não deu para carregar",
  description = "Não deu para carregar. Verifique sua conexão e tente de novo.",
  ...rest
}: ErrorStateProps) {
  return <EmptyState mascot="sad-encouraging" title={title} description={description} {...rest} />;
}

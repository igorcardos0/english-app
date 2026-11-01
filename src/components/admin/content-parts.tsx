import Link from "next/link";

import { ComingSoonBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils/cn";

/** Status sempre com texto + glifo (conteudo.md): "Publicada" (check, success) / "Despublicada" (eye-off, muted). */
export function PublishedStatus({ published }: { published: boolean }) {
  return published ? (
    <span className="inline-flex items-center gap-1 type-caption font-bold text-fg-success">
      <Icon name="check" />
      Publicada
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 type-caption font-bold text-fg-muted">
      <Icon name="eye-off" />
      Despublicada
    </span>
  );
}

/**
 * "Gerar com IA" desativado nesta onda (contrato §2.3): continua focável (`aria-disabled`) e a explicação fica
 * ligada por `aria-describedby`; nunca leva a um formulário (ComingSoonBadge).
 */
export function AiGenerateButton() {
  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-disabled="true"
          aria-describedby="gerar-ia-explica"
          className={buttonClasses({ variant: "secondary", size: "sm" })}
        >
          <Icon name="lightbulb" />
          <span>Gerar com IA</span>
        </button>
        <ComingSoonBadge />
      </div>
      <p id="gerar-ia-explica" className="max-w-xs type-caption text-fg-muted sm:text-right">
        Disponível quando a chave de IA estiver configurada no servidor.
      </p>
    </div>
  );
}

/** Abas de navegação do Conteúdo (rotas): "Trilha" · "Erros reportados ({n})". */
export function ContentSectionNav({
  current,
  openReports,
}: {
  current: "trilha" | "erros";
  openReports: number;
}) {
  const item = (href: string, label: string, active: boolean) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-touch-target items-center rounded-sm px-4 type-label no-underline",
        active
          ? "bg-(--bt-tab-bg-selected) text-(--bt-tab-fg-selected) shadow-pixel-sm"
          : "text-(--bt-tab-fg)",
      )}
    >
      {label}
    </Link>
  );
  return (
    <nav
      aria-label="Seções do conteúdo"
      className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-md bg-(--bt-tab-bg) p-1"
    >
      {item("/admin/conteudo", "Trilha", current === "trilha")}
      {item("/admin/conteudo/erros", `Erros reportados (${openReports})`, current === "erros")}
    </nav>
  );
}

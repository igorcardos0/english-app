import type { ReactNode } from "react";

import { InlineAlert } from "@/components/ui/inline-alert";
import { cn } from "@/lib/utils/cn";

/**
 * Coluna das telas de auth (auth.md › Layout comum): no mobile, largura total com `space.gutter`; a partir de `md`,
 * Card central `size.dialog` com `card.padding` e `card.shadow`. `aside` (só ≥ lg) fica à esquerda do card e é
 * decorativo (o Bit no Cadastrar).
 */
export function AuthCard({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mx-auto flex w-full items-center justify-center gap-10">
      {aside ? (
        <div aria-hidden="true" className="hidden shrink-0 lg:block">
          {aside}
        </div>
      ) : null}
      <div
        className={cn(
          "flex w-full max-w-dialog min-w-0 flex-col gap-(--bt-space-stack-lg)",
          "md:rounded-(--bt-card-radius) md:border-hairline md:border-(--bt-card-border) md:bg-(--bt-card-bg) md:p-(--bt-card-padding) md:shadow-(--bt-card-shadow)",
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** `h1` único da tela (focável por programa) + texto de apoio. */
export function AuthHeading({
  title,
  children,
  before,
}: {
  title: ReactNode;
  children?: ReactNode;
  /** Elemento acima do título (ex.: Bit pequeno no mobile). */
  before?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      {before}
      <h1 tabIndex={-1} className="type-h1 text-fg">
        {title}
      </h1>
      {children ? <div className="type-body text-fg-muted">{children}</div> : null}
    </div>
  );
}

/** Erro geral do formulário (acima do botão) com `role="alert"`; o `id` liga ao `aria-describedby` do form. */
export function FormAlert({ id, message }: { id: string; message?: string | null }) {
  return (
    <div id={id}>
      {message ? (
        <InlineAlert variant="danger" role="alert">
          {message}
        </InlineAlert>
      ) : null}
    </div>
  );
}

/** Região educada para o anúncio "Corrija {n} campo(s) para continuar." (README §9.3). */
export function FormAnnouncer({ message }: { message: string }) {
  return (
    <p role="status" aria-live="polite" className="sr-only">
      {message}
    </p>
  );
}

/** Link secundário com área de toque ≥ `size.touch-target` (auth.md › Layout comum). */
export const AUTH_LINK_CLASSES =
  "inline-flex min-h-touch-target items-center rounded-md font-bold text-fg-link underline";

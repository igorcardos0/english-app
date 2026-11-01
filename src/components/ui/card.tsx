import Link from "next/link";
import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

export type CardVariant = "static" | "interactive" | "highlight";

const BASE =
  "relative rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg) p-(--bt-card-padding) shadow-(--bt-card-shadow)";

const VARIANTS: Record<CardVariant, string> = {
  static: "",
  // O card inteiro é o link do título (pseudo-elemento esticado); hover em surface-raised.
  interactive: "transition-colors duration-(--bt-duration-fast) has-[a:hover]:bg-surface-raised",
  highlight: "border-line-brand bg-brand-subtle",
};

type CardProps = HTMLAttributes<HTMLElement> & {
  variant?: CardVariant;
  /** Elemento raiz (padrão `section`; use `article`, `li` ou `div` conforme o contexto). */
  as?: "section" | "article" | "div" | "li";
  children: ReactNode;
};

/** Bloco de conteúdo (componentes.md › Card). Título com `CardTitle` (h2 em `typography.h3`). */
export function Card({
  variant = "static",
  as: Tag = "section",
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <Tag className={cn(BASE, VARIANTS[variant], className)} {...rest}>
      {children}
    </Tag>
  );
}

type CardTitleProps = {
  children: ReactNode;
  /** Nível do heading (padrão 2 — cards usam h2; itens internos h3). */
  level?: 2 | 3;
  /** No card `interactive`, o título é o único link e cobre o card inteiro. */
  href?: string;
  id?: string;
  className?: string;
};

export function CardTitle({ children, level = 2, href, id, className }: CardTitleProps) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <Heading id={id} className={cn("type-h3 text-fg", className)}>
      {href ? (
        <Link
          href={href}
          className="text-fg no-underline after:absolute after:inset-0 after:rounded-(--bt-card-radius) after:content-['']"
        >
          {children}
        </Link>
      ) : (
        children
      )}
    </Heading>
  );
}

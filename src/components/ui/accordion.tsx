import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

import { Icon } from "./icon";

/**
 * Accordion sem JS (componentes.md › Accordion): `<details>/<summary>` nativos — Enter/Espaço abrem,
 * vários itens podem ficar abertos, o leitor de tela anuncia expandido/recolhido.
 */
export function Accordion({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex flex-col gap-2", className)}>{children}</div>;
}

type AccordionItemProps = {
  title: ReactNode;
  children: ReactNode;
  /** Nível do heading dentro do summary (padrão h3: o FAQ fica sob um h2). */
  headingLevel?: 3 | 4;
  defaultOpen?: boolean;
};

export function AccordionItem({
  title,
  children,
  headingLevel = 3,
  defaultOpen = false,
}: AccordionItemProps) {
  const Heading = headingLevel === 3 ? "h3" : "h4";
  return (
    <details
      open={defaultOpen}
      className="group rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg) shadow-(--bt-card-shadow)"
    >
      <summary className="flex min-h-touch-target-comfortable cursor-pointer list-none items-center gap-3 rounded-(--bt-card-radius) px-4 py-3 [&::-webkit-details-marker]:hidden">
        <Heading className="flex-1 type-title text-fg">{title}</Heading>
        <span className="shrink-0 text-fg-muted transition-transform duration-(--bt-duration-fast) ease-standard group-open:rotate-180">
          <Icon name="chevron-down" />
        </span>
      </summary>
      <div className="px-4 pb-4 type-body text-fg-muted">{children}</div>
    </details>
  );
}

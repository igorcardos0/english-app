import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

import { Icon } from "./icon";

type ListItemBaseProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Valor à direita (ex.: "10 min", Avatar pequeno, Badge). */
  value?: ReactNode;
  /** Ícone/Avatar à esquerda (decorativo). */
  leading?: ReactNode;
  /** Mostra o chevron (padrão: sim para link/botão). */
  chevron?: boolean;
  /** `danger` = texto `color.fg.danger` (Excluir conta). */
  tone?: "default" | "danger";
  className?: string;
};

const ROW =
  "flex w-full min-h-touch-target-comfortable items-center gap-3 px-4 py-3 text-left text-fg no-underline";
const INTERACTIVE =
  "transition-colors duration-(--bt-duration-fast) hover:bg-surface-raised active:bg-surface-sunken";

function Inner({ title, subtitle, value, leading, chevron, tone = "default" }: ListItemBaseProps) {
  return (
    <>
      {leading ? <span className="flex shrink-0 items-center text-fg-muted">{leading}</span> : null}
      <span className="flex min-w-0 flex-1 flex-col">
        <span
          className={cn("type-body font-bold", tone === "danger" ? "text-fg-danger" : "text-fg")}
        >
          {title}
        </span>
        {subtitle ? <span className="type-body-sm text-fg-muted">{subtitle}</span> : null}
      </span>
      {value !== undefined && value !== null ? (
        <span className="flex shrink-0 items-center gap-2 type-body-sm text-fg-muted">{value}</span>
      ) : null}
      {chevron ? (
        <span className="shrink-0 text-fg-muted">
          <Icon name="chevron-right" />
        </span>
      ) : null}
    </>
  );
}

/** Linha estática (só leitura, ex.: E-mail). */
export function ListItem(props: ListItemBaseProps) {
  return (
    <div className={cn(ROW, props.className)}>
      <Inner {...props} chevron={props.chevron ?? false} />
    </div>
  );
}

/** Linha que navega: a linha inteira é um único link (componentes.md › ListItem). */
export function ListItemLink({ href, ...props }: ListItemBaseProps & { href: string }) {
  return (
    <Link href={href} className={cn(ROW, INTERACTIVE, props.className)}>
      <Inner {...props} chevron={props.chevron ?? true} />
    </Link>
  );
}

/** Linha que executa uma ação (abre Dialog, alterna valor): a linha inteira é um único botão. */
export function ListItemButton({
  title,
  subtitle,
  value,
  leading,
  chevron,
  tone,
  className,
  type = "button",
  ...buttonProps
}: ListItemBaseProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "title" | "value" | "className">) {
  return (
    <button
      type={type}
      className={cn(ROW, INTERACTIVE, "cursor-pointer", className)}
      {...buttonProps}
    >
      <Inner
        title={title}
        subtitle={subtitle}
        value={value}
        leading={leading}
        chevron={chevron ?? true}
        tone={tone}
      />
    </button>
  );
}

/** Lista de ListItems com divisores `color.border.default`, dentro de um cartão. */
export function ListGroup({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <ul
      className={cn(
        "divide-y divide-default overflow-hidden rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg) shadow-(--bt-card-shadow)",
        className,
      )}
    >
      {children}
    </ul>
  );
}

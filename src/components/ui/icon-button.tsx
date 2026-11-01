import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

import { Icon, type GlyphName } from "./icon";

export type IconButtonVariant = "ghost" | "secondary" | "danger";

const BASE =
  "relative inline-flex size-touch-target shrink-0 items-center justify-center rounded-(--bt-button-radius) " +
  "transition-[background-color,translate] duration-(--bt-duration-instant) ease-standard active:translate-x-0.5 active:translate-y-0.5 " +
  "disabled:cursor-not-allowed disabled:text-fg-disabled aria-disabled:cursor-not-allowed aria-disabled:text-fg-disabled";

const VARIANTS: Record<IconButtonVariant, string> = {
  ghost: "text-fg hover:bg-(--bt-button-ghost-bg-hover) active:bg-(--bt-button-ghost-bg-pressed)",
  secondary:
    "border-pixel border-(--bt-button-secondary-border) bg-(--bt-button-secondary-bg) text-(--bt-button-secondary-fg) shadow-(--bt-button-secondary-shadow) hover:bg-(--bt-button-secondary-bg-hover) active:shadow-none",
  danger: "text-fg-danger hover:bg-danger-subtle active:bg-(--bt-button-danger-bg-pressed)",
};

type CommonProps = {
  /** Rótulo acessível obrigatório (o glifo é decorativo). Inclua o contador: "Chat, 3 mensagens não lidas". */
  label: string;
  /** Glifo de UI; ou passe `children` com um ícone ilustrado. */
  glyph?: GlyphName;
  children?: ReactNode;
  variant?: IconButtonVariant;
  /** Contador opcional (Badge `new` no canto); "9+" acima de 9. Fica só visual: o número vai no `label`. */
  badgeCount?: number;
  className?: string;
};

function Content({
  glyph,
  children,
  badgeCount,
}: Pick<CommonProps, "glyph" | "children" | "badgeCount">) {
  return (
    <>
      {glyph ? <Icon name={glyph} /> : children}
      {badgeCount && badgeCount > 0 ? (
        <span
          aria-hidden="true"
          className="absolute top-0.5 right-0.5 inline-flex min-w-5 items-center justify-center rounded-pill bg-(--bt-badge-new-bg) px-1 type-caption text-(--bt-badge-new-fg)"
        >
          {badgeCount > 9 ? "9+" : badgeCount}
        </span>
      ) : null}
    </>
  );
}

export type IconButtonProps = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className" | "aria-label">;

/** Ação compacta com glifo (componentes.md › IconButton): alvo `size.touch-target` (44×44). */
export function IconButton({
  label,
  glyph,
  children,
  variant = "ghost",
  badgeCount,
  className,
  type = "button",
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cn(BASE, VARIANTS[variant], className)}
      {...rest}
    >
      <Content glyph={glyph} badgeCount={badgeCount}>
        {children}
      </Content>
    </button>
  );
}

/** IconButton que navega (`<a>`). */
export function IconLink({
  href,
  label,
  glyph,
  children,
  variant = "ghost",
  badgeCount,
  className,
}: CommonProps & { href: string }) {
  return (
    <Link href={href} aria-label={label} className={cn(BASE, VARIANTS[variant], className)}>
      <Content glyph={glyph} badgeCount={badgeCount}>
        {children}
      </Content>
    </Link>
  );
}

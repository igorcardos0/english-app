import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

import { Icon, type GlyphName } from "./icon";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "md" | "sm";

type ButtonStyleOptions = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Largura total (padrão do CTA no mobile). */
  fullWidth?: boolean;
  className?: string;
};

const BASE =
  "relative inline-flex items-center justify-center gap-2 rounded-(--bt-button-radius) border-pixel px-5 type-button text-center no-underline select-none " +
  "transition-[background-color,box-shadow,translate] duration-(--bt-duration-instant) ease-standard " +
  "active:translate-x-0.5 active:translate-y-0.5 active:shadow-none " +
  "disabled:cursor-not-allowed disabled:border-transparent disabled:bg-disabled disabled:text-fg-disabled disabled:shadow-none disabled:translate-none " +
  "aria-disabled:cursor-not-allowed aria-disabled:border-transparent aria-disabled:bg-disabled aria-disabled:text-fg-disabled aria-disabled:shadow-none aria-disabled:translate-none " +
  "aria-busy:pointer-events-none aria-busy:cursor-progress";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "border-(--bt-button-primary-border) bg-(--bt-button-primary-bg) text-(--bt-button-primary-fg) shadow-(--bt-button-primary-shadow) hover:bg-(--bt-button-primary-bg-hover) active:bg-(--bt-button-primary-bg-pressed)",
  secondary:
    "border-(--bt-button-secondary-border) bg-(--bt-button-secondary-bg) text-(--bt-button-secondary-fg) shadow-(--bt-button-secondary-shadow) hover:bg-(--bt-button-secondary-bg-hover) active:bg-(--bt-button-secondary-bg-pressed)",
  ghost:
    "border-(--bt-button-ghost-border) bg-(--bt-button-ghost-bg) text-(--bt-button-ghost-fg) shadow-(--bt-button-ghost-shadow) hover:bg-(--bt-button-ghost-bg-hover) active:bg-(--bt-button-ghost-bg-pressed)",
  danger:
    "border-(--bt-button-danger-border) bg-(--bt-button-danger-bg) text-(--bt-button-danger-fg) shadow-(--bt-button-danger-shadow) hover:bg-(--bt-button-danger-bg-hover) active:bg-(--bt-button-danger-bg-pressed)",
};

const SIZES: Record<ButtonSize, string> = {
  md: "min-h-(--bt-button-height)",
  // `sm` só em tabelas/admin; a área de toque continua >= size.touch-target.
  sm: "min-h-(--bt-button-height-sm) min-w-touch-target",
};

/** Classes do Button (para estilizar outro elemento como botão, ex.: `<Link>`). */
export function buttonClasses({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
}: ButtonStyleOptions = {}) {
  return cn(BASE, VARIANTS[variant], SIZES[size], fullWidth && "w-full", className);
}

type ContentProps = {
  iconStart?: GlyphName;
  iconEnd?: GlyphName;
  loading?: boolean;
  children: ReactNode;
};

function ButtonContent({ iconStart, iconEnd, loading, children }: ContentProps) {
  return (
    <>
      {loading ? (
        <span aria-hidden="true" className="pixel-loader size-2 shrink-0 bg-current" />
      ) : iconStart ? (
        <Icon name={iconStart} />
      ) : null}
      <span>{children}</span>
      {iconEnd ? <Icon name={iconEnd} /> : null}
    </>
  );
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  ButtonStyleOptions &
  Omit<ContentProps, "children"> & { children: ReactNode };

/**
 * Botão de ação (componentes.md › Button). `loading` mantém o rótulo, mostra o indicador pixel,
 * marca `aria-busy="true"` e ignora cliques (sem `onClick` e sem ponteiro; quem envia formulário
 * também checa o próprio estado pendente). Destrutivo: `variant="danger"` + ConfirmDialog.
 */
export function Button({
  variant,
  size,
  fullWidth,
  className,
  iconStart,
  iconEnd,
  loading = false,
  type = "button",
  onClick,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, fullWidth, className })}
      aria-busy={loading || undefined}
      onClick={loading ? undefined : onClick}
      {...rest}
    >
      <ButtonContent iconStart={iconStart} iconEnd={iconEnd} loading={loading}>
        {children}
      </ButtonContent>
    </button>
  );
}

export type ButtonLinkProps = Omit<ComponentProps<typeof Link>, "className" | "children"> &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className" | "children"> &
  ButtonStyleOptions &
  Omit<ContentProps, "loading" | "children"> & { children: ReactNode };

/** Link interno com aparência de botão (navegação usa `<a>`, não `<button>`). */
export function ButtonLink({
  variant,
  size,
  fullWidth,
  className,
  iconStart,
  iconEnd,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link className={buttonClasses({ variant, size, fullWidth, className })} {...rest}>
      <ButtonContent iconStart={iconStart} iconEnd={iconEnd}>
        {children}
      </ButtonContent>
    </Link>
  );
}

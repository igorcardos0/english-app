import type { CSSProperties } from "react";

import { cn } from "@/lib/utils/cn";

/** Glifos de UI disponíveis em `public/brand/icons/ui/` (allow-list estática). */
export const GLYPHS = [
  "add-to-home",
  "arrow-left",
  "arrow-right",
  "block",
  "book",
  "check",
  "chevron-down",
  "chevron-left",
  "chevron-right",
  "clipboard-list",
  "close",
  "copy",
  "download",
  "edit",
  "eye",
  "eye-off",
  "flag",
  "hash",
  "info",
  "lightbulb",
  "lock",
  "mail",
  "message",
  "more-vertical",
  "plus",
  "refresh",
  "search",
  "send",
  "share-ios",
  "shield",
  "shuffle",
  "skip",
  "sliders",
  "timer",
  "trash",
  "undo",
  "user",
  "users",
  "warning",
  "wifi-off",
] as const;

export type GlyphName = (typeof GLYPHS)[number];

type IconProps = {
  name: GlyphName;
  /** `sm` = size.icon-sm (24, grade 1×); `lg` = size.icon-glyph-lg (48, 2×). */
  size?: "sm" | "lg";
  className?: string;
};

/**
 * Glifo monocromático em `currentColor` (herda a cor do texto, muda com o tema sozinho).
 * Sempre decorativo (`aria-hidden`): o nome acessível vem do controle que o contém.
 */
export function Icon({ name, size = "sm", className }: IconProps) {
  const style = { "--glyph": `url(/brand/icons/ui/${name}.svg)` } as CSSProperties;
  return (
    <span
      aria-hidden="true"
      className={cn("glyph", size === "lg" ? "size-icon-glyph-lg" : "size-icon-sm", className)}
      style={style}
    />
  );
}

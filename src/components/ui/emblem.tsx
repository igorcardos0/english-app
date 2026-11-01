import Image from "next/image";

import { emblemSrc } from "@/lib/emblems";
import { cn } from "@/lib/utils/cn";

export type EmblemSize = "sm" | "md" | "lg";

/** Grade 32 × k (size.avatar-sm|md|lg = 32/64/96 px), como o Avatar: a arte nunca borra. */
const PIXELS: Record<EmblemSize, number> = { sm: 32, md: 64, lg: 96 };
const BOX: Record<EmblemSize, string> = {
  sm: "size-avatar-sm",
  md: "size-avatar-md",
  lg: "size-avatar-lg",
};

type EmblemProps = {
  /** `classes.emblem_symbol` — passa pela allow-list (SR-FE-16). */
  symbol: unknown;
  /** `classes.emblem_color` — passa pela allow-list (SR-FE-16). */
  color: unknown;
  /** Padrão "md". O 1º do pódio usa "md" (size.art-sm = 64). */
  size?: EmblemSize;
  /** Nome da turma: `alt="Emblema da {name}"`. Omitido = decorativo (`alt=""`). */
  name?: string;
  className?: string;
};

/** Emblema pixel da turma (componentes.md › Emblem). Server Component compatível. */
export function Emblem({ symbol, color, size = "md", name, className }: EmblemProps) {
  const pixels = PIXELS[size];
  return (
    <Image
      src={emblemSrc(symbol, color)}
      width={pixels}
      height={pixels}
      alt={name ? `Emblema da ${name}` : ""}
      unoptimized
      className={cn("pixelated block shrink-0", BOX[size], className)}
    />
  );
}

import Image from "next/image";

import { cn } from "@/lib/utils/cn";

type BrandImageProps = {
  /** Caminho público do asset de marca (constante do código, nunca dado de usuário — SR-FE-16). */
  src: string;
  /** Variante para o tema escuro (`-on-dark`, `logo-mono-white`…). Sem ela, o mesmo arquivo nos dois temas. */
  darkSrc?: string;
  /** Tamanho exibido: múltiplo inteiro da grade do asset (evita CLS e pixel borrado). */
  width: number;
  height: number;
  /** Altura da variante escura quando a proporção do arquivo é outra (ex.: logo-mono-white). */
  darkHeight?: number;
  /** Decorativo por padrão (`alt=""`). */
  alt?: string;
  className?: string;
  imageClassName?: string;
};

/**
 * Imagem de marca (SVG pixel de `public/brand/**`). Sem otimizador (SVG), `image-rendering: pixelated`,
 * dimensões explícitas e `loading="lazy"`; com `darkSrc`, a troca de tema é só CSS (`.on-light`/`.on-dark`).
 */
export function BrandImage({
  src,
  darkSrc,
  width,
  height,
  darkHeight,
  alt = "",
  className,
  imageClassName,
}: BrandImageProps) {
  const imageClass = cn("pixelated", imageClassName);
  return (
    <span className={cn("inline-flex shrink-0 items-start", className)}>
      <Image
        src={src}
        width={width}
        height={height}
        alt={alt}
        unoptimized
        className={cn(imageClass, darkSrc ? "on-light" : "block")}
      />
      {darkSrc ? (
        <Image
          src={darkSrc}
          width={width}
          height={darkHeight ?? height}
          alt={alt}
          unoptimized
          className={cn(imageClass, "on-dark")}
        />
      ) : null}
    </span>
  );
}

/** Ícone ilustrado (multicolorido) com variante `-on-dark` (docs/design/icones.md §5). */
export function IllustratedIcon({
  path,
  size,
  alt,
  className,
}: {
  /** Sem extensão, relativo a `/brand/icons/` — ex.: "games/game-memory", "nav/home-active". */
  path: string;
  /** Px exibidos: grade do conjunto × k (nav/ações 32, gamificação 40, jogos/recursos 64). */
  size: number;
  alt?: string;
  className?: string;
}) {
  return (
    <BrandImage
      src={`/brand/icons/${path}.svg`}
      darkSrc={`/brand/icons/${path}-on-dark.svg`}
      width={size}
      height={size}
      alt={alt}
      className={className}
    />
  );
}

export const MASCOT_POSES = {
  back: 32,
  "correct-answer": 41,
  excited: 39,
  front: 32,
  happy: 38,
  "sad-encouraging": 38,
  side: 32,
  sleeping: 37,
  "streak-on-fire": 38,
  surprised: 40,
  thinking: 39,
  "three-quarter": 32,
  trophy: 37,
  "wrong-answer-glitch": 37,
} as const;

export type MascotPose = keyof typeof MASCOT_POSES;
export type ArtSize = "sm" | "md" | "lg";

/** Caixas `size.art-sm|md|lg` (64/128/192 px; valores de referência de src/styles/tokens.css). */
const ART_BOX: Record<ArtSize, number> = { sm: 64, md: 128, lg: 192 };
const ART_BOX_CLASS: Record<ArtSize, string> = {
  sm: "size-art-sm",
  md: "size-art-md",
  lg: "size-art-lg",
};

/**
 * Mascote Bit em escala inteira: k = floor(caixa / grade da pose), centralizado na caixa (componentes.md §10).
 * No tema escuro fica sempre sobre a placa clara `mascot-plate.bg` (transparente no claro). Decorativo.
 */
export function Mascot({
  pose,
  size = "md",
  className,
}: {
  pose: MascotPose;
  size?: ArtSize;
  className?: string;
}) {
  const grid = MASCOT_POSES[pose];
  const pixels = grid * Math.max(1, Math.floor(ART_BOX[size] / grid));
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-md bg-(--bt-mascot-plate-bg)",
        ART_BOX_CLASS[size],
        className,
      )}
    >
      <BrandImage src={`/brand/mascot/svg/bit-${pose}.svg`} width={pixels} height={pixels} />
    </span>
  );
}

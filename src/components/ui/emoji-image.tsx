"use client";

import { useState } from "react";

import { cn } from "@/lib/utils/cn";

export type EmojiSize = "sm" | "md" | "lg" | "xl";

/** Px exibidos (tokens size.icon-sm / icon-lg / icon-xl / art-md). O SVG do Twemoji é vetorial (viewBox 36). */
export const EMOJI_PX: Record<EmojiSize, number> = { sm: 24, md: 40, lg: 64, xl: 128 };

const BOX_CLASS: Record<EmojiSize, string> = {
  sm: "size-icon-sm text-[length:var(--bt-size-icon-sm)]",
  md: "size-icon-lg text-[length:var(--bt-size-icon-lg)]",
  lg: "size-icon-xl text-[length:var(--bt-size-icon-xl)]",
  xl: "size-art-md text-[length:var(--bt-size-art-md)]",
};

/** Nome de arquivo Twemoji: sequência de code points em hexadecimal minúsculo separados por "-". */
export const EMOJI_CODE_PATTERN = /^[0-9a-f]{4,6}(-[0-9a-f]{4,6})*$/;

export function isEmojiCode(code: string | null | undefined): code is string {
  return typeof code === "string" && EMOJI_CODE_PATTERN.test(code);
}

/** Emoji nativo equivalente ao arquivo (fallback quando o SVG não carrega). */
export function emojiFromCode(code: string): string {
  return String.fromCodePoint(...code.split("-").map((part) => Number.parseInt(part, 16)));
}

export type EmojiImageProps = {
  /** Nome do arquivo Twemoji (ex.: "1f34e"); null ou inválido → não renderiza nada. */
  code: string | null;
  /** Nome acessível (ex.: a palavra em inglês). Ignorado com `decorative`. */
  label: string;
  size?: EmojiSize;
  /** Imagem repetida ao lado de texto que já diz o mesmo: `alt=""`. */
  decorative?: boolean;
  className?: string;
};

/**
 * Imagem Twemoji local (`/emoji/<code>.svg`, CC BY 4.0 — public/emoji/LICENSE.txt) com largura/altura fixas
 * (sem CLS). Se o arquivo falhar, troca pelo emoji nativo com o mesmo rótulo (contrato O2-FE-02 §7.5).
 */
export function EmojiImage({
  code,
  label,
  size = "md",
  decorative = false,
  className,
}: EmojiImageProps) {
  const [failedCode, setFailedCode] = useState<string | null>(null);

  if (!isEmojiCode(code)) return null;
  const px = EMOJI_PX[size];
  const box = cn("inline-flex shrink-0 select-none", BOX_CLASS[size], className);

  if (failedCode === code) {
    return (
      <span
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : label}
        aria-hidden={decorative ? true : undefined}
        className={cn(box, "items-center justify-center leading-none")}
      >
        {emojiFromCode(code)}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- SVG estático local: o otimizador não ajuda e exigiria loader
    <img
      src={`/emoji/${code}.svg`}
      alt={decorative ? "" : label}
      width={px}
      height={px}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailedCode(code)}
      className={box}
    />
  );
}

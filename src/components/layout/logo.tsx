import Link from "next/link";

import { BrandImage } from "@/components/ui/brand-image";
import { cn } from "@/lib/utils/cn";

/**
 * Logo horizontal (≥ 120 px de largura — brand-guide §2) com a versão para fundo escuro.
 * Exibido a 140 × 41 (proporção 2800 × 828 do arquivo).
 */
export function LogoLink({
  href = "/",
  label = "BitEnglish, página inicial",
  className,
}: {
  href?: string;
  label?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={cn("inline-flex min-h-touch-target items-center rounded-md", className)}
    >
      <BrandImage
        src="/brand/logo/logo-horizontal.svg"
        darkSrc="/brand/logo/logo-horizontal-on-dark.svg"
        width={140}
        height={41}
        imageClassName="object-contain"
      />
    </Link>
  );
}

/**
 * Símbolo pequeno do header. Abaixo de 64 px o brand-guide manda usar o arte desenhada para tamanho pequeno
 * (`favicon.svg`, grade 32), em 1×.
 */
export function SymbolLink({
  href = "/inicio",
  label = "BitEnglish, ir para o Início",
  className,
}: {
  href?: string;
  label?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={cn(
        "inline-flex size-touch-target items-center justify-center rounded-md",
        className,
      )}
    >
      <BrandImage src="/brand/logo/favicon.svg" width={32} height={32} />
    </Link>
  );
}

/** Logo monocromático do rodapé (navy no claro, branco no escuro), 120 px de largura (mínimo do brand-guide). */
export function MonoLogo() {
  return (
    <BrandImage
      src="/brand/logo/logo-mono-navy.svg"
      darkSrc="/brand/logo/logo-mono-white.svg"
      width={120}
      height={89}
      darkHeight={91}
    />
  );
}

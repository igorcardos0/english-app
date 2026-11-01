"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils/cn";

export type RevealAnswerProps = {
  answer: ReactNode;
  /** Idioma da resposta (padrão "en": costuma ser o termo em inglês). */
  lang?: "en" | "pt";
  onNext(): void;
  onReport(): void;
  nextLabel?: string;
  className?: string;
};

/**
 * Resposta revelada após erro (contrato O2-FE-02 §7.1; README › "Mostrando a resposta após erro"):
 * "Resposta certa: {answer}" + "Próxima" (recebe o foco ao aparecer; Enter avança) + "Reportar erro" (glifo flag).
 */
export function RevealAnswer({
  answer,
  lang = "en",
  onNext,
  onReport,
  nextLabel = "Próxima",
  className,
}: RevealAnswerProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    rootRef.current?.querySelector<HTMLButtonElement>("[data-reveal-next]")?.focus();
  }, []);

  return (
    <div
      ref={rootRef}
      className={cn(
        "flex w-full flex-col gap-3 rounded-md border-pixel border-strong bg-surface p-4 text-fg",
        className,
      )}
    >
      <p className="type-body">
        Resposta certa:{" "}
        <strong lang={lang === "en" ? "en" : "pt-BR"} className="type-title">
          {answer}
        </strong>
      </p>
      <div className="flex flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onReport}
          className="inline-flex min-h-touch-target items-center gap-2 self-start rounded-sm px-2 type-body-sm text-fg-link underline"
        >
          <Icon name="flag" />
          Reportar erro
        </button>
        <Button data-reveal-next="" onClick={onNext} iconEnd="arrow-right">
          {nextLabel}
        </Button>
      </div>
    </div>
  );
}

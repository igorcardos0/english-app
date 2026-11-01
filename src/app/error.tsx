"use client";

import { useEffect } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/empty-state";

/**
 * Erro inesperado (README §5): ErrorState de página inteira, nunca a stack nem a mensagem crua (SR-FE-27).
 * O servidor já registrou o erro; aqui só o `digest` (identificador) vai para o console.
 */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    const digest = error instanceof Error && "digest" in error ? String(error.digest) : undefined;
    console.error("Erro inesperado na página", digest ? { digest } : undefined);
  }, [error]);

  return (
    <main
      id="conteudo"
      tabIndex={-1}
      className="mx-auto flex min-h-dvh w-full max-w-app flex-1 flex-col justify-center px-gutter py-section"
    >
      <ErrorState
        headingLevel={1}
        title="Algo deu errado do nosso lado."
        description="Tente de novo em instantes. Se continuar, volte para o Início."
        action={
          <>
            <Button variant="primary" iconStart="refresh" onClick={() => retry()}>
              Tentar de novo
            </Button>
            <ButtonLink href="/inicio" variant="ghost">
              Ir para o Início
            </ButtonLink>
          </>
        }
      />
    </main>
  );
}

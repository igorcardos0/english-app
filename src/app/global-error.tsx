"use client";

import "./globals.css";

/**
 * Erro no root layout: substitui o documento inteiro (precisa de <html>/<body> e do CSS próprio).
 * Sem stack nem mensagem crua (SR-FE-27). Segue o tema do sistema (o atributo de tema não chega aqui).
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="pt-BR">
      <body>
        <title>Algo deu errado · BitEnglish</title>
        <main className="mx-auto flex min-h-dvh w-full max-w-app flex-col items-center justify-center gap-6 px-gutter py-section text-center">
          <h1 className="type-h1 text-fg">Algo deu errado do nosso lado.</h1>
          <p className="type-body text-fg-muted">Tente de novo em instantes.</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => retry()}
              className="min-h-(--bt-button-height) rounded-(--bt-button-radius) border-pixel border-(--bt-button-primary-border) bg-(--bt-button-primary-bg) px-5 type-button text-(--bt-button-primary-fg) shadow-(--bt-button-primary-shadow)"
            >
              Tentar de novo
            </button>
            {/* Recarga completa de propósito: o app pode estar num estado quebrado. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              className="inline-flex min-h-(--bt-button-height) items-center justify-center px-5 type-button text-fg-link underline"
            >
              Ir para a página inicial
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}

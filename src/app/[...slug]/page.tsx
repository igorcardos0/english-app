import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

// Mesmo título do not-found.tsx: sem isso, depois da hidratação o título volta para o padrão do root layout.
export const metadata: Metadata = {
  title: "Página não encontrada",
  robots: { index: false, follow: false },
};

/**
 * Qualquer URL que nenhuma outra rota atende. Renderizada por requisição para que o 404 receba a CSP com nonce do
 * `src/proxy.ts` (o `/_not-found` pré-renderizado sairia com `<script>` sem nonce, bloqueados pela CSP, e a página
 * não hidrataria). O conteúdo é o `src/app/not-found.tsx`, que continua estático para não tirar as páginas públicas do CDN.
 */
export default async function UnmatchedRoute(): Promise<never> {
  await connection();
  notFound();
}

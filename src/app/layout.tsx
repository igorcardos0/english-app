import type { Metadata, Viewport } from "next";
import { Nunito, Pixelify_Sans } from "next/font/google";
import type { ReactNode } from "react";

import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";
import { THEME_INIT_SCRIPT } from "@/lib/theme/init-script";

import { DEFAULT_OPEN_GRAPH, isIndexable, SITE_NAME, siteUrl } from "./(marketing)/seo";

import "./globals.css";

// `subsets` do next/font define só o que é PRÉ-CARREGADO: o CSS gerado mantém os @font-face de todos os subsets
// (latin-ext etc., com unicode-range) e o navegador baixa latin-ext só se a página usar um desses caracteres
// (ex.: nome de exibição com "ł"). PT-BR inteiro está no subset latin, então só ele entra no preload.
const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
  display: "swap",
});
const pixelify = Pixelify_Sans({
  subsets: ["latin"],
  variable: "--font-pixelify-sans",
  display: "swap",
});

export const metadata: Metadata = {
  // Base das URLs absolutas (canonical, Open Graph) a partir da env, sem ler a requisição (SR-FE-51).
  metadataBase: new URL(siteUrl()),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description:
    "Aprenda vocabulário de inglês jogando 5 minutos por dia. 12 mini-jogos, sequência, ranking e turmas. Grátis.",
  applicationName: SITE_NAME,
  openGraph: DEFAULT_OPEN_GRAPH,
  twitter: { card: "summary" },
  icons: {
    icon: [
      { url: "/brand/pwa/favicon.ico", sizes: "any" },
      { url: "/brand/logo/favicon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/brand/pwa/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "default" },
  formatDetection: { telephone: false, email: false, address: false },
  // Preview (staging) nunca é indexado; o robots.txt também bloqueia tudo lá.
  ...(isIndexable() ? {} : { robots: { index: false, follow: false } }),
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // Literais = color.bg.canvas claro (Cloud White) e escuro (Night Navy) de tokens.css: a meta theme-color
  // não aceita var() de CSS (única exceção permitida a cor literal no código).
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F4FF" },
    { media: "(prefers-color-scheme: dark)", color: "#14122B" },
  ],
};

/**
 * Root layout: estático — não lê cabeçalhos nem cookies da requisição (SR-FE-51), para `/`, `/termos` e `/privacidade` seguirem SSG.
 * `ServiceWorkerRegister` registra `/sw.js` (PWA) depois do `load`, só em produção.
 * `suppressHydrationWarning` no <html>: o script de tema muda `data-theme`/`data-motion` antes da hidratação.
 */
export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="pt-BR"
      className={`${nunito.variable} ${pixelify.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/*
          ÚNICA exceção a HTML bruto no app: string CONSTANTE (src/lib/theme/init-script.ts),
          sem dado de usuário, liberada na CSP pelo hash THEME_INIT_SCRIPT_HASH.
        */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}

import { createElement, type ReactNode } from "react";

import { DynamicSubRouteTitle } from "@/components/study/sub-route-title";
import { gameBySlug } from "@/lib/games";

/**
 * Mapa da navegação do app autenticado (navegacao.md §2 e §4). Fonte única para BottomNav, trilho lateral e AppHeader.
 * Para uma sub-rota nova ganhar o header "voltar + título", acrescente-a em `SUB_ROUTES` (caminho fixo) ou em
 * `SUB_ROUTE_PATTERNS` (caminho com parâmetro). O título vira o `h1` da tela; a página não repete o `h1`.
 *
 * Título dinâmico (dado do servidor, ex.: "Nível 2 · Etapa 5"): o padrão usa `dynamicTitle("fallback")` e a página
 * renderiza `<SubRouteTitle title="…" />` (`@/components/study/sub-route-title`). O header mostra o fallback até o
 * título ser registrado (1º carregamento) e já o título certo nas navegações dentro do app.
 */
export type NavIcon = "home" | "study" | "games" | "ranking" | "profile";

export type NavItem = { href: string; label: string; icon: NavIcon };

export const MAIN_NAV: readonly NavItem[] = Object.freeze([
  { href: "/inicio", label: "Início", icon: "home" },
  { href: "/estudar", label: "Estudar", icon: "study" },
  { href: "/jogos", label: "Jogos", icon: "games" },
  { href: "/ranking", label: "Ranking", icon: "ranking" },
  { href: "/perfil", label: "Perfil", icon: "profile" },
]);

export const CHAT_HREF = "/chat";

export type SubRoute = { title: ReactNode; backHref: string };

/** Título preenchido pela página com `<SubRouteTitle title="…" />`; até lá mostra `fallback`. */
export function dynamicTitle(fallback: string): ReactNode {
  return createElement(DynamicSubRouteTitle, { fallback });
}

export const SUB_ROUTES: Readonly<Record<string, SubRoute>> = Object.freeze({
  "/chat": { title: "Chat", backHref: "/inicio" },
  "/perfil/configuracoes": { title: "Configurações", backHref: "/perfil" },
  // Criadas na rodada 2 (frontend-cro-analytics); registradas aqui para o header já sair certo.
  "/perfil/configuracoes/excluir-conta": {
    title: "Excluir conta",
    backHref: "/perfil/configuracoes",
  },
  "/perfil/configuracoes/seguranca": { title: "Segurança", backHref: "/perfil/configuracoes" },
  // Onda 2 (contrato O2-FE-02 §9): telas de .1 (revisão) e .3 (conquistas).
  "/revisao": { title: "Revisão", backHref: "/estudar" },
  "/perfil/conquistas": { title: "Conquistas", backHref: "/perfil" },
  // Onda 3 (contrato O3-FE-03 §2.8): telas de .2 (turma, tutor) e .1 (bloqueados).
  "/turma": { title: "Minha turma", backHref: "/ranking" },
  "/turma/entrar": { title: "Entrar numa turma", backHref: "/ranking" },
  "/tutor": { title: "Tutor de IA", backHref: "/estudar" },
  "/perfil/configuracoes/bloqueados": {
    title: "Pessoas bloqueadas",
    backHref: "/perfil/configuracoes",
  },
});

/** Sub-rotas com parâmetro (ordem importa: o 1º padrão que casa vence). */
export const SUB_ROUTE_PATTERNS: readonly {
  pattern: RegExp;
  resolve(match: RegExpExecArray): SubRoute;
}[] = Object.freeze([
  // /estudar/etapa/[etapaId] (.1): "Nível N · Etapa M" vem do servidor.
  {
    pattern: /^\/estudar\/etapa\/[^/]+$/,
    resolve: () => ({ title: dynamicTitle("Etapa"), backHref: "/estudar" }),
  },
  // /jogos/[slug] (.2): nome do jogo pelo mapa slug × código.
  {
    pattern: /^\/jogos\/([^/]+)$/,
    resolve: (m: RegExpExecArray) => ({
      title: gameBySlug(m[1] ?? "")?.name ?? "Jogo",
      backHref: "/jogos",
    }),
  },
  // /u/[perfilId] (.1, Onda 3): o nome da pessoa vem do servidor.
  {
    pattern: /^\/u\/[^/]+$/,
    resolve: () => ({ title: dynamicTitle("Perfil"), backHref: "/ranking" }),
  },
]);

function normalize(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

/**
 * Rotas que pertencem a outra aba (a Revisão é sub-rota de Estudar — estudar.md › Revisão; a turma é do Ranking e o
 * Tutor de IA é de Estudar — contrato O3-FE-03 §2.8).
 */
const TAB_ALIASES: readonly { prefix: string; tab: string }[] = [
  { prefix: "/revisao", tab: "/estudar" },
  { prefix: "/turma", tab: "/ranking" },
  { prefix: "/tutor", tab: "/estudar" },
];

/** Item ativo: a aba acende também nas sub-rotas (`/perfil/configuracoes` → Perfil). Chat não acende nenhum. */
export function isNavItemActive(pathname: string, href: string): boolean {
  const path = normalize(pathname);
  if (path === href || path.startsWith(`${href}/`)) return true;
  return TAB_ALIASES.some(
    (a) => a.tab === href && (path === a.prefix || path.startsWith(`${a.prefix}/`)),
  );
}

export function getSubRoute(pathname: string): SubRoute | null {
  const path = normalize(pathname);
  const exact = SUB_ROUTES[path];
  if (exact) return exact;
  for (const { pattern, resolve } of SUB_ROUTE_PATTERNS) {
    const match = pattern.exec(path);
    if (match) return resolve(match);
  }
  return null;
}

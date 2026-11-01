/**
 * Mapa da navegação do app autenticado (navegacao.md §2 e §4). Fonte única para BottomNav, trilho lateral e AppHeader.
 * Para uma sub-rota nova ganhar o header "voltar + título", acrescente-a em `SUB_ROUTES`
 * (o título vira o `h1` da tela; a página não repete o `h1`).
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

export type SubRoute = { title: string; backHref: string };

export const SUB_ROUTES: Readonly<Record<string, SubRoute>> = Object.freeze({
  "/chat": { title: "Chat", backHref: "/inicio" },
  "/perfil/configuracoes": { title: "Configurações", backHref: "/perfil" },
  // Criadas na rodada 2 (frontend-cro-analytics); registradas aqui para o header já sair certo.
  "/perfil/configuracoes/excluir-conta": {
    title: "Excluir conta",
    backHref: "/perfil/configuracoes",
  },
  "/perfil/configuracoes/seguranca": { title: "Segurança", backHref: "/perfil/configuracoes" },
});

function normalize(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

/** Item ativo: a aba acende também nas sub-rotas (`/perfil/configuracoes` → Perfil). Chat não acende nenhum. */
export function isNavItemActive(pathname: string, href: string): boolean {
  const path = normalize(pathname);
  return path === href || path.startsWith(`${href}/`);
}

export function getSubRoute(pathname: string): SubRoute | null {
  return SUB_ROUTES[normalize(pathname)] ?? null;
}

import type { GlyphName } from "@/components/ui/icon";

export type AdminSection = { href: string; label: string; glyph: GlyphName };

/** As 6 seções do admin (admin/README.md), com os glifos da spec. */
export const ADMIN_SECTIONS: readonly AdminSection[] = Object.freeze([
  { href: "/admin/pessoas", label: "Pessoas", glyph: "user" },
  { href: "/admin/turmas", label: "Turmas", glyph: "users" },
  { href: "/admin/conteudo", label: "Conteúdo", glyph: "book" },
  { href: "/admin/moderacao", label: "Moderação", glyph: "flag" },
  { href: "/admin/configuracoes", label: "Configurações", glyph: "sliders" },
  { href: "/admin/auditoria", label: "Auditoria", glyph: "clipboard-list" },
]);

export const BACK_TO_APP_HREF = "/perfil/configuracoes";

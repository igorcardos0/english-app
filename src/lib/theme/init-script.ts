/**
 * Script inline que aplica tema e movimento ANTES da primeira pintura (sem "piscar").
 *
 * - É uma string CONSTANTE: não recebe dado de usuário, de URL nem de cookie.
 * - Lê só `localStorage` (`bt-theme` = light|dark|system, `bt-motion` = reduce|system), com try/catch.
 * - Sem atributo no `<html>` = segue o sistema (`prefers-color-scheme` / `prefers-reduced-motion`; os tokens já tratam).
 * - É a ÚNICA exceção permitida a HTML bruto injetado pelo React no app (root layout). A CSP das páginas
 *   dinâmicas libera este script pelo hash abaixo (`script-src ... 'sha256-…'`), sem nonce no root layout (SR-FE-51).
 *
 * Se mudar UMA letra do script, atualize `THEME_INIT_SCRIPT_HASH` (o teste `init-script.test.ts` recalcula e falha).
 * Módulo puro: importável pelo proxy/next.config (sem `server-only`, sem APIs de Node).
 */
export const THEME_INIT_SCRIPT =
  '(function(){var d=document.documentElement;try{var t=localStorage.getItem("bt-theme");if(t==="light"||t==="dark")d.setAttribute("data-theme",t);if(localStorage.getItem("bt-motion")==="reduce")d.setAttribute("data-motion","reduce")}catch(e){}})()';

/** Fonte de hash CSP (com aspas simples, pronta para `script-src`) do conteúdo exato de `THEME_INIT_SCRIPT`. */
export const THEME_INIT_SCRIPT_HASH = "'sha256-Jq6MLeBHknJddwaAlUdGrQKM3YMmFYXSozgnST3OLnE='";

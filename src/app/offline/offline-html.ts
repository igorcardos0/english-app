/**
 * HTML da página offline (docs/design/ux/pwa.md › Página offline). AUTOCONTIDA: HTML + CSS inline com os VALORES
 * dos tokens (lidos de src/styles/tokens.css no build), 1 SVG inline do Bit (`bit-sleeping`) e um script inline
 * mínimo. Sem JS de framework, sem CSS/fonte/imagem externos: funciona servida do cache do service worker.
 * Passa pela CSP estática (`script-src 'self' 'unsafe-inline'`). Módulo puro (sem fs): a rota lê os arquivos.
 */

type Declarations = Map<string, string>;

/** Variáveis que mudam entre claro e escuro (resolvidas nos dois temas). */
const THEMED_TOKENS = {
  bg: "--bt-color-bg-canvas",
  fg: "--bt-color-fg-default",
  muted: "--bt-color-fg-muted",
  "btn-bg": "--bt-button-primary-bg",
  "btn-bg-hover": "--bt-button-primary-bg-hover",
  "btn-bg-pressed": "--bt-button-primary-bg-pressed",
  "btn-fg": "--bt-button-primary-fg",
  "btn-border": "--bt-button-primary-border",
  "btn-shadow": "--bt-button-primary-shadow",
  "btn-disabled-bg": "--bt-color-bg-disabled",
  "btn-disabled-fg": "--bt-color-fg-disabled",
  plate: "--bt-mascot-plate-bg",
  focus: "--bt-focus-ring-color",
} as const;

/** Variáveis iguais nos dois temas. */
const SHARED_TOKENS = {
  "font-display": "--bt-font-family-display",
  "font-body": "--bt-font-family-body",
  "logo-size": "--bt-typography-h2-font-size",
  "h1-size": "--bt-typography-h1-font-size",
  "h1-weight": "--bt-typography-h1-font-weight",
  "h1-line": "--bt-typography-h1-line-height",
  "body-size": "--bt-typography-body-font-size",
  "body-line": "--bt-typography-body-line-height",
  "btn-size": "--bt-typography-button-font-size",
  "btn-weight": "--bt-typography-button-font-weight",
  "btn-line": "--bt-typography-button-line-height",
  "btn-height": "--bt-button-height",
  "btn-radius": "--bt-button-radius",
  "border-pixel": "--bt-border-width-pixel",
  "focus-width": "--bt-focus-ring-width",
  "focus-offset": "--bt-focus-ring-offset",
  "plate-radius": "--bt-radius-md",
  dialog: "--bt-size-dialog",
  art: "--bt-size-art-lg",
  gutter: "--bt-space-gutter",
  "stack-md": "--bt-space-stack-md",
  "stack-lg": "--bt-space-stack-lg",
  section: "--bt-space-section",
} as const;

/** Grade nativa do `bit-sleeping.svg` (37×37) e caixa `size.art-lg` (192 px) → escala inteira 5× = 185 px. */
const MASCOT_GRID = 37;
const ART_LG_PX = 192;
export const MASCOT_PX = MASCOT_GRID * Math.floor(ART_LG_PX / MASCOT_GRID);

/** Microcopy exata da spec (pwa.md › Microcopy). */
export const OFFLINE_COPY = {
  title: "Sem internet · BitEnglish",
  heading: "Sem internet por aqui",
  text: "O BitEnglish precisa de conexão para carregar suas etapas e salvar seu progresso.",
  button: "Tentar de novo",
  trying: "Tentando…",
  stillOffline: "Ainda sem conexão. Confira o Wi-Fi ou os dados móveis.",
  online: "Conectado! Carregando…",
} as const;

/** Conteúdo do primeiro bloco `<seletor> { … }` (sem chaves aninhadas dentro dele). */
function blockAfter(css: string, selector: string, from = 0): { body: string; end: number } {
  const start = css.indexOf(selector, from);
  if (start === -1) throw new Error(`tokens.css: bloco "${selector}" não encontrado`);
  const open = css.indexOf("{", start);
  const close = css.indexOf("}", open);
  if (open === -1 || close === -1) throw new Error(`tokens.css: bloco "${selector}" malformado`);
  return { body: css.slice(open + 1, close), end: close };
}

function parseDeclarations(body: string): Declarations {
  const result: Declarations = new Map();
  for (const match of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    result.set(match[1]!, match[2]!.trim());
  }
  return result;
}

/** Substitui cada `var(--x[, fallback])` pelo valor literal (recursivo; usa o fallback se a variável não existir). */
export function resolveValue(value: string, vars: Declarations, depth = 0): string {
  if (depth > 20) throw new Error("tokens.css: referência circular em var()");
  const start = value.indexOf("var(");
  if (start === -1) return value;

  let level = 0;
  let end = -1;
  let comma = -1;
  for (let i = start + 3; i < value.length; i += 1) {
    const char = value[i];
    if (char === "(") level += 1;
    else if (char === ")") {
      level -= 1;
      if (level === 0) {
        end = i;
        break;
      }
    } else if (char === "," && level === 1 && comma === -1) comma = i;
  }
  if (end === -1) throw new Error(`tokens.css: var() sem fechamento em "${value}"`);

  const name = value.slice(start + 4, comma === -1 ? end : comma).trim();
  const fallback = comma === -1 ? undefined : value.slice(comma + 1, end).trim();
  const own = vars.get(name);
  let replacement: string;
  if (own !== undefined) replacement = resolveValue(own, vars, depth + 1);
  else if (fallback !== undefined) replacement = resolveValue(fallback, vars, depth + 1);
  else throw new Error(`tokens.css: variável ${name} não definida`);

  return resolveValue(value.slice(0, start) + replacement + value.slice(end + 1), vars, depth + 1);
}

export type OfflineTokens = {
  light: Record<string, string>;
  dark: Record<string, string>;
};

/** Lê de tokens.css os valores literais usados pela página: `:root` (claro) e o bloco escuro do sistema. */
export function extractOfflineTokens(tokensCss: string): OfflineTokens {
  const light = parseDeclarations(blockAfter(tokensCss, ":root {").body);
  const media = tokensCss.indexOf("@media (prefers-color-scheme: dark)");
  if (media === -1) throw new Error("tokens.css: bloco do tema escuro não encontrado");
  const darkOverrides = parseDeclarations(
    blockAfter(tokensCss, ':root:not([data-theme="light"])', media).body,
  );
  const dark: Declarations = new Map([...light, ...darkOverrides]);

  const pick = (vars: Declarations, names: Record<string, string>) =>
    Object.fromEntries(
      Object.entries(names).map(([alias, name]) => {
        const raw = vars.get(name);
        if (raw === undefined) throw new Error(`tokens.css: variável ${name} não definida`);
        return [alias, resolveValue(raw, vars)];
      }),
    );

  return {
    light: { ...pick(light, SHARED_TOKENS), ...pick(light, THEMED_TOKENS) },
    dark: pick(dark, THEMED_TOKENS),
  };
}

/** Prepara o SVG do mascote para inline: escala inteira, decorativo; recusa qualquer coisa executável. */
export function inlineMascotSvg(svg: string): string {
  const trimmed = svg.trim();
  if (
    !trimmed.startsWith("<svg") ||
    /<script|<foreignObject|\son\w+\s*=|javascript:|href\s*=/i.test(trimmed)
  ) {
    throw new Error("bit-sleeping.svg: conteúdo inesperado para SVG inline");
  }
  return trimmed.replace(/^<svg\b([^>]*)>/, (_tag, attrs: string) => {
    const kept = attrs.replace(/\s(width|height)="[^"]*"/g, "");
    return `<svg${kept} width="${MASCOT_PX}" height="${MASCOT_PX}" aria-hidden="true" focusable="false">`;
  });
}

const vars = (values: Record<string, string>) =>
  Object.entries(values)
    .map(([alias, value]) => `--${alias}:${value}`)
    .join(";");

// Script mínimo (pwa.md › Interação): "Tentar de novo" testa a rede (HEAD na própria URL, sem cache) e recarrega a
// rota que falhou; o evento `online` recarrega sozinho. O botão fica "ocupado" por 2 s sem perder o foco.
const SCRIPT = `(function(){var b=document.getElementById("retry"),s=document.getElementById("status"),busy=false;
function reload(){s.textContent=${JSON.stringify(OFFLINE_COPY.online)};location.reload()}
function done(){busy=false;b.removeAttribute("aria-busy");b.removeAttribute("aria-disabled");b.textContent=${JSON.stringify(OFFLINE_COPY.button)}}
b.addEventListener("click",function(){if(busy)return;busy=true;b.setAttribute("aria-busy","true");b.setAttribute("aria-disabled","true");b.textContent=${JSON.stringify(OFFLINE_COPY.trying)};s.textContent="";
var t=Date.now();fetch(location.href,{method:"HEAD",cache:"no-store"}).then(function(r){if(r.ok||r.status<500)reload();else throw 0}).catch(function(){setTimeout(function(){s.textContent=${JSON.stringify(OFFLINE_COPY.stillOffline)};done()},Math.max(0,2000-(Date.now()-t)))})});
window.addEventListener("online",reload);b.focus()})();`;

export function buildOfflineHtml({
  tokensCss,
  mascotSvg,
}: {
  tokensCss: string;
  mascotSvg: string;
}): string {
  const tokens = extractOfflineTokens(tokensCss);
  const css = `:root{color-scheme:light dark;${vars(tokens.light)}}
@media (prefers-color-scheme:dark){:root{${vars(tokens.dark)}}}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{margin:0;min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;background:var(--bg);color:var(--fg);font-family:var(--font-body);font-size:var(--body-size);line-height:var(--body-line);padding:var(--section) var(--gutter)}
main{width:100%;max-width:var(--dialog);display:flex;flex-direction:column;align-items:center;gap:var(--stack-md);text-align:center}
.logo{margin:0;font-family:var(--font-display);font-size:var(--logo-size);font-weight:700;line-height:1.2}
.art{display:flex;align-items:center;justify-content:center;width:var(--art);height:var(--art);border-radius:var(--plate-radius);background:var(--plate);margin:var(--stack-md) 0}
.art svg{image-rendering:pixelated;shape-rendering:crispEdges}
h1{margin:0;font-family:var(--font-display);font-size:var(--h1-size);font-weight:var(--h1-weight);line-height:var(--h1-line)}
p{margin:0}
.muted{color:var(--muted)}
button{margin-top:var(--stack-lg);width:100%;min-height:var(--btn-height);padding:0 1.25rem;border:var(--border-pixel) solid var(--btn-border);border-radius:var(--btn-radius);background:var(--btn-bg);color:var(--btn-fg);box-shadow:var(--btn-shadow);font-family:var(--font-body);font-size:var(--btn-size);font-weight:var(--btn-weight);line-height:var(--btn-line);cursor:pointer}
button:hover{background:var(--btn-bg-hover)}
button:active{background:var(--btn-bg-pressed);box-shadow:none;transform:translate(2px,2px)}
button[aria-disabled=true]{cursor:progress;border-color:transparent;background:var(--btn-disabled-bg);color:var(--btn-disabled-fg);box-shadow:none}
button:focus-visible{outline:var(--focus-width) solid var(--focus);outline-offset:var(--focus-offset)}
#status{min-height:1.5em}
@media (min-width:640px){button{width:auto}}`;

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="${tokens.light.bg}">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="${tokens.dark.bg}">
<title>${OFFLINE_COPY.title}</title>
<style>${css}</style>
</head>
<body>
<main>
<p class="logo">BitEnglish</p>
<div class="art">${inlineMascotSvg(mascotSvg)}</div>
<h1>${OFFLINE_COPY.heading}</h1>
<p class="muted">${OFFLINE_COPY.text}</p>
<button type="button" id="retry">${OFFLINE_COPY.button}</button>
<p id="status" role="status"></p>
</main>
<script>${SCRIPT}</script>
</body>
</html>
`;
}

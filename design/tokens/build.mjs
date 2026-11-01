#!/usr/bin/env node
// BitEnglish — build dos tokens: design/tokens/tokens.json → src/styles/tokens.css
// Node puro, sem dependências (só node:fs, node:path, node:url + módulos locais em ./lib).
//
//   node design/tokens/build.mjs                 gera src/styles/tokens.css
//   node design/tokens/build.mjs --check         não escreve; sai com 1 se o CSS estiver desatualizado (CI)
//   node design/tokens/build.mjs --tokens <arq>  lê outro tokens.json (testes)
//   node design/tokens/build.mjs --out <arq>     escreve em outro caminho (testes)
//
// Saída (ordem estável = ordem do documento):
//   :root                      semantic + component, tema claro (primitives resolvidos, não expostos)
//   [data-theme="light"]       tokens que mudam com o tema (para sub-árvores claras)
//   [data-theme="dark"]        tema escuro
//   @media (prefers-color-scheme: dark) :root:not([data-theme="light"])   tema escuro do sistema
//   @media (prefers-reduced-motion: reduce) :root  +  :root[data-motion="reduce"]   durações → 0ms
//   @theme inline              ponte para o Tailwind CSS v4 (+ camada de compatibilidade shadcn/ui)

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve as resolvePath, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  EXT, MODES, TokenError, loadTokens, resolve, rawValue, hasMode, isAlias, aliasPath,
  colorToCss, cssVarName, fontWeightNumber,
} from './lib/tokens.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolvePath(HERE, '..', '..');

function parseArgs(argv) {
  const a = { check: false, tokens: join(HERE, 'tokens.json'), out: join(REPO, 'src', 'styles', 'tokens.css') };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--check') a.check = true;
    else if (k === '--tokens') a.tokens = resolvePath(argv[++i]);
    else if (k === '--out') a.out = resolvePath(argv[++i]);
    else throw new TokenError(`opção desconhecida: ${k}`);
  }
  return a;
}

// ---------- formatação de valores ----------

const fmtNumber = (n) => String(Math.round(n * 10000) / 10000);
const fmtDim = (d) => `${fmtNumber(d.value)}${d.unit}`;
const fmtDur = (d) => `${fmtNumber(d.value)}${d.unit}`;

function quoteFamily(f) {
  return /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-[a-z-]+|emoji|math|fangsong)$/.test(f) ? f : `"${f}"`;
}

function fmtResolved(type, v) {
  switch (type) {
    case 'color': return colorToCss(v);
    case 'dimension': return fmtDim(v);
    case 'duration': return fmtDur(v);
    case 'number': return fmtNumber(v);
    case 'fontWeight': return String(fontWeightNumber(v));
    case 'fontFamily': return (Array.isArray(v) ? v : [v]).map(quoteFamily).join(', ');
    case 'cubicBezier': return `cubic-bezier(${v.map(fmtNumber).join(', ')})`;
    case 'strokeStyle': return typeof v === 'string' ? v : 'dashed';
    default: throw new TokenError(`formatação não suportada para ${type}`);
  }
}

const cssOverride = (entry) => entry.token.$extensions?.[EXT]?.css;

class Emitter {
  constructor(tokens) {
    this.tokens = tokens;
  }

  /** Valor CSS de um sub-valor que pode ser alias: semantic/component → var(); primitive → resolvido. */
  ref(v, type, mode, ownerPath) {
    if (isAlias(v)) {
      const target = this.tokens.get(aliasPath(v));
      if (!target) throw new TokenError(`${ownerPath}: referência quebrada "${v}"`);
      if (target.layer !== 'primitive') {
        if (target.type === 'typography') throw new TokenError(`${ownerPath}: alias para tipografia composta não suportado em CSS`);
        return `var(${cssVarName(target)})`;
      }
      const o = cssOverride(target);
      if (o) return o;
      return this.format(target, resolve(this.tokens, target.path, mode).value);
    }
    return fmtResolved(type, v);
  }

  format(entry, value) {
    if (entry.type === 'shadow') return this.shadow(entry, value, undefined);
    return fmtResolved(entry.type, value);
  }

  shadow(entry, raw, mode) {
    const list = Array.isArray(raw) ? raw : [raw];
    return list.map((s) => {
      if (isAlias(s)) return this.ref(s, 'shadow', mode, entry.path);
      const parts = [
        this.ref(s.offsetX, 'dimension', mode, entry.path), this.ref(s.offsetY, 'dimension', mode, entry.path),
        this.ref(s.blur, 'dimension', mode, entry.path), this.ref(s.spread, 'dimension', mode, entry.path),
        this.ref(s.color, 'color', mode, entry.path),
      ];
      return (s.inset ? 'inset ' : '') + parts.join(' ');
    }).join(', ');
  }

  /** Declarações [nome, valor] de um token num modo (tipografia expande em várias). */
  decls(entry, mode) {
    resolve(this.tokens, entry.path, mode); // valida o valor no modo
    const name = cssVarName(entry);
    const o = cssOverride(entry);
    if (o) return [[name, o]];
    const raw = rawValue(entry, mode);
    if (entry.type === 'typography') {
      const t = isAlias(raw) ? rawValue(this.tokens.get(aliasPath(raw)), mode) : raw;
      const d = [
        [`${name}-font-family`, this.ref(t.fontFamily, 'fontFamily', mode, entry.path)],
        [`${name}-font-size`, this.ref(t.fontSize, 'dimension', mode, entry.path)],
        [`${name}-font-weight`, this.ref(t.fontWeight, 'fontWeight', mode, entry.path)],
        [`${name}-line-height`, this.ref(t.lineHeight, 'number', mode, entry.path)],
        [`${name}-letter-spacing`, this.ref(t.letterSpacing, 'dimension', mode, entry.path)],
      ];
      d.push([name, `var(${name}-font-weight) var(${name}-font-size)/var(${name}-line-height) var(${name}-font-family)`]);
      return d;
    }
    if (entry.type === 'shadow' && !isAlias(raw)) return [[name, this.shadow(entry, raw, mode)]];
    return [[name, this.ref(raw, entry.type, mode, entry.path)]];
  }
}

// ---------- Tailwind v4 (@theme inline) ----------

function themeBlock(tokens) {
  const has = (p) => tokens.has(p);
  const v = (p) => {
    if (!has(p)) throw new TokenError(`@theme: token ausente ${p}`);
    return `var(${cssVarName(tokens.get(p))})`;
  };
  const sem = [...tokens.values()].filter((e) => e.layer === 'semantic');
  const lines = [];
  const add = (k, val) => lines.push(`  ${k}: ${val};`);
  const section = (title) => lines.push('', `  /* ${title} */`);

  lines.push('  /* Paleta padrão do Tailwind desligada: só cores semânticas da marca. */');
  add('--color-*', 'initial');

  section('Cores — fundo: bg-canvas, bg-surface, bg-brand, bg-success…');
  for (const e of sem.filter((e) => e.name[0] === 'color' && e.name[1] === 'bg')) add(`--color-${e.name[2]}`, v(e.path));
  section('Cores — texto: text-fg, text-fg-muted, text-fg-brand, text-fg-on-brand…');
  for (const e of sem.filter((e) => e.name[0] === 'color' && e.name[1] === 'fg')) add(e.name[2] === 'default' ? '--color-fg' : `--color-fg-${e.name[2]}`, v(e.path));
  section('Cores — borda: border-default, border-strong, border-focus (ring-focus), border-line-brand…');
  const borderName = { default: 'default', strong: 'strong', focus: 'focus' };
  for (const e of sem.filter((e) => e.name[0] === 'color' && e.name[1] === 'border')) add(`--color-${borderName[e.name[2]] ?? `line-${e.name[2]}`}`, v(e.path));
  section('Cores decorativas fixas (só ilustração): bg-decor-violet…');
  for (const e of sem.filter((e) => e.name[0] === 'color' && e.name[1] === 'decor')) add(`--color-decor-${e.name[2]}`, v(e.path));

  section('Fontes: font-display (Pixelify Sans), font-body / font-sans (Nunito)');
  add('--font-display', v('semantic.font.family.display'));
  add('--font-body', v('semantic.font.family.body'));
  add('--font-sans', v('semantic.font.family.body'));
  section('Pesos: font-regular … font-black');
  for (const e of sem.filter((e) => e.name[0] === 'font' && e.name[1] === 'weight')) add(`--font-weight-${e.name[2]}`, v(e.path));

  section('Texto: text-h1, text-body… (tamanho + line-height + tracking + peso; a família vem de font-display/font-body ou das utilidades type-*)');
  for (const e of sem.filter((e) => e.name[0] === 'typography')) {
    const n = e.name[1], b = cssVarName(e);
    add(`--text-${n}`, `var(${b}-font-size)`);
    add(`--text-${n}--line-height`, `var(${b}-line-height)`);
    add(`--text-${n}--letter-spacing`, `var(${b}-letter-spacing)`);
    add(`--text-${n}--font-weight`, `var(${b}-font-weight)`);
  }

  section('Espaçamento: escala de 4px (p-4 = 16px) + nomes semânticos (px-gutter, p-card-padding, size-touch-target…)');
  const base = tokens.get('primitive.space.1');
  add('--spacing', fmtDim(resolve(tokens, base.path).value));
  for (const n of ['gutter', 'card-padding', 'section', 'stack-sm', 'stack-md', 'stack-lg']) add(`--spacing-${n}`, v(`semantic.space.${n}`));
  for (const n of ['touch-target', 'touch-target-comfortable', 'icon-sm', 'icon-md', 'icon-lg', 'icon-xl', 'icon-glyph-lg', 'avatar-sm', 'avatar-md', 'avatar-lg',
    'art-sm', 'art-md', 'art-lg', 'stage-node', 'game-cell-max', 'side-rail', 'header', 'bottom-nav'])
    add(`--spacing-${n}`, v(`semantic.size.${n}`));
  section('Larguras máximas: max-w-app, max-w-landing, max-w-admin, max-w-reading, max-w-dialog');
  for (const n of ['app', 'landing', 'admin', 'reading']) add(`--container-${n}`, v(`semantic.size.container-${n}`));
  add('--container-dialog', v('semantic.size.dialog'));

  section('Raios: rounded-sm, rounded-md, rounded-card, rounded-button, rounded-pill');
  for (const n of ['sm', 'md', 'card', 'button', 'pill']) add(`--radius-${n}`, v(`semantic.radius.${n}`));
  section('Sombras pixel: shadow-pixel-sm, shadow-pixel-md, shadow-pixel-brand');
  for (const n of ['pixel-sm', 'pixel-md', 'pixel-brand']) add(`--shadow-${n}`, v(`semantic.shadow.${n}`));
  section('Curvas: ease-standard, ease-emphasized, ease-pixel');
  for (const n of ['standard', 'emphasized', 'pixel']) add(`--ease-${n}`, v(`semantic.easing.${n}`));

  section('Compatibilidade shadcn/ui (bg-background, text-foreground, bg-primary, border-input, ring-ring…)');
  const shad = [
    ['--color-background', 'semantic.color.bg.canvas'],
    ['--color-foreground', 'semantic.color.fg.default'],
    ['--color-card', 'semantic.color.bg.surface'],
    ['--color-card-foreground', 'semantic.color.fg.default'],
    ['--color-popover', 'semantic.color.bg.surface-raised'],
    ['--color-popover-foreground', 'semantic.color.fg.default'],
    ['--color-primary', 'semantic.color.bg.brand'],
    ['--color-primary-foreground', 'semantic.color.fg.on-brand'],
    ['--color-secondary', 'semantic.color.bg.brand-subtle'],
    ['--color-secondary-foreground', 'semantic.color.fg.brand'],
    ['--color-muted', 'semantic.color.bg.surface-sunken'],
    ['--color-muted-foreground', 'semantic.color.fg.muted'],
    ['--color-accent', 'semantic.color.bg.surface-sunken'],
    ['--color-accent-foreground', 'semantic.color.fg.default'],
    ['--color-destructive', 'semantic.color.bg.danger'],
    ['--color-destructive-foreground', 'semantic.color.fg.on-danger'],
    ['--color-border', 'semantic.color.border.default'],
    ['--color-input', 'semantic.color.border.strong'],
    ['--color-ring', 'semantic.focus-ring.color'],
  ];
  for (const [k, p] of shad) add(k, v(p));
  add('--radius', v('semantic.radius.md'));
  add('--radius-lg', 'var(--radius)');
  add('--radius-xl', v('semantic.radius.card'));
  return lines;
}

function typographyUtilities(tokens) {
  const out = [];
  for (const e of tokens.values()) {
    if (e.layer !== 'semantic' || e.type !== 'typography') continue;
    const b = cssVarName(e);
    out.push(
      `@utility type-${e.name[1]} {`,
      `  font-family: var(${b}-font-family);`,
      `  font-size: var(${b}-font-size);`,
      `  font-weight: var(${b}-font-weight);`,
      `  line-height: var(${b}-line-height);`,
      `  letter-spacing: var(${b}-letter-spacing);`,
      '}',
    );
  }
  return out;
}

// ---------- montagem ----------

export function buildCss(tokensFile) {
  const { tokens } = loadTokens(tokensFile);

  // Validação completa: todo token resolve em cada modo que declara; modos só em semantic/component.
  for (const e of tokens.values()) {
    resolve(tokens, e.path, undefined);
    const modes = e.token.$extensions?.[EXT]?.modes;
    if (modes) {
      if (e.layer === 'primitive') throw new TokenError(`${e.path}: primitives não podem ter modos`);
      for (const m of Object.keys(modes)) {
        if (!MODES.includes(m)) throw new TokenError(`${e.path}: modo desconhecido "${m}" (permitidos: ${MODES.join(', ')})`);
        resolve(tokens, e.path, m);
      }
    }
  }

  const em = new Emitter(tokens);
  const pub = [...tokens.values()].filter((e) => e.layer !== 'primitive');

  // Nomes de variável únicos
  const seen = new Map();
  for (const e of pub) {
    for (const [n] of em.decls(e, undefined)) {
      if (seen.has(n)) throw new TokenError(`variável CSS duplicada ${n}: ${seen.get(n)} e ${e.path}`);
      seen.set(n, e.path);
    }
  }

  const declsFor = (mode) => new Map(pub.map((e) => [e.path, em.decls(e, mode)]));
  const light = declsFor(undefined);

  // Conjunto de tokens afetados por um modo: os que declaram o modo + dependentes por var() (fecho transitivo),
  // para que sub-árvores com data-theme recalculem as variáveis derivadas no próprio elemento.
  const affected = (mode) => {
    const differs = (e) => JSON.stringify(em.decls(e, mode)) !== JSON.stringify(light.get(e.path));
    const set = new Set(pub.filter((e) => hasMode(e, mode) && differs(e)).map((e) => e.path));
    let grew = true;
    while (grew) {
      grew = false;
      const names = new Set([...set].flatMap((p) => light.get(p).map(([n]) => n)));
      for (const e of pub) {
        if (set.has(e.path)) continue;
        if (light.get(e.path).some(([, val]) => [...val.matchAll(/var\((--bt-[a-z0-9-]+)/g)].some((m) => names.has(m[1])))) {
          set.add(e.path);
          grew = true;
        }
      }
    }
    return pub.filter((e) => set.has(e.path));
  };

  const block = (selector, entries, mode, indent = '', extra = []) => {
    const out = [`${indent}${selector} {`, ...extra.map((x) => `${indent}  ${x}`)];
    for (const e of entries) for (const [n, val] of em.decls(e, mode)) out.push(`${indent}  ${n}: ${val};`);
    out.push(`${indent}}`);
    return out;
  };

  const themed = affected('dark');
  const motion = affected('reduced-motion');

  const L = [];
  L.push(
    '/*',
    ' * Gerado por design/tokens/build.mjs — não edite.',
    ' * Fonte: design/tokens/tokens.json (W3C DTCG 2025.10). Rode `node design/tokens/build.mjs` após mudar os tokens.',
    ' * Uso: @import "tailwindcss"; @import "./tokens.css";  —  tema: <html data-theme="light|dark">  —  movimento: <html data-motion="reduce">',
    ' * Apps usam só as variáveis --bt-* (semantic/component) ou as utilidades do @theme abaixo.',
    ' */',
    '',
  );
  L.push(...block(':root', pub, undefined, '', ['color-scheme: light;']));
  L.push('');
  L.push('/* Sub-árvore forçada no tema claro. */');
  L.push(...block('[data-theme="light"]', themed, undefined, '', ['color-scheme: light;']));
  L.push('');
  L.push('/* Tema escuro escolhido no app. */');
  L.push(...block('[data-theme="dark"]', themed, 'dark', '', ['color-scheme: dark;']));
  L.push('');
  L.push('/* Tema escuro do sistema, quando o app não fixou o claro. */');
  L.push('@media (prefers-color-scheme: dark) {');
  L.push(...block(':root:not([data-theme="light"])', themed, 'dark', '  ', ['color-scheme: dark;']));
  L.push('}');
  L.push('');
  L.push('/* Movimento reduzido (sistema ou ajuste "Reduzir animações" do app): todas as durações viram 0ms. */');
  L.push('@media (prefers-reduced-motion: reduce) {');
  L.push(...block(':root', motion, 'reduced-motion', '  '));
  L.push('}');
  L.push(...block(':root[data-motion="reduce"]', motion, 'reduced-motion'));
  L.push('');
  L.push('/* Tailwind CSS v4 — utilidades apontando para as variáveis da marca. */');
  L.push('@theme inline {', ...themeBlock(tokens), '}');
  L.push('');
  L.push('/* Tipografia completa (família + tamanho + peso + altura de linha + tracking): class="type-h1", "type-body"… */');
  L.push(...typographyUtilities(tokens));
  return L.join('\n') + '\n';
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const css = buildCss(args.tokens);
  const rel = relative(REPO, args.out).replaceAll('\\', '/');
  if (args.check) {
    const cur = existsSync(args.out) ? readFileSync(args.out, 'utf8') : null;
    if (cur !== css) {
      console.error(`${rel} está desatualizado. Rode: node design/tokens/build.mjs`);
      process.exit(1);
    }
    console.log(`${rel} está atualizado.`);
    return;
  }
  mkdirSync(dirname(args.out), { recursive: true });
  writeFileSync(args.out, css);
  console.log(`Gerado ${rel} (${css.split('\n').length - 1} linhas).`);
}

try {
  main();
} catch (e) {
  if (e instanceof TokenError) {
    console.error(`Erro nos tokens: ${e.message}`);
    process.exit(1);
  }
  throw e;
}

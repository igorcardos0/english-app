#!/usr/bin/env node
// Validação dos assets de marca (Node puro, sem dependências). Sai com código 1 se qualquer verificação falhar.
//
// Uso: node design/scripts/check-brand.mjs
//
// Verifica em public/brand/** (exceto avatars/, que é da frente 01.1):
//   1. mapa do contrato O0-DS-01.0 §3: todo arquivo esperado existe e nenhum arquivo fora do mapa;
//   2. SVG: XML bem formado; viewBox presente e começando em "0 0"; sem transform; sem <script>, on*=,
//      href externo, <foreignObject>; sem metadados de editor (comentários, <?xml?>, <metadata>, <title>,
//      namespaces de editor, "Generator"); crispEdges em todo SVG pixel (todos menos os 5 logos vetorizados);
//      icons/ui/** só com currentColor; viewBox 24 nos glifos;
//   3. PNG/ICO da pasta pwa com as dimensões declaradas no nome; Lottie com v, fr = 12, ip, op, w, h, layers e minificado;
//   4. termos proibidos (contrato §2) em nomes e conteúdos de public/brand/** (exceto avatars),
//      design/svgo.config.mjs, design/scripts/**, docs/design/icones.md e docs/design/previews/icons/**.
//      O padrão fica guardado em base64 (FORBIDDEN_B64) para que este arquivo não contenha os termos.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BRAND = path.join(ROOT, 'public', 'brand');
const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');

// Regex do contrato §2 (flag i), codificada em base64. Para conferir:
//   node -e "console.log(Buffer.from('<valor>','base64').toString())"
const FORBIDDEN_B64 =
  'cHJlbWl1bXxcYnRyaWFsXGJ8dGVhY2hlcnxwcm9mZXNzb3J8bWljcm9mb25lfG1pY3JvcGhvbmV8XGJtaWNcYnxbw6FhXXVkaW98XGJ2b3pcYnxcYnZvaWNlfGxpc3RlbmluZ3xkaWN0YXRpb258ZGl0YWRvfHByb25bw7p1XW5jaWF8cHJvbnVuY2lhdGlvbnxzcGVha2VyfGFsdG8tZmFsYW50ZXxzcGVlY2h8XGJzb21cYnxcYnNvdW5k';
const FORBIDDEN = new RegExp(Buffer.from(FORBIDDEN_B64, 'base64').toString('utf8'), 'i');

// ---------- mapa esperado (contrato §3, sem avatars/) ----------
const GAMES = ['memory', 'word-search', 'hangman', 'word-scramble', 'match-pairs', 'quick-quiz', 'fill-blank', 'picture-word',
  'crossword', 'sentence-order', 'true-false', 'type-translation'];
const GAMIFICATION = ['heart-full', 'heart-empty', 'xp-coin', 'streak-flame', 'streak-freeze', 'star', 'trophy', 'medal-gold',
  'medal-silver', 'medal-bronze', 'lock', 'timer', 'level-badge', 'lightning'];
const ACTIONS = ['bell', 'check', 'logout', 'pause', 'play', 'settings', 'share', 'x-mark'];
const FEATURES = ['vocabulary', 'review', 'ai-tutor', 'chat'];
const UI = ['arrow-left', 'arrow-right', 'chevron-left', 'chevron-right', 'chevron-down', 'close', 'plus', 'check', 'search', 'copy',
  'more-vertical', 'send', 'flag', 'block', 'trash', 'edit', 'eye', 'eye-off', 'lightbulb', 'shuffle', 'skip', 'undo', 'refresh',
  'info', 'warning', 'mail', 'lock', 'user', 'users', 'shield', 'clipboard-list', 'book', 'sliders', 'download', 'share-ios',
  'add-to-home', 'wifi-off', 'hash', 'message', 'timer'];
const EMBLEMS = ['crown', 'flame', 'lightning', 'mountain', 'planet', 'rocket', 'stars', 'wave'];
const ACHIEVEMENTS = ['first-lesson', 'streak-7-days', 'streak-30-days', 'words-100', 'words-500', 'perfect-round', 'class-champion',
  'early-bird', 'night-owl-mode', 'fast-talker'];
const POSES = ['front', 'three-quarter', 'side', 'back', 'happy', 'excited', 'correct-answer', 'wrong-answer-glitch', 'sad-encouraging',
  'thinking', 'surprised', 'sleeping', 'streak-on-fire', 'trophy'];
const LOTTIE = ['correct-answer', 'glitch-error', 'xp-coin-fly', 'level-up', 'bit-confetti', 'heart-break', 'card-flip', 'streak-fire-loop'];
const VECTOR_LOGOS = ['logo-horizontal', 'logo-horizontal-on-dark', 'logo-stacked', 'logo-mono-navy', 'logo-mono-white'];

const expected = new Set(['README.md']);
const withDark = (dir, names) => names.forEach((n) => { expected.add(`${dir}/${n}.svg`); expected.add(`${dir}/${n}-on-dark.svg`); });
[...VECTOR_LOGOS, 'symbol', 'symbol-white', 'app-icon', 'app-icon-dark', 'favicon'].forEach((n) => expected.add(`logo/${n}.svg`));
['flame', 'heart', 'lightning', 'chat-bubble', 'star', 'text-cursor', 'trophy', 'xp-coin'].forEach((n) => expected.add(`logo/motifs/motif-${n}.svg`));
['favicon.ico', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'app-icon-1024.png',
  'app-icon-dark-1024.png'].forEach((n) => expected.add(`pwa/${n}`));
withDark('icons/nav', ['home', 'study', 'games', 'ranking', 'profile'].flatMap((n) => [`${n}-active`, `${n}-inactive`]));
withDark('icons/games', GAMES.map((s) => `game-${s}`));
withDark('icons/gamification', GAMIFICATION);
withDark('icons/actions', ACTIONS);
withDark('icons/features', FEATURES);
UI.forEach((n) => expected.add(`icons/ui/${n}.svg`));
EMBLEMS.forEach((e) => ['full', 'gray', 'navy'].forEach((c) => expected.add(`emblems/${e}-${c}.svg`)));
ACHIEVEMENTS.forEach((a) => ['locked', 'unlocked'].forEach((s) => expected.add(`achievements/${a}-${s}.svg`)));
POSES.forEach((p) => { expected.add(`mascot/svg/bit-${p}.svg`); expected.add(`mascot/webp/bit-${p}.webp`); });
LOTTIE.forEach((n) => expected.add(`lottie/${n}.json`));

// ---------- utilidades ----------
const errors = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);
function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const f = path.join(dir, e.name);
    return e.isDirectory() ? walk(f) : [f];
  });
}

/** verificador simples de XML bem formado (tags balanceadas, atributos entre aspas, entidades válidas) */
function xmlError(s) {
  const stack = []; let i = 0; let roots = 0;
  const ent = /^&(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);/;
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    const text = s.slice(i, lt === -1 ? s.length : lt);
    for (let k = text.indexOf('&'); k !== -1; k = text.indexOf('&', k + 1)) if (!ent.test(text.slice(k))) return 'entidade inválida';
    if (lt === -1) break;
    if (!stack.length && text.trim()) return 'texto fora do elemento raiz';
    if (s.startsWith('<?', lt)) { const e = s.indexOf('?>', lt); if (e === -1) return 'instrução sem fim'; i = e + 2; continue; }
    if (s.startsWith('<!--', lt)) { const e = s.indexOf('-->', lt); if (e === -1) return 'comentário sem fim'; i = e + 3; continue; }
    if (s.startsWith('<![CDATA[', lt)) { const e = s.indexOf(']]>', lt); if (e === -1) return 'CDATA sem fim'; i = e + 3; continue; }
    if (s.startsWith('<!', lt)) { const e = s.indexOf('>', lt); if (e === -1) return 'declaração sem fim'; i = e + 1; continue; }
    const m = /^<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[A-Za-z_][\w:.-]*\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/.exec(s.slice(lt));
    if (!m) return `tag malformada perto de "${s.slice(lt, lt + 40)}"`;
    const [all, close, name, attrs, self] = m;
    const names = [...attrs.matchAll(/([A-Za-z_][\w:.-]*)\s*=/g)].map((a) => a[1]);
    if (new Set(names).size !== names.length) return `atributo duplicado em <${name}>`;
    for (const [, v] of attrs.matchAll(/=\s*(?:"([^"]*)"|'([^']*)')/g)) if (v && /&(?!(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);)/.test(v)) return 'entidade inválida em atributo';
    if (close) { if (stack.pop() !== name) return `</${name}> sem abertura correspondente`; }
    else if (!self) { if (!stack.length) roots++; stack.push(name); }
    else if (!stack.length) roots++;
    i = lt + all.length;
  }
  if (stack.length) return `<${stack.at(-1)}> não fechada`;
  if (roots !== 1) return `${roots} elementos raiz`;
  return null;
}

// ---------- 1. mapa ----------
const files = walk(BRAND).filter((f) => !rel(f).startsWith('public/brand/avatars/'));
const present = new Set(files.map((f) => path.relative(BRAND, f).split(path.sep).join('/')));
for (const e of expected) if (!present.has(e)) fail(`public/brand/${e}`, 'arquivo do mapa ausente');
for (const p of present) if (!expected.has(p)) fail(`public/brand/${p}`, 'arquivo fora do mapa');

// ---------- 2. SVG ----------
let svgCount = 0, crisp = 0;
for (const f of files.filter((x) => x.endsWith('.svg'))) {
  const r = rel(f); const s = fs.readFileSync(f, 'utf8'); svgCount++;
  const xe = xmlError(s); if (xe) fail(r, `XML: ${xe}`);
  const vb = s.match(/<svg\b[^>]*\sviewBox="([^"]*)"/);
  if (!vb) fail(r, 'sem viewBox'); else if (!/^0 0 \d+(\.\d+)? \d+(\.\d+)?$/.test(vb[1].trim())) fail(r, `viewBox não começa em "0 0": ${vb[1]}`);
  if (/\stransform\s*=/.test(s)) fail(r, 'transform presente');
  if (/<script\b/i.test(s)) fail(r, '<script> presente');
  if (/\son[a-z]+\s*=/i.test(s)) fail(r, 'atributo on*= presente');
  if (/<foreignObject\b/i.test(s)) fail(r, '<foreignObject> presente');
  for (const [, h] of s.matchAll(/(?:xlink:)?href\s*=\s*["']([^"']*)["']/g)) if (!h.startsWith('#')) fail(r, `href externo: ${h}`);
  if (/<!--|<\?xml|<metadata\b|<title\b|<desc\b|sodipodi:|inkscape:|xmlns:(?!xlink=)|data-name=|Generator/i.test(s)) fail(r, 'metadados de editor / title / comentário');
  const base = path.basename(f, '.svg');
  const isVectorLogo = r.startsWith('public/brand/logo/') && !r.includes('/motifs/') && VECTOR_LOGOS.includes(base);
  if (!isVectorLogo) { if (/shape-rendering="crispEdges"/.test(s)) crisp++; else fail(r, 'sem shape-rendering="crispEdges"'); }
  if (r.startsWith('public/brand/icons/ui/')) {
    if (vb && vb[1] !== '0 0 24 24') fail(r, 'glifo fora do viewBox 0 0 24 24');
    for (const [, attr, v] of s.matchAll(/\s(fill|stroke|color|stop-color)\s*=\s*"([^"]*)"/g))
      if (!['currentColor', 'none'].includes(v)) fail(r, `${attr}="${v}" (glifo deve usar só currentColor)`);
    if (/\sstyle\s*=/.test(s)) fail(r, 'style inline em glifo');
    if (!/currentColor/.test(s)) fail(r, 'glifo sem currentColor');
  }
}

// ---------- 3. PNG/ICO e Lottie ----------
const PNG_DIMS = { 'favicon-32.png': 32, 'apple-touch-icon.png': 180, 'icon-192.png': 192, 'icon-512.png': 512, 'icon-maskable-512.png': 512,
  'app-icon-1024.png': 1024, 'app-icon-dark-1024.png': 1024 };
for (const [n, size] of Object.entries(PNG_DIMS)) {
  const f = path.join(BRAND, 'pwa', n); if (!fs.existsSync(f)) continue;
  const b = fs.readFileSync(f);
  if (b.toString('latin1', 1, 4) !== 'PNG') { fail(rel(f), 'não é PNG'); continue; }
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
  if (w !== size || h !== size) fail(rel(f), `dimensão ${w}x${h}, esperado ${size}x${size}`);
}
{
  const f = path.join(BRAND, 'pwa', 'favicon.ico');
  if (fs.existsSync(f)) {
    const b = fs.readFileSync(f);
    if (b.readUInt16LE(0) !== 0 || b.readUInt16LE(2) !== 1 || b.readUInt16LE(4) < 1) fail(rel(f), 'cabeçalho ICO inválido');
  }
}
for (const n of LOTTIE) {
  const f = path.join(BRAND, 'lottie', `${n}.json`); if (!fs.existsSync(f)) continue;
  const raw = fs.readFileSync(f, 'utf8');
  try {
    const j = JSON.parse(raw);
    for (const k of ['v', 'fr', 'ip', 'op', 'w', 'h', 'layers']) if (!(k in j)) fail(rel(f), `campo ${k} ausente`);
    if (j.fr !== 12) fail(rel(f), `fr = ${j.fr}, esperado 12`);
    if (!Array.isArray(j.layers) || !j.layers.length) fail(rel(f), 'layers vazio');
    if (raw !== JSON.stringify(j)) fail(rel(f), 'não está minificado');
  } catch (e) { fail(rel(f), `JSON inválido: ${e.message}`); }
}

// ---------- 4. termos proibidos ----------
const scanFiles = [
  ...files,
  path.join(ROOT, 'design', 'svgo.config.mjs'),
  ...walk(path.join(ROOT, 'design', 'scripts')),
  path.join(ROOT, 'docs', 'design', 'icones.md'),
  ...walk(path.join(ROOT, 'docs', 'design', 'previews', 'icons')),
].filter((f) => fs.existsSync(f));
const TEXT = /\.(svg|json|md|mjs|js|html|css|txt)$/i;
let scanned = 0;
for (const f of scanFiles) {
  const r = rel(f);
  if (FORBIDDEN.test(r)) fail(r, 'termo proibido no nome/caminho');
  if (!TEXT.test(f)) continue;
  scanned++;
  fs.readFileSync(f, 'utf8').split('\n').forEach((line, k) => {
    const m = line.match(FORBIDDEN); if (m) fail(`${r}:${k + 1}`, `termo proibido "${m[0]}"`);
  });
}

// ---------- resultado ----------
console.log(`check-brand: ${present.size} arquivos em public/brand (sem avatars/), ${expected.size} esperados pelo mapa`);
console.log(`  SVG verificados: ${svgCount} | com crispEdges: ${crisp} | logos vetorizados isentos: ${VECTOR_LOGOS.length}`);
console.log(`  termos proibidos: ${scanFiles.length} caminhos e ${scanned} arquivos de texto verificados`);
if (errors.length) {
  console.error(`\nFALHOU (${errors.length}):`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log('OK: todas as verificações passaram.');

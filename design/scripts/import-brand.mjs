#!/usr/bin/env node
// Importa os assets de marca da pasta-fonte (somente leitura) para public/brand/**,
// renomeando conforme o mapa do contrato O0-DS-01.0 §3. Não toca em public/brand/avatars/.
//
// Uso: node design/scripts/import-brand.mjs [pasta-fonte]
//   pasta-fonte padrão: C:/Users/igord/Desktop/icons-app-english
//
// - Só lê da pasta-fonte (copyFileSync / readFileSync). Nada é escrito nela.
// - SVG e PNG/ICO/WebP são copiados byte a byte; a otimização é feita depois pelo SVGO.
// - Lottie: JSON.parse + JSON.stringify (minificação sem alterar a animação).
// - Ordem completa do pipeline: ver docs/design/icones.md (seção "Scripts").

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = path.resolve(process.argv[2] ?? 'C:/Users/igord/Desktop/icons-app-english');
const OUT = path.join(ROOT, 'public', 'brand');

/** [origem relativa à pasta-fonte, destino relativo a public/brand] */
const pairs = [];
const add = (from, to) => pairs.push([from, to]);
const list = (dir, re) =>
  fs.readdirSync(path.join(SRC, dir)).filter((f) => re.test(f)).sort();

// logo/
for (const [from, to] of [
  ['bitenglish-logo-horizontal.svg', 'logo-horizontal.svg'],
  ['bitenglish-logo-horizontal-dark.svg', 'logo-horizontal-on-dark.svg'],
  ['bitenglish-logo-stacked.svg', 'logo-stacked.svg'],
  ['bitenglish-logo-mono-navy.svg', 'logo-mono-navy.svg'],
  ['bitenglish-logo-mono-white.svg', 'logo-mono-white.svg'],
  ['bitenglish-symbol.svg', 'symbol.svg'],
  ['bitenglish-symbol-white.svg', 'symbol-white.svg'],
  ['bitenglish-app-icon.svg', 'app-icon.svg'],
  ['bitenglish-app-icon-dark.svg', 'app-icon-dark.svg'],
  ['favicon.svg', 'favicon.svg'],
]) add(`logo/svg/${from}`, `logo/${to}`);

// logo/motifs/ — os 8 motivos; o motivo de balão passa a se chamar motif-chat-bubble.
for (const f of list('logo/svg', /^motivo-.+\.svg$/)) {
  const base = f.replace(/^motivo-/, 'motif-');
  add(`logo/svg/${f}`, `logo/motifs/${base.includes('bubble') ? 'motif-chat-bubble.svg' : base}`);
}

// pwa/
for (const f of ['favicon.ico', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'])
  add(`logo/${f}`, `pwa/${f}`);
add('logo/bitenglish-icon-1024.png', 'pwa/app-icon-1024.png');
add('logo/bitenglish-icon-dark-1024.png', 'pwa/app-icon-dark-1024.png');

// icons/
for (const f of list('icones/navegacao/svg', /\.svg$/)) add(`icones/navegacao/svg/${f}`, `icons/nav/${f}`);
for (const f of list('icones/gamificacao/svg', /\.svg$/)) add(`icones/gamificacao/svg/${f}`, `icons/gamification/${f}`);
for (const n of ['bell', 'check', 'logout', 'pause', 'play', 'settings', 'share', 'x-mark'])
  add(`icones/jogos-acoes/svg/${n}.svg`, `icons/actions/${n}.svg`);
add('icones/jogos-acoes/svg/memory-game.svg', 'icons/games/game-memory.svg');
add('icones/jogos-acoes/svg/match-pairs.svg', 'icons/games/game-match-pairs.svg');
add('icones/jogos-acoes/svg/photo-match.svg', 'icons/games/game-picture-word.svg');
add('icones/estudo/svg/vocabulary.svg', 'icons/features/vocabulary.svg');
add('icones/estudo/svg/review.svg', 'icons/features/review.svg');
add('icones/estudo/svg/ai-conversation.svg', 'icons/features/ai-tutor.svg');

// emblems/, achievements/, mascot/
for (const f of list('emblemas-turma/svg', /\.svg$/)) add(`emblemas-turma/svg/${f}`, `emblems/${f}`);
for (const f of list('conquistas/svg', /\.svg$/)) add(`conquistas/svg/${f}`, `achievements/${f}`);
const poses = list('mascote/svg', /^bit-.+\.svg$/).map((f) => f.replace(/\.svg$/, ''));
for (const p of poses) {
  add(`mascote/svg/${p}.svg`, `mascot/svg/${p}.svg`);
  add(`mascote/webp/${p}.webp`, `mascot/webp/${p}.webp`); // só as poses finais (mesmos nomes dos SVG)
}

// lottie/ — 0N_nome_com_underscore.json -> nome-com-hifen.json (minificado)
const lottie = list('sprites-animacao/lottie', /^\d\d_.+\.json$/).map((f) => [
  `sprites-animacao/lottie/${f}`,
  `lottie/${f.replace(/^\d\d_/, '').replace(/\.json$/, '').replaceAll('_', '-')}.json`,
]);

let n = 0;
for (const [from, to] of pairs) {
  const dst = path.join(OUT, to);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(path.join(SRC, from), dst);
  n++;
}
const sizes = [];
for (const [from, to] of lottie) {
  const raw = fs.readFileSync(path.join(SRC, from), 'utf8');
  const min = JSON.stringify(JSON.parse(raw));
  const dst = path.join(OUT, to);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, min);
  sizes.push(`${to}: ${Buffer.byteLength(raw)} -> ${Buffer.byteLength(min)} bytes`);
  n++;
}
console.log(`import-brand: ${n} arquivos copiados de ${SRC}`);
for (const s of sizes) console.log('  ' + s);

#!/usr/bin/env node
// Gera <nome>-on-dark.svg para todo ícone multicolorido de public/brand/icons/{nav,games,gamification,actions,features}.
//
// Regra: o contorno escuro (Night Navy e pretos quase puros, luminância < 0,05) que está na borda do desenho
// — até 2 px de distância de qualquer pixel transparente — passa a ser ON_DARK_OUTLINE. Detalhes escuros internos
// (divisórias, olhos, números) continuam escuros, porque ficam sobre preenchimentos claros/coloridos.
// Ajustes à mão por arquivo ficam em OVERRIDES (cor de origem -> cor no tema escuro).
//
// Uso: node design/scripts/make-on-dark.mjs   (sai com código 1 se o contraste mínimo não for atingido)
// Rode depois do SVGO e do normalize-grid; rode o SVGO de novo em icons/ depois deste script.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parsePixelSvg, emitPixelSvg, luminance, contrast } from './lib/pixel-svg.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ICONS = path.join(ROOT, 'public', 'brand', 'icons');
const SETS = ['nav', 'games', 'gamification', 'actions', 'features'];

export const ON_DARK_OUTLINE = '#B9B3E6';
const DARK_BACKGROUNDS = { 'Night Navy #14122B': '#14122B', 'superfície escura #1E1B3A': '#1E1B3A' };
const MIN_CONTRAST = 3;

/** ajustes manuais: arquivo -> { corOrigem: corNova } aplicados em todo o desenho */
const OVERRIDES = {
  // coração vazio: contorno cinza escuro some no fundo navy; vira o contorno claro padrão
  'gamification/heart-empty.svg': { '#54516C': ON_DARK_OUTLINE, '#5B5974': ON_DARK_OUTLINE },
};

function onDark({ w, h, px }, overrides = {}) {
  // distância (4-vizinhos) de cada pixel opaco até o pixel transparente / borda mais próximo
  const dist = new Int32Array(w * h).fill(-1);
  const queue = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (px[i] === null) { dist[i] = 0; queue.push(i); }
    else if (x === 0 || y === 0 || x === w - 1 || y === h - 1) { dist[i] = 1; queue.push(i); }
  }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]; const x = i % w, y = (i / w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const j = Y * w + X;
      if (dist[j] === -1) { dist[j] = dist[i] + 1; queue.push(j); }
    }
  }
  const out = px.map((c, i) => {
    if (c === null) return null;
    if (overrides[c]) return overrides[c];
    if (dist[i] <= 2 && luminance(c) < 0.05) return ON_DARK_OUTLINE;
    return c;
  });
  return { w, h, px: out };
}

let fail = false;
for (const [name, bg] of Object.entries(DARK_BACKGROUNDS)) {
  const r = contrast(ON_DARK_OUTLINE, bg);
  console.log(`contraste ${ON_DARK_OUTLINE} x ${name}: ${r.toFixed(2)}:1 ${r >= MIN_CONTRAST ? 'ok' : 'REPROVA'}`);
  if (r < MIN_CONTRAST) fail = true;
}
let n = 0;
for (const set of SETS) {
  const dir = path.join(ICONS, set);
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.svg') && !x.endsWith('-on-dark.svg')).sort()) {
    const grid = parsePixelSvg(fs.readFileSync(path.join(dir, f), 'utf8'));
    const colors = new Set(grid.px.filter(Boolean));
    if (colors.size < 2) continue; // monocromático: não precisa de variante
    const res = onDark(grid, OVERRIDES[`${set}/${f}`]);
    fs.writeFileSync(path.join(dir, f.replace(/\.svg$/, '-on-dark.svg')), emitPixelSvg(res));
    n++;
  }
}
console.log(`make-on-dark: ${n} variantes geradas`);
if (fail) process.exit(1);

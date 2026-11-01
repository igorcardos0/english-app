#!/usr/bin/env node
// Normaliza a grade dos ícones pixel: cada conjunto ganha uma grade quadrada única e cada desenho é
// centralizado deslocando os retângulos por inteiros. Nunca reamostra: tamanho e forma dos pixels não mudam.
// O viewBox final começa em "0 0", width/height = grade, sem transform.
//
// Uso: node design/scripts/normalize-grid.mjs [--check]
//   --check  só relata; sai com código 1 se algum arquivo ainda não estiver centralizado na grade.
//
// Idempotente: rodar de novo sobre arquivos já normalizados não muda nada.
// Logos, mascote, emblemas, conquistas e glifos de UI ficam de fora (já têm grade própria).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ICONS = path.join(ROOT, 'public', 'brand', 'icons');

/** grade (px) por conjunto e tamanhos de exibição recomendados (múltiplos inteiros) */
export const GRIDS = {
  nav: { grid: 32, display: [32, 64] },
  actions: { grid: 32, display: [32, 64] },
  gamification: { grid: 40, display: [40, 80] },
  games: { grid: 64, display: [64, 128] },
  features: { grid: 64, display: [64, 128] },
};

const RECT = /M(-?\d+) (-?\d+)h(\d+)v(\d+)h-(\d+)z/g;
const ONLY_RECTS = /^(M-?\d+ -?\d+h\d+v\d+h-\d+z)+$/;

export function normalize(svg, grid) {
  const ds = [...svg.matchAll(/\sd="([^"]*)"/g)].map((m) => m[1]);
  if (!ds.length) throw new Error('sem <path d>');
  let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
  for (const d of ds) {
    if (!ONLY_RECTS.test(d)) throw new Error('path fora do formato de retângulos inteiros');
    for (const [, x, y, w, h, w2] of d.matchAll(RECT)) {
      if (w !== w2) throw new Error('retângulo inconsistente');
      minx = Math.min(minx, +x); miny = Math.min(miny, +y);
      maxx = Math.max(maxx, +x + +w); maxy = Math.max(maxy, +y + +h);
    }
  }
  const bw = maxx - minx, bh = maxy - miny;
  if (bw > grid || bh > grid) throw new Error(`desenho ${bw}x${bh} não cabe na grade ${grid}`);
  const dx = Math.floor((grid - bw) / 2) - minx;
  const dy = Math.floor((grid - bh) / 2) - miny;
  const out = svg
    .replace(/\sd="([^"]*)"/g, (_, d) => ` d="${d.replace(RECT, (m, x, y, w, h) => `M${+x + dx} ${+y + dy}h${w}v${h}h-${w}z`)}"`)
    .replace(/<svg\b[^>]*>/, (tag) =>
      tag
        .replace(/\sviewBox="[^"]*"/, ` viewBox="0 0 ${grid} ${grid}"`)
        .replace(/\swidth="[^"]*"/, ` width="${grid}"`)
        .replace(/\sheight="[^"]*"/, ` height="${grid}"`));
  const vb = svg.match(/viewBox="([^"]*)"/)?.[1];
  return { out, dx, dy, bw, bh, vb };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  let changed = 0, bad = 0;
  for (const [set, { grid, display }] of Object.entries(GRIDS)) {
    const dir = path.join(ICONS, set);
    if (!fs.existsSync(dir)) continue;
    console.log(`\n${set}: grade ${grid}x${grid} (exibir em ${display.join(' / ')} px)`);
    for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.svg')).sort()) {
      const file = path.join(dir, f);
      const svg = fs.readFileSync(file, 'utf8');
      const { out, dx, dy, bw, bh, vb } = normalize(svg, grid);
      const moved = out !== svg;
      console.log(`  ${f.padEnd(30)} viewBox ${String(vb).padEnd(10)} desenho ${bw}x${bh}  desloc. ${dx},${dy}${moved ? '' : '  (já ok)'}`);
      if (moved) { changed++; if (check) bad++; else fs.writeFileSync(file, out); }
    }
  }
  console.log(`\nnormalize-grid: ${check ? `${bad} fora da grade` : `${changed} arquivos ajustados`}`);
  if (check && bad) process.exit(1);
}

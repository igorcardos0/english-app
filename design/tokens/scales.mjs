#!/usr/bin/env node
// Gera as escalas 50–950 de cor do BitEnglish em OKLCH (com hex sRGB mapeado ao gamut)
// e grava em tokens.json › primitive.color.<escala>. Sem dependências.
//
//   node design/tokens/scales.mjs           imprime as escalas (tabela)
//   node design/tokens/scales.mjs --write   atualiza primitive.color.* em tokens.json
//   node design/tokens/scales.mjs --check   sai com 1 se tokens.json divergir do gerador
//
// Método (documentado no brand-guide):
// 1. Luminosidade OKLCH-L base igual para todas as escalas (uniformidade perceptual entre matizes).
// 2. A cor exata da marca vira o passo "âncora" (o de L mais próximo). O desvio de L da âncora é
//    distribuído para os vizinhos com peso que cai linearmente até 0 nas pontas (50 e 950),
//    mantendo a escala monotônica e as pontas fixas.
// 3. Croma = croma da marca × afunilamento nas pontas claras/escuras; depois o croma é reduzido
//    (L e H constantes) até caber no gamut sRGB. Matiz da marca, com deriva opcional nos tons escuros.
// 4. A âncora mantém o hex exato da marca; o OKLCH dela é calculado a partir do hex.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gamutMapOklch, hexToOklch, round } from './lib/color.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const TOKENS = join(HERE, 'tokens.json');

export const STEPS = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];
export const BASE_L = [0.97, 0.935, 0.88, 0.81, 0.72, 0.63, 0.54, 0.46, 0.39, 0.32, 0.25];

export const SCALES = {
  violet: { name: 'Bit Violet', hex: '#6C4CFF', hueShiftDark: 0 },
  teal: { name: 'Byte Teal', hex: '#14B8A6', hueShiftDark: 4 },
  green: { name: 'Level Green', hex: '#2BD67B', hueShiftDark: 4 },
  coral: { name: 'Glitch Coral', hex: '#FF5A6E', hueShiftDark: 0 },
  gold: { name: 'XP Gold', hex: '#FFC233', hueShiftDark: -22 },
};

// Neutra derivada de Cloud White (50), Pixel Gray (500) e Night Navy (950): três âncoras exatas.
export const NEUTRAL_ANCHORS = { 50: '#F6F4FF', 500: '#8C88A8', 950: '#14122B' };

function taper(L) {
  if (L >= 0.88) return 1 - ((L - 0.88) / (0.97 - 0.88)) * 0.85;
  if (L < 0.4) return 1 - ((0.4 - L) / (0.4 - 0.25)) * 0.45;
  return 1;
}

function anchorIndex(L) {
  let best = 0;
  for (let i = 1; i < BASE_L.length; i++) if (Math.abs(BASE_L[i] - L) < Math.abs(BASE_L[best] - L)) best = i;
  return best;
}

function lCurve(anchors) {
  // anchors: Map<index, L>. Pontas (0 e 10) fixas no BASE_L salvo se forem âncoras.
  const pts = new Map([[0, BASE_L[0]], [STEPS.length - 1, BASE_L[STEPS.length - 1]], ...anchors]);
  const idx = [...pts.keys()].sort((a, b) => a - b);
  return BASE_L.map((base, i) => {
    if (pts.has(i)) return pts.get(i);
    let lo = idx[0], hi = idx[idx.length - 1];
    for (const k of idx) { if (k < i) lo = k; if (k > i && hi >= k) { hi = k; break; } }
    const dLo = pts.get(lo) - BASE_L[lo], dHi = pts.get(hi) - BASE_L[hi];
    const t = (i - lo) / (hi - lo);
    return base + dLo * (1 - t) + dHi * t;
  });
}

function tokenFor({ L, C, H, hex }, description) {
  const t = {
    $value: { colorSpace: 'oklch', components: [round(L, 4), round(C, 4), round(H, 2)], hex: hex.toUpperCase() },
  };
  if (description) t.$description = description;
  return t;
}

export function generateScales() {
  const out = {};
  for (const [key, cfg] of Object.entries(SCALES)) {
    const brand = hexToOklch(cfg.hex);
    const ai = anchorIndex(brand.L);
    const Ls = lCurve(new Map([[ai, brand.L]]));
    const group = { $description: `Escala ${cfg.name}; ${cfg.hex} exato no passo ${STEPS[ai]}.` };
    STEPS.forEach((step, i) => {
      if (i === ai) {
        group[step] = tokenFor({ ...brand, hex: cfg.hex }, `${cfg.name} (cor da marca, hex exato).`);
        return;
      }
      const L = Ls[i];
      const darkness = i > ai ? (i - ai) / (STEPS.length - 1 - ai) : 0;
      const H = (brand.H + cfg.hueShiftDark * darkness + 360) % 360;
      group[step] = tokenFor(gamutMapOklch({ L, C: brand.C * taper(L), H }));
    });
    out[key] = group;
  }
  // Neutra: L nas âncoras exatas; croma e matiz interpolados entre as âncoras.
  const anc = Object.fromEntries(Object.entries(NEUTRAL_ANCHORS).map(([s, h]) => [STEPS.indexOf(s), { ...hexToOklch(h), hex: h }]));
  const Ls = lCurve(new Map(Object.entries(anc).map(([i, o]) => [Number(i), o.L])));
  const keys = Object.keys(anc).map(Number).sort((a, b) => a - b);
  const neutral = {
    $description: 'Escala neutra derivada da marca: Cloud White #F6F4FF = 50, Pixel Gray #8C88A8 = 500, Night Navy #14122B = 950 (hex exatos).',
  };
  STEPS.forEach((step, i) => {
    if (anc[i]) {
      const names = { 0: 'Cloud White', 5: 'Pixel Gray', 10: 'Night Navy' };
      neutral[step] = tokenFor(anc[i], `${names[i]} (cor da marca, hex exato).`);
      return;
    }
    let lo = keys[0], hi = keys[keys.length - 1];
    for (const k of keys) { if (k < i) lo = k; if (k > i) { hi = k; break; } }
    const t = (i - lo) / (hi - lo);
    const C = anc[lo].C * (1 - t) + anc[hi].C * t;
    let dh = anc[hi].H - anc[lo].H;
    if (dh > 180) dh -= 360; if (dh < -180) dh += 360;
    neutral[step] = tokenFor(gamutMapOklch({ L: Ls[i], C, H: (anc[lo].H + dh * t + 360) % 360 }));
  });
  out.neutral = neutral;
  return out;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const scales = generateScales();
  const mode = process.argv[2];
  if (!mode) {
    for (const [k, g] of Object.entries(scales)) {
      console.log(`\n${k}`);
      for (const s of STEPS) console.log(`  ${s.padEnd(4)} ${g[s].$value.hex}  oklch(${g[s].$value.components.join(' ')})`);
    }
  } else if (mode === '--write' || mode === '--check') {
    const raw = readFileSync(TOKENS, 'utf8');
    const json = JSON.parse(raw);
    for (const [k, g] of Object.entries(scales)) json.primitive.color[k] = { $type: 'color', ...g };
    const next = JSON.stringify(json, null, 2) + '\n';
    if (mode === '--check') {
      if (next !== raw) { console.error('tokens.json diverge do gerador de escalas. Rode: node design/tokens/scales.mjs --write'); process.exit(1); }
      console.log('Escalas de tokens.json conferem com o gerador.');
    } else {
      writeFileSync(TOKENS, next);
      console.log('primitive.color.{violet,teal,green,coral,gold,neutral} atualizados em tokens.json');
    }
  } else {
    console.error(`Opção desconhecida: ${mode}`); process.exit(2);
  }
}

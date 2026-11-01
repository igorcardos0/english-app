#!/usr/bin/env node
// Desenha os ícones novos em pixel art (fonte autoral, sem dependências) e grava em public/brand/icons/:
//   - games/game-<slug>.svg  (9 jogos novos, grade 64)
//   - features/chat.svg      (grade 64)
//   - ui/<glifo>.svg         (40 glifos, viewBox 24, unidades de 2 px = grade efetiva 12x12, currentColor)
//
// Uso: node design/scripts/draw-icons.mjs
// Depois rode normalize-grid, SVGO e make-on-dark (ver docs/design/icones.md).
//
// Método: cada objeto é pintado com preenchimentos numa camada, recebe contorno Night Navy de 2 px por
// dilatação (vizinhança de 4, o que chanfra os cantos como nos ícones existentes) e é colado sobre a cena.
// A saída tem um <path> por cor, só com retângulos inteiros "Mx yhWvHh-Wz" (retângulos gulosos por cor).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ICONS = path.join(ROOT, 'public', 'brand', 'icons');

// Paleta: 8 cores da marca + tons derivados que já existem nos ícones importados.
const C = {
  N: '#14122B', // Night Navy (contorno)
  W: '#F6F4FF', // Cloud White
  L: '#D7D0F6', // sombra do branco (match-pairs)
  V: '#6C4CFF', // Bit Violet
  v: '#5725E9', // violeta escuro (memory)
  h: '#9073F5', // violeta claro (match-pairs)
  T: '#14B8A6', // Byte Teal
  t: '#01878A', // teal escuro (review)
  G: '#2BD67B', // Level Green
  g: '#0FB06E', // verde escuro (match-pairs)
  R: '#FF5A6E', // Glitch Coral
  r: '#F63356', // coral escuro (heart-full)
  k: '#FC7B8B', // coral claro (heart-full)
  Y: '#FFC233', // XP Gold
  y: '#F69E05', // ouro escuro (timer)
  c: '#FCF2CE', // ouro claro (timer)
  P: '#8C88A8', // Pixel Gray
  p: '#56556B', // cinza escuro (memory)
  S: '#4CC9E2', // azul-vidro (photo-match)
};
const SHADE = { W: 'L', V: 'v', T: 't', G: 'g', R: 'r', Y: 'y' };

// ---------- camada de pixels ----------
class Px {
  constructor(w, h) { this.w = w; this.h = h; this.p = new Array(w * h).fill(null); }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  get(x, y) { return this.in(x, y) ? this.p[y * this.w + x] : null; }
  set(x, y, c) { if (this.in(x, y)) this.p[y * this.w + x] = c; return this; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  /** retângulo com cantos chanfrados em 1 px */
  rrect(x, y, w, h, c) { this.rect(x, y, w, h, c); for (const [i, j] of [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]]) this.set(i, j, null); return this; }
  disc(cx, cy, r, c) {
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
      for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++)
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) this.set(x, y, c);
    return this;
  }
  /** desenho ASCII: cada caractere é uma chave da paleta; '.' e ' ' são vazios */
  sprite(x, y, rows, s = 1) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.' && ch !== ' ') this.rect(x + i * s, y + j * s, s, s, ch); }));
    return this;
  }
  text(x, y, str, c, s = 1, gap = 1) {
    let cx = x;
    for (const ch of str) {
      const g = FONT[ch];
      if (!g) throw new Error(`glifo sem fonte: ${ch}`);
      g.forEach((row, j) => [...row].forEach((b, i) => { if (b === '#') this.rect(cx + i * s, y + j * s, s, s, c); }));
      cx += (g[0].length + gap) * s;
    }
    return this;
  }
  /** sombreia a borda inferior (2 px) e direita (1 px) de cada cor que tem tom escuro */
  shade() {
    const out = this.p.slice();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = this.get(x, y); const s = SHADE[c];
      if (!s) continue;
      const edge = this.get(x, y + 1) === null || this.get(x, y + 2) === null || this.get(x + 1, y) === null;
      if (edge) out[y * this.w + x] = s;
    }
    this.p = out; return this;
  }
  /** contorno navy de `t` px: 1º anel com 8 vizinhos (diagonais firmes), demais com 4 (canto chanfrado) */
  outlined(t = 2, color = 'N') {
    let mask = this.p.map((c) => c !== null);
    const res = this.p.slice();
    for (let k = 0; k < t; k++) {
      const next = mask.slice();
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        if (mask[y * this.w + x]) continue;
        const n = (k === 0 ? N8 : N4).some(([dx, dy]) => this.in(x + dx, y + dy) && mask[(y + dy) * this.w + x + dx]);
        if (n) { next[y * this.w + x] = true; res[y * this.w + x] = color; }
      }
      mask = next;
    }
    const o = new Px(this.w, this.h); o.p = res; return o;
  }
  paste(layer) { layer.p.forEach((c, i) => { if (c !== null) this.p[i] = c; }); return this; }
}

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const N8 = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]];

// Fonte 3x5 (maiúsculas, dígitos e sinais usados nos desenhos; N com 4 colunas para não virar "n")
const FONT = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], C: ['.##', '#..', '#..', '#..', '.##'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'], E: ['###', '#..', '##.', '#..', '###'], G: ['.##', '#..', '#.#', '#.#', '.##'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'], I: ['###', '.#.', '.#.', '.#.', '###'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'], P: ['###', '#.#', '###', '#..', '#..'], Q: ['.#.', '#.#', '#.#', '##.', '.##'],
  S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'], U: ['#.#', '#.#', '#.#', '#.#', '###'],
  W: ['#.#', '#.#', '###', '###', '#.#'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'], Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
  Z: ['###', '..#', '.#.', '#..', '###'], '?': ['##.', '..#', '.#.', '...', '.#.'], '!': ['.#.', '.#.', '.#.', '...', '.#.'],
  1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'], 3: ['##.', '..#', '.#.', '..#', '##.'],
};

// ---------- saída SVG ----------
function rects(px, color) {
  const used = new Uint8Array(px.w * px.h); const out = [];
  for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) {
    const i = y * px.w + x;
    if (used[i] || px.p[i] !== color) continue;
    let w = 1; while (x + w < px.w && !used[i + w] && px.p[i + w] === color) w++;
    let h = 1;
    grow: while (y + h < px.h) {
      for (let k = 0; k < w; k++) { const j = (y + h) * px.w + x + k; if (used[j] || px.p[j] !== color) break grow; }
      h++;
    }
    for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) used[(y + b) * px.w + x + a] = 1;
    out.push([x, y, w, h]);
  }
  return out;
}
const d = (rs, s = 1) => rs.map(([x, y, w, h]) => `M${x * s} ${y * s}h${w * s}v${h * s}h-${w * s}z`).join('');

function svgColor(px) {
  const order = [...new Set(px.p.filter(Boolean))];
  const paths = order.map((k) => `<path fill="${C[k]}" d="${d(rects(px, k))}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${px.w} ${px.h}" width="${px.w}" height="${px.h}" shape-rendering="crispEdges">${paths}</svg>\n`;
}
function svgGlyph(rows) {
  const px = new Px(12, 12);
  if (rows.length !== 12 || rows.some((r) => r.length !== 12)) throw new Error('glifo precisa ser 12x12');
  rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') px.set(i, j, 'N'); }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" shape-rendering="crispEdges"><path fill="currentColor" d="${d(rects(px, 'N'), 2)}"/></svg>\n`;
}
const write = (rel, s) => { const f = path.join(ICONS, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };

// ---------- peças reutilizadas ----------
const G64 = () => new Px(64, 64);
const layer = (fn) => { const l = G64(); fn(l); return l; };
const sticker = (scene, fn, { shade = true } = {}) => { const l = layer(fn); if (shade) l.shade(); scene.paste(l.outlined(2)); return scene; };

const HEART = [
  '..RRR...RRR..',
  '.RkkRR.RRRRR.',
  'RkWRRRRRRRRRR',
  'RkRRRRRRRRRRR',
  'RRRRRRRRRRRRR',
  '.RRRRRRRRRRR.',
  '..RRRRRRRRR..',
  '...RRRRRRR...',
  '....RRRRR....',
  '.....RRR.....',
  '......R......',
];
const BOLT = [
  '........YYYYYY',
  '.......YcYYYY.',
  '.......cYYYY..',
  '......YcYYY...',
  '......cYYY....',
  '.....YcYYY....',
  '.....cYYY.....',
  '....YcYYYYYYYY',
  '....cYYYYYYYy.',
  '...YYYYYYYYy..',
  '........YYy...',
  '........YYy...',
  '.......YYy....',
  '.......YY.....',
  '......YYy.....',
  '......YY......',
  '.....YY.......',
  '.....Y........',
];

// ---------- jogos ----------
const games = {};

games['word-search'] = () => {
  const s = G64();
  sticker(s, (l) => l.rrect(6, 6, 42, 42, 'W'));
  // palavra encontrada: faixa violeta atrás da primeira linha
  s.rrect(9, 8, 36, 14, 'V').rect(9, 20, 36, 2, 'v');
  s.text(13, 10, 'CAT', 'W', 2, 1.5);
  s.text(13, 23, 'XOE', 'p', 2, 1.5);
  s.text(13, 35, 'BUZ', 'p', 2, 1.5);
  // lupa
  sticker(s, (l) => {
    l.disc(42, 42, 9, 'Y').disc(42, 42, 6, 'S');
    l.rect(38, 38, 3, 2, 'W').rect(38, 40, 2, 2, 'W');
    for (let k = 0; k < 5; k++) l.rect(48 + k, 48 + k, 4, 4, 'V');
  }, { shade: false });
  return s;
};

games.hangman = () => {
  const s = G64();
  sticker(s, (l) => l.rrect(5, 17, 50, 38, 'W'));
  for (const x of [8, 24, 40]) s.rect(x, 45, 12, 3, 'N');
  s.text(24, 22, 'A', 'V', 4);
  sticker(s, (l) => l.sprite(44, 5, HEART));
  return s;
};

games['word-scramble'] = () => {
  const s = G64();
  const tile = (x, y) => sticker(s, (l) => { l.rrect(x, y, 14, 15, 'Y'); l.rect(x + 1, y + 1, 3, 1, 'c').rect(x + 1, y + 2, 1, 2, 'c'); });
  const letter = (x, y, ch) => s.text(x + 4, y + 2, ch, 'N', 2);
  [[7, 25, 'T'], [25, 25, 'A'], [43, 25, 'C']].forEach(([x, y, ch]) => { tile(x, y); letter(x, y, ch); });
  // seta de cima: do 1º para o 3º bloco (violeta)
  sticker(s, (l) => {
    l.rect(13, 10, 2, 9, 'V').rect(13, 10, 38, 2, 'V').rect(49, 10, 2, 7, 'V');
    l.rect(46, 16, 8, 1, 'V').rect(47, 17, 6, 1, 'V').rect(48, 18, 4, 1, 'V').rect(49, 19, 2, 1, 'V');
  }, { shade: false });
  // seta de baixo: do 3º para o 1º bloco (teal)
  sticker(s, (l) => {
    l.rect(49, 46, 2, 8, 'T').rect(13, 52, 38, 2, 'T').rect(13, 47, 2, 7, 'T');
    l.rect(10, 46, 8, 1, 'T').rect(11, 45, 6, 1, 'T').rect(12, 44, 4, 1, 'T').rect(13, 43, 2, 1, 'T');
  }, { shade: false });
  return s;
};

games['quick-quiz'] = () => {
  const s = G64();
  sticker(s, (l) => {
    l.rect(22, 8, 10, 5, 'Y').rect(25, 13, 4, 6, 'P');
    l.disc(27, 37, 17, 'W');
  });
  s.rect(23, 9, 3, 1, 'c');
  s.text(21, 27, '?', 'V', 4);
  sticker(s, (l) => l.sprite(43, 20, BOLT), { shade: false });
  return s;
};

games['fill-blank'] = () => {
  const s = G64();
  sticker(s, (l) => l.rrect(7, 11, 50, 42, 'W'));
  const bar = (x, y, w) => s.rect(x, y, w, 4, 'P');
  bar(12, 17, 11); bar(27, 17, 13); bar(44, 17, 8);
  bar(12, 30, 7); bar(47, 30, 5);
  bar(12, 43, 17); bar(33, 43, 10);
  // lacuna destacada com cursor de texto
  sticker(s, (l) => l.rrect(23, 26, 19, 12, 'Y'), { shade: false });
  s.rect(27, 28, 2, 8, 'V');
  return s;
};

games.crossword = () => {
  const s = G64();
  const ox = 8, oy = 8, P = 9;
  const cells = [];
  for (let c = 0; c < 5; c++) cells.push([c, 1]);
  for (let r = 0; r < 5; r++) if (r !== 1) cells.push([3, r]);
  for (const r of [2, 3]) cells.push([0, r]);
  for (const [c, r] of cells) s.rect(ox + c * P, oy + r * P, P + 2, P + 2, 'N');
  for (const [c, r] of cells) {
    const x = ox + c * P + 2, y = oy + r * P + 2;
    const hit = c === 3 && r === 1;
    s.rect(x, y, 7, 7, hit ? 'T' : 'W').rect(x, y + 6, 7, 1, hit ? 't' : 'L');
  }
  const letters = { '0,1': 'B', '1,1': 'Y', '2,1': 'T', '3,1': 'E', '4,1': 'S', '3,2': 'X', '0,2': 'O' };
  for (const [k, ch] of Object.entries(letters)) {
    const [c, r] = k.split(',').map(Number);
    s.text(ox + c * P + 4, oy + r * P + 3, ch, c === 3 && r === 1 ? 'W' : 'N', 1);
  }
  return s;
};

games['sentence-order'] = () => {
  const s = G64();
  const rows = [[8, 32, 'V', '1'], [26, 22, 'T', '2'], [44, 30, 'G', '3']];
  for (const [y, w, col, n] of rows) {
    sticker(s, (l) => l.rrect(5, y, 13, 13, 'Y'));
    s.text(8, y + 1, n, 'N', 2);
    sticker(s, (l) => l.rrect(22, y, w, 13, col));
    s.rect(25, y + 4, w - 9, 2, 'W').rect(25, y + 7, Math.round((w - 9) * 0.6), 2, 'W');
  }
  return s;
};

games['true-false'] = () => {
  const s = G64();
  sticker(s, (l) => { l.rrect(8, 14, 48, 36, 'G'); l.rect(33, 14, 23, 36, 'R').set(55, 14, null).set(55, 49, null); });
  s.rect(31, 14, 2, 36, 'N');
  s.sprite(12, 27, [
    '...........NNN',
    '..........NNN.',
    '.........NNN..',
    'NNN.....NNN...',
    '.NNN...NNN....',
    '..NNN.NNN.....',
    '...NNNNN......',
    '....NNN.......',
    '.....N........',
  ]);
  s.sprite(39, 26, [
    'NN.......NN',
    'NNN.....NNN',
    '.NNN...NNN.',
    '..NNN.NNN..',
    '...NNNNN...',
    '....NNN....',
    '...NNNNN...',
    '..NNN.NNN..',
    '.NNN...NNN.',
    'NNN.....NNN',
    'NN.......NN',
  ]);
  return s;
};

games['type-translation'] = () => {
  const s = G64();
  sticker(s, (l) => l.rrect(6, 6, 18, 15, 'W'));
  s.text(8, 9, 'PT', 'N', 2, 1);
  sticker(s, (l) => l.rrect(38, 6, 20, 15, 'V'));
  s.text(40, 9, 'EN', 'W', 2, 1);
  sticker(s, (l) => {
    l.rect(28, 12, 3, 3, 'Y');
    l.rect(31, 9, 1, 9, 'Y').rect(32, 10, 1, 7, 'Y').rect(33, 11, 1, 5, 'Y').rect(34, 12, 1, 3, 'Y');
  }, { shade: false });
  sticker(s, (l) => l.rrect(6, 30, 52, 24, 'W'));
  s.text(11, 37, 'GO', 'N', 2, 1);
  s.rect(27, 35, 2, 14, 'V');
  return s;
};

// ---------- feature: chat entre alunos ----------
const chat = () => {
  const s = G64();
  sticker(s, (l) => {
    l.rrect(5, 5, 36, 28, 'W');
    l.rect(10, 33, 9, 2, 'W').rect(10, 35, 6, 2, 'W').rect(10, 37, 3, 2, 'W');
  });
  s.text(11, 13, 'HI!', 'V', 2, 1);
  const person = (cx, cy, col) => sticker(s, (l) => {
    l.disc(cx, cy, 5.5, col);
    l.rrect(cx - 8, cy + 8, 16, 11, col).rect(cx - 7, cy + 7, 14, 1, col);
  });
  person(49, 33, 'G');
  person(37, 39, 'Y');
  return s;
};

// ---------- glifos de UI (12x12 unidades de 2 px) ----------
const flipH = (rows) => rows.map((r) => [...r].reverse().join(''));
const E = '............';
const GLYPHS = {
  'arrow-left': [E, E, '....#.......', '...#........', '..#.........', '.#########..', '..#.........', '...#........', '....#.......', E, E, E],
  'chevron-left': [E, E, '.......#....', '......#.....', '.....#......', '....#.......', '.....#......', '......#.....', '.......#....', E, E, E],
  'chevron-down': [E, E, E, E, '..#.....#...', '...#...#....', '....#.#.....', '.....#......', E, E, E, E],
  close: [E, E, '..#......#..', '...#....#...', '....#..#....', '.....##.....', '.....##.....', '....#..#....', '...#....#...', '..#......#..', E, E],
  plus: [E, '.....#......', '.....#......', '.....#......', '.....#......', '.#########..', '.....#......', '.....#......', '.....#......', '.....#......', E, E],
  check: [E, E, '.........#..', '........#...', '.......#....', '.#....#.....', '..#..#......', '...##.......', E, E, E, E],
  search: [E, '...####.....', '..#....#....', '.#......#...', '.#......#...', '.#......#...', '.#......#...', '..#....#....', '...####.#...', '.........#..', '..........#.', E],
  copy: [E, '....#######.', '....#.....#.', '....#.....#.', '.#######..#.', '.#.....#..#.', '.#.....#..#.', '.#.....####.', '.#.....#....', '.#.....#....', '.#######....', E],
  'more-vertical': [E, '.....##.....', '.....##.....', E, E, '.....##.....', '.....##.....', E, E, '.....##.....', '.....##.....', E],
  send: [E, '.##.........', '.#.##.......', '.#...##.....', '.#.....##...', '.#########..', '.#.....##...', '.#...##.....', '.#.##.......', '.##.........', E, E],
  flag: [E, '..########..', '..#......#..', '..#......#..', '..#......#..', '..########..', '..#.........', '..#.........', '..#.........', '..#.........', '..#.........', E],
  block: [E, '....####....', '..##....##..', '..#.....##..', '.#.....#..#.', '.#....#...#.', '.#...#....#.', '.#..#.....#.', '..##.....#..', '..##....##..', '....####....', E],
  trash: [E, '....####....', '.##########.', '..#......#..', '..#.#..#.#..', '..#.#..#.#..', '..#.#..#.#..', '..#.#..#.#..', '..#.#..#.#..', '..#......#..', '..########..', E],
  edit: [E, '........##..', '.......#..#.', '......#..#..', '.....#..#...', '....#..#....', '...#..#.....', '..#..#......', '.#..#.......', '.#.#........', '.##.........', E],
  eye: [E, E, E, '....####....', '..##....##..', '.#...##...#.', '.#...##...#.', '..##....##..', '....####....', E, E, E],
  lightbulb: [E, '....####....', '...#....#...', '..#......#..', '..#......#..', '..#......#..', '...#....#...', '....#..#....', '....####....', '....#..#....', '.....##.....', E],
  shuffle: [E, E, '.........#..', '.##....####.', '...#..#..#..', '....##......', '....##......', '...#..#..#..', '.##....####.', '.........#..', E, E],
  skip: [E, '..#......#..', '..##.....#..', '..#.#....#..', '..#..#...#..', '..#...#..#..', '..#..#...#..', '..#.#....#..', '..##.....#..', '..#......#..', E, E],
  undo: [E, '...#........', '..#.........', '.#######....', '..#.....##..', '...#......#.', '..........#.', '..........#.', '.........#..', '.....####...', E, E],
  refresh: [E, '...#####.#..', '..#.....##..', '.#.....###..', '.#..........', '.#..........', '.#........#.', '.#........#.', '..#......#..', '...######...', E, E],
  info: [E, '....###.....', '..##...##...', '..#..#..#...', '.#.......#..', '.#...#...#..', '.#...#...#..', '..#..#..#...', '..##...##...', '....###.....', E, E],
  warning: [E, '.....#......', '....#.#.....', '....#.#.....', '...#...#....', '...#.#.#....', '..#..#..#...', '..#.....#...', '.#...#...#..', '.#.......#..', '.#########..', E],
  mail: [E, E, '.##########.', '.##......##.', '.#.#....#.#.', '.#..#..#..#.', '.#...##...#.', '.#........#.', '.#........#.', '.##########.', E, E],
  lock: [E, '....####....', '...#....#...', '...#....#...', '...#....#...', '..########..', '..#......#..', '..#..##..#..', '..#..##..#..', '..#......#..', '..########..', E],
  user: [E, '....####....', '...#....#...', '...#....#...', '...#....#...', '....####....', E, '...######...', '..#......#..', '.#........#.', '.##########.', E],
  users: [E, '........##..', '...##..#..#.', '..#..#.#..#.', '..#..#..##..', '...##.......', '.......###..', '..####....#.', '.#....#...#.', '.#....#...#.', '.######.###.', E],
  shield: [E, '.##########.', '.#........#.', '.#........#.', '.#........#.', '.#........#.', '.#........#.', '..#......#..', '...#....#...', '....#..#....', '.....##.....', E],
  'clipboard-list': ['....####....', '.####..####.', '.#..####..#.', '.#........#.', '.#.#.####.#.', '.#........#.', '.#.#.####.#.', '.#........#.', '.#.#.####.#.', '.#........#.', '.##########.', E],
  book: [E, E, '.###....###.', '.#..#..#..#.', '.#...##...#.', '.#...##...#.', '.#...##...#.', '.#...##...#.', '.#...##...#.', '.###.##.###.', '....####....', E],
  sliders: [E, '...###......', '.###.######.', '...###......', E, '.......###..', '.######.###.', '.......###..', E, '....###.....', '.####.#####.', '....###.....'],
  download: [E, '.....#......', '.....#......', '.....#......', '..#..#..#...', '...#.#.#....', '....###.....', '.....#......', '.#.......#..', '.#.......#..', '.#########..', E],
  'share-ios': [E, '.....#......', '....#.#.....', '...#.#.#....', '.....#......', '.###.#.###..', '.#...#...#..', '.#.......#..', '.#.......#..', '.#.......#..', '.#########..', E],
  'add-to-home': [E, '..#######...', '.#.......#..', '.#...#...#..', '.#...#...#..', '.#.#####.#..', '.#...#...#..', '.#...#...#..', '.#.......#..', '..#######...', E, E],
  hash: [E, '....#..#....', '....#..#....', '....#..#....', '.##########.', '....#..#....', '....#..#....', '.##########.', '....#..#....', '....#..#....', '....#..#....', E],
  message: [E, '..########..', '.#........#.', '.#.######.#.', '.#........#.', '.#.####...#.', '.#........#.', '..########..', '...##.......', '...#........', E, E],
  timer: [E, '....###.....', '.....#......', '....###.....', '..##...##...', '.#.......#..', '.#...#...#..', '.#...#...#..', '.#...##..#..', '.#.......#..', '..##...##...', '....###.....'],
};
GLYPHS['arrow-right'] = flipH(GLYPHS['arrow-left']).map((r) => r.slice(1) + '.');
GLYPHS['chevron-right'] = flipH(GLYPHS['chevron-left']);
// "-off": desenho base + barra diagonal de 1 unidade (1,1)->(10,10), com 1 unidade de folga à direita da barra
const slash = (rows) => rows.map((r, y) => [...r].map((ch, x) => (x === y && x >= 1 && x <= 10 ? '#' : x === y + 1 && y >= 1 && y <= 9 ? '.' : ch)).join(''));
GLYPHS['eye-off'] = slash(GLYPHS.eye);
GLYPHS['wifi-off'] = slash([E, E, '...######...', '..#......#..', '.#........#.', '....####....', '...#....#...', E, '.....##.....', '.....##.....', E, E]);

// ---------- gravação ----------
for (const [slug, fn] of Object.entries(games)) write(`games/game-${slug}.svg`, svgColor(fn()));
write('features/chat.svg', svgColor(chat()));
for (const [name, rows] of Object.entries(GLYPHS)) write(`ui/${name}.svg`, svgGlyph(rows));
console.log(`draw-icons: ${Object.keys(games).length} jogos, 1 feature, ${Object.keys(GLYPHS).length} glifos`);

// Utilitários para SVG pixel (só retângulos inteiros "Mx yhWvHh-Wz", um <path fill> por cor). Node puro.

const RECT = /M(-?\d+) (-?\d+)h(\d+)v(\d+)h-(\d+)z/g;

/** Lê um SVG pixel e devolve a grade { w, h, px: Array<string|null> } com a cor (#RRGGBB) de cada pixel. */
export function parsePixelSvg(svg) {
  const vb = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
  if (!vb) throw new Error('viewBox "0 0 L A" ausente');
  const w = +vb[1], h = +vb[2];
  const px = new Array(w * h).fill(null);
  for (const m of svg.matchAll(/<path\b([^>]*)\/?>/g)) {
    const attrs = m[1];
    const fill = attrs.match(/\sfill="([^"]*)"/)?.[1];
    const d = attrs.match(/\sd="([^"]*)"/)?.[1];
    if (!fill || !d) throw new Error('path sem fill ou d');
    for (const [, x, y, rw, rh] of d.matchAll(RECT))
      for (let j = 0; j < +rh; j++) for (let i = 0; i < +rw; i++) {
        const X = +x + i, Y = +y + j;
        if (X >= 0 && Y >= 0 && X < w && Y < h) px[Y * w + X] = fill.toUpperCase();
      }
  }
  return { w, h, px };
}

/** Decompõe cada cor em retângulos (guloso: corrida horizontal, depois cresce para baixo). */
export function toRects({ w, h, px }, color) {
  const used = new Uint8Array(w * h); const out = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (used[i] || px[i] !== color) continue;
    let rw = 1; while (x + rw < w && !used[i + rw] && px[i + rw] === color) rw++;
    let rh = 1;
    grow: while (y + rh < h) {
      for (let k = 0; k < rw; k++) { const j = (y + rh) * w + x + k; if (used[j] || px[j] !== color) break grow; }
      rh++;
    }
    for (let b = 0; b < rh; b++) for (let a = 0; a < rw; a++) used[(y + b) * w + x + a] = 1;
    out.push(`M${x} ${y}h${rw}v${rh}h-${rw}z`);
  }
  return out.join('');
}

/** Gera o SVG pixel (cores na ordem da primeira ocorrência, de cima para baixo). */
export function emitPixelSvg(grid) {
  const colors = [...new Set(grid.px.filter(Boolean))];
  const paths = colors.map((c) => `<path fill="${c}" d="${toRects(grid, c)}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${grid.w}" height="${grid.h}" shape-rendering="crispEdges" viewBox="0 0 ${grid.w} ${grid.h}">${paths}</svg>\n`;
}

/** Luminância relativa WCAG 2.x de #RRGGBB. */
export function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

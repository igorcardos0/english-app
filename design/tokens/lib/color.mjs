// Matemática de cor do BitEnglish — sem dependências.
// sRGB (hex) <-> OKLab <-> OKLCH (Björn Ottosson), mapeamento de gamut por redução de croma
// (L e H constantes) e luminância relativa / razão de contraste WCAG 2.x.

const clamp01 = (x) => Math.min(1, Math.max(0, x));

export function hexToRgb(hex) {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex);
  if (!m) throw new Error(`hex inválido: ${hex}`);
  const n = parseInt(m[1], 16);
  return {
    r: ((n >> 16) & 255) / 255,
    g: ((n >> 8) & 255) / 255,
    b: (n & 255) / 255,
    a: m[2] ? parseInt(m[2], 16) / 255 : 1,
  };
}

export function rgbToHex({ r, g, b }) {
  const h = (v) => Math.round(clamp01(v) * 255).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`.toUpperCase();
}

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function rgbToOklab({ r, g, b }) {
  const R = toLinear(r), G = toLinear(g), B = toLinear(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

/** OKLab -> sRGB não limitado (pode sair de [0,1] fora do gamut). */
export function oklabToRgbUnclamped({ L, a, b }) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return {
    r: toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  };
}

export function oklchToOklab({ L, C, H }) {
  const h = (H * Math.PI) / 180;
  return { L, a: C * Math.cos(h), b: C * Math.sin(h) };
}

export function hexToOklch(hex) {
  const { L, a, b } = rgbToOklab(hexToRgb(hex));
  const C = Math.sqrt(a * a + b * b);
  let H = (Math.atan2(b, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return { L, C, H: C < 1e-4 ? 0 : H };
}

const inGamut = ({ r, g, b }, eps = 1e-6) =>
  r >= -eps && r <= 1 + eps && g >= -eps && g <= 1 + eps && b >= -eps && b <= 1 + eps;

/**
 * Mapeia OKLCH para dentro do gamut sRGB reduzindo só o croma (busca binária),
 * mantendo L e H. Retorna { L, C, H, hex }.
 */
export function gamutMapOklch({ L, C, H }) {
  let lo = 0, hi = C;
  if (inGamut(oklabToRgbUnclamped(oklchToOklab({ L, C, H })))) lo = C;
  else {
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklabToRgbUnclamped(oklchToOklab({ L, C: mid, H })))) lo = mid;
      else hi = mid;
    }
  }
  const rgb = oklabToRgbUnclamped(oklchToOklab({ L, C: lo, H }));
  return { L, C: lo, H, hex: rgbToHex(rgb) };
}

/** Luminância relativa WCAG 2.x a partir de hex (#RRGGBB). */
export function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function contrastRatio(hexA, hexB) {
  const a = relativeLuminance(hexA), b = relativeLuminance(hexB);
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/** Compõe uma cor com alfa sobre um fundo opaco (em sRGB, como o navegador). */
export function compositeOver(fg, alpha, bgHex) {
  const f = hexToRgb(fg), b = hexToRgb(bgHex);
  return rgbToHex({
    r: f.r * alpha + b.r * (1 - alpha),
    g: f.g * alpha + b.g * (1 - alpha),
    b: f.b * alpha + b.b * (1 - alpha),
  });
}

export const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;

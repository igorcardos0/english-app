// Leitura, validação e resolução de tokens W3C DTCG (Format Module 2025.10) — sem dependências.
// Usado por build.mjs e contrast.mjs.

import { readFileSync } from 'node:fs';
import { hexToRgb, rgbToHex, gamutMapOklch } from './color.mjs';

export const EXT = 'app.bitenglish';
export const LAYERS = ['primitive', 'semantic', 'component'];
export const MODES = ['dark', 'reduced-motion'];

export class TokenError extends Error {}

const ALIAS_RE = /^\{([^{}]+)\}$/;
const COLOR_SPACES = new Set(['srgb', 'srgb-linear', 'hsl', 'hwb', 'lab', 'lch', 'oklab', 'oklch', 'display-p3', 'a98-rgb', 'prophoto-rgb', 'rec2020', 'xyz-d65', 'xyz-d50']);
const FONT_WEIGHT_ALIASES = {
  thin: 100, hairline: 100, 'extra-light': 200, 'ultra-light': 200, light: 300, normal: 400, regular: 400, book: 400,
  medium: 500, 'semi-bold': 600, 'demi-bold': 600, bold: 700, 'extra-bold': 800, 'ultra-bold': 800, black: 900, heavy: 900,
  'extra-black': 950, 'ultra-black': 950,
};
const TYPES = new Set(['color', 'dimension', 'duration', 'number', 'fontFamily', 'fontWeight', 'cubicBezier', 'shadow', 'typography', 'strokeStyle']);

export function isAlias(v) {
  return typeof v === 'string' && ALIAS_RE.test(v);
}
export function aliasPath(v) {
  return ALIAS_RE.exec(v)[1];
}

/** Carrega tokens.json e devolve { root, tokens: Map<path, {path, layer, type, token}> } em ordem de documento. */
export function loadTokens(file) {
  let root;
  try {
    root = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    throw new TokenError(`tokens.json inválido: ${e.message}`);
  }
  for (const l of LAYERS) if (!root[l]) throw new TokenError(`camada obrigatória ausente: "${l}"`);
  const tokens = new Map();
  const walk = (node, path, inheritedType) => {
    if (node === null || typeof node !== 'object' || Array.isArray(node)) throw new TokenError(`${path.join('.')}: grupo ou token deve ser objeto`);
    const type = node.$type ?? inheritedType;
    if ('$value' in node) {
      const p = path.join('.');
      if (!type) throw new TokenError(`${p}: sem $type (nem herdado do grupo)`);
      if (!TYPES.has(type)) throw new TokenError(`${p}: $type desconhecido "${type}"`);
      tokens.set(p, { path: p, layer: path[0], name: path.slice(1), type, token: node });
      return;
    }
    for (const [k, v] of Object.entries(node)) {
      if (k.startsWith('$')) continue;
      if (/[{}.]/.test(k)) throw new TokenError(`${[...path, k].join('.')}: nome com caractere proibido ({ } .)`);
      walk(v, [...path, k], type);
    }
  };
  for (const l of LAYERS) walk(root[l], [l], undefined);
  return { root, tokens };
}

export function rawValue(entry, mode) {
  const modes = entry.token.$extensions?.[EXT]?.modes;
  if (mode && modes && Object.hasOwn(modes, mode)) return modes[mode];
  return entry.token.$value;
}

export function hasMode(entry, mode) {
  const modes = entry.token.$extensions?.[EXT]?.modes;
  return !!(modes && Object.hasOwn(modes, mode));
}

/**
 * Resolve o valor de um token (aliases recursivos, inclusive dentro de compostos) para um modo.
 * Detecta ciclo e referência quebrada.
 */
export function resolve(tokens, path, mode, stack = []) {
  const entry = tokens.get(path);
  if (!entry) throw new TokenError(`referência quebrada: "{${path}}" (cadeia: ${[...stack, path].join(' → ')})`);
  if (stack.includes(path)) throw new TokenError(`ciclo de alias: ${[...stack, path].join(' → ')}`);
  const next = [...stack, path];
  const deep = (v, expectType) => {
    if (isAlias(v)) {
      const target = aliasPath(v);
      const t = tokens.get(target);
      if (!t) throw new TokenError(`${path}: referência quebrada "${v}" (cadeia: ${next.join(' → ')} → ${target})`);
      if (expectType && t.type !== expectType) throw new TokenError(`${path}: alias "${v}" aponta para $type "${t.type}", esperado "${expectType}"`);
      return resolve(tokens, target, mode, next).value;
    }
    if (Array.isArray(v)) return v.map((x) => deep(x));
    if (v && typeof v === 'object' && !('colorSpace' in v) && !('unit' in v)) {
      const o = {};
      for (const [k, x] of Object.entries(v)) o[k] = deep(x, SUBTYPE[entry.type]?.[k]);
      return o;
    }
    return v;
  };
  const value = deep(rawValue(entry, mode), entry.type);
  validateValue(entry.type, value, path);
  return { entry, value };
}

const SUBTYPE = {
  shadow: { color: 'color', offsetX: 'dimension', offsetY: 'dimension', blur: 'dimension', spread: 'dimension' },
  typography: { fontFamily: 'fontFamily', fontSize: 'dimension', fontWeight: 'fontWeight', letterSpacing: 'dimension', lineHeight: 'number' },
};

const num = (x) => typeof x === 'number' && Number.isFinite(x);

export function validateValue(type, v, path) {
  const fail = (msg) => { throw new TokenError(`${path}: valor inválido para $type "${type}" — ${msg}`); };
  switch (type) {
    case 'color': {
      if (!v || typeof v !== 'object') fail('esperado objeto { colorSpace, components, alpha?, hex? }');
      if (!COLOR_SPACES.has(v.colorSpace)) fail(`colorSpace desconhecido "${v.colorSpace}"`);
      if (!Array.isArray(v.components) || v.components.length !== 3 || !v.components.every((c) => num(c) || c === 'none')) fail('components deve ter 3 números');
      if (v.alpha !== undefined && !(num(v.alpha) && v.alpha >= 0 && v.alpha <= 1)) fail('alpha fora de [0,1]');
      if (v.hex !== undefined && !/^#[0-9a-fA-F]{6}$/.test(v.hex)) fail('hex deve ter 6 dígitos (#RRGGBB)');
      if (v.hex === undefined && !['srgb', 'oklch'].includes(v.colorSpace)) fail('sem hex: só srgb/oklch são convertidos pelo build');
      if (v.colorSpace === 'oklch') {
        const [L, C, H] = v.components;
        if (num(L) && (L < 0 || L > 1)) fail('L fora de [0,1]');
        if (num(C) && C < 0) fail('croma negativo');
        if (num(H) && (H < 0 || H >= 360)) fail('matiz fora de [0,360)');
      }
      if (v.colorSpace === 'srgb' && !v.components.every((c) => c === 'none' || (c >= 0 && c <= 1))) fail('componentes sRGB fora de [0,1]');
      return;
    }
    case 'dimension':
      if (!v || !num(v.value) || !['px', 'rem'].includes(v.unit)) fail('esperado { value: número, unit: "px" | "rem" }');
      return;
    case 'duration':
      if (!v || !num(v.value) || v.value < 0 || !['ms', 's'].includes(v.unit)) fail('esperado { value: número ≥ 0, unit: "ms" | "s" }');
      return;
    case 'number':
      if (!num(v)) fail('esperado número');
      return;
    case 'fontFamily':
      if (!(typeof v === 'string' || (Array.isArray(v) && v.length && v.every((s) => typeof s === 'string')))) fail('esperado string ou lista de strings');
      return;
    case 'fontWeight':
      if (!((num(v) && v >= 1 && v <= 1000) || Object.hasOwn(FONT_WEIGHT_ALIASES, v))) fail('esperado 1–1000 ou alias de peso');
      return;
    case 'cubicBezier':
      if (!Array.isArray(v) || v.length !== 4 || !v.every(num) || v[0] < 0 || v[0] > 1 || v[2] < 0 || v[2] > 1) fail('esperado [x1, y1, x2, y2] com x em [0,1]');
      return;
    case 'shadow': {
      const list = Array.isArray(v) ? v : [v];
      for (const s of list) {
        if (!s || typeof s !== 'object') fail('sombra deve ser objeto');
        validateValue('color', s.color, `${path}.color`);
        for (const k of ['offsetX', 'offsetY', 'blur', 'spread']) validateValue('dimension', s[k], `${path}.${k}`);
        if (s.inset !== undefined && typeof s.inset !== 'boolean') fail('inset deve ser booleano');
      }
      return;
    }
    case 'typography':
      if (!v || typeof v !== 'object') fail('esperado objeto');
      validateValue('fontFamily', v.fontFamily, `${path}.fontFamily`);
      validateValue('dimension', v.fontSize, `${path}.fontSize`);
      validateValue('fontWeight', v.fontWeight, `${path}.fontWeight`);
      validateValue('dimension', v.letterSpacing, `${path}.letterSpacing`);
      validateValue('number', v.lineHeight, `${path}.lineHeight`);
      return;
    case 'strokeStyle':
      if (typeof v !== 'string' && !(v && Array.isArray(v.dashArray))) fail('esperado string ou { dashArray, lineCap }');
      return;
    default:
      fail('tipo não suportado');
  }
}

export function fontWeightNumber(v) {
  return typeof v === 'number' ? v : FONT_WEIGHT_ALIASES[v];
}

/** Cor DTCG → { hex: '#RRGGBB', alpha } (usa o hex de fallback; senão converte srgb/oklch). */
export function colorToHex(c) {
  let hex = c.hex;
  if (!hex) {
    if (c.colorSpace === 'srgb') hex = rgbToHex({ r: c.components[0], g: c.components[1], b: c.components[2] });
    else hex = gamutMapOklch({ L: c.components[0], C: c.components[1], H: c.components[2] }).hex;
  }
  return { hex: hex.toUpperCase(), alpha: c.alpha ?? 1 };
}

export function colorToCss(c) {
  const { hex, alpha } = colorToHex(c);
  if (alpha >= 1) return hex;
  const { r, g, b } = hexToRgb(hex);
  const a = Math.round(alpha * 1000) / 1000;
  return `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)} / ${a})`;
}

/** Nome da variável CSS pública: --bt- + caminho sem a camada, "." → "-". */
export function cssVarName(entry) {
  return `--bt-${entry.name.join('-')}`;
}

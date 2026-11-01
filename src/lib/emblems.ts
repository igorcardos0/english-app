/**
 * Emblemas de turma — módulo puro (sem React, sem Zod), seguro no navegador e no servidor.
 * Allow-list SR-FE-16 / D-A13: `classes.emblem_symbol`/`emblem_color` nunca viram caminho diretamente;
 * só valores desta lista montam o `src`, e qualquer outra coisa cai no emblema padrão.
 */
export const EMBLEM_SYMBOLS = [
  "crown",
  "flame",
  "lightning",
  "mountain",
  "planet",
  "rocket",
  "stars",
  "wave",
] as const;
export const EMBLEM_COLORS = ["full", "gray", "navy"] as const;

export type EmblemSymbol = (typeof EMBLEM_SYMBOLS)[number];
export type EmblemColor = (typeof EMBLEM_COLORS)[number];

export const EMBLEM_SYMBOL_LABELS: Readonly<Record<EmblemSymbol, string>> = Object.freeze({
  crown: "Coroa",
  flame: "Chama",
  lightning: "Raio",
  mountain: "Montanha",
  planet: "Planeta",
  rocket: "Foguete",
  stars: "Estrelas",
  wave: "Onda",
});

export const EMBLEM_COLOR_LABELS: Readonly<Record<EmblemColor, string>> = Object.freeze({
  full: "Colorido",
  gray: "Cinza",
  navy: "Marinho",
});

export const DEFAULT_EMBLEM: { readonly symbol: EmblemSymbol; readonly color: EmblemColor } =
  Object.freeze({ symbol: "stars", color: "full" });

const SYMBOL_SET: ReadonlySet<string> = new Set(EMBLEM_SYMBOLS);
const COLOR_SET: ReadonlySet<string> = new Set(EMBLEM_COLORS);

export function isEmblemSymbol(value: unknown): value is EmblemSymbol {
  return typeof value === "string" && SYMBOL_SET.has(value);
}

export function isEmblemColor(value: unknown): value is EmblemColor {
  return typeof value === "string" && COLOR_SET.has(value);
}

/**
 * "/brand/emblems/<símbolo>-<cor>.svg". Valor fora da allow-list → DEFAULT_EMBLEM (o par inteiro, para nunca
 * misturar um símbolo válido com uma cor inventada). Nunca interpola texto do banco sem passar pela lista.
 */
export function emblemSrc(symbol: unknown, color: unknown): string {
  const valid = isEmblemSymbol(symbol) && isEmblemColor(color);
  const s: EmblemSymbol = valid ? symbol : DEFAULT_EMBLEM.symbol;
  const c: EmblemColor = valid ? color : DEFAULT_EMBLEM.color;
  return `/brand/emblems/${s}-${c}.svg`;
}

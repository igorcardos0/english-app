// V14: nome de arquivo Twemoji canônico + sequência RGI (docs/dados/conteudo.md §8.2).
//
// Forma canônica do Twemoji (função toCodePoint/grabTheRightIcon do jdecked/twemoji): pontos de código em hexadecimal minúsculo,
// sem zeros à esquerda, unidos por "-"; o FE0F (seletor de variação 16) é removido quando a sequência NÃO tem ZWJ (200D).
// A sequência precisa ser emoji RGI segundo o Unicode do runtime (`\p{RGI_Emoji}` com a flag `v`); quando o FE0F foi removido
// do nome (ex.: "2764" → ❤️ = 2764 FE0F), testa-se também a forma com o FE0F reinserido.
// Versão de referência: Twemoji 17 (jdecked/twemoji), que cobre todo emoji RGI do Node 24.
// Opcional: com a env TWEMOJI_DIR apontando para a pasta dos SVG, confere também que <nome>.svg existe.

import { existsSync } from "node:fs";
import { join } from "node:path";

// Construtor em vez de literal: o tsconfig da raiz (target ES2022) não aceita a flag `v` em literal; o Node 24 aceita.
const RGI = new RegExp("^\\p{RGI_Emoji}$", "v");
const ZWJ = 0x200d;
const VS16 = 0xfe0f;
const NAME_SHAPE = /^[0-9a-f]{4,6}(-[0-9a-f]{4,6})*$/;

export interface TwemojiCheck {
  ok: boolean;
  /** Emoji como caractere (forma RGI), quando o nome é válido. */
  char: string | null;
  problem: string | null;
}

function fromCodePoints(cps: readonly number[]): string {
  return String.fromCodePoint(...cps);
}

/** Forma RGI do nome: a sequência como está ou, sem ZWJ, com FE0F reinserido após algum subconjunto de pontos. Null se não for RGI. */
export function rgiString(cps: readonly number[]): string | null {
  const direct = fromCodePoints(cps);
  if (RGI.test(direct)) return direct;
  if (cps.includes(ZWJ) || cps.includes(VS16)) return null;
  const n = cps.length;
  if (n > 8) return null;
  // subconjuntos em ordem crescente de tamanho e de máscara (determinístico); 2^n <= 256
  const masks = Array.from({ length: 1 << n }, (_, m) => m)
    .slice(1)
    .sort((a, b) => popcount(a) - popcount(b) || a - b);
  for (const mask of masks) {
    const seq: number[] = [];
    cps.forEach((cp, i) => {
      seq.push(cp);
      if (mask & (1 << i)) seq.push(VS16);
    });
    const s = fromCodePoints(seq);
    if (RGI.test(s)) return s;
  }
  return null;
}

function popcount(x: number): number {
  let c = 0;
  for (let v = x; v; v &= v - 1) c++;
  return c;
}

export function checkTwemoji(
  name: string,
  twemojiDir: string | undefined = undefined,
): TwemojiCheck {
  const fail = (problem: string): TwemojiCheck => ({ ok: false, char: null, problem });
  if (!NAME_SHAPE.test(name)) return fail(`"${name}" fora do formato hex minúsculo unido por "-"`);
  const parts = name.split("-");
  const cps = parts.map((p) => parseInt(p, 16));
  for (let i = 0; i < cps.length; i++) {
    const cp = cps[i] as number;
    if (cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff))
      return fail(`"${parts[i]}" não é um ponto de código válido`);
    if (cp.toString(16) !== parts[i]) {
      return fail(
        `"${parts[i]}" não está na forma canônica do Twemoji (sem zeros à esquerda: "${cp.toString(16)}")`,
      );
    }
  }
  if (!cps.includes(ZWJ) && cps.includes(VS16)) {
    return fail(
      `sem 200d o Twemoji remove o fe0f do nome: use "${cps
        .filter((c) => c !== VS16)
        .map((c) => c.toString(16))
        .join("-")}"`,
    );
  }
  const char = rgiString(cps);
  if (char === null)
    return fail(
      `"${name}" não é uma sequência de emoji RGI (Unicode do Node ${process.versions.unicode})`,
    );
  if (
    twemojiDir !== undefined &&
    twemojiDir !== "" &&
    !existsSync(join(twemojiDir, `${name}.svg`))
  ) {
    return fail(`arquivo ${name}.svg ausente em TWEMOJI_DIR`);
  }
  return { ok: true, char, problem: null };
}

/** Emoji como caractere para exibição (review.ts). Nome inválido → o próprio nome entre colchetes. */
export function emojiChar(name: string | null): string {
  if (name === null) return "—";
  const r = checkTwemoji(name);
  return r.char ?? `[${name}]`;
}

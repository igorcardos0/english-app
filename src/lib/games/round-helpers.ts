// Utilitários puros dos jogos de opções da frente O2-FE-02.3 (quiz, verdadeiro/falso, complete a frase, imagem → palavra,
// ordene a frase). Determinísticos: toda aleatoriedade vem do `Rng` recebido (contrato O2-FE-02 §4).
import { shuffle, type Rng } from "@/games/engine/random";
import type { GameContent, GameWord } from "@/games/engine/types";

/** Comparação sem diferenciar maiúsculas nem espaços nas pontas. */
export function norm(text: string): string {
  return text.trim().toLocaleLowerCase("en");
}

/**
 * Quantos itens a partida tem: o alvo do jogo limitado por `maxItems` e pelo nº de itens aptos;
 * `null` quando não alcança `minItems` (conteúdo insuficiente).
 */
export function roundSize(content: GameContent, apt: number, target: number): number | null {
  const size = Math.min(target, content.maxItems, apt);
  return size >= Math.max(1, content.minItems) ? size : null;
}

/**
 * Até `count` distratores distintos entre si e diferentes da resposta (comparação por `norm`), na ordem dos grupos:
 * cada grupo é embaralhado e consumido antes do seguinte (ex.: mesma classe gramatical → distratores da palavra → resto).
 */
export function pickDistractors(
  rng: Rng,
  answer: string,
  groups: ReadonlyArray<readonly string[]>,
  count = 3,
): string[] {
  const seen = new Set([norm(answer)]);
  const picked: string[] = [];
  for (const group of groups) {
    for (const candidate of shuffle(rng, group)) {
      if (picked.length >= count) return picked;
      const key = norm(candidate);
      if (key === "" || seen.has(key)) continue;
      seen.add(key);
      picked.push(candidate.trim());
    }
  }
  return picked;
}

/** Opções embaralhadas com a resposta; devolve também o índice dela. */
export function withAnswer(
  rng: Rng,
  answer: string,
  distractors: readonly string[],
): { options: string[]; answerIndex: number } {
  const options = shuffle(rng, [answer, ...distractors]);
  return { options, answerIndex: options.indexOf(answer) };
}

/** Outras palavras do conteúdo, separadas em mesma classe gramatical × demais. */
export function otherWords(
  content: GameContent,
  word: GameWord,
): { same: GameWord[]; rest: GameWord[] } {
  const others = content.words.filter((w) => w.id !== word.id);
  return {
    same: others.filter((w) => w.partOfSpeech === word.partOfSpeech),
    rest: others.filter((w) => w.partOfSpeech !== word.partOfSpeech),
  };
}

/** "4 vidas" / "1 vida" (anúncios dos jogos). */
export { livesText } from "@/games/engine/logic";

/** Id de item único na partida. */
export function itemId(index: number, ref: string | null): string {
  return `${index}:${ref ?? "x"}`;
}

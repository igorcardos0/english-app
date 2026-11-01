/**
 * Os 12 jogos (fonte única do mapa slug × código no banco — docs/design/ux/jogos/README.md).
 * Slug = rota, spec e ícone (`/brand/icons/games/game-<slug>.svg`); `dbCode` = `game_types.code`.
 */
export type Game = {
  slug: string;
  dbCode: string;
  name: string;
  description: string;
};

export const GAMES: readonly Game[] = Object.freeze([
  {
    slug: "memory",
    dbCode: "memory",
    name: "Jogo da memória",
    description: "Ache os pares de palavra e tradução.",
  },
  {
    slug: "word-search",
    dbCode: "word_search",
    name: "Caça-palavras",
    description: "Encontre as palavras escondidas na grade.",
  },
  {
    slug: "hangman",
    dbCode: "hangman",
    name: "Forca",
    description: "Descubra a palavra letra por letra.",
  },
  {
    slug: "word-scramble",
    dbCode: "scramble",
    name: "Palavra embaralhada",
    description: "Coloque as letras na ordem certa.",
  },
  {
    slug: "match-pairs",
    dbCode: "match_pairs",
    name: "Ligar pares",
    description: "Ligue cada palavra à sua tradução.",
  },
  {
    slug: "quick-quiz",
    dbCode: "quick_quiz",
    name: "Quiz relâmpago",
    description: "Escolha a tradução certa antes do tempo acabar.",
  },
  {
    slug: "fill-blank",
    dbCode: "fill_blank",
    name: "Complete a frase",
    description: "Escolha a palavra que falta na frase.",
  },
  {
    slug: "picture-word",
    dbCode: "picture_word",
    name: "Imagem → palavra",
    description: "Veja a imagem e escolha a palavra em inglês.",
  },
  {
    slug: "crossword",
    dbCode: "crossword",
    name: "Palavras cruzadas",
    description: "Preencha a grade com as pistas.",
  },
  {
    slug: "sentence-order",
    dbCode: "sentence_order",
    name: "Ordene a frase",
    description: "Monte a frase com as palavras na ordem certa.",
  },
  {
    slug: "true-false",
    dbCode: "true_false",
    name: "Verdadeiro ou falso",
    description: "Diga se a tradução está certa.",
  },
  {
    slug: "type-translation",
    dbCode: "type_translation",
    name: "Digite a tradução",
    description: "Escreva a palavra em inglês.",
  },
]);

export function gameIconSrc(slug: string, onDark = false): string {
  return `/brand/icons/games/game-${slug}${onDark ? "-on-dark" : ""}.svg`;
}

// Helpers acrescentados na Onda 2 (motor de jogo). O mapa acima continua sendo a fonte única.
const BY_SLUG = new Map(GAMES.map((game) => [game.slug, game]));
const BY_CODE = new Map(GAMES.map((game) => [game.dbCode, game]));

/** Jogo pelo slug da rota (`undefined` se não existe). */
export function gameBySlug(slug: string): Game | undefined {
  return BY_SLUG.get(slug);
}

/** Slug do app a partir de `game_types.code` (`scramble` → `word-scramble`); `undefined` se desconhecido. */
export function slugFromDbCode(code: string): string | undefined {
  return BY_CODE.get(code)?.slug;
}

/** `game_types.code` a partir do slug; `undefined` se desconhecido. */
export function dbCodeFromSlug(slug: string): string | undefined {
  return BY_SLUG.get(slug)?.dbCode;
}

/** Nome do jogo em PT-BR (ou o próprio slug, se desconhecido). */
export function gameName(slug: string): string {
  return BY_SLUG.get(slug)?.name ?? slug;
}

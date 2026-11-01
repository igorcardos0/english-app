import avatarsJson from "../../public/brand/avatars/avatars.json";

/**
 * Allow-list de avatares (SR-FE-16). A chave guardada em `profiles.avatar_key` nunca vira caminho diretamente:
 * só chaves desta lista viram `src`; qualquer outra coisa cai no avatar padrão.
 */
type AvatarEntry = { key: string; file: string; alt: string; selectable: boolean };

const ENTRIES: readonly AvatarEntry[] = avatarsJson;

/** Avatar padrão do banco (`profiles.avatar_key default 'avatar-01'`). */
export const DEFAULT_AVATAR_KEY = "avatar-01";

/** Avatar de conta excluída ou banida ("usuário removido"). Não é selecionável. */
export const REMOVED_AVATAR_SRC = "/brand/avatars/avatar-removed.svg";

const AVATAR_KEY_FORMAT = /^avatar-(0[1-9]|1[0-2])$/;
const BRAND_AVATAR_PATH = /^\/brand\/avatars\/avatar-(0[1-9]|1[0-2])\.svg$/;

export const AVATARS: ReadonlyArray<{ key: string; src: string; alt: string }> = Object.freeze(
  ENTRIES.filter(
    (entry) =>
      entry.selectable && AVATAR_KEY_FORMAT.test(entry.key) && BRAND_AVATAR_PATH.test(entry.file),
  ).map((entry) => Object.freeze({ key: entry.key, src: entry.file, alt: entry.alt })),
);

/** Chaves aceitas em `profiles.avatar_key` (para o schema Zod). */
export const AVATAR_KEYS: readonly string[] = AVATARS.map((avatar) => avatar.key);

const BY_KEY = new Map(AVATARS.map((avatar) => [avatar.key, avatar]));

export function isAvatarKey(key: unknown): key is string {
  return typeof key === "string" && BY_KEY.has(key);
}

export function getAvatar(key: unknown): { key: string; src: string; alt: string } {
  const fallback = BY_KEY.get(DEFAULT_AVATAR_KEY) ?? AVATARS[0];
  if (!fallback) throw new Error("avatars.json sem avatares selecionáveis");
  return (isAvatarKey(key) ? BY_KEY.get(key) : undefined) ?? fallback;
}

/** `src` seguro para a chave: fora da allow-list → avatar padrão. */
export function avatarSrc(key: unknown): string {
  return getAvatar(key).src;
}

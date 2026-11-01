import Image from "next/image";

import { REMOVED_AVATAR_SRC, getAvatar } from "@/lib/avatars";
import { cn } from "@/lib/utils/cn";

export type AvatarSize = "sm" | "md" | "lg";

/** Grade 32 × k (size.avatar-sm|md|lg = 32/64/96 px). */
const PIXELS: Record<AvatarSize, number> = { sm: 32, md: 64, lg: 96 };
const BOX: Record<AvatarSize, string> = {
  sm: "size-avatar-sm",
  md: "size-avatar-md",
  lg: "size-avatar-lg",
};

type AvatarProps = {
  /** `profiles.avatar_key`. Passa pela allow-list (SR-FE-16): chave desconhecida → avatar padrão. */
  avatarKey: unknown;
  size?: AvatarSize;
  /**
   * Nome acessível quando o avatar está sozinho (`alt="{nome}"`). Omitido = decorativo (`alt=""`),
   * para quando o nome já aparece ao lado (componentes.md › Avatar).
   */
  name?: string;
  /** Conta excluída/banida: "usuário removido". */
  removed?: boolean;
  className?: string;
};

/** Retrato pixel do aluno. */
export function Avatar({ avatarKey, size = "md", name, removed = false, className }: AvatarProps) {
  const src = removed ? REMOVED_AVATAR_SRC : getAvatar(avatarKey).src;
  const pixels = PIXELS[size];
  return (
    <span
      className={cn(
        // A borda fica fora da arte: a imagem mantém 32 × k px exatos (sem borrar o pixel).
        "inline-flex shrink-0 overflow-hidden rounded-md border-pixel border-default bg-surface-sunken",
        className,
      )}
    >
      <Image
        src={src}
        width={pixels}
        height={pixels}
        alt={removed ? "Usuário removido" : (name ?? "")}
        unoptimized
        className={cn("pixelated block", BOX[size])}
      />
    </span>
  );
}

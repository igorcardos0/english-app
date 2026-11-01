"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { IllustratedIcon } from "@/components/ui/brand-image";
import type { GameSlug } from "@/games/engine/types";
import { gameName } from "@/lib/games";

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

/**
 * Barra fixa do botão principal da etapa, acima da BottomNav (estudar.md › Etapa): "Jogar {jogo}" ou,
 * com a etapa concluída, "Praticar de novo" (abre a escolha entre os 3 jogos). Offline: desabilitado com motivo.
 */
export function StagePlayBar({
  stageId,
  next,
  games,
  completed,
}: {
  stageId: string;
  next: GameSlug | null;
  games: readonly GameSlug[];
  completed: boolean;
}) {
  const online = useOnline();
  const [choose, setChoose] = useState(false);
  const target = completed ? null : (next ?? games[0] ?? null);

  return (
    <div className="sticky bottom-[calc(var(--bt-size-bottom-nav)+env(safe-area-inset-bottom))] z-(--bt-z-raised) -mx-gutter mt-auto flex flex-col gap-1 bg-canvas px-gutter py-3 lg:bottom-0">
      {!online ? (
        <>
          <Button fullWidth disabled aria-describedby="jogar-offline">
            {completed ? "Praticar de novo" : target ? `Jogar ${gameName(target)}` : "Jogar"}
          </Button>
          <p id="jogar-offline" className="type-body-sm text-fg-muted">
            Conecte-se para jogar.
          </p>
        </>
      ) : completed || !target ? (
        <Button fullWidth onClick={() => setChoose(true)}>
          Praticar de novo
        </Button>
      ) : (
        <ButtonLink href={`/estudar/etapa/${stageId}/jogar/${target}`} fullWidth>
          {`Jogar ${gameName(target)}`}
        </ButtonLink>
      )}
      <Dialog open={choose} onClose={() => setChoose(false)} title="Praticar de novo">
        <ul className="flex flex-col gap-2">
          {games.map((slug) => (
            <li key={slug}>
              <Link
                href={`/estudar/etapa/${stageId}/jogar/${slug}`}
                className="flex min-h-touch-target-comfortable items-center gap-3 rounded-md border-pixel border-default bg-surface px-3 py-2 type-title text-fg no-underline hover:bg-surface-raised"
              >
                <IllustratedIcon path={`games/game-${slug}`} size={64} />
                {gameName(slug)}
              </Link>
            </li>
          ))}
        </ul>
      </Dialog>
    </div>
  );
}

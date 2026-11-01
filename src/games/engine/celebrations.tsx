"use client";

import { useState } from "react";

import { BrandImage } from "@/components/ui/brand-image";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { LottieEffect } from "@/components/ui/lottie-effect";
import { achievementArt, findAchievement } from "@/lib/achievements";

import type { Celebration } from "./logic";

export type CelebrationQueueProps = {
  queue: readonly Celebration[];
  /** Fila acabou (ou foi pulada). `seeAchievements` = o aluno pediu "Ver conquistas". */
  onDone(result: { seeAchievements: boolean }): void;
  /** Sem Lottie (ex.: tela reconstruída depois de recarregar). */
  noLottie?: boolean;
};

/**
 * Fila de celebrações (estudar.md › Resultado da etapa): um Dialog por vez, ordem fixa (conquistas e por último
 * o nível); nenhum avança sozinho; "Pular celebrações" a partir do 2º; Esc = Continuar.
 */
export function CelebrationQueue({ queue, onDone, noLottie = false }: CelebrationQueueProps) {
  const [index, setIndex] = useState(0);
  const [wantsAchievements, setWantsAchievements] = useState(false);
  const current = queue[index];

  function next(seeAchievements = wantsAchievements) {
    if (index + 1 >= queue.length) {
      setIndex(queue.length);
      onDone({ seeAchievements });
    } else {
      setWantsAchievements(seeAchievements);
      setIndex(index + 1);
    }
  }

  function skip() {
    setIndex(queue.length);
    onDone({ seeAchievements: false });
  }

  if (!current) return null;

  const skipLink =
    index >= 1 ? (
      <Button variant="ghost" onClick={skip}>
        Pular celebrações
      </Button>
    ) : null;

  if (current.kind === "achievement") {
    const info = findAchievement(current.code);
    return (
      <Dialog
        key={`a-${current.code}`}
        open
        onClose={() => next()}
        hideCloseButton
        title="Conquista desbloqueada!"
        footer={
          <>
            {skipLink}
            <Button variant="ghost" onClick={() => next(true)}>
              Ver conquistas
            </Button>
            <Button onClick={() => next()} data-autofocus="">
              Continuar
            </Button>
          </>
        }
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="relative flex size-art-md items-center justify-center">
            {noLottie ? null : (
              <LottieEffect name="bit-confetti" size="md" className="absolute inset-0" />
            )}
            <BrandImage src={achievementArt(current.code, true)} width={128} height={128} />
          </div>
          <p className="type-h2 text-fg">{info?.title ?? current.title}</p>
          {info ? <p className="type-body text-fg-muted">{info.criterion}</p> : null}
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      key={`l-${current.level}`}
      open
      onClose={() => next()}
      hideCloseButton
      title={`Você chegou ao Nível ${current.level}!`}
      footer={
        <>
          {skipLink}
          <Button onClick={() => next()} data-autofocus="">
            Continuar
          </Button>
        </>
      }
    >
      <div className="flex flex-col items-center gap-3 text-center">
        {noLottie ? null : <LottieEffect name="level-up" size="lg" />}
        <p className="type-body text-fg-muted">Continue assim: cada etapa conta.</p>
      </div>
    </Dialog>
  );
}

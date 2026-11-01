"use client";

import { useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { ListItemButton } from "@/components/ui/list-item";
import { RadioGroup, type RadioOption } from "@/components/ui/radio-group";
import { useToast } from "@/components/ui/toast";
import {
  GAME_TIMER_LABELS,
  GAME_TIMER_PREFERENCES,
  readGameTimerPreference,
  subscribeToGameTimer,
  writeGameTimerPreference,
  type GameTimerPreference,
} from "@/lib/games/timer-preference";

const OPTIONS: ReadonlyArray<RadioOption<GameTimerPreference>> = GAME_TIMER_PREFERENCES.map(
  (value) => ({ value, label: GAME_TIMER_LABELS[value] }),
);

/**
 * "Mais tempo nos jogos com cronômetro" (perfil-configuracoes.md › Microcopy; jogos/README.md › "Mais tempo"; WCAG 2.2.1).
 * Linha com o valor atual ⇢ Sheet com RadioGroup. Guardado no aparelho (`bt-game-timer`).
 */
export function GameTimerSetting() {
  const current = useSyncExternalStore(
    subscribeToGameTimer,
    readGameTimerPreference,
    () => "default" as const,
  );
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<GameTimerPreference>(current);
  const toast = useToast();

  return (
    <>
      <ListItemButton
        title="Mais tempo nos jogos com cronômetro"
        value={GAME_TIMER_LABELS[current]}
        leading={<Icon name="timer" />}
        aria-haspopup="dialog"
        onClick={() => {
          setValue(current);
          setOpen(true);
        }}
      />
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Mais tempo nos jogos com cronômetro"
        description="Vale para o Quiz relâmpago."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                writeGameTimerPreference(value);
                setOpen(false);
                toast.show("Preferência salva neste aparelho.");
              }}
            >
              Salvar
            </Button>
          </>
        }
      >
        <RadioGroup
          name="cronometro"
          legend="Cronômetro"
          hideLegend
          options={OPTIONS}
          value={value}
          onValueChange={setValue}
        />
      </Dialog>
    </>
  );
}

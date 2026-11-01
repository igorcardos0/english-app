"use client";

import { useSyncExternalStore } from "react";

import { Icon } from "@/components/ui/icon";
import { RadioGroup, type RadioOption } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import {
  applyMotionPreference,
  applyThemePreference,
  readMotionPreference,
  readThemePreference,
  subscribeToPreferences,
  systemPrefersReducedMotion,
  type ThemePreference,
} from "@/lib/theme/preferences";

const THEME_OPTIONS: ReadonlyArray<RadioOption<ThemePreference>> = [
  { value: "system", label: "Sistema" },
  { value: "light", label: "Claro" },
  { value: "dark", label: "Escuro" },
];

/** Tema Sistema/Claro/Escuro: aplica na hora no `<html data-theme>` e guarda no aparelho (`bt-theme`). */
export function ThemeSetting() {
  const theme = useSyncExternalStore(
    subscribeToPreferences,
    readThemePreference,
    () => "system" as const,
  );
  return (
    <div className="px-4 py-3">
      <RadioGroup
        name="tema"
        legend="Tema"
        layout="inline"
        options={THEME_OPTIONS}
        value={theme}
        onValueChange={applyThemePreference}
      />
    </div>
  );
}

/**
 * "Reduzir animações": grava `data-motion="reduce"` (`bt-motion`). Se o aparelho já pede menos movimento,
 * vem ligado e travado (o CSS do sistema já zera as animações; desligar aqui não teria efeito).
 */
export function ReduceMotionSetting() {
  const stored = useSyncExternalStore(
    subscribeToPreferences,
    readMotionPreference,
    () => "system" as const,
  );
  const system = useSyncExternalStore(
    subscribeToPreferences,
    systemPrefersReducedMotion,
    () => false,
  );
  return (
    <Switch
      label="Reduzir animações"
      description="Desliga efeitos, confetes e tremidas. Já vem ligado se o seu aparelho pede menos movimento."
      leading={<Icon name="sliders" />}
      checked={system || stored === "reduce"}
      disabled={system}
      onCheckedChange={(checked) => applyMotionPreference(checked ? "reduce" : "system")}
    />
  );
}

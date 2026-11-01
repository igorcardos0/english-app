"use client";

import { HowToInstallButton } from "@/components/pwa/ios-install-steps";
import { IllustratedIcon } from "@/components/ui/brand-image";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";

import { usePushReminder, type PushReminderStatus } from "./use-push-reminder";

export const REMINDER_SUBTITLE = "Por volta das 19h, se você ainda não jogou.";

export const REMINDER_NOTES: Readonly<Partial<Record<PushReminderStatus, string>>> = {
  "ios-needs-install": "No iPhone, instale o app para receber lembretes.",
  denied:
    "As notificações estão bloqueadas no navegador. Libere nas configurações do navegador e volte aqui.",
  unsupported: "Seu navegador não permite lembretes.",
  "no-key": "O lembrete diário não está disponível neste ambiente.",
};

/**
 * Configurações › Notificações › "Lembrete diário" (perfil-configuracoes.md; pwa.md). Ligar = pedido do navegador
 * (só aqui, no toque) → inscrição → `savePushSubscriptionAction`; desligar = `unsubscribe()` + apaga a linha.
 * iPhone sem o app instalado, permissão negada, navegador sem suporte ou ambiente sem chave VAPID: Switch desativado
 * com o motivo em texto.
 */
export function ReminderSetting() {
  const toast = useToast();
  const { status, busy, enable, disable } = usePushReminder();
  const note = REMINDER_NOTES[status];
  const usable = status === "on" || status === "off";

  async function toggle(next: boolean) {
    if (next) {
      const outcome = await enable();
      if (outcome === "on") toast.show("Lembrete ativado. Até mais tarde!", { variant: "success" });
      else if (outcome === "failed")
        toast.show("Não deu para ativar o lembrete. Tente de novo.", { variant: "error" });
      return;
    }
    const ok = await disable();
    toast.show(ok ? "Lembrete desligado." : "Não deu para salvar. Tente de novo.", {
      variant: ok ? "success" : "error",
    });
  }

  return (
    <div className="flex flex-col">
      <Switch
        label="Lembrete diário"
        description={note ? `${REMINDER_SUBTITLE} ${note}` : REMINDER_SUBTITLE}
        checked={status === "on"}
        disabled={!usable || busy}
        onCheckedChange={(next) => void toggle(next)}
        leading={<IllustratedIcon path="actions/bell" size={32} />}
      />
      {status === "ios-needs-install" ? (
        <div className="px-4 pb-3">
          <HowToInstallButton />
        </div>
      ) : null}
    </div>
  );
}

import type { Metadata } from "next";

import { SettingsForm } from "@/components/admin/settings-form";
import { PageTitle } from "@/components/layout/page-title";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { getSettingsRow } from "@/lib/admin/queries/content";
import { getAiServerStatus } from "@/lib/ai/availability";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Configurações" };

/** /admin/configuracoes (RF-19): temporada, meta padrão, limites do chat e tutor de IA. */
export default async function AdminSettingsPage() {
  await requireAdmin();
  const row = await getSettingsRow();
  const ai = getAiServerStatus();

  return (
    <>
      <PageTitle>Configurações</PageTitle>
      {row === "error" ? (
        <Card>
          <EmptyState
            mascot={null}
            title="Não deu para carregar"
            description="Não deu para carregar as configurações. Tente de novo."
            action={
              <ButtonLink href="/admin/configuracoes" variant="secondary" iconStart="refresh">
                Tentar de novo
              </ButtonLink>
            }
          />
        </Card>
      ) : (
        <SettingsForm
          usingDefaults={row === null}
          aiAvailable={ai.envEnabled && ai.keyConfigured}
          initial={{
            seasonStart: row?.season_start ?? "",
            seasonEnd: row?.season_end ?? "",
            defaultDailyGoal:
              row?.default_daily_goal_minutes === 5 || row?.default_daily_goal_minutes === 15
                ? row.default_daily_goal_minutes
                : 10,
            perMinute: row?.chat_max_per_minute ?? 20,
            perDay: row?.chat_max_per_day ?? 300,
            maxLength: row?.chat_max_length ?? 500,
            tutorEnabled: row?.ai_tutor_enabled ?? false,
          }}
        />
      )}
    </>
  );
}

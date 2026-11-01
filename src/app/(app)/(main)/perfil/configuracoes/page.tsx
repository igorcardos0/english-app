import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ReminderSetting } from "@/components/push/reminder-setting";
import { ReduceMotionSetting, ThemeSetting } from "@/components/settings/appearance-settings";
import { CreditsItem } from "@/components/settings/credits-item";
import { GameTimerSetting } from "@/components/settings/game-settings";
import { EditAvatarItem, EditGoalItem, EditNameItem } from "@/components/settings/profile-items";
import { SignOutEverywhereItem, SignOutItem } from "@/components/settings/session-items";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { ListGroup, ListItem, ListItemLink } from "@/components/ui/list-item";
import { APP_VERSION } from "@/lib/app-info";
import { getMyProfile, getSessionUser } from "@/lib/auth/dal";
import { getMyClass } from "@/lib/classes/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Configurações" };

function SettingsSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="px-1 type-label tracking-wide text-fg-muted uppercase">
        {title}
      </h2>
      <ListGroup>{children}</ListGroup>
    </section>
  );
}

/** Pessoas que o aluno bloqueou (RLS: só onde é `blocker_id`). `count: exact, head: true` — nenhuma linha trafega. */
async function getBlockedCount(userId: string): Promise<number | null> {
  try {
    const supabase = await createClient();
    const { count, error } = await supabase
      .from("blocks")
      .select("blocked_id", { count: "exact", head: true })
      .eq("blocker_id", userId);
    return error ? null : (count ?? 0);
  } catch {
    return null;
  }
}

/**
 * Perfil › Configurações (RF-13). Sub-rota: o h1 "Configurações" está no AppHeader.
 * A seção "Administração" só existe no HTML para `role = 'admin'` (decisão do servidor — navegacao.md §8).
 */
export default async function SettingsPage() {
  const [user, profile, mine] = await Promise.all([getSessionUser(), getMyProfile(), getMyClass()]);
  if (!profile) return null; // o layout (main) já trata perfil ausente
  const blocked = user ? await getBlockedCount(user.id) : null;
  const group = mine.ok ? mine.group : null;
  const isAdmin = profile.role === "admin";

  return (
    <div className="flex flex-col gap-6">
      <SettingsSection id="cfg-conta" title="Conta">
        <li>
          <EditNameItem displayName={profile.displayName} />
        </li>
        <li>
          <EditAvatarItem avatarKey={profile.avatarKey} />
        </li>
        <li>
          <ListItem
            title="E-mail"
            subtitle={
              <>
                <span className="block break-all text-fg">{user?.email ?? "—"}</span>
                Para trocar o e-mail, crie uma conta nova.
              </>
            }
            leading={<Icon name="mail" />}
          />
        </li>
      </SettingsSection>

      <SettingsSection id="cfg-estudo" title="Estudo">
        <li>
          <EditGoalItem dailyGoalMinutes={profile.dailyGoalMinutes} />
        </li>
        <li>
          <ListItemLink
            href={group ? "/turma" : "/turma/entrar"}
            title="Turma"
            leading={<Icon name="users" />}
            value={<span className="max-w-40 truncate">{group ? group.name : "Nenhuma"}</span>}
          />
        </li>
      </SettingsSection>

      <SettingsSection id="cfg-notificacoes" title="Notificações">
        <li>
          <ReminderSetting />
        </li>
      </SettingsSection>

      <SettingsSection id="cfg-aparencia" title="Aparência">
        <li>
          <ThemeSetting />
        </li>
      </SettingsSection>

      <SettingsSection id="cfg-acessibilidade" title="Acessibilidade">
        <li>
          <ReduceMotionSetting />
        </li>
      </SettingsSection>

      <SettingsSection id="cfg-jogos" title="Jogos">
        <li>
          <GameTimerSetting />
        </li>
      </SettingsSection>

      <SettingsSection id="cfg-privacidade" title="Privacidade">
        <li>
          <ListItemLink
            href="/perfil/configuracoes/bloqueados"
            title="Pessoas bloqueadas"
            leading={<Icon name="block" />}
            value={blocked === null ? undefined : blocked === 0 ? "Nenhuma" : String(blocked)}
          />
        </li>
      </SettingsSection>

      <SettingsSection id="cfg-sobre" title="Sobre">
        <li>
          <ListItemLink href="/termos" title="Termos de uso" leading={<Icon name="book" />} />
        </li>
        <li>
          <ListItemLink
            href="/privacidade"
            title="Política de privacidade"
            leading={<Icon name="book" />}
          />
        </li>
        <li>
          <CreditsItem />
        </li>
      </SettingsSection>

      {isAdmin ? (
        <SettingsSection id="cfg-admin" title="Administração">
          <li>
            <ListItemLink
              href="/admin"
              title="Admin"
              leading={<Icon name="shield" />}
              value={<Badge variant="admin">Admin</Badge>}
            />
          </li>
          <li>
            <ListItemLink
              href="/perfil/configuracoes/seguranca"
              title="Segurança"
              subtitle="Verificação em duas etapas"
              leading={<Icon name="lock" />}
            />
          </li>
        </SettingsSection>
      ) : null}

      <SettingsSection id="cfg-sessao" title="Sessão">
        <li>
          <SignOutItem />
        </li>
        <li>
          <SignOutEverywhereItem />
        </li>
        <li>
          <ListItemLink
            href="/perfil/configuracoes/excluir-conta"
            title="Excluir conta"
            tone="danger"
            leading={
              <span className="text-fg-danger">
                <Icon name="trash" />
              </span>
            }
          />
        </li>
      </SettingsSection>

      <p className="text-center type-caption text-fg-muted">BitEnglish v{APP_VERSION}</p>
    </div>
  );
}

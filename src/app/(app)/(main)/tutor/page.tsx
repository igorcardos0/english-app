import type { Metadata } from "next";

import { ComingSoonBadge } from "@/components/ui/badge";
import { IllustratedIcon, Mascot } from "@/components/ui/brand-image";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Tutor de IA" };

const FEATURES = [
  "Conversa por texto, no seu ritmo",
  "Corrige seus erros com explicação",
  "Usa as palavras que você estudou",
] as const;

/** Suspensão do chat (D-A5): só a própria linha de `profiles`. Erro de leitura = não suspenso (padrão da tela). */
async function isChatSuspended(): Promise<boolean> {
  const user = await requireUser();
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("profiles")
      .select("suspended_until")
      .eq("id", user.id)
      .maybeSingle();
    const until = data?.suspended_until ? Date.parse(data.suspended_until) : NaN;
    return Number.isFinite(until) && until > Date.now();
  } catch {
    return false;
  }
}

/**
 * Tutor de IA — "Em breve" (RF-21, ADR-007; tutor.md). Sub-rota: o h1 "Tutor de IA" está no AppHeader.
 * Nesta onda a tela é sempre "Em breve", com qualquer valor das flags (a UI de conversa é backlog): nenhuma chamada
 * à API de IA nem ao SDK acontece aqui. A prévia é ilustração `inert` + `aria-hidden` (nenhum campo falso focável).
 */
export default async function TutorPage() {
  const suspended = await isChatSuspended();

  return (
    <div className="flex flex-col gap-(--bt-space-stack-lg)">
      <section aria-labelledby="tutor-titulo" className="flex flex-col items-start gap-3">
        <div className="flex items-center gap-3">
          <IllustratedIcon path="features/ai-tutor" size={64} />
          <ComingSoonBadge />
        </div>
        <h2 id="tutor-titulo" className="type-h2 text-fg">
          Converse em inglês com uma IA
        </h2>
        <ul className="flex flex-col gap-2 type-body text-fg">
          {FEATURES.map((feature) => (
            <li key={feature} className="flex items-start gap-2">
              <span aria-hidden="true" className="mt-0.5 shrink-0 text-fg-success">
                <Icon name="check" />
              </span>
              {feature}
            </li>
          ))}
        </ul>
      </section>

      <div
        aria-hidden="true"
        inert
        className="flex flex-col gap-3 rounded-(--bt-card-radius) border-hairline border-default bg-surface-sunken p-(--bt-card-padding)"
      >
        <div className="flex items-end gap-3">
          <Mascot pose="thinking" size="sm" />
          <p
            lang="en"
            className="rounded-md border-hairline border-default bg-surface px-3 py-2 type-body text-fg"
          >
            Hi! What did you learn today?
          </p>
        </div>
        <div className="flex min-h-(--bt-input-height) items-center gap-2 rounded-(--bt-input-radius) border-pixel border-default bg-surface px-4 type-body text-fg-muted">
          <Icon name="lock" />
          Em breve
        </div>
      </div>

      <p className="type-body text-fg-muted">
        {suspended
          ? "Enquanto isso, continue praticando nos jogos."
          : "Enquanto isso, pratique com outros alunos no chat."}
      </p>
      <div className="flex flex-col gap-2">
        <ButtonLink href="/estudar" fullWidth>
          Continuar estudando
        </ButtonLink>
        {suspended ? null : (
          <ButtonLink href="/chat/geral" variant="secondary" fullWidth iconStart="message">
            Praticar no chat
          </ButtonLink>
        )}
      </div>
    </div>
  );
}

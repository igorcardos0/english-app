import type { ReactNode } from "react";

import { IllustratedIcon, Mascot } from "@/components/ui/brand-image";
import { ComingSoonBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { InlineAlert } from "@/components/ui/inline-alert";
import { MascotBubble } from "@/components/ui/mascot-bubble";
import { ProgressBar } from "@/components/ui/progress-bar";
import { ProgressRing } from "@/components/ui/progress-ring";
import {
  goalText,
  protectorText,
  reviewsTitle,
  stageCardState,
  type StreakAlert,
} from "@/lib/progress/home-state";
import type { HomeSummary } from "@/lib/progress/schema";

import { GoalConfetti } from "./goal-confetti";

/** Meta do dia: Configurações › Estudo (a página não tem âncora `#meta`; ver relatório O2-FE-02.3). */
export const GOAL_SETTINGS_HREF = "/perfil/configuracoes#cfg-estudo";
export const REVIEW_HREF = "/revisao";
export const GAMES_HREF = "/jogos";

/** Alerta de sequência em risco (inicio.md › Estados). Estático: sem `role="alert"` (não interrompe). */
export function StreakRiskAlert({ alert, playHref }: { alert: StreakAlert; playHref: string }) {
  if (!alert) return null;
  const action = (
    <ButtonLink href={playHref} variant="secondary" size="sm">
      Jogar agora
    </ButtonLink>
  );
  if (alert.kind === "freeze") {
    return (
      <InlineAlert variant="info" action={action}>
        <span className="flex items-start gap-2">
          <IllustratedIcon path="gamification/streak-freeze" size={40} className="shrink-0" />
          <span>{protectorText(alert.freezes)}</span>
        </span>
      </InlineAlert>
    );
  }
  return (
    <InlineAlert variant="warning" action={action}>
      Sua sequência de {alert.days} {alert.days === 1 ? "dia" : "dias"} termina à meia-noite. Uma
      partida já garante o dia.
    </InlineAlert>
  );
}

/** Card principal "Continuar" (inicio.md › StageCard): a ação principal da tela. */
export function StageCard({ summary }: { summary: HomeSummary }) {
  const state = stageCardState(summary);
  let title: ReactNode;
  let body: ReactNode = null;
  let action: { href: string; label: string };

  switch (state.kind) {
    case "first":
      title = "Comece pelo Nível 1 · Etapa 1";
      body = (
        <MascotBubble pose="happy">
          Bem-vindo, {summary.displayName}! Sua primeira etapa leva uns 5 minutos.
        </MascotBubble>
      );
      action = { href: state.href, label: "Começar" };
      break;
    case "level-done":
      title = `Nível ${state.finishedLevel} concluído! Próximo: Nível ${state.level} · Etapa 1`;
      action = { href: state.href, label: "Começar" };
      break;
    case "path-done":
      title = "Você concluiu a trilha!";
      body = <p className="type-body text-fg-muted">Pratique no hub Jogos e faça suas revisões.</p>;
      action = { href: GAMES_HREF, label: "Ir para Jogos" };
      break;
    case "continue":
      title = `Continuar: Nível ${state.level} · Etapa ${state.stage}`;
      body = (
        <div className="flex items-center gap-3">
          <ProgressBar
            variant="segmented"
            value={state.done}
            max={state.total}
            label="Jogos da etapa"
            valueText={`${state.done} de ${state.total} jogos`}
            className="flex-1"
          />
          <span className="shrink-0 type-body-sm text-fg-muted">
            {state.done} de {state.total} jogos
          </span>
        </div>
      );
      action = { href: state.href, label: "Continuar" };
      break;
  }

  return (
    <Card aria-labelledby="home-stage-title" className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <CardTitle id="home-stage-title" className="min-w-0 flex-1 break-words">
          {title}
        </CardTitle>
        {state.kind === "first" ? null : <Mascot pose="happy" size="sm" />}
      </div>
      {body}
      <ButtonLink href={action.href} fullWidth iconEnd="chevron-right">
        {action.label}
      </ButtonLink>
    </Card>
  );
}

/** Meta do dia (inicio.md › Meta): card interativo → Configurações. Confete só quando a meta foi batida nesta visita. */
export function GoalCard({ summary }: { summary: HomeSummary }) {
  const { minutes, goalMinutes, goalReached } = summary.today;
  const shown = Math.min(minutes, goalMinutes);
  return (
    <Card variant="interactive" aria-labelledby="home-goal-title" className="flex flex-col gap-3">
      <CardTitle id="home-goal-title" href={GOAL_SETTINGS_HREF}>
        Meta do dia
      </CardTitle>
      <div className="relative flex justify-center">
        <ProgressRing
          value={shown}
          max={goalMinutes}
          unit="min"
          label={`Meta do dia: ${shown} de ${goalMinutes} minutos`}
        />
        {goalReached ? <GoalConfetti /> : null}
      </div>
      <p className="type-body-sm text-fg-muted">{goalText(summary)}</p>
    </Card>
  );
}

/** Revisões pendentes (inicio.md › Revisões): com itens → link para /revisao; zero = vazio positivo, sem ação. */
export function ReviewsCard({ summary, isNew }: { summary: HomeSummary; isNew: boolean }) {
  const count = summary.reviewsDue;
  const hasReviews = count > 0;
  const description = hasReviews
    ? "Reforce o que você já aprendeu."
    : isNew
      ? "Suas revisões aparecem depois das primeiras etapas."
      : "Você está em dia. Volte amanhã.";
  return (
    <Card
      variant={hasReviews ? "interactive" : "static"}
      aria-labelledby="home-reviews-title"
      className="flex flex-col gap-3"
    >
      {/* Chevron na linha do ícone: o título fica com a largura toda do card (a 360 px "pendentes" não cabia ao lado). */}
      <div className="flex items-start justify-between gap-1">
        <IllustratedIcon path="features/review" size={64} />
        {hasReviews ? (
          <span aria-hidden="true" className="text-fg-muted">
            <Icon name="chevron-right" />
          </span>
        ) : null}
      </div>
      <CardTitle
        id="home-reviews-title"
        href={hasReviews ? REVIEW_HREF : undefined}
        className="min-w-0 hyphens-auto"
      >
        {reviewsTitle(count)}
      </CardTitle>
      <p className="type-body-sm text-fg-muted">{description}</p>
    </Card>
  );
}

/**
 * Turma (inicio.md › Turma) — turma, ranking e chat chegam na Onda 3: nenhum link para rota que ainda não existe.
 * Com turma: nome e posição na semana; sem turma: o convite da spec com a ação desativada e "Em breve".
 */
export function ClassCard({ summary }: { summary: HomeSummary }) {
  const group = summary.class;
  if (!group) {
    return (
      <Card aria-labelledby="home-class-title" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle id="home-class-title">Estude com uma turma</CardTitle>
          <ComingSoonBadge />
        </div>
        <p className="type-body-sm text-fg-muted">
          Tem um código? Entre e dispute o ranking da semana.
        </p>
        <button
          type="button"
          disabled
          aria-describedby="home-class-soon"
          className="inline-flex min-h-touch-target items-center justify-center gap-2 self-start rounded-(--bt-button-radius) border-pixel border-transparent bg-disabled px-5 type-button text-fg-disabled"
        >
          <Icon name="users" />
          Entrar numa turma
        </button>
        <p id="home-class-soon" className="type-caption text-fg-muted">
          Turmas e ranking chegam em breve.
        </p>
      </Card>
    );
  }
  return (
    <Card variant="highlight" aria-labelledby="home-class-title" className="flex flex-col gap-2">
      <CardTitle id="home-class-title" className="break-words">
        {group.name}
      </CardTitle>
      <p className="type-body-sm text-fg">
        {group.weekXp > 0 && group.weekRank ? (
          <>
            {group.weekRank}º lugar na semana ·{" "}
            <span className="type-number-sm">{group.weekXp.toLocaleString("pt-BR")}</span> XP
          </>
        ) : (
          "Ninguém pontuou ainda nesta semana. Seja o primeiro!"
        )}
      </p>
      <p className="flex flex-wrap items-center gap-2 type-caption text-fg-muted">
        Chat da turma <ComingSoonBadge />
      </p>
    </Card>
  );
}

/** Atalho do chat (inicio.md › Chat) — estado vazio até a Onda 3. */
export function ChatCard() {
  return (
    <Card aria-labelledby="home-chat-title" className="flex items-center gap-3">
      <IllustratedIcon path="features/chat" size={64} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle id="home-chat-title" level={2}>
            Chat
          </CardTitle>
          <ComingSoonBadge />
        </div>
        <p className="type-body-sm text-fg-muted">Pratique inglês conversando com outros alunos</p>
      </div>
    </Card>
  );
}

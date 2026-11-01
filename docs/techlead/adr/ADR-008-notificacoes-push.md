# ADR-008 — Lembrete diário com Web Push (VAPID) e Vercel Cron

- Status: Proposto · Data: 2026-10-29 · Decisor: techlead

## Contexto
O usuário quer push diário para não perder a sequência, sem custo.

## Decisão
Inscrição opt-in via service worker (Push API + VAPID), salva em `push_subscriptions`. Um Vercel Cron diário (horário fixo
no início da noite de Brasília) chama `/api/cron/streak-reminder`, protegida por segredo, que envia via biblioteca `web-push`
a quem tem sequência ativa e ainda não jogou no dia. Inscrições expiradas (404/410) são removidas.

## Consequências
- (+) Custo zero e sem provedor externo.
- (−) No iPhone o push só funciona com o PWA instalado (iOS 16.4+); o onboarding orienta a instalação.
- (−) Cron do plano gratuito tem frequência limitada; um envio diário atende o requisito.

## Alternativas consideradas
- OneSignal/Firebase Cloud Messaging: dependência externa desnecessária para um lembrete diário.

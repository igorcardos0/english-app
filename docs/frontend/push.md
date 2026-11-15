# Lembrete diário por Web Push (RF-14, ADR-008)

| Versão | Data | Autor | Tarefa |
|---|---|---|---|
| 1.0 | 2026-11-01 | frontend-performance-seo (lead-frontend) | O3-FE-03.2 |

Um aviso por dia, às **19:00 de Brasília**, para quem tem sequência ≥ 1, jogou ontem e ainda não jogou hoje. Texto genérico, sem dado pessoal.

## 1. Peças

| Peça | Arquivo | O que faz |
|---|---|---|
| Ativar/desativar (navegador) | `src/lib/push/client.ts`, `src/components/push/use-push-reminder.ts` | Lê o suporte **sem** pedir permissão; `Notification.requestPermission()` só no toque em "Ativar lembrete"/Switch (SR-FE-22); `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })` |
| Salvar/apagar (servidor) | `src/lib/push/actions.ts` (+ `schema.ts`, `endpoint.ts`) | Server Actions: Zod `.strict()` + allow-list do endpoint (SR-FE-21) → RPC `save_push_subscription`; desligar apaga a própria linha por `endpoint` (RLS do dono) |
| Telas | Configurações › Notificações (`src/components/push/reminder-setting.tsx`), onboarding passo 6 (`src/components/onboarding/onboarding-flow.tsx`) | Switch "Lembrete diário"; prompt "Ativar lembrete" / "Agora não" |
| Sair | `src/components/settings/session-items.tsx` | "Sair" e "Sair de todos os dispositivos" desinscrevem **este aparelho** e apagam a linha antes do `signOut` (teto de 2,5 s; o logout nunca trava) |
| Service worker | `public/sw.js` | `push`: JSON com try/catch → `showNotification` (ícone `/brand/pwa/icon-192.png`, `tag: "streak-reminder"`, `data.url`); `notificationclick`: só caminho interno, foca a janela do app ou abre `/inicio` |
| Envio diário | `src/app/api/cron/streak-reminder/route.ts` + `src/lib/push/reminder.ts`, `cron-auth.ts` | Bearer `CRON_SECRET` em tempo constante → `claim_streak_reminder_targets()` → `web-push` (TTL 12 h, timeout 10 s, 10 em paralelo) → **uma** chamada `record_push_results(p_ok, p_failed, p_gone)` no fim (404/410 apaga, outra falha `failure_count + 1` e expurgo com ≥ 5, sucesso zera; O3-FE-04) |
| Agenda | `vercel.json` › `crons` | `"0 22 * * *"` (22:00 UTC = 19:00 de Brasília; Brasília não tem horário de verão) |

Allow-list de endpoints (igual ao CHECK do banco): `https://fcm.googleapis.com/…`, `https://updates.push.services.mozilla.com/…`,
`https://*.push.apple.com/…`, `https://*.notify.windows.com/…`. Recusa `http:`, IP literal, `localhost`, usuário/senha, porta no texto, fragmento,
sufixo enganoso (`fcm.googleapis.com.evil.example`) e endpoint > 1000 caracteres. O envio **revalida** cada endpoint antes do POST.

## 2. Variáveis (nunca versionar valores)

| Variável | Onde | Formato |
|---|---|---|
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | navegador + servidor (embutida no build) | base64url, 87 caracteres |
| `VAPID_PRIVATE_KEY` | só servidor | base64url, 43 caracteres |
| `VAPID_SUBJECT` | só servidor | `mailto:<e-mail>` ou `https://<url>` |
| `CRON_SECRET` | só servidor (a Vercel manda no cabeçalho do cron) | ≥ 32 caracteres aleatórios |

Validadas em `src/lib/env.ts` (opcionais fora de produção; obrigatórias com `VERCEL_ENV=production`). Sem a chave pública o Switch fica desativado
com aviso neutro; sem VAPID no servidor a rota de cron responde `503` com contagens 0 e não reivindica ninguém.

### Como gerar

```sh
# par VAPID (imprime a pública e a privada — copie direto para o .env.local / painel da Vercel, sem colar em chat/log)
pnpm exec web-push generate-vapid-keys
# CRON_SECRET (43 caracteres base64url)
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Use um par por ambiente (Preview ≠ Production). Trocar o par VAPID invalida as inscrições existentes (os navegadores precisam se inscrever de novo).

## 3. iPhone

Push na web do iOS só funciona com o **app instalado na Tela de Início** (iOS 16.4+). No Safari fora do app instalado o Switch fica desativado com
"No iPhone, instale o app para receber lembretes." e o botão "Como instalar" (passo a passo Compartilhar › Adicionar à Tela de Início). No onboarding
(passo 6) aparece a explicação e o botão "Entendi".

## 4. Testar localmente

1. `pnpm build && pnpm start --port 3100` (o SW só é registrado no build de produção; ao ativar, o app registra o SW sob demanda se preciso).
2. Entre com um aluno, abra **Perfil › Configurações › Lembrete diário** e ligue (o navegador pergunta a permissão nesse momento).
   Confira 1 linha em `push_subscriptions` (Studio local ou `select` com o token do aluno).
3. Disparar o cron à mão (sem enviar o segredo para log de terceiros):

   ```sh
   set -a; . ./.env.local; set +a
   curl -s -H "Authorization: Bearer $CRON_SECRET" http://localhost:3100/api/cron/streak-reminder
   # → {"targets":N,"sent":…,"removed":…,"failed":…,"skipped":…}
   ```

   Só entra quem tem `streaks.current ≥ 1`, `last_active_date = ontem` (Brasília) e inscrição com `failure_count < 5`; uma 2ª chamada no mesmo dia
   devolve 0 alvos (`streak_reminders`).
4. Testes automatizados: `pnpm exec vitest run src/app/api/cron src/lib/push` (cliente admin fake só com RPC + `web-push` simulado: 401, 200,
   410/404 → `p_gone`, outra falha → `p_failed`, sucesso → `p_ok`, **uma** chamada a `record_push_results`, nenhum `from()` em tabela,
   `bookkeepingFailed` só com erro da RPC, payload sem dado pessoal, `timingSafeEqual`) e `tests/e2e/push.spec.ts` (lead-qa; Chromium com o
   serviço de push simulado no navegador: abrir não pede permissão; ativar grava 1 linha; desativar e "Sair" apagam).

## 5. Manutenção das inscrições (resolvido na O3-FE-04)

A `service_role` não tem (de propósito, O3-DA-03 L1) nenhum privilégio de tabela em `public`: a rota só chama RPCs. O resultado do envio vai numa
única chamada `record_push_results(p_ok uuid[], p_failed uuid[], p_gone uuid[])` (`SECURITY DEFINER`, só `service_role`; precedência
`gone > failed > ok`; teto de 10.000 ids somados — com o teto de 5.000 alvos por execução sempre cabe numa chamada, e `chunkPushResults` divide
se o teto mudar). O log registra só as contagens `{ok, failed, purged, gone}`. `bookkeepingFailed` aparece na resposta (`200`) **só** quando a RPC
falha (erro ou exceção de rede), com uma linha de log sem endpoint, chave ou id.

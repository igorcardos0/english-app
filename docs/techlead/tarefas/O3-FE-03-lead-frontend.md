# Tarefa O3-FE-03 — Ranking, turmas, chat, admin, push e tutor "Em breve"
Para: lead-frontend | De: techlead | Onda: 3 | Tipo: IMPLEMENTACAO

## Contexto
BitEnglish (Next.js 16 + Supabase local). Ondas 0–2 prontas e commitadas (`94b2770`): casca, auth com MFA do admin, 12 jogos, gamificação.
Esta onda entrega o lado social e a administração. Plano `docs/techlead/PLANO.md` RF-10 a RF-21; ADR-006 (chat), ADR-007 (IA), ADR-008 (push);
specs `docs/design/ux/` (ranking, chat, admin com 6 seções, tutor "Em breve"); contratos/erros `docs/dados/{modelo,erros,gamificacao}.md`;
segurança `docs/seguranca/threat-model.md` (SR-FE-*). Decisões em `docs/techlead/decisoes-autonomas.md` (suspensão bloqueia só o chat; banimento bloqueia tudo; MFA aal2 no admin).
Modo enxuto (D-A1).

## Entregáveis
- **Ranking** (RF-10): Pessoas/Turmas, Semana/Mês/Temporada, Soma/Média, pódio com emblemas, destaque "você"/"sua turma" (`get_ranking`).
- **Turmas** (RF-11): entrar por código fora do onboarding (Perfil), card da turma no Início com posição/XP da semana.
- **Chat** (RF-12): sala geral, sala da turma, mensagens privadas (iniciar DM a partir do perfil público/ranking/chat); Realtime **assinando só a sala aberta**; texto puro (links não clicáveis); erros do trigger traduzidos (filtro, limite, bloqueio, suspensão); denunciar mensagem/pessoa, bloquear/desbloquear; aviso fixo "English only"; paginação por cursor.
- **Admin** (RF-15 a RF-20), atrás de papel + aal2: Pessoas (buscar, progresso, papel, mover de turma, suspender/banir, excluir), Turmas (criar/editar com EmblemPicker 8×3, código e regenerar, membros, mover em lote), Conteúdo (navegar níveis/etapas/palavras, editar, (des)publicar, erros reportados, botão "Gerar com IA" que mostra "Em breve" sem chave), Moderação (fila de denúncias, apagar mensagem, suspender/banir, desfazer), Configurações (temporada, meta padrão, limites do chat, flag do tutor), Auditoria (lista filtrável do `audit_log`).
- **Push** (RF-14): opt-in nas Configurações e no onboarding (substituir o "Em breve" da O1), inscrição no SW + `push_subscriptions`, handlers no `public/sw.js`, rota `/api/cron/streak-reminder` protegida por `CRON_SECRET` (comparação em tempo constante) usando `claim_streak_reminder_targets` e a lib `web-push`, remoção de inscrições 404/410, remover inscrição ao sair; bloco `crons` diário em `vercel.json` (horário início da noite de Brasília, em UTC). Gere um par VAPID só para o `.env.local` de desenvolvimento (não versionar) e documente.
- **Tutor de IA** (RF-21): tela "Em breve" (entradas definidas pelo design: Estudar e lista do Chat); rota `/api/ai/tutor` com o SDK oficial da Anthropic atrás de `AI_TUTOR_ENABLED` + `ANTHROPIC_API_KEY`, modelo `claude-haiku-5-5`, limite diário por aluno, filtro de conteúdo; com a flag desligada nenhuma chamada sai.
- Conquistas sociais (fast-talker, class-champion) aparecendo no fluxo.
- Testes unitários do essencial e E2E curto `tests/e2e/social.spec.ts` (2 contas no chat; admin cria turma e move aluno — o admin gera o TOTP no teste, ver docs/dados/modelo.md §15.4).

## Critérios de aceite
- [ ] Mensagem chega em < 1 s entre 2 sessões; palavrão bloqueado com mensagem amigável; bloqueado não envia DM.
- [ ] Toda ação admin aparece na Auditoria; aluno não acessa `/admin`; admin sem aal2 é desafiado.
- [ ] `/api/cron/streak-reminder` recusa sem segredo (401) e envia com segredo (teste com inscrição fake/mock).
- [ ] Com `AI_TUTOR_ENABLED=false` nenhuma requisição à Anthropic (teste).
- [ ] `pnpm verify` exit 0; axe sem serious/critical nas telas novas; nenhum commit.

## Escopo de arquivos
Pode: `src/**` (exceto `src/styles/tokens.css`), `public/sw.js`, `vercel.json` (só o bloco `crons`), `tests/e2e/social.spec.ts`, `docs/frontend/**`, `package.json` (só acrescentar deps: `web-push`, `@anthropic-ai/sdk`).
Não pode: `supabase/**` (se precisar de RPC/coluna nova, peça no relatório como pendência BLOQUEANTE ou não — não invente), `content/**`, `design/**`, `public/brand/**`, `.github/**`.

## Entrega
Relatório em `docs/techlead/relatorios/O3-FE-03-lead-frontend.md`; resumo ≤ 40 linhas.

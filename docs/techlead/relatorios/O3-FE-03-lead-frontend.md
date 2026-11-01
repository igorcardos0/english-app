# Relatório O3-FE-03 — Ranking, turmas, chat, admin, push e tutor "Em breve"

STATUS: **APROVADO_COM_RESSALVAS**
Tarefa: O3-FE-03 | Lead: lead-frontend | Data: 2026-11-01 | Nenhum commit.

Ressalvas: os critérios de aceite estão verificados com evidência (§5). As ressalvas são (1) uma pendência **ALTA do banco antes da produção**:
`service_role` sem privilégios de tabela, e por isso a limpeza das inscrições push não acontece; (2) um teste E2E antigo (`shell.spec.ts`, WebKit)
que ficou desatualizado com o passo 6 do onboarding, fora do meu escopo de arquivos; (3) lacunas de RPC já previstas no contrato (§7).

## 1. Delegações

As 3 frentes rodaram **em paralelo**, com um contrato comum escrito pelo lead (`docs/techlead/tarefas/O3-FE-03-contrato-social.md`). O contrato definia:
- donos de arquivo disjuntos;
- um "Passo 1" com os módulos compartilhados e assinaturas exatas;
- os nomes acessíveis usados pelo E2E;
- o mapeamento design → banco;
- as lacunas conhecidas;
- a coordenação de build: só a .2 roda `build` (porta 3100); a .1 usa a porta 3101 e a .3 a 3102.

Resultado: zero colisões de arquivo, e nenhum arquivo alterado fora do escopo (conferido com `git status`).

| Sub | Frente | Briefing | Resultado |
|---|---|---|---|
| frontend-ui | Chat em tempo real (lista, geral, turma, DM), denúncia, bloqueio, `/u/[id]`, `/perfil/configuracoes/bloqueados`, badge de não lidas, `HomeChatCard`, fast-talker, `ui/menu.tsx` | `tarefas/O3-FE-03.1-frontend-ui.md` | CONCLUIDO_COM_RESSALVAS → aprovado após 1 correção do lead (bundle) |
| frontend-performance-seo | Ranking, `/turma`, `/turma/entrar`, `/t/[codigo]`, Início social, push (SW, inscrição, cron, `vercel.json`), `/tutor` + `/api/ai/tutor`, `rotas.md`, `push.md`, E2E `social.spec.ts` | `tarefas/O3-FE-03.2-frontend-performance-seo.md` | CONCLUIDO_COM_RESSALVAS → aprovado após 5 correções do lead |
| frontend-cro-analytics | Área admin completa (6 seções + detalhes), ban em 2 camadas, `ui/tabs.tsx`, `ui/emblem-picker.tsx`, `lib/supabase/admin.ts` | `tarefas/O3-FE-03.3-frontend-cro-analytics.md` | CONCLUIDO_COM_RESSALVAS → aprovado sem correção |

Relatórios das subs: `relatorios/O3-FE-03.{1,2,3}-*.md`. Os prints estão em `relatorios/O3-FE-03.{1,2,3}-telas/` (86 no total) e em `relatorios/O3-FE-03-lead-telas/`.

## 2. Entregáveis do briefing → onde estão

| Entregável | Implementação |
|---|---|
| Ranking (RF-10) | `/ranking` em RSC com filtros na URL (`aba`, `periodo`, `modo`) via `get_ranking`. Tem pódio com medalhas e Avatar/Emblem, linha "você"/"sua turma" fixa, empates, período em Brasília e card "Sua turma" (`src/app/(app)/(main)/ranking/**`, `src/components/ranking/**`, `src/lib/ranking/**`). |
| Turmas (RF-11) | `/turma`, `/turma/entrar` (reaproveita `joinClassAction`) e `/t/[codigo]` (deep link). O item "Turma" fica em Configurações. O card da turma no Início mostra posição e XP da semana. |
| Chat (RF-12) | Grupo `src/app/(app)/(chat)/` (lista + geral/turma/DM; modo foco abaixo de lg, 2 colunas a partir de lg), `src/components/chat/**`, `src/lib/chat/**`. Detalhes:<br>• Realtime **só na sala aberta** (`filter room_id=eq.`, `phx_leave` ao sair).<br>• Envio otimista com dedupe e paginação por cursor.<br>• Erros do trigger traduzidos.<br>• Denúncia, bloquear/desbloquear, SR-FE-32 e EnglishOnlyNotice.<br>• Texto puro.<br>• Perfil público com "Enviar mensagem". |
| Admin (RF-15 a RF-20) | `src/app/admin/**`, `src/components/admin/**`, `src/lib/admin/**`. São Pessoas, Turmas (EmblemPicker 8×3), Conteúdo, Moderação, Configurações e Auditoria.<br>• Toda Server Action chama `requireAdmin()` antes de qualquer efeito (conferido em todas as 16).<br>• O ban tem 2 camadas: RPC + `auth.admin.updateUserById` com `ban_duration` (SR-FE-17).<br>• "Gerar com IA" mostra "Em breve". |
| Push (RF-14) | Opt-in em Configurações e no onboarding (passo 6 real); `src/lib/push/**`, `src/components/push/**`.<br>• `public/sw.js` v2: `push` e `notificationclick`, aceitando só caminho interno.<br>• `GET /api/cron/streak-reminder`: Bearer com SHA-256 + `timingSafeEqual`; `claim_streak_reminder_targets`; 404/410 apaga a inscrição.<br>• O "Sair" remove a inscrição do aparelho.<br>• `vercel.json` ganhou `crons` com `0 22 * * *` (19h de Brasília).<br>• O par VAPID e o `CRON_SECRET` de desenvolvimento estão só no `.env.local`; o passo a passo está em `docs/frontend/push.md`. |
| Tutor de IA (RF-21) | Tela `/tutor` "Em breve"; o card de Estudar e o item da lista do chat levam a ela.<br>`POST /api/ai/tutor` (`src/lib/ai/tutor.ts`) checa nesta ordem:<br>1. flag e chave → 404 **sem importar o SDK**;<br>2. Origin;<br>3. sessão;<br>4. `settings.ai_tutor_enabled`;<br>5. Zod `.strict()`;<br>6. filtro de entrada;<br>7. `consume_ai_quota`;<br>8. só então o SDK: `claude-haiku-5-5`, `max_tokens` 512, thinking desligado, sem `tools`, `maxRetries: 0`, timeout 20 s, tratamento de `refusal`, filtro de saída. |
| Conquistas sociais | **fast-talker:** celebrada no chat ao chegar a 50 envios, uma vez por aparelho.<br>**class-champion:** celebrada no Início, uma vez, por `src/lib/progress/celebrated.ts`. |
| Testes | 955 testes unitários (eram 749 na Onda 2) e o E2E `tests/e2e/social.spec.ts` (4 blocos). |

## 3. Revisão — checklist da área e universal

**13/16 ok.** As 3 falhas foram corrigidas pelo lead (§4).

| Item | Resultado |
|---|---|
| lint, typecheck, test, build | ok — `pnpm verify` rodado pelo lead 5 vezes: as 2 primeiras falharam (formatação do E2E e um teste quebrado pela correção 5), as 3 seguintes deram exit 0; a última, depois de todas as correções de código, com 107 arquivos e 955 testes. A última mudança (medição no E2E, correção 6) passou `prettier --check`, `eslint` e `tsc --noEmit` |
| Testes da lógica nova | ok — cron (8), tutor, validador push (SR-FE-21), chat (merge, cursor, não lidas, erros), admin (schemas, rótulos da auditoria, ban em 2 camadas, filtros), Menu, Tabs, EmblemPicker e ranking |
| `"use client"` só onde precisa; nenhum segredo no cliente | ok:<br>• os valores de `SUPABASE_SECRET_KEY`, `CRON_SECRET` e `VAPID_PRIVATE_KEY` do `.env.local` foram procurados em `.next/static`, `src`, `docs`, `tests` e `public`: 0 ocorrências;<br>• `rg -l SUPABASE_SECRET_KEY src`: só `env.ts` e `supabase/admin.ts`;<br>• `getSession(` no servidor: 0 ocorrências |
| Renderização documentada | ok — `docs/frontend/rotas.md` v1.2, com números atualizados pelo lead em §6.3 |
| Metas de performance (bundle) | **falhou → corrigido.** O supabase-js com Realtime (68–76 KB gzip) entrava em todas as rotas `(main)` pelo badge de não lidas, e o Zod (88,7 KB) ainda estava em Configurações e no onboarding |
| Lighthouse mobile | ok, depois da correção — `/ranking`: Perf 99, A11y 100, BP 100 (3 execuções, CLS 0); `/perfil/configuracoes`: 100/100/100; `/tutor`: 100 (medido pela .2) |
| Tokens | ok — só tokens, nenhuma cor solta |
| axe serious/critical | **falhou → corrigido.** `target-size` (WCAG 2.5.8) em `/ranking`: a linha "você" `sticky` cobria parte de uma linha da lista. Só aparece com a lista longa (o banco local cresceu durante a onda), por isso a auto-verificação da .2 não pegou |
| Teclado e foco | ok — Menu e Tabs com teclado (testes), roving na lista do chat e foco no `h1` ao abrir a sala |
| Formulários com validação no cliente e no servidor | ok — o servidor revalida com Zod `.strict()` em toda Server Action |
| Tracking antes de consentimento | n/a — nenhum script de terceiros (SR-FE-28) |
| 404 e erros | ok — `/u/[id]` inexistente responde 404; admin para aluno responde 404; ErrorState/EmptyState em todas as telas |
| CSP | ok — fixture anti-violação ativa em todos os E2E (chat com Realtime em `ws://`, admin, push), sem violações no build de produção |
| Escopo | ok — só `src/**`, `public/sw.js`, `vercel.json` (bloco `crons`), `package.json` e lockfile (+3 pacotes), `tests/e2e/social.spec.ts`, `docs/frontend/**` e `docs/techlead/**` |
| Contratos de dados | ok — erros traduzidos pelo `src/lib/errors.ts`; motivos de denúncia mapeados para o enum; "Motivo" só onde a RPC grava |
| Integração entre frentes | **falhou → corrigido.** O deep link `/t/` mandava quem não tinha sessão para o login em vez do cadastro (navegacao.md §7). O resto se integra: o E2E cobre chat, admin (cria a turma e move o aluno, cujo resultado aparece na auditoria) e push no build de produção |

## 4. Correções feitas pelo lead (CORRECAO)

1. **O Realtime entrava em todas as páginas.**
   - Causa: `src/components/chat/use-chat-unread.ts`, usado pelo header e pelo trilho, importava o cliente Supabase de navegador.
   - Correção: as não lidas agora vêm da Server Action `getChatUnreadAction`, em `src/lib/chat/actions.ts`, com Zod `.strict()` em `src/lib/chat/schema.ts`. O cliente de navegador ficou só nas salas.
   - Resultado: `/inicio` passou de 235,1 para **167,8 KB** gzip; `/ranking` de 235,9 para 168,6; `/tutor` de 230,2 para 162,9.
   - Teste novo: `src/lib/chat/unread-action.test.ts`.
2. **O Zod ainda ia para o cliente** (desde as Ondas 1 e 2).
   - Correção: criei validadores puros, `src/lib/profile/display-name.ts` e `validateClassCode` em `src/lib/classes/code.ts`. Os schemas Zod do servidor agora são montados a partir deles, e o `onboarding-flow.tsx` e o `profile-items.tsx` passaram a usá-los.
   - Resultado: `/perfil/configuracoes` passou de 329,0 (medido pela .2) para **172,9 KB**.
   - Testes de paridade validador × Zod: `display-name.test.ts` e `code.test.ts`.
3. **axe `target-size` (serious) no `/ranking`.**
   - Correção: a `PinnedRow` (`src/components/ranking/ranking-list.tsx`) passou de `sticky` para `fixed`, como a BottomNav. Um espaçador invisível, fora da árvore de acessibilidade, deixa a última linha rolar até ficar acima da faixa (conferido por geometria e print a 360 px).
   - Resultado: axe com 0 violações em 412×823, 360×640, 360×900 e 1440×900; Lighthouse A11y passou de 96 para 100.
   - Teste ajustado.
4. **O cron engolia as falhas de escrita.**
   - Causa: apagar 404/410 e atualizar `failure_count` e `last_success_at` ignoravam o `error`. No Supabase local essas escritas falham com 42501 (§7, item 1).
   - Correção: a rota conta as falhas e responde `200` com `bookkeepingFailed`. Registra uma linha de log sem endpoint, chave ou id (`src/app/api/cron/streak-reminder/route.ts`).
   - Teste novo que reproduz o 42501.
5. **Deep link de convite.** Sem sessão, `/t/<código>` agora vai para `/cadastrar?codigo=` (já suportado); com sessão, vai para `/turma/entrar?codigo=`.
   - Arquivos: `src/app/t/[codigo]/route.ts` e o novo `route.test.ts`. Os casos da rota saíram de `code.test.ts`, que importava a rota sem mock do DAL.
   - Também atualizei o E2E e o `rotas.md`.
6. **A latência do chat no E2E media o polling do Playwright.**
   - Causa: `expect().toContainText` tenta de novo em 100, 250, 500 e 1000 ms, então a leitura saía quantizada e inflada (999 e 1042 ms numa execução).
   - Correção: a medição agora é feita dentro dos navegadores, com o clique em A e um MutationObserver no log de B (`tests/e2e/social.spec.ts`).
   - Resultado: **165–533 ms** em 8 medições, Chromium e WebKit.
7. **Documentação.** `docs/frontend/rotas.md` §6.3 com os números depois das correções e a regra "componente cliente nunca importa `**/schema.ts`". `docs/frontend/push.md` §5 descreve a limitação do `service_role` e a correção pedida.

## 5. Evidências finais (rodadas pelo lead, build de produção, Supabase local)

| Comando ou verificação | Resultado |
|---|---|
| `pnpm verify` (format:check, lint, typecheck, test, build) | **exit 0**; 107 arquivos, 955 testes; `/`, `/termos`, `/privacidade` e `/offline` continuam estáticas |
| `curl` no cron | sem cabeçalho → **401**; segredo errado → **401**; `Bearer $CRON_SECRET` → **200** `{"targets":0,…}` |
| `curl -X POST /api/ai/tutor` (flag desligada) | **404**. Teste unitário: 0 `fetch` e o construtor do SDK nunca é chamado |
| `playwright social.spec.ts + study.spec.ts` (última execução) | **11 passed**, 5 skipped. Os pulados são blocos só de Chromium, de propósito: admin (fatores TOTP), cron, tutor e push simulado |
| E2E chat A → B (medido no navegador) | 395, 498, 219, 165, 533, 465, 500 e 308 ms → **< 1 s** em todas |
| E2E chat: palavrão / bloqueio | `role="alert"` com a microcopy do contrato; nada gravado; DM recusada depois do bloqueio |
| E2E admin | aluno em `/admin` → 404; admin sem fator → cadastro do TOTP → aal2; cria turma; move o aluno; auditoria mostra "Criou turma" e "Moveu de turma" |
| E2E push | abrir não chama `requestPermission`; ativar grava 1 linha; desativar e "Sair" apagam |
| `shell.spec.ts` | Chromium 4/4. WebKit (a) **falha** (§7, item 2) |
| axe-core 4.14 do lead (serious/critical) | **0** em 46 verificações:<br>• 24 do aluno: 11 telas e o Menu aberto, a 360 e a 1440 px;<br>• 22 do admin: 8 seções, detalhe de pessoa e de turma, Dialog "Nova turma", a 360 e a 1440 px, com admin aal2 próprio, criado e apagado;<br>• sem scroll horizontal em nenhuma |
| Auditoria (verificação da .3, com admin próprio) | 16 tipos de `action` gravados, um por ação da UI (`class.*`, `user.*`, `message.*`, `report.resolve`, `content_report.resolve`, `settings.update`, `words.update`) |
| Ban em 2 camadas (.3) | `signInWithPassword` do aluno: ok antes do ban, `user_banned` depois do ban, ok depois de reativar |
| JS de primeira carga (gzip, aluno logado) | `/inicio` 167,8 · `/ranking` 168,6 · `/chat` 168,0 · `/chat/geral` 252,2 (inclui Realtime 75,8) · `/perfil/configuracoes` 172,9 · `/tutor` 162,9 · `/admin/pessoas` 164,9 KB |

## 6. Contratos publicados ou alterados

- `docs/frontend/rotas.md` v1.2: as rotas novas das 3 frentes, `/api/ai/tutor`, `/api/cron/streak-reminder`, `/t/` e os números de bundle e Lighthouse.
- `docs/frontend/push.md` (novo): VAPID, `CRON_SECRET`, horário do cron, iPhone, teste local e a limitação do `service_role`.
- `vercel.json`: bloco `crons`, para o **lead-infra**. No Vercel Hobby o cron roda uma vez por dia, com precisão de uma hora.
- `package.json`: `web-push@3.6.7`, `@anthropic-ai/sdk@1.3.0` e `@types/web-push@3.6.4` (dev). Desvio aceito: o briefing citava só os dois primeiros, e os tipos são necessários para o TypeScript strict.
- `docs/techlead/tarefas/O3-FE-03-contrato-social.md`: contrato das frentes. Serve de referência para a Onda 4 (nomes acessíveis do E2E e lacunas).

## 7. Pendências, riscos e dependências de outras áreas

| # | Severidade | Item | Dono sugerido |
|---|---|---|---|
| 1 | **ALTA (antes da produção)** | No Supabase local, `service_role` **não tem** SELECT, UPDATE nem DELETE em nenhuma tabela de `public`: `information_schema.role_table_grants` só lista REFERENCES, TRIGGER e TRUNCATE. Isso contradiz `docs/dados/modelo.md` §7.<br>Efeitos:<br>• o cron envia, mas não apaga inscrições 404/410 nem incrementa `failure_count`, e por isso o expurgo de ≥ 5 falhas nunca dispara;<br>• os fixtures de teste não conseguem promover um admin pela API e usam `docker exec … psql`.<br>Correção sugerida: a RPC `record_push_results(p_ok uuid[], p_failed uuid[], p_gone uuid[])` `SECURITY DEFINER`, só para `service_role`, ou os GRANTs por coluna listados em `docs/frontend/push.md` §5. Com a RPC, o frontend troca 3 chamadas por 1 | lead-dados |
| 2 | MÉDIA | `tests/e2e/shell.spec.ts`, linha 120: o passo 6 do onboarding espera "Continuar". A UI segue a spec (onboarding.md §6): "Ativar lembrete" e "Agora não"; no iPhone sem o app instalado, "Entendi"; sem suporte, "Continuar". No WebKit o teste espera um botão que não existe.<br>Correção de uma linha: clicar no primeiro botão visível entre `/^(Agora não\|Entendi\|Continuar)$/`. O arquivo está fora do meu escopo (só `social.spec.ts`) | lead-qa (ou autorizar o lead-frontend) |
| 3 | MÉDIA | "Motivo" obrigatório na auditoria (admin/README): as RPCs `admin_move_users`, `admin_set_role`, `admin_regenerate_invite_code`, `admin_set_published`, `admin_delete_user` e `admin_update_settings` não têm `p_reason`, então a UI não pede o motivo nessas ações | lead-dados |
| 4 | MÉDIA | Lacunas de RPC (contrato §8):<br>• `search_public_profiles`: a "Nova mensagem privada" só mostra a dica;<br>• `unread_count` e prévia em `get_my_chat_rooms`: hoje as não lidas são por aparelho;<br>• `get_public_profile` com nível, turma e conquistas: `/u/[id]` mostra só nome e avatar;<br>• `client_id` em `messages`: o reenvio pode duplicar a mensagem;<br>• filtros, contagem e busca por id em `admin_list_users`: hoje o filtro é em memória, até 2.000;<br>• `get_ranking` com mais de 100 linhas;<br>• emblema em `get_home_summary().class`: hoje custa uma leitura extra;<br>• "respostas aceitas" em `words` | lead-dados |
| 5 | BAIXA | A UI pode melhorar:<br>• admin: ordenar pelo cabeçalho e setas ↑/↓ na tabela; o detalhe abre como página, não como Sheet lateral no desktop;<br>• ranking em 2 colunas a partir de lg (o layout `(main)` limita a largura a 600 px);<br>• aviso "você não está mais na turma";<br>• card PushPrompt no Início;<br>• "Nova versão" no SW | lead-frontend (Onda 4/5) |
| 6 | BAIXA | Segurança, para o gate:<br>• a rota é `/api/ai/tutor`, conforme o briefing, mas o SR-FE-23 fala em `/api/ia/*`; a proteção é a mesma;<br>• com o tutor ligado, o `history` vem do cliente, inclusive as falas `assistant`. É um vetor de prompt injection. O mitigador atual é o texto do aluno delimitado. Antes de ligar, guardar o histórico no servidor;<br>• o push usa Server Actions, com a checagem nativa de Origin, em vez de `/api/push/subscribe`; o validador do SR-FE-21 é o mesmo | lead-seguranca |
| 7 | BAIXA | Não verificado em aparelho real: push no Android e no iPhone com o app instalado (o E2E usa um serviço simulado), e o composer subindo com o teclado virtual | lead-qa (Onda 5) |
| 8 | INFO | `src/components/admin/admin-section-placeholder.tsx` (da O1) ficou sem uso. Não apaguei: o arquivo não foi criado nesta tarefa, e apagá-lo exige autorização | techlead |
| 9 | INFO | O banco local ficou com dados de teste das frentes: alunos `*@bitenglish.test`, turmas "…E2E/Verif", mensagens e denúncias na Geral, e admins de teste das subs com TOTP. O admin do seed não foi tocado. Um `pnpm db:reset` limpa tudo | — |

Nenhum achado CRÍTICA aberto na área do frontend. Nenhum commit.

# Relatório O0-DA-01 — Modelo de dados, RLS, RPCs e regras de gamificação (Supabase)

STATUS: APROVADO_COM_RESSALVAS
Tarefa: O0-DA-01 | Lead: lead-dados | Data: 2026-10-30

As ressalvas são decisões que cabem ao techlead e contratos que outras áreas precisam consumir (§7). Nenhuma impede a Onda 1.

## 1. Delegações
| Sub | Frente | Briefing | Relatório | Resultado |
|---|---|---|---|---|
| dados-modelagem | Schema, RLS, grants, 76 funções, triggers, pg_cron, seed, tipos, `modelo.md`, `gamificacao.md`, `erros.md` | `tarefas/O0-DA-01.1-dados-modelagem.md` | `relatorios/O0-DA-01.1-dados-modelagem.md` | Aprovado após revisão |
| dados-modelagem (re-delegação única) | Alinhamento ao threat model: itens A–P (SR-DA adotados) | `tarefas/O0-DA-01.1b-dados-modelagem.md` | mesma, seção "O0-DA-01.1b" | Aprovado |
| dados-pipelines | Contrato do pacote de conteúdo: `content/schema.json` + `docs/dados/conteudo.md` | `tarefas/O0-DA-01.2-dados-pipelines.md` | `relatorios/O0-DA-01.2-dados-pipelines.md` | Aprovado com pendências para a O1-DA-02 |
| dados-warehouse-qualidade | Suíte pgTAP independente (17 arquivos) | `tarefas/O0-DA-01.3-dados-warehouse-qualidade.md` | `relatorios/O0-DA-01.3-dados-warehouse-qualidade.md` | 3 bugs encontrados, corrigidos pelo lead |

Rodadas: 1 = modelagem + pipelines em paralelo; re-delegação 01.1b; 2 = pgTAP. A re-delegação não foi por retrabalho. O `docs/seguranca/threat-model.md`, escrito em paralelo, trouxe requisitos SR-DA Must que o briefing mandava seguir. Escolhi quais entram agora e passei a lista ao mesmo sub, que já tinha o contexto.

## 2. Revisão (checklist da área, adaptado: o ADR-003 troca Prisma por SQL)
| Item | Situação |
|---|---|
| Migrations aplicam do zero (`db reset`, várias vezes) | OK |
| `db lint --level warning` | OK, "No schema errors found" |
| Plano de rollback por migration | OK: documentado no cabeçalho de cada arquivo. Não exercitado; nada foi aplicado fora do ambiente local |
| `modelo.md`: cada entidade com propósito, chaves, constraints, índices com a consulta que os justifica, volume em 12 meses, retenção e LGPD por coluna | OK |
| ERD Mermaid coerente com o schema | OK (a renderização não foi conferida) |
| Consultas quentes com `EXPLAIN (ANALYZE, BUFFERS)` em volume representativo | OK (§4) |
| Zero downtime | N/A: é a criação inicial. Regra de expand/contract registrada para as próximas |
| Tabelas que crescem sem limite | OK: retenção diária por pg_cron em lotes + BRIN. Particionamento só se passar de ~5 M linhas (no Pro) |
| Analytics fora do OLTP | OK para a escala do PLANO: o ranking lê `daily_stats` (agregado diário), não as sessões |
| Import idempotente e reprocessável (contrato) | OK: provado em Postgres descartável pelo dados-pipelines |
| Testes de qualidade passando | OK: 1.132/1.132 |
| Regras únicas e documentadas (`gamificacao.md`) | OK: 100 % dos casos numerados têm teste |
| Custo/armazenamento estimado | OK: ~270 MB típico e ~360 MB no pior caso, para 500 MB do Free. Gatilho de ação em 350 MB |
| Seed determinístico e sem dados reais | OK: só domínio `@bitenglish.test` |
| Segredos | OK: nenhum |
| Escopo dos subs | OK: os arquivos relatados batem com a listagem. Não há histórico git para conferir com `git diff` |

Resultado: 15/15 itens aplicáveis OK. Falhas encontradas na revisão: os 3 bugs da suíte pgTAP mais 3 observações (§3), todos corrigidos.

## 3. Correções feitas pelo lead (CORRECAO)
Editei as migrations existentes, já que nada foi aplicado fora do ambiente local. Cada correção ganhou teste.

| # | Arquivo | Correção | Teste |
|---|---|---|---|
| F1 (MEDIA) | `supabase/migrations/20261029120400_chat.sql` | `profanity_terms_normalize()` passou a SECURITY DEFINER. O admin não conseguia inserir termo pela Data API (erro 42501) | `04_rls_chat` 52/53/56 (eram vermelhos) |
| F2 (BAIXA) | `supabase/migrations/20261029120700_functions_social.sql` | `report_content` passa a exigir a mesma visibilidade das policies: etapa e nível publicados, e frase de etapa publicada | `22_dm_blocks_reports` 46/47 |
| F3 (BAIXA) | `20261029120100_profiles_classes.sql` (+ chat, social, game) | Nova `assert_active_user()` interna. Um JWT ainda válido de conta excluída recebia `23503` com o nome da constraint; agora recebe `AUTH_REQUIRED`. Aplicada em `start/complete_game_session`, `join_class_by_code`, `get_or_create_direct_room`, `report_*`, `save_push_subscription`, `consume_ai_quota` e no trigger do chat | `40_account_deletion` 28–32 |
| O5 | `20261029120700_functions_social.sql` | Banido não cria denúncia (`ACCOUNT_BANNED`, SR-DA-21) | novos em `22_dm_blocks_reports` |
| O5 | `20261029120400_chat.sql` | Admin lê DMs para moderar, mas não escreve em DM de terceiros (`CHAT_ROOM_FORBIDDEN`) | novos em `22_dm_blocks_reports` |
| O6 | `20261029120600_functions_game.sql` | `get_home_summary().class.members` deixa de contar banidos, igual ao ranking | novos em `13_ranking_home` |
| doc | `docs/dados/modelo.md` v1.2, `docs/dados/erros.md` v1.2 | Changelog, catálogo de funções (76) e códigos atualizados | — |
| teste | `supabase/tests/00_schema_privileges.test.sql` | Inventário de 76 funções e `assert_active_user` na lista de internas (contrato mudou) | — |
| tipos | `supabase/types/database.ts` | Regenerado depois da última migration | — |

## 4. Evidências finais (rodadas pelo lead)
- `pnpm dlx supabase@2.122.0 db reset` → as 11 migrations e o seed aplicam sem erro. Rodado 4 vezes nesta revisão.
- `pnpm dlx supabase@2.122.0 test db` → `Files=17, Tests=1132, Result: PASS`. Antes das correções: 1.125 testes, 10 falhas.
- Tabelas sem RLS em `public` → 0 de 32.
- `anon`:
  - 0 privilégios em tabela;
  - 0 EXECUTE em função.
- `authenticated`:
  - EXECUTE só nas 40 RPCs da matriz;
  - UPDATE em `profiles` só em `avatar_key, daily_goal_minutes, display_name, onboarded_at`;
  - SELECT em `classes` sem `invite_code`.
- Funções SECURITY DEFINER sem `search_path` fixo → 0.
- pg_cron:
  - `bitenglish-purge-expired-data` `30 6 * * *` (03:30 em Brasília);
  - `bitenglish-weekly-class-champions` `5 3 * * 1` (segunda 00:05 em Brasília).
- Realtime: a publicação `supabase_realtime` contém só `public.messages`.
- `db lint --level warning` → "No schema errors found".
- `EXPLAIN (ANALYZE, BUFFERS)`, com carga sintética numa transação desfeita (1.000 alunos × 90 dias em `daily_stats`, 300 mil `messages`, 30 turmas):
  - ranking de pessoas da semana: Index Only Scan `daily_stats_day_user_idx`, 3,5 ms;
  - ranking de turmas do mês: Index Only Scan `daily_stats_day_user_idx` (30 mil linhas), 23,8 ms;
  - mensagens da sala (50 mais recentes): Index Scan `messages_room_created_idx`, 0,06 ms;
  - rate limit do chat: Index Only Scan `messages_sender_created_idx`, 0,04 ms;
  - o sub também mediu `due_reviews` (1,1 ms) e sessões por usuário (0,5 ms) com 120 mil `word_progress` e 180 mil sessões.
- Login GoTrue local (`POST http://127.0.0.1:55321/auth/v1/token?grant_type=password`) → HTTP 200 para `aluno@bitenglish.test` e `admin@bitenglish.test`. Senha de teste local: `BitEnglish-local-2026` (só no `seed.sql` e aqui; não é credencial real).
- Signup real (verificado pelo sub):
  - sem `terms_version`/`adult_confirmed` → `TERMS_NOT_ACCEPTED`, usuário não criado;
  - com os campos → perfil `student`, mesmo enviando `role: admin` no metadata.
- `content/schema.json` compila (ajv 2020-12 strict) e o exemplo completo do `conteudo.md` valida. Conferido pelo lead com `ajv-cli@5.0.0`.

## 5. Contratos publicados
- `supabase/config.toml`:
  - Auth por e-mail e senha com confirmação, senha mínima 8, MFA TOTP habilitável;
  - só o schema `public` exposto e `auto_expose_new_tables = false`;
  - portas 553xx (API 55321, banco 55322), porque o Windows reserva a faixa 54288–54387 nesta máquina.
- `supabase/migrations/*.sql`:
  - 11 arquivos por domínio;
  - 32 tabelas em `public` + `private.deleted_accounts`, 9 enums, 76 funções (40 de cliente, 3 de serviço, 33 internas), 27 triggers, 2 jobs pg_cron.
- `supabase/seed.sql`:
  - 2 níveis × 2 etapas × 10 palavras + 5 frases;
  - Turma Raio `RAIO-7K2`;
  - usuários `admin@bitenglish.test` ("Prof Bit", admin) e `aluno@bitenglish.test`.
- `supabase/tests/**`: 17 arquivos, 1.132 asserções, e o helper `_helpers/helpers.psql`.
- `supabase/types/database.ts`: tipos gerados.
- `docs/dados/modelo.md` v1.2: ERD, dicionário com LGPD, matriz RLS, privilégios, catálogo de funções, exclusão de conta até os backups, retenção, armazenamento, alinhamento SR-DA e contrato de cadastro (§15).
- `docs/dados/gamificacao.md` v1.1:
  - XP, níveis, sequência e protetores, meta, Leitner, etapa e conquistas;
  - casos numerados G/S/L/E/H/N/C/R/M.
- `docs/dados/erros.md` v1.2: códigos estáveis (P0001 com `message = CODE`) e status sem `raise`.
- `content/schema.json` + `docs/dados/conteudo.md`: pacote de conteúdo, import idempotente, aptidão por jogo e regras do validador V01–V18.

**Mudanças de contrato que o frontend precisa conhecer:**
1. Cadastro: `signUp({ email, password, options: { data: { display_name, terms_version, adult_confirmed: true } } })`. Sem esses campos o GoTrue responde HTTP 500 com `TERMS_NOT_ACCEPTED`, então o formulário deve validar antes de enviar.
2. Excluir a conta exige login por senha nos últimos 5 minutos (`REAUTH_REQUIRED`). A rota pede a senha e chama `signInWithPassword` antes de `delete_my_account()`.
3. Em `classes`, o `select` precisa listar as colunas: `select=*` dá 42501 porque `invite_code` é ilegível. O admin usa `admin_list_classes()`.
4. O nome e o avatar de terceiros vêm de `get_public_profiles(uuid[])` e das funções de ranking, não de `profiles`.
5. A rota de cron do lembrete chama `claim_streak_reminder_targets()` com service role. A função é idempotente por dia.
6. Bloqueio de login do banido no Auth (Admin API `ban_duration`) fica na rota de servidor. No banco, o ban já vale na hora.

## 6. Decisões do lead
- **Semântica de contagem** em `complete_game_session`: `wrong` = vidas perdidas (0..5); exige-se `correct ≤ items ≤` material da etapa e `correct + wrong ≥ items` quando a partida não falha. É um desvio consciente da fórmula literal "correct + wrong ≤ items", que quebraria memória e caça-palavras, onde se erra várias vezes o mesmo item. A fraude continua barrada pelo tempo mínimo do servidor, por uma partida aberta por vez, 30 inícios/hora, teto por jogo e teto diário.
- **XP**: `least(10 + correct, 20) + 5` se a partida for perfeita, ou seja, no máximo 25. Teto de 600/dia. Constantes em `settings`, editáveis pelo admin com faixas validadas. O combo é só visual.
- **Níveis**: o XP para alcançar o nível L é `50 × (L−1) × L`.
- **Dia**: sempre `America/Sao_Paulo`. O `timezone` do perfil é guardado, mas não é editável nem usado no MVP.
- **Requisitos do threat model**:
  - adotados agora: SR-DA-11, 18/39, 19, 21/36, 24 (parcial), 28, 32, 33, 34, 37, 41, 44, 47, 48, 50(b), 59;
  - mantidos: rotação na 6ª inscrição de push (SR-DA-43), em vez de erro, e o DELETE do `audit_log` só pelo dono `postgres`, usado na retenção.
- **Sem particionamento** no Free. UUID v4, porque o Postgres 17 não tem uuidv7. Enums para domínios estáveis. `settings` é uma linha única tipada.

## 7. Pendências, riscos e dependências de outras áreas
**Para o techlead decidir**
1. SR-DA-16: `is_admin()` exigir `aal2` e sessão viva, o que torna o MFA do admin obrigatório (hoje é Should). Recomendo adotar: o admin é só o dono.
2. SR-DA-21: hoje a suspensão bloqueia só o chat, e o ban bloqueia tudo. O threat model quer que a suspensão bloqueie também o jogo.
3. SR-DA-24: aceitar o desvio de semântica das contagens descrito no §6.
4. Retenção do `audit_log` em 24 meses (a confirmar com o usuário, `lgpd.md` §3).
5. Senha mínima de 8 caracteres (PLANO) contra 12 (ASVS L2).
6. Aceite de Termos e declaração 18+ obrigatórios no cadastro (SR-DA-59, adotado) mudam o formulário do onboarding. Confirmar com o usuário o texto e a versão de `terms_version`.

**lead-infra**
- `.env.example` e `docs/infra/env.md` com `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321` (portas 553xx).
- CLI `supabase@2.122.0` nos scripts `db:*`.
- Backup lógico semanal e reaplicação dos tombstones depois de restaurar: `modelo.md` §10.

**lead-design**
- Chaves de `emblem_color` (`gold`, `teal`, `violet`) são provisórias; os símbolos (`bolt, rocket, crown, planet, flame, wave, mountain, star`) vieram do asset existente. Mudar exige uma migration de CHECK.
- Grade 7×7 do caça-palavras e das cruzadas contra palavras de 3 a 10 letras no contrato: a meta de ≥ 6 palavras aptas por etapa fica difícil no B1. Fixar antes da O1-DA-02.
- Mapear os códigos de jogo: o design usa `word-search`, o banco usa `word_search`.

**lead-frontend**: os contratos do §5.

**lead-qa**: concorrência real de `complete_game_session` (SR-DA-27) pede um script Node ou k6 com chamadas paralelas. O pgTAP só confere o `for update`.

**O1-DA-02 (lead-dados)**
- Tabela `content_import_runs`, ou `--dry-run` obrigatório, para o reimport não sobrescrever edições do admin.
- Trocar o conteúdo de exemplo do `seed.sql` (usa os códigos L1/L2) pelo pacote.
- Fonte e versão dos SVG Twemoji, e crédito CC BY 4.0 exibido pelo frontend.

**Riscos**
- Evasão de ban por exclusão da conta e novo cadastro: mitigação fora do banco (CAPTCHA, threat model D-13).
- Filtro de contato e reservados por contenção têm falsos positivos raros, como "Staffan".
- `messages` deve chegar a ~145 MB em regime.
- O container `supabase_vector` (envio de logs) reinicia em loop no Windows; não afeta banco, Auth, REST nem Realtime.

**Não verificado**: render do Mermaid; nada em projeto Supabase hospedado (fora de escopo, sem deploy). O Supabase local fica rodando com `db reset` limpo.

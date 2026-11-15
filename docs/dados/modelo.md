# Modelo de dados — BitEnglish (Supabase Postgres 17)

| Versão | Data | Autor | Status |
|---|---|---|---|
| 1.1 | 2026-10-29 | dados-modelagem (tarefas O0-DA-01.1 e O0-DA-01.1b) | implementado e verificado no Supabase local |
| 1.3 | 2026-11-01 | lead-dados (O0-DA-02, decisões D-A2..D-A13) | implementado e verificado no Supabase local |
| 1.4 | 2026-11-01 | dados-modelagem (O1-DA-02.1) | implementado e verificado no Supabase local |
| 1.5 | 2026-11-01 | dados-modelagem (O3-DA-03.1) + lead-dados (O3-DA-03) | implementado e verificado no Supabase local (`pnpm db:reset` + `pnpm db:test` 2× sem reset: 1.601 asserções) |

## Changelog
- 1.5 (lead-dados, O3-DA-03 — suíte pgTAP isolada do E2E que roda no mesmo banco local) — `helpers.psql`: `tests.reset_settings()` roda no `\ir` (todo arquivo começa com `settings` nos DEFAULTs e a temporada da migration; o admin do E2E pode ter mudado a linha) e `tests.sys_count`/`sys_value` passam a STABLE (mesmo snapshot da consulta que as chama: "admin vê tudo = total" não corre contra inserts em paralelo). Contagens globais trocadas por filtros com os ids de `tests.users`: `04` #42 (bloqueios), `05` (audit_log append-only: ids de antes continuam + nenhuma linha `x.y`), `12` (class-champion), `30` (auditoria só dos atores do arquivo, `tests.audit_mine()`); `00` #87 confere o DEFAULT das colunas de `settings` no catálogo. Regra para teste novo: nunca contar linhas globais. Verificado com dados "alheios" (30 usuários, admins, bloqueios, mensagens, push, XP, `settings` alterado) inseridos na mesma transação de cada arquivo.
- 1.5 (dados-modelagem, O3-DA-03.1 — lacunas do banco achadas pelo frontend na Onda 3; migration `20261101130000_onda3_db_gaps.sql`) — **34 tabelas** (+ `chat_reads`, interna: marco de leitura por usuário × sala) e **83 funções** (+ `record_push_results` de serviço; `mark_room_read`, `search_public_profiles`, `get_public_profile` para `authenticated`; `normalize_audit_reason` interna). **A**: `service_role` passa a **não ter nenhum privilégio de tabela/sequência em `public`** (nem os REFERENCES/TRIGGER/TRUNCATE/MAINTAIN que a CLI dava pelo default ACL) — a secret key só usa RPCs (§7.4). **B**: `record_push_results(p_ok, p_failed, p_gone)` substitui as 3 escritas diretas do cron de push. **C**: `p_reason text default null` (≤ 500) por último em `admin_move_users`, `admin_set_role`, `admin_regenerate_invite_code`, `admin_set_published`, `admin_delete_user`, `admin_update_settings` → `audit_log.details.reason` só quando há motivo; `delete_user_cascade(uuid, text, jsonb)`; `content_audit()` lê o motivo do GUC local `bitenglish.audit_reason`. **D**: `get_my_chat_rooms()` + `last_message_preview`, `last_message_sender_id`, `unread_count` (teto 100), ignorando remetentes bloqueados pelo chamador. **E**: `messages.client_id` + UNIQUE `(sender_id, client_id)` — reenvio com o mesmo `client_id` é no-op no trigger (nova posição na ordem de erros). **H**: `admin_list_users` com filtros (`p_role`, `p_status`, `p_class_id`/`p_no_class`), `p_order`, busca por id e `total_count`. Funções com assinatura nova: drop + create (sem sobrecarga). 28 triggers (sem mudança). Contrato para o frontend em §16.
- 1.4 (dados-modelagem, O1-DA-02.1 — `docs/dados/conteudo.md` §13 P7/P8; migration `20261101120000_content_games.sql`) — **33 tabelas** (+ `stage_crossword_entries`: layout pré-gerado das cruzadas, gravado pelo importador) e **78 funções** (+ `stage_crossword_layout(uuid)` e `stage_game_compat(uuid[])`, internas). `game_types.min_apt` ("mín. para sortear", CHECK 1..30). `get_stage_content` ganha `compatible_games`, `suggested_games`, `crossword` e `apt/min_apt/compatible` em cada `game_types[]`; `get_study_path` ganha `stages[].compatible_games` (assinaturas e erros iguais). 28 triggers (+ `stage_crossword_entries_audit`). Regras de aptidão: `conteudo.md` §7. Seed: `[db.seed] sql_paths = ["./seed/content.sql", "./seed.sql"]`; o conteúdo de exemplo saiu do `seed.sql`.
- 1.3 (lead-dados, O0-DA-02 — decisões de `docs/techlead/decisoes-autonomas.md`) — **D-A3** `is_admin()` exige papel admin + `aal2` (TOTP) + sessão do claim `session_id` viva em `auth.sessions` (aal2, `not_after`) + sem ban; admin sem TOTP = aluno. **D-A5** `assert_active_user()` passa a recusar ban ativo (`ACCOUNT_BANNED`) e guarda **todas** as RPCs do aluno (exceção: `delete_my_account`, direito LGPD); `CHAT_BANNED` deixa de existir (vira `ACCOUNT_BANNED`); suspensão bloqueia só o chat; `get_home_summary().moderation` perde `banned`. **D-A2** confirmação de e-mail desligada no `config.toml`. **D-A6/D-A7/D-A8/D-A9** mantidos e cobertos por teste. **D-A13** emblemas `emblem_symbol ∈ {crown, flame, lightning, mountain, planet, rocket, stars, wave}` × `emblem_color ∈ {full, gray, navy}` (= `public/brand/emblems/`); `game_types.review_min_items` (Quiz relâmpago na revisão com 1..4 palavras); `fill_blank` e `true_false` usam palavras (`uses_sentences` só em `sentence_order`); `fill_blank.min_items` 3; `crossword_clue` em inglês simples, 3..60. Default privileges **globais** sem `EXECUTE` para PUBLIC (função nova nascia executável por `anon`). Gate pgTAP §9.5 do threat model (`000_security_gate`). 76 funções (sem mudança de assinatura).
- 1.2 (lead-dados, correções após a suíte pgTAP O0-DA-01.3) — 76 funções (+ `assert_active_user()` interna: JWT de conta excluída recebe `AUTH_REQUIRED` em vez de `23503`); `profanity_terms_normalize()` vira SECURITY DEFINER (admin inserir termo pela Data API falhava com 42501); `report_content` exige a mesma visibilidade das policies (etapa e nível publicados); denúncias recusam banido (`ACCOUNT_BANNED`); admin não escreve em DM de terceiros (`CHAT_ROOM_FORBIDDEN`); `get_home_summary().class.members` exclui banidos (igual ao ranking).
- 1.1 (O0-DA-01.1b, alinhamento ao threat model) — 32 tabelas em `public` (+ `moderated_messages`, `streak_reminders`, `ai_usage`), 75 funções (40 para `authenticated`, 3 de serviço, 32 internas). A: `timezone` fora do UPDATE do aluno. B: texto de mensagem apagada vai para `moderated_messages` (nunca para `audit_log`). C: `admin_set_role` recusa o próprio papel (`TARGET_IS_SELF`). D: banido sem acesso a nenhuma sala. E: `items` ≤ material publicado da etapa e palavras distintas ≤ `items`. F: regras de `display_name` (2..20, charset, reservados). G: `CHAT_CONTACT_BLOCKED`. H: `DM_UNAVAILABLE` genérico + `DM_DAILY_LIMIT` (`chat_rooms.created_by`). I: denúncias 10/h e 30/dia + `ALREADY_REPORTED`. J: `invite_code` ilegível por `authenticated` + `admin_list_classes()`. K: `claim_streak_reminder_targets()` idempotente (substitui `get_streak_reminder_targets`). L: `xp_daily_cap` 100..2000. M: cota de IA (`ai_usage`, `consume_ai_quota`, `settings.ai_daily_limit`). N: `delete_my_account` exige login por senha há ≤ 5 min (`REAUTH_REQUIRED`), idempotente. O: aceite de Termos/18+ obrigatório no cadastro (`TERMS_NOT_ACCEPTED`; contrato em §15). P: `admin_list_xp_anomalies()`.
- 1.0 — modelo inicial do MVP: 29 tabelas em `public` + `private.deleted_accounts`, 9 enums, 70 funções (37 RPCs para `authenticated`, 3 de serviço, 30 internas), 27 triggers, 2 jobs pg_cron, RLS em 100 % das tabelas. Endurecimento adicional a partir de `docs/seguranca/threat-model.md` (SR-DA-03, 15, 19, 21, 22, 30, 40, 42, 43, 53, 61 — ver §13).

Documentos irmãos: regras de jogo em `docs/dados/gamificacao.md`; códigos de erro em `docs/dados/erros.md`; contrato do pacote de conteúdo em `docs/dados/conteudo.md` (dados-pipelines); mapa LGPD em `docs/seguranca/lgpd.md` (fonte única de classificação/retenção).

## 1. Como rodar
```bash
cd X:/projects/english-app
pnpm db:start      # sobe o stack local (Docker; CLI supabase 2.122.0 do package.json)
pnpm db:reset      # aplica supabase/migrations/* + supabase/seed.sql
pnpm db:test       # suíte pgTAP (supabase/tests, começa pelo gate 000_security_gate)
pnpm db:types      # regenera supabase/types/database.ts
node supabase/scripts/auth-smoke.mjs   # GoTrue: senha 8, sem confirmação, Termos/18+, MFA do admin, GraphQL fora
```
- **Portas locais 553xx** (não 543xx): nesta máquina o Windows/Hyper-V reserva 54288–54387 (`netsh interface ipv4 show excludedportrange protocol=tcp`). API `http://127.0.0.1:55321`, banco `postgresql://postgres:postgres@127.0.0.1:55322/postgres`, Studio `:55323`, Mailpit `:55324`. Em produção isso não importa (URL do projeto).
- Mudou `supabase/config.toml` (bloco `[auth]`)? O `db reset` não recarrega o GoTrue: rode `pnpm db:stop && pnpm db:start`.
- Usuários do seed (só local): `admin@bitenglish.test` (admin, nome "Prof Bit"; sem fator TOTP — ver §15.4) e `aluno@bitenglish.test` (aluno da Turma Raio, código `RAIO-7K2`); a senha local está apenas em `supabase/seed.sql`. O seed envia o mesmo metadata do cadastro real (`display_name`, `terms_version`, `adult_confirmed`).

## 2. Arquivos
| Arquivo | Conteúdo |
|---|---|
| `supabase/config.toml` | `project_id = "english-app"`, Auth (signup **sem** confirmação de e-mail — D-A2; senha ≥ 8 — D-A8; TOTP, obrigatório para admin — D-A3), Storage desligado, `[api] schemas = ["public"]` (sem `graphql_public`), `auto_expose_new_tables = false` |
| `migrations/20261029120000_foundation.sql` | extensões (`pgcrypto`, `unaccent` em `extensions`), 9 enums, `app_today`, `set_updated_at`, helpers puros (níveis, XP, Leitner, sequência, horário, limpeza/normalização de texto) |
| `…120100_profiles_classes.sql` | `profiles` (com aceite de termos), `classes`, `class_members`, `class_join_attempts`; `is_admin`, `is_banned`, `my_class_id`, `display_name_error`, `generate_invite_code`, `handle_new_user` (+ trigger em `auth.users`) |
| `…120200_content.sql` | `levels`, `stages`, `words`, `stage_words`, `sentences`, `game_types` (12 linhas), `achievements` (10 linhas), auditoria de conteúdo |
| `…120300_gameplay.sql` | `game_sessions`, `daily_stats`, `word_progress`, `streaks`, `user_stats`, `stage_progress`, `user_achievements` |
| `…120400_chat.sql` | `profanity_terms` (64 termos), `chat_rooms` (+ sala geral), `chat_members`, `messages` (+ Realtime), `moderated_messages`, `blocks`; `contains_profanity`, `contains_contact_info`, `can_access_room`, triggers do chat e da turma |
| `…120500_admin_ops.sql` | `settings` (linha única), `bans`, `reports`, `content_reports`, `audit_log` (append-only), `push_subscriptions`, `streak_reminders`, `ai_usage`, `private.deleted_accounts`; `app_period_bounds` |
| `…120600_functions_game.sql` | RPCs de jogo/progresso/ranking/home + `award_weekly_class_champions` |
| `…120700_functions_social.sql` | turmas, chat, denúncias, push, exclusão de conta, cota de IA, reivindicação do lembrete |
| `…120800_functions_admin.sql` | 19 RPCs `admin_*` |
| `…120900_retention_cron.sql` | `pg_cron`, `purge_expired_data`, 2 jobs |
| `…121000_grants.sql` | revogações e concessões finais explícitas |
| `…20261101120000_content_games.sql` | `game_types.min_apt`, `stage_crossword_entries`, `stage_crossword_layout`, `stage_game_compat`; `get_stage_content`/`get_study_path` com compatibilidade etapa × jogo (O1-DA-02.1) |
| `…20261101130000_onda3_db_gaps.sql` | O3-DA-03.1: `chat_reads`, `messages.client_id`; `record_push_results`, `mark_room_read`, `search_public_profiles`, `get_public_profile`, `normalize_audit_reason`; `get_my_chat_rooms`, `admin_list_users`, 6 RPCs admin (`p_reason`), `delete_user_cascade`, `content_audit`, `messages_before_insert` recriadas; `service_role` sem privilégio de tabela/sequência em `public` |
| `supabase/seed/content.sql` | pacote de conteúdo **gerado** por `content/import.ts` (nunca editar à mão); carregado antes do `seed.sql` (`conteudo.md` §2, §6). Ausente → a CLI avisa `no files matched pattern` e segue |
| `supabase/seed.sql` | dados locais (Turma Raio, 2 usuários); sem conteúdo desde a O1-DA-02.1 |
| `supabase/types/database.ts` | tipos TypeScript gerados (`pnpm db:types`) |
| `supabase/tests/*.test.sql` | suíte pgTAP: `000_security_gate` (threat model §9.5), `00`–`60` (RLS, RPCs, retenção), `70_admin_mfa` (D-A3), `71_ban_suspension` (D-A5), `72_onda0_decisoes` (D-A6/7/9/13 e divergências do threat model), `80_content_games` (O1-DA-02.1), `90_onda3_db_gaps` (O3-DA-03.1). Cada arquivo roda em `begin … rollback`; o `_helpers/helpers.psql` fixa `settings` nos DEFAULTs; nenhuma asserção conta linhas globais (o E2E grava no mesmo banco local) — passa 2× seguidas sem reset |
| `supabase/scripts/auth-smoke.mjs` | smoke do GoTrue local (o que o pgTAP não alcança): D-A2, D-A8, D-A9, D-A3 com TOTP real, SR-DA-50 com `amr` real, SR-DA-53 |

Todas as migrations têm cabeçalho com plano de rollback. Toda função `SECURITY DEFINER` tem `set search_path = ''` e nomes totalmente qualificados (`public.x`, `auth.uid()`, `extensions.unaccent`).

## 3. Decisões de modelagem
| Decisão | Motivo |
|---|---|
| **Sem Prisma** (ADR-003): schema em migrations SQL da Supabase CLI | RLS, policies, triggers e funções são o núcleo da segurança; uma única fonte de verdade |
| **PK `uuid` v4** (`gen_random_uuid()`) | Postgres 17 não tem `uuidv7()` nativo (chega no 18); volumes pequenos tornam a localidade do v7 irrelevante. Exceções: `audit_log.id` e `class_join_attempts.id` `bigint identity` (internas), referências com PK textual (`game_types.code`, `achievements.code`) |
| **Enums Postgres** para domínios estáveis | viram unions no TypeScript gerado; tabelas de referência (`game_types`, `achievements`) para o que tem atributos |
| **`timestamptz` em tudo; dia = `date` de Brasília** | `app_today()`; `profiles.timezone` guardado mas sem uso no MVP (anti-fraude de fuso, ranking justo) |
| **Agregados diários** (`daily_stats`) + contadores permanentes (`user_stats`) | ranking por período barato (index-only scan) e cabe no plano Free; eventos detalhados (`game_sessions`) retidos só 90 dias |
| **Sem particionamento** no MVP | volumes ≤ ~600 mil linhas por tabela; retenção por DELETE em lotes + índice BRIN no tempo. Gatilho de revisão: `messages` > 5 M linhas ou `game_sessions` > 2 M (só faz sentido no plano Pro — no Free o limite de 500 MB vem antes, ver §12) |
| **`settings` tipada em linha única** (`CHECK id = 1`) | nada de chave-valor; tipos e faixas garantidos por CHECK |
| **Regras críticas no banco** | não há API separada: o cliente fala com PostgREST/Realtime; RLS + RPCs `SECURITY DEFINER` + triggers |
| **Exclusão de conta pelo banco** (`delete from auth.users` dentro de `delete_user_cascade`) | verificado no Supabase local: o dono das funções (`postgres`) tem `DELETE` em `auth.users` (`has_table_privilege('postgres','auth.users','DELETE') = true`); as FKs propagam (cascade/set null). Ver §10 |
| **Contagens da partida** (`wrong` = vidas perdidas) | desvio consciente da regra literal "correct + wrong ≤ items" (quebra memória/caça-palavras); compensado por `items ≤ material publicado da etapa` e `palavras distintas ≤ items`; ver `gamificacao.md` §3.3 |
| **`display_name` com conjunto latino explícito** (`A–Z a–z 0–9 À–ÖØ–öø–ɏ`, espaço, `_ . -`) em vez de "qualquer letra Unicode" | independe do locale do banco (local ICU, hospedado libc) e impede homóglifos cirílicos/gregos (`аdmin`) que contornariam os nomes reservados; cobre todos os nomes em português |
| **FKs para tabelas de referência sem índice** (`game_sessions.game_type`, `content_reports.game_type`, `user_achievements.achievement_code`) | `ON DELETE RESTRICT` para tabelas de 10–12 linhas que nunca são apagadas; índice só custaria espaço nas tabelas maiores. O Supabase Advisor aponta como INFO (aceito) |
| **Admin = papel + MFA + sessão viva** (`is_admin()`: `role = admin`, claim `aal = aal2`, `auth.sessions` com o `session_id` do JWT em aal2 e `not_after` futuro/nulo, sem ban) | D-A3 / SR-DA-16: logout, revogação ou ban derrubam o acesso admin na hora, mesmo com o JWT válido por até 1 h; sem TOTP o admin é tratado como aluno em toda policy e RPC |
| **Ban num ponto só** (`assert_active_user()` no início de toda RPC do aluno e do trigger do chat) | D-A5: banido recebe `ACCOUNT_BANNED` em tudo; suspensão (só chat) fica no trigger de `messages` e em `get_or_create_direct_room`. `delete_my_account` fica fora de propósito (direito de exclusão, LGPD art. 18 VI). Teste estrutural em `71_ban_suspension` impede RPC nova sem a guarda |
| **`updated_at`** por trigger `set_updated_at()` nas tabelas mutáveis; em `daily_stats` é gravado pela própria RPC; `word_progress.last_seen_at` faz o papel de `updated_at` | evitar trigger extra nas tabelas mais escritas |

## 4. Diagrama entidade-relacionamento
```mermaid
erDiagram
  auth_users ||--|| profiles : "id (cascade)"
  profiles ||--|| streaks : "user_id"
  profiles ||--|| user_stats : "user_id"
  profiles ||--o| class_members : "user_id (PK: 1 turma)"
  classes ||--o{ class_members : "class_id"
  profiles |o--o{ classes : "created_by (set null)"
  profiles ||--o{ class_join_attempts : "user_id"
  levels ||--o{ stages : "level_id"
  stages ||--o{ stage_words : "stage_id"
  words ||--o{ stage_words : "word_id"
  stage_words ||--o| stage_crossword_entries : "(stage_id, word_id) cascade"
  stages ||--o{ sentences : "stage_id"
  words |o--o{ sentences : "target_word_id (set null)"
  profiles ||--o{ game_sessions : "user_id"
  stages |o--o{ game_sessions : "stage_id (set null)"
  game_types ||--o{ game_sessions : "game_type (restrict)"
  profiles ||--o{ daily_stats : "user_id"
  profiles ||--o{ word_progress : "user_id"
  words ||--o{ word_progress : "word_id"
  profiles ||--o{ stage_progress : "user_id"
  stages ||--o{ stage_progress : "stage_id"
  profiles ||--o{ user_achievements : "user_id"
  achievements ||--o{ user_achievements : "achievement_code (restrict)"
  classes |o--o| chat_rooms : "class_id (sala da turma)"
  profiles |o--o{ chat_rooms : "created_by (DM; set null)"
  chat_rooms ||--o{ chat_members : "room_id"
  profiles ||--o{ chat_members : "user_id"
  chat_rooms ||--o{ messages : "room_id"
  chat_rooms ||--o{ chat_reads : "room_id (cascade)"
  profiles ||--o{ chat_reads : "user_id (cascade)"
  profiles |o--o{ messages : "sender_id / deleted_by (set null)"
  messages ||--o| moderated_messages : "message_id (cascade)"
  profiles |o--o{ moderated_messages : "deleted_by (set null)"
  profiles ||--o{ blocks : "blocker_id / blocked_id"
  profiles |o--o{ reports : "reporter_id / reported_user_id / resolved_by (set null)"
  messages |o--o{ reports : "message_id (set null)"
  profiles ||--o{ bans : "user_id (cascade); created_by/revoked_by (set null)"
  profiles |o--o{ content_reports : "reporter_id / resolved_by (set null)"
  words |o--o{ content_reports : "word_id (set null)"
  sentences |o--o{ content_reports : "sentence_id (set null)"
  stages |o--o{ content_reports : "stage_id (set null)"
  game_types |o--o{ content_reports : "game_type (restrict)"
  profiles ||--o{ push_subscriptions : "user_id"
  profiles |o--o| settings : "updated_by (set null)"
  profiles ||--o{ streak_reminders : "user_id"
  profiles ||--o{ ai_usage : "user_id"

  profiles {
    uuid id PK "FK auth.users"
    text display_name
    text avatar_key
    app_role role
    smallint daily_goal_minutes
    text timezone
    timestamptz suspended_until
    text terms_version
    timestamptz terms_accepted_at
    boolean adult_confirmed
  }
  classes {
    uuid id PK
    text name UK
    text emblem_symbol
    text emblem_color
    text invite_code UK
    uuid created_by FK
  }
  class_members {
    uuid user_id PK "FK profiles"
    uuid class_id FK
    timestamptz joined_at
  }
  class_join_attempts {
    bigint id PK
    uuid user_id FK
    timestamptz attempted_at
    boolean success
  }
  levels {
    uuid id PK
    text code UK
    smallint position UK
    text cefr
    text title
    boolean published
  }
  stages {
    uuid id PK
    uuid level_id FK
    text key UK
    smallint position
    text title
    boolean published
  }
  words {
    uuid id PK
    text key UK
    text en
    text pt
    part_of_speech part_of_speech
    text emoji
    text_array distractors_en
    text_array distractors_pt
    text crossword_clue
    boolean published
  }
  stage_words {
    uuid stage_id PK
    uuid word_id PK
    smallint position
  }
  stage_crossword_entries {
    uuid stage_id PK
    uuid word_id PK
    smallint number
    text direction
    smallint start_row
    smallint start_col
  }
  sentences {
    uuid id PK
    text key UK
    uuid stage_id FK
    smallint position
    text en
    text pt
    uuid target_word_id FK
    boolean published
  }
  game_types {
    text code PK
    text name_pt
    smallint min_items
    smallint max_items
    smallint min_seconds
    numeric min_seconds_per_item
    boolean uses_sentences
    boolean review_allowed
    smallint review_min_items
    smallint min_apt
    boolean active
  }
  achievements {
    text code PK
    text title_pt
    text description_pt
    smallint sort_order
  }
  game_sessions {
    uuid id PK
    uuid user_id FK
    uuid stage_id FK
    session_mode mode
    text game_type FK
    session_status status
    timestamptz started_at
    smallint items
    smallint correct
    smallint wrong
    smallint xp_awarded
    text reject_reason
    date local_day
  }
  daily_stats {
    uuid user_id PK
    date day PK
    int xp
    int active_seconds
    int games_completed
    int games_failed
    int perfect_games
  }
  word_progress {
    uuid user_id PK
    uuid word_id PK
    smallint box
    date next_review_date
    int times_correct
    int times_wrong
    timestamptz learned_at
  }
  streaks {
    uuid user_id PK
    int current
    int longest
    date last_active_date
    smallint freezes
  }
  user_stats {
    uuid user_id PK
    int xp_total
    int games_completed
    int perfect_games
    int stages_completed
    int words_learned
    int messages_sent
  }
  stage_progress {
    uuid user_id PK
    uuid stage_id PK
    text_array game_types_completed
    timestamptz completed_at
  }
  user_achievements {
    uuid user_id PK
    text achievement_code PK
    timestamptz unlocked_at
    jsonb context
  }
  chat_rooms {
    uuid id PK
    room_kind kind
    uuid class_id UK
    text direct_key UK
    uuid created_by FK
  }
  chat_members {
    uuid room_id PK
    uuid user_id PK
    timestamptz joined_at
  }
  messages {
    uuid id PK
    uuid room_id FK
    uuid sender_id FK "UK (sender_id, client_id)"
    text body
    timestamptz created_at
    timestamptz deleted_at
    uuid deleted_by FK
    uuid client_id "UK (sender_id, client_id)"
  }
  chat_reads {
    uuid user_id PK "FK profiles"
    uuid room_id PK "FK chat_rooms"
    timestamptz last_read_at
  }
  moderated_messages {
    uuid message_id PK "FK messages"
    text original_body
    text reason
    uuid deleted_by FK
    timestamptz deleted_at
  }
  blocks {
    uuid blocker_id PK
    uuid blocked_id PK
    timestamptz created_at
  }
  profanity_terms {
    uuid id PK
    text term UK
    text lang
  }
  reports {
    uuid id PK
    uuid reporter_id FK
    uuid message_id FK
    uuid reported_user_id FK
    report_reason reason
    text message_snapshot
    report_status status
    uuid resolved_by FK
  }
  bans {
    uuid id PK
    uuid user_id FK
    ban_kind kind
    text reason
    timestamptz expires_at
    timestamptz revoked_at
    uuid created_by FK
    uuid revoked_by FK
  }
  content_reports {
    uuid id PK
    uuid reporter_id FK
    uuid word_id FK
    uuid sentence_id FK
    uuid stage_id FK
    text game_type FK
    content_report_reason reason
    report_status status
  }
  push_subscriptions {
    uuid id PK
    uuid user_id FK
    text endpoint UK
    text p256dh
    text auth_key
    smallint failure_count
  }
  settings {
    smallint id PK "CHECK id = 1"
    text season_name
    date season_start
    date season_end
    smallint xp_daily_cap
    smallint ai_daily_limit
    uuid updated_by FK
  }
  streak_reminders {
    uuid user_id PK
    date day PK
    timestamptz created_at
  }
  ai_usage {
    uuid user_id PK
    date day PK
    smallint count
  }
  audit_log {
    bigint id PK
    uuid actor_id "sem FK"
    text action
    text target_type
    text target_id
    jsonb details
  }
  private_deleted_accounts {
    uuid user_id PK "sem FK"
    timestamptz deleted_at
  }
```

## 5. Dicionário por entidade
Convenções: **LGPD** — `pessoal` (identifica ou se refere a pessoa natural), `sensível` (art. 5º II; o app não coleta de propósito — texto livre pode conter), `nenhum`. Volumes estimados para 12 meses com 1.000 alunos / 300 ativos por dia / ~6 partidas por ativo / ~3 mil mensagens por dia (PLANO §11). Bytes por linha medidos com carga sintética (inclui índices).

### 5.1 `profiles`
- **Propósito**: perfil 1:1 com `auth.users` (sem e-mail). Criado por `handle_new_user()`.
- **Chaves**: PK `id` → `auth.users(id)` `on delete cascade`.
- **Constraints**: `display_name` 2..20, aparado, só `A–Z a–z 0–9 À–ÖØ–öø–ɏ`, espaço, `_`, `.`, `-` (CHECK + `display_name_error()`: reservados por contenção — admin, administrador, suporte, support, bitenglish, moderador, moderator, oficial, sistema, staff — e por igualdade — adm, mod — no texto dobrado; palavrões); `avatar_key ~ ^avatar-(0[1-9]|1[0-2])$`; `daily_goal_minutes ∈ {5,10,15}`; `timezone` formato IANA (≤ 64); `terms_version ~ ^[A-Za-z0-9._-]{1,20}$`; `adult_confirmed` sempre true. Trigger `profiles_before_write`: aluno não muda `role`, `suspended_until`, `timezone`, `terms_version`, `terms_accepted_at`, `adult_confirmed`, `id`, `created_at` (`FORBIDDEN`); NFKC + espaços colapsados; nome inválido → `DISPLAY_NAME_INVALID` / `DISPLAY_NAME_RESERVED` / `DISPLAY_NAME_PROFANITY`. Aluno só tem `UPDATE` nas colunas `display_name, avatar_key, daily_goal_minutes, onboarded_at`.
- **Índices**: só a PK (busca por `auth.uid()`; RLS `id = auth.uid()`).
- **Volume**: ~1.000 linhas. **Retenção**: enquanto a conta existir.
- **LGPD**: `display_name` pessoal; `avatar_key` pessoal (escolha do titular); `role`, `daily_goal_minutes`, `timezone`, `onboarded_at`, `suspended_until`, `terms_version`, `terms_accepted_at`, `adult_confirmed`, `created_at`, `updated_at` pessoal (associados ao titular); `id` pessoal (identificador).

### 5.2 `classes`
- **Propósito**: turma (nome, emblema, código de convite). Escrita só por `admin_create_class`/`admin_update_class`/`admin_regenerate_invite_code`. **`invite_code` não é legível por `authenticated`** (SELECT por coluna sem ele): só `admin_list_classes()` e as RPCs admin de turma devolvem o código. O cliente deve listar as colunas (`select=id,name,emblem_symbol,emblem_color`); `select=*` falha com `42501`.
- **Chaves**: PK `id`; UNIQUE `invite_code`; UNIQUE `lower(name)`; FK `created_by → profiles` `set null`.
- **Constraints**: `name` 2..40 aparado; `emblem_symbol ∈ {crown, flame, lightning, mountain, planet, rocket, stars, wave}`; `emblem_color ∈ {full, gray, navy}` (D-A13: iguais aos assets `public/brand/emblems/<symbol>-<color>.svg`, 24 combinações); `invite_code ~ ^[A-Z]{4}-[0-9][A-Z][0-9]$`. Gerador `generate_invite_code()`: CSPRNG (`extensions.gen_random_bytes`), letras sem I/O, dígitos 2–9 (≈ 5,1 × 10⁸ combinações), sem termo ofensivo, retry em colisão.
- **Índices**: `classes_invite_code_key` (join por código — `join_class_by_code`); `classes_name_lower_key` (unicidade sem caixa); `classes_created_by_idx` parcial (FK `set null` ao excluir o admin).
- **Trigger**: `classes_after_insert` cria `chat_rooms(kind='class')`.
- **Volume**: ~50. **Retenção**: até o admin apagar. **LGPD**: nenhum (`created_by` pessoal — id do admin).

### 5.3 `class_members`
- **Propósito**: vínculo aluno → turma. **PK `user_id` garante uma turma por aluno.**
- **Chaves**: PK `user_id` → `profiles` cascade; FK `class_id` → `classes` cascade.
- **Índices**: `class_members_class_id_idx` (membros da turma: ranking de turmas, chat da turma, `can_access_room`).
- **Volume**: ≤ 1.000. **Retenção**: enquanto for membro. **LGPD**: pessoal (vínculo).

### 5.4 `class_join_attempts` (interna)
- **Propósito**: rate limit de `join_class_by_code` (10/hora e 20/24 h). RLS sem policies; nenhum privilégio para `authenticated`.
- **Chaves**: PK `id bigint identity`; FK `user_id` cascade.
- **Índices**: `(user_id, attempted_at)` — contagem por janela; BRIN `(attempted_at)` — expurgo.
- **Volume**: centenas (retenção curta). **Retenção**: 7 dias (`purge_expired_data`). **LGPD**: pessoal (contador antiabuso).

### 5.5 `levels`, `stages`, `words`, `stage_words`, `sentences` (conteúdo)
- **Propósito**: trilha pedagógica. Nomes de colunas = campos do pacote `content/schema.json`; chaves naturais `levels.code`, `stages.key`, `words.key`, `sentences.key` permitem import idempotente por upsert (o importador despublica o que sai do pacote; nunca apaga — preserva `word_progress`).
- **Constraints**: `levels.code ~ ^L[1-9][0-9]?$`, `position` 1..20 único, `cefr ∈ {A1,A2,B1,B2}`; `stages.key ~ ^l[0-9]{1,2}-s[0-9]{2}$`, `position` 1..30, UNIQUE `(level_id, position)`; `words.key` slug, `en` 1..40, `pt` 1..60, `emoji` Twemoji `^[0-9a-f]{4,6}(-[0-9a-f]{4,6})*$` ou null, exemplos 1..160, `distractors_en/pt` exatamente 3, sem nulos e diferentes da resposta, `crossword_clue` 3..60 (pista em inglês simples, D-A13); `stage_words` PK `(stage_id, word_id)`, UNIQUE `(stage_id, position)`; `sentences.position` 1..10, UNIQUE `(stage_id, position)`, `target_word_id` set null.
- **Índices**: PKs/UNIQUEs acima (busca da etapa por `stage_id` + ordem); `stage_words_word_id_idx` (FK cascade ao apagar palavra; "em quais etapas está a palavra" no admin); `sentences_target_word_id_idx` parcial (FK set null).
- **Auditoria**: trigger `content_audit` em I/U/D quando `auth.uid()` não é nulo (admin pelo app); seed/import como `postgres` não audita.
- **Volume**: 5 níveis, 60 etapas, ~600 palavras, 600 `stage_words`, 300 frases. **Retenção**: permanente (despublicação). **LGPD**: nenhum.
- **`stage_crossword_entries`** (O1-DA-02.1, P7) — layout pré-gerado das palavras cruzadas por etapa, gravado pelo `content/import.ts` (apaga/insere por etapa, como `stage_words`; sem `updated_at`).
  - **Colunas**: `stage_id uuid`, `word_id uuid`, `number smallint` (1..30, numeração em ordem de leitura; across e down podem repetir), `direction text` (`across` \| `down`), `start_row`/`start_col smallint` (0..6, base 0), `created_at timestamptz`.
  - **Chaves e constraints**: PK `(stage_id, word_id)`; FK `(stage_id, word_id)` → `stage_words` **on delete cascade** (tirar a palavra da etapa apaga a entry); UNIQUE `(stage_id, number, direction)` e `(stage_id, start_row, start_col, direction)`; CHECKs de direção, número e início.
  - **Validade**: não é garantida por constraint (depende de `words.en`, que o admin pode editar); `stage_crossword_layout(stage)` confere em tempo de leitura e devolve `null` se o layout quebrou → etapa incompatível com `crossword` até o próximo import.
  - **Índices**: só os da PK/UNIQUEs. A PK atende a leitura por etapa (`stage_crossword_layout`) e a cascata vinda de `stage_words`; nenhuma consulta pede outro.
  - **Auditoria**: `stage_crossword_entries_audit` (`content_audit`, `target_id = stage_id:word_id`).
  - **Volume**: 60 etapas × 5..7 = até 420 linhas. **Retenção**: substituída a cada import. **LGPD**: nenhum.
- **RPCs que leem o conteúdo** (regras de aptidão em `docs/dados/conteudo.md` §7; implementação em `stage_game_compat`):
  - `get_stage_content(p_stage_id)` — além dos campos anteriores: `game_types[]` com `apt` (itens aptos na etapa), `min_apt` e `compatible` (`apt >= min_apt`); `compatible_games` (códigos compatíveis, ordem `sort_order`); `suggested_games` (até 3: os de `progress.game_types_completed`, na ordem do array, e depois os compatíveis restantes por `md5(uid:stage_id:code)` — "sorteio fixo" de `docs/design/ux/estudar.md`, determinístico, sem escrita); `crossword` = `{rows, cols, entries[{word_id, number, direction, start_row, start_col, length}]}` (across antes de down, por `number`) ou `null`.
  - `get_study_path()` — cada etapa ganha `compatible_games` (ordem `sort_order`), calculado numa única chamada set-based para a trilha toda.

### 5.6 `game_types`, `achievements` (referência, populadas na migration)
- `game_types`: 12 jogos (códigos snake_case; slug do design = código com `-`, exceto `scramble` ↔ `word-scramble` — D-A13) com limites antifraude (`min_items`, `max_items`, `min_seconds`, `min_seconds_per_item`), `uses_sentences` (só `sentence_order`), `review_allowed` (só `quick_quiz`, `match_pairs`), `review_min_items` (piso no modo revisão: `quick_quiz` 1, `match_pairs` 4; CHECK: preenchido se e só se `review_allowed`), `min_apt` ("mín. para sortear" da `conteudo.md` §7, CHECK 1..30: memory 6, match_pairs 5, crossword 5, fill_blank 3, sentence_order 3, demais 4), `active`, `sort_order`. Valores e conferência com a tabela de restrições do design em `gamificacao.md` §3.2.
- `achievements`: 10 conquistas (`first-lesson, streak-7-days, streak-30-days, words-100, words-500, perfect-round, class-champion, early-bird, night-owl-mode, fast-talker`).
- **Volume**: 12 / 10. **LGPD**: nenhum.

### 5.7 `game_sessions`
- **Propósito**: cada partida (evento); base da validação autoritativa. `started_at` sempre do servidor.
- **Chaves**: PK `id`; FKs `user_id` cascade, `stage_id` set null, `game_type` restrict.
- **Constraints**: `items` 1..50; `0 ≤ correct ≤ items`; `wrong` 0..5; `xp_awarded` 0..200 e > 0 só se `completed`; `reject_reason ∈ {TOO_FAST, INVALID_COUNTS, INVALID_WORD_RESULTS, SESSION_EXPIRED, SUPERSEDED}` coerente com `status`; `(status = 'started') = (completed_at is null)`; modo `review` sem `stage_id`.
- **Índices**: `(user_id, started_at desc)` — histórico do aluno, expiração da partida aberta em `start_game_session`, limite de 30/hora; `(stage_id)` parcial — FK set null; BRIN `(started_at)` — lotes do expurgo de 90 dias.
- **Volume**: ~1.800/dia → ~162 mil linhas em regime (≈ 245 B/linha ≈ 40 MB). **Retenção**: 90 dias. **LGPD**: pessoal (comportamento de uso: horários, acertos).

### 5.8 `daily_stats`
- **Propósito**: agregado diário por aluno (dia de Brasília) — ranking por período, meta diária, teto de XP.
- **Chaves**: PK `(user_id, day)`.
- **Constraints**: contadores ≥ 0; `active_seconds` 0..86.400.
- **Índices**: PK (dia do aluno: teto diário, home); `daily_stats_day_user_idx (day, user_id) include (xp)` — ranking por período (index-only scan, ver §12 do relatório).
- **Volume**: ~300 linhas/dia → ~110 mil/ano (≈ 200 B/linha ≈ 21 MB/ano). **Retenção**: enquanto a conta existir. **LGPD**: pessoal.

### 5.9 `word_progress`
- **Propósito**: caixa Leitner por aluno × palavra.
- **Chaves**: PK `(user_id, word_id)`; FK `word_id` cascade.
- **Constraints**: `box` 1..5; contadores ≥ 0.
- **Índices**: `(user_id, next_review_date)` — `due_reviews` e contagem de revisões na home; `(word_id)` — FK cascade ao apagar palavra.
- **Volume**: média ~150 palavras × 1.000 = ~150 mil (teto 600 mil) (≈ 200 B/linha ≈ 30 MB; teto 115 MB). **Retenção**: enquanto a conta existir. **LGPD**: pessoal.

### 5.10 `streaks`, `user_stats`
- `streaks`: `current ≥ 0`, `longest ≥ current`, `freezes` 0..2, `last_active_date`. `user_stats`: `xp_total`, `games_completed`, `perfect_games`, `stages_completed`, `words_learned`, `messages_sent` (contadores permanentes — sobrevivem à retenção de sessões/mensagens; fast-talker e níveis dependem deles). PK `user_id` → `profiles` cascade. Criadas por `handle_new_user`.
- **Volume**: ~1.000 cada. **Retenção**: enquanto a conta existir. **LGPD**: pessoal.

### 5.11 `stage_progress`, `user_achievements`
- `stage_progress`: PK `(user_id, stage_id)`, `game_types_completed text[]` (≤ 12), `completed_at`. Índice `(stage_id)` — FK cascade.
- `user_achievements`: PK `(user_id, achievement_code)`, `unlocked_at`, `context jsonb` objeto (ex.: semana e turma do class-champion).
- **Volume**: ≤ 15 mil / ≤ 10 mil. **Retenção**: enquanto a conta existir. **LGPD**: pessoal.

### 5.12 `chat_rooms`, `chat_members`
- `chat_rooms`: `kind ∈ {general, class, direct}`; CHECK de coerência (geral sem turma/chave; turma com `class_id`; DM com `direct_key = menor_uuid:maior_uuid`); UNIQUE `class_id`, UNIQUE `direct_key`; índice único parcial `chat_rooms_single_general` garante **uma** sala geral (criada na migration). `created_by` (set null) = quem abriu a DM; índice `(created_by, created_at) where created_by is not null` — limite de 10 novas DMs/dia e FK (só DMs têm `created_by`, então o predicado equivale a `kind = 'direct'` e ainda serve à FK).
- `chat_members`: só DMs; PK `(room_id, user_id)`; índice `(user_id)` — salas do usuário (`get_my_chat_rooms`) e FK cascade.
- **Volume**: ~2 mil salas, ~4 mil membros. **Retenção**: enquanto as contas existirem. **LGPD**: pessoal (participação em DM).

### 5.12b `chat_reads` (interna)
- **Propósito**: até quando cada usuário leu cada sala (geral, turma ou DM) — base do `unread_count` de `get_my_chat_rooms()`. `chat_members` não serve: só existe para DMs. Fonte da verdade do "lido": esta tabela; sem linha, o marco é a entrada do usuário na sala (geral: `profiles.created_at`; turma: `class_members.joined_at`; DM: `chat_members.joined_at`).
- **Chaves**: PK `(user_id, room_id)`; FK `user_id` → `profiles` cascade; FK `room_id` → `chat_rooms` cascade. `last_read_at timestamptz not null default now()` (faz o papel de `updated_at`; sem `created_at` — o briefing fixou as colunas e a linha só tem um evento relevante).
- **Escrita**: só `mark_room_read(p_room_id)` (upsert `greatest(atual, now())`, monotônico). **Leitura**: só `get_my_chat_rooms()`. RLS ligada, **sem policies e sem privilégio** para `anon`, `authenticated` e `service_role`.
- **Índices**: PK `(user_id, room_id)` — leitura do marco em `get_my_chat_rooms` (`cr.user_id = eu and cr.room_id = sala`) e FK de `profiles`; `chat_reads_room_id_idx (room_id)` — FK cascade quando uma DM/turma é apagada.
- **Volume (12 meses)**: ≤ usuários × salas por usuário ≈ 1.000 × (1 geral + 1 turma + ~5 DMs) ≈ **7 mil linhas** (< 1 MB). **Retenção**: enquanto conta e sala existirem (cascade nos dois lados). **LGPD**: `user_id`, `last_read_at` pessoais (metadado de uso — hábito de leitura); `room_id` pessoal quando é DM. Base: execução do serviço (contador de não lidas).

### 5.13 `messages`
- **Propósito**: mensagens do chat (Realtime — publicação `supabase_realtime` só com esta tabela, `REPLICA IDENTITY DEFAULT`).
- **Chaves**: PK `id`; FK `room_id` cascade; `sender_id` set null (exclusão de conta → "usuário removido"); `deleted_by` set null.
- **Constraints**: `char_length(body) ≤ 500`; ativa ⇒ corpo não vazio; apagada ⇒ `body = ''`.
- **Triggers**: `messages_before_insert` (moderação completa, ordem em `erros.md` §2.5; força `sender_id = auth.uid()`, `created_at = now()`; limpeza NFKC/invisíveis; bloqueio em DM → `DM_UNAVAILABLE`; dados de contato → `CHAT_CONTACT_BLOCKED`); `messages_after_insert` (`messages_sent += 1`, fast-talker).
- **Índices**: `(room_id, created_at desc)` — listagem/paginação da sala e última mensagem em `get_my_chat_rooms`; `(sender_id, created_at desc)` — rate limit por minuto/dia (index-only) e FK set null; BRIN `(created_at)` — expurgo de 180 dias; `(deleted_by)` parcial — FK.
- **`client_id uuid` (O3-DA-03.1)**: id gerado pelo cliente por mensagem para o reenvio idempotente; UNIQUE `messages_sender_client_id_key (sender_id, client_id)` (nulos não colidem; com `sender_id` nulo — autor removido — também não). O trigger devolve no-op (`return null`) para INSERT do mesmo remetente com `client_id` já gravado, logo depois de `ACCOUNT_BANNED` e antes de `CHAT_SUSPENDED` — o reenvio não conta nos limites por minuto/dia. Corrida de dois reenvios simultâneos cai na UNIQUE (`23505`). O índice da UNIQUE também atende o `exists` do trigger (`sender_id = eu and client_id = x`). Custo: ~20 MB de índice com 540 mil linhas (aceito: em regime todas as mensagens novas terão `client_id`).
- **Volume**: ~3 mil/dia → ~540 mil em regime (≈ 270 B/linha ≈ 145 MB — **maior tabela**). **Retenção**: 180 dias. **LGPD**: `body` pessoal (pode conter sensível em texto livre); `sender_id`, `created_at` pessoal; `client_id` sem conteúdo (uuid aleatório do aparelho, legível pelos membros da sala como as demais colunas).

### 5.13b `moderated_messages`
- **Propósito**: texto original das mensagens apagadas por `admin_delete_message` (para `admin_restore_message`). **Nenhum texto de mensagem vai para `audit_log`.**
- **Chaves**: PK `message_id` → `messages` `on delete cascade` (a cópia some junto com a mensagem aos 180 dias); `deleted_by` → `profiles` set null.
- **Constraints**: `original_body` 1..500; `reason ≤ 200`. RLS: SELECT só admin; nenhuma escrita por papel da API.
- **Índices**: PK; `(deleted_by)` parcial — FK. **Volume**: dezenas. **Retenção**: até a restauração ou até a mensagem sair (180 d). **LGPD**: `original_body` pessoal (pode conter sensível); `deleted_by` pessoal.

### 5.14 `blocks`
- PK `(blocker_id, blocked_id)`, CHECK diferentes, `blocker_id default auth.uid()`; índice `(blocked_id)` — checagem de bloqueio na direção inversa (DM) e FK cascade. Aluno lê/insere/apaga só onde é `blocker_id` (o bloqueado não vê).
- **Volume**: centenas. **Retenção**: enquanto as duas contas existirem. **LGPD**: pessoal.

### 5.15 `profanity_terms`
- `term` UNIQUE, já normalizado por trigger (`normalize_chat_text`), CHECK `^[a-z0-9]+( [a-z0-9]+)*$` 2..40, `lang ∈ {pt,en}`. 64 termos iniciais na migration (sem falsos positivos óbvios: "ass", "cock", "cu", "pica" ficaram de fora; casamento por palavra inteira `\m…\M`, mais variante com letras soltas unidas "f.d.p" → "fdp"). Só admin lê/insere/apaga (auditado).
- **LGPD**: nenhum.

### 5.16 `reports`
- Denúncia de mensagem/pessoa: `reporter_id`, `message_id`, `reported_user_id` (todos set null), `reason`, `details ≤ 500`, `message_snapshot` (cópia do texto no momento da denúncia; not null ⇔ denúncia de mensagem — CHECK), `status`, `resolution_note ≤ 1000`, `resolved_by`, `resolved_at` (CHECK `(status='open') = (resolved_at is null)`).
- **Limites**: 10 por hora e 30 por dia de Brasília por denunciante, somando `reports` + `content_reports` (`report_rate_limited`); uma denúncia por (denunciante, mensagem) e por (denunciante, pessoa) → `ALREADY_REPORTED`.
- **Índices**: `(status, created_at)` — fila de moderação; `(reporter_id, created_at desc)` — limites por hora/dia e FK; `(message_id)`, `(reported_user_id)`, `(resolved_by)` parciais — FKs set null (o expurgo de mensagens dispara `set null` aqui); UNIQUE `(reporter_id, message_id) where message_id is not null` e UNIQUE `(reporter_id, reported_user_id) where message_snapshot is null` — `ALREADY_REPORTED` (quando a retenção apaga a mensagem, a denúncia mantém o snapshot e não colide com a de pessoa).
- **Volume**: centenas/ano. **Retenção**: 365 dias após resolução/descarte. **LGPD**: pessoal (`details`, `message_snapshot` podem conter sensível).

### 5.17 `bans`
- Histórico de suspensões (`kind='suspension'`, `expires_at` obrigatório, espelhada em `profiles.suspended_until`) e bans (`kind='ban'`, `expires_at` null = permanente). `reason` 1..500, `revoked_at/by`.
- **Significado**: **suspensão** = sem **escrita** no chat e sem novas DMs até `suspended_until` (continua lendo); **ban** = sem acesso a **nenhuma** sala (nem leitura), sem iniciar/concluir jogos, entrar em turma ou usar a cota de IA (`ACCOUNT_BANNED`), fora do ranking. Bloqueio de **login** no Auth é responsabilidade da rota de servidor (Admin API) — pendência do frontend.
- **Índices**: `(user_id) where revoked_at is null` — `is_banned()` (chamado em toda escrita sensível); `(user_id, created_at desc)` — histórico no admin e FK cascade; `(created_by)`, `(revoked_by)` parciais — FKs.
- **Volume**: dezenas. **Retenção**: enquanto a conta existir (apagados com ela — ver risco de evasão em §14). **LGPD**: pessoal.

### 5.18 `content_reports`
- Erro de conteúdo reportado pelo aluno: ≥ 1 alvo (`word_id`, `sentence_id`, `stage_id` set null; `game_type` restrict), `reason`, `details ≤ 500`, `status`, `resolution_note` (acrescentada para paridade com `reports`), `resolved_by/at`.
- **Índices**: `(status, created_at)` — fila no Admin › Conteúdo; `(reporter_id, created_at desc)` — limite diário e FK; parciais por FK (`word_id`, `sentence_id`, `stage_id`, `resolved_by`).
- **Volume**: centenas/ano. **Retenção**: 365 dias após resolução. **LGPD**: `reporter_id` pessoal; `details` pessoal.

### 5.19 `settings`
- Linha única `id = 1` (CHECK), inserida na migration ("Temporada 1", 2026-10-01..2026-12-31). Faixas em `gamificacao.md` §1 (`xp_daily_cap` 100..2000; `ai_daily_limit` 1..200, padrão 20). Escrita só por `admin_update_settings` (auditada); todo autenticado lê — **todas as colunas são públicas por desenho** (nenhum segredo; chaves de API ficam em variáveis de ambiente do servidor).
- **LGPD**: nenhum (`updated_by` pessoal — id do admin).

### 5.20 `audit_log`
- `id bigint identity`; `actor_id uuid` **sem FK** (guarda só o id); `action` (`<dominio>.<acao>`, ex.: `user.ban`, `message.delete`, `words.update`, `account_deleted`), `target_type`, `target_id`, `details jsonb` objeto. **Nunca guarda texto de mensagem** (`message.delete`/`message.restore` gravam só `room_id`, `sender_id`, `has_reason`; o texto fica em `moderated_messages`).
- **Append-only**: sem grants de escrita para `authenticated`/`service_role`; trigger `audit_log_immutable` recusa UPDATE sempre e DELETE/TRUNCATE quando quem executa não é o dono `postgres` (só a retenção apaga). Só admin lê.
- **Índices**: `(created_at desc)` — tela de auditoria; `(target_type, target_id)` — histórico de um alvo e `admin_restore_message`; `(actor_id, created_at desc)` — ações de um admin.
- **Motivo do admin** (O3-DA-03.1): `details.reason` (texto limpo por `normalize_audit_reason`, ≤ 500) nas ações `user.move_class`, `user.set_role`, `class.regenerate_code`, `settings.update` (junto de `changes`), `user.delete` e `<tabela>.update` de `admin_set_published` — a chave só existe quando há motivo (nunca `"reason": null`). `user.ban`/`user.suspend` já gravavam `reason` (obrigatório).
- **Volume**: ~5 mil/ano. **Retenção**: 24 meses (D-A7; expurgo diário por `pg_cron`). **LGPD**: `actor_id`, `target_id` pessoal (ids); `details` sem dado pessoal além de ids (motivos digitados pelo admin podem citar a conduta — orientar na UI a não escrever dado pessoal).

### 5.21 `push_subscriptions`
- `endpoint` UNIQUE (`^https://`, ≤ 1000; RPC exige host FCM, Mozilla, `*.push.apple.com` ou `*.notify.windows.com`), `p256dh`/`auth_key` base64url, `user_agent ≤ 200`, `last_success_at`, `failure_count`. Gravada só por `save_push_subscription` (upsert por endpoint, máx. 5 por usuário); o dono lê/apaga.
- **Resultado do envio** (O3-DA-03.1): o cron grava tudo numa chamada `record_push_results(p_ok, p_failed, p_gone)` (service role): `gone` (404/410) apaga; `failed` faz `failure_count + 1` e apaga quem chega a 5; `ok` zera as falhas e grava `last_success_at`. A `service_role` não tem mais SELECT/UPDATE/DELETE direto na tabela.
- **Índices**: UNIQUE `endpoint` (upsert); `(user_id)` — alvos do lembrete e FK cascade; PK — `record_push_results` (`id = any(...)`, até 10.000 ids).
- **Volume**: ≤ 5 mil (realista ~700). **Retenção**: até o aluno apagar, ≥ 5 falhas (expurgo) ou exclusão da conta. **LGPD**: pessoal (endpoint identifica o dispositivo; base: consentimento).

### 5.21b `streak_reminders` (interna)
- `(user_id, day)` PK, `created_at`; gravada atomicamente por `claim_streak_reminder_targets()` (insert … on conflict do nothing) para que o lembrete diário não seja enviado duas vezes. RLS ligada sem policies; nenhum privilégio para a API.
- **Índices**: PK (reivindicação); `(day)` — expurgo. **Volume**: ≤ ~300/dia. **Retenção**: 7 dias. **LGPD**: pessoal (marcador antiabuso/operacional).

### 5.21c `ai_usage`
- `(user_id, day)` PK, `count` 0..200, `updated_at`; incrementada só por `consume_ai_quota()` (`insert … on conflict … do update … where count < settings.ai_daily_limit` — atômico). RLS: aluno lê a própria linha; admin lê todas.
- **Índices**: PK; `(day)` — expurgo. **Volume**: ≤ 1.000/dia quando o tutor for ligado. **Retenção**: 30 dias. **LGPD**: pessoal (contador de uso).

### 5.22 `private.deleted_accounts`
- Tombstone `(user_id PK, deleted_at)`, sem e-mail, gravado por `delete_user_cascade`; schema `private` não exposto pela Data API; RLS ligada e nenhum privilégio para os papéis da API.
- **Uso**: após restaurar um backup lógico, reaplicar `delete from auth.users where id in (select user_id from private.deleted_accounts)`. **Retenção**: 60 dias. **LGPD**: pessoal (id).

## 6. Matriz RLS (tabela × papel)
Legenda: S = select, I = insert, U = update, D = delete; "RPC" = só por função `SECURITY DEFINER`; ✗ = nada (sem privilégio ou 0 linhas). **anon não tem privilégio em nenhuma tabela, sequência ou função de `public`.** "Admin" = `is_admin()` verdadeiro: papel admin **com aal2 (TOTP) e sessão viva** (D-A3); admin sem TOTP enxerga e pode o mesmo que um aluno. "Banido" = aluno com ban ativo: lê as próprias linhas pela Data API, mas **toda RPC** responde `ACCOUNT_BANNED` (D-A5). A suspensão só afeta o envio de mensagens e a criação de DMs.

| Tabela | anon | aluno (dono) | outro aluno | admin | banido |
|---|---|---|---|---|---|
| `profiles` | ✗ | S própria; U só `display_name, avatar_key, daily_goal_minutes, onboarded_at` | ✗ (nome/avatar via `get_public_profiles`) | S todas; papel/suspensão via RPC | = aluno |
| `classes` | ✗ | S a própria turma, **sem `invite_code`** (privilégio por coluna) | ✗ (turma alheia invisível) | S todas sem `invite_code`; código via `admin_list_classes()`; escrita via RPC | = aluno |
| `class_members` | ✗ | S a própria linha + colegas da turma | só colegas da mesma turma | S todas; escrita via RPC | = aluno |
| `class_join_attempts` | ✗ | ✗ | ✗ | ✗ | ✗ |
| `levels`, `stages`, `words`, `stage_words`, `sentences` | ✗ | S publicados (etapa exige nível publicado; `stage_words` exige etapa e palavra visíveis) | = | S/I/U/D tudo (auditado) | = aluno |
| `stage_crossword_entries` | ✗ | S se etapa e nível publicados e palavra publicada (= `stage_words`) | = | S/I/U/D tudo (auditado) | = aluno |
| `game_types`, `achievements` | ✗ | S | S | S/I/U/D (auditado) | S |
| `game_sessions`, `daily_stats`, `word_progress`, `streaks`, `user_stats`, `stage_progress`, `user_achievements` | ✗ | S próprias; escrita via RPC | ✗ | S todas | S próprias |
| `chat_rooms` | ✗ | S salas acessíveis (geral, sua turma, suas DMs) | ✗ salas alheias | S todas | ✗ nenhuma |
| `chat_members` | ✗ | S membros das salas acessíveis | ✗ | S | ✗ |
| `chat_reads` | ✗ | ✗ (escrita via `mark_room_read`, leitura via `get_my_chat_rooms`) | ✗ | ✗ (mesmas RPCs: só as próprias salas) | ✗ (RPCs → `ACCOUNT_BANNED`) |
| `messages` | ✗ | S salas acessíveis; I (`room_id, body, client_id`) com `WITH CHECK sender_id = auth.uid()` + trigger (reenvio com o mesmo `client_id` = 0 linhas) | ✗ salas alheias | S todas; I (trigger); apagar/restaurar via RPC | ✗ nenhuma; I → `ACCOUNT_BANNED` |
| `moderated_messages` | ✗ | ✗ | ✗ | S (escrita só via RPC) | ✗ |
| `blocks` | ✗ | S/I/D onde é `blocker_id` | ✗ (bloqueado não vê) | S todas | = aluno |
| `profanity_terms` | ✗ | ✗ | ✗ | S/I/D (auditado) | ✗ |
| `reports` | ✗ | S as que fez; I via RPC | ✗ (denunciado não vê) | S todas; U via RPC | = aluno |
| `content_reports` | ✗ | S os que fez; I via RPC | ✗ | S todos; U via RPC | = aluno |
| `bans` | ✗ | S os próprios | ✗ | S todos; escrita via RPC | S os próprios |
| `settings` | ✗ | S | S | S; U via RPC | S |
| `audit_log` | ✗ | ✗ | ✗ | S (append-only; nenhum papel altera/apaga) | ✗ |
| `push_subscriptions` | ✗ | S/D próprias; I/U via RPC | ✗ | ✗ (admin não lê chaves) | = aluno |
| `streak_reminders` | ✗ | ✗ | ✗ | ✗ | ✗ |
| `ai_usage` | ✗ | S própria; escrita via `consume_ai_quota` | ✗ | S todas | S própria (consumo → `ACCOUNT_BANNED`) |
| `private.deleted_accounts` | ✗ (schema não exposto) | ✗ | ✗ | ✗ | ✗ |

Helpers usados nas policies (executáveis por `authenticated`, revelam só informação sobre o próprio chamador): `is_admin()`, `my_class_id()`, `can_access_room(uuid)` (falso para banido em qualquer sala; admin vê todas). Policies usam `(select auth.uid())`/`(select public.is_admin())` para o planner avaliá-las uma vez por consulta (initPlan).

**Realtime**: Postgres Changes aplica a policy `messages_select_accessible` por assinante. Eventos DELETE não passam por RLS — o app não apaga mensagens fisicamente fora da retenção (o admin apaga logicamente, gerando UPDATE com `body = ''`); o expurgo de 180 dias gera DELETE só com a PK (`REPLICA IDENTITY DEFAULT`). O cliente deve assinar filtrando `room_id=eq.<sala>`.

## 7. Privilégios (`20261029121000_grants.sql` + `20261101130000_onda3_db_gaps.sql`)
1. `revoke all` de `anon`, `authenticated` em todas as tabelas e sequências de `public`; `revoke all on all functions` de `public, anon, authenticated, service_role`.
2. `alter default privileges for role postgres in schema public` revoga tabelas/sequências de `anon, authenticated` e `EXECUTE` de `public, anon, authenticated, service_role`; **e** `alter default privileges for role postgres revoke execute on functions from public` (global, sem `in schema`: o EXECUTE para PUBLIC é padrão embutido do Postgres e a regra por schema só soma — sem a global, função nova nascia executável por `anon`; achado do gate na O0-DA-02) → objetos futuros nascem fechados (combinado com `auto_expose_new_tables = false` no `config.toml`). **Toda migration futura precisa de GRANT explícito.**
3. `authenticated`: tabelas conforme a matriz §6 (UPDATE por coluna em `profiles`; SELECT por coluna em `classes` sem `invite_code`; INSERT por coluna em `messages (room_id, body, client_id)` e `blocks (blocker_id, blocked_id)`; nenhum UPDATE em `messages`); EXECUTE nas 43 funções listadas como "authenticated" em §8. `chat_reads` e `streak_reminders`/`class_join_attempts`: nenhum privilégio.
4. `service_role` (reescrito na O3-DA-03.1): **nenhum privilégio de tabela ou sequência em `public`**; EXECUTE só em `claim_streak_reminder_targets`, `purge_expired_data`, `award_weekly_class_champions` e `record_push_results`. A secret key só usa RPCs `SECURITY DEFINER` (e a Admin API do Auth, fora do Postgres). **Causa** do estado anterior: com `auto_expose_new_tables = false` (`config.toml`, SR-DA-03) a CLI cria o default ACL de `postgres` em `public` dando à `service_role` só `Dxtm` em tabelas (TRUNCATE, REFERENCES, TRIGGER, MAINTAIN) e `w` (UPDATE) em sequências — por isso `information_schema.role_table_grants` mostrava REFERENCES/TRIGGER/TRUNCATE e nenhum SELECT/INSERT/UPDATE/DELETE (a versão 1.4 supunha o padrão antigo da plataforma, "tudo"). No projeto hospedado o resultado dependeria do botão "expor novas tabelas". Para ficar **explícito e determinístico**, `20261101130000_onda3_db_gaps.sql` termina com `revoke all on all tables/sequences in schema public from service_role` e `alter default privileges for role postgres in schema public revoke all on tables/sequences from service_role` (tabelas futuras nascem fechadas também para ela). O `audit_log` continua append-only para todos os papéis.

## 8. Catálogo de funções
Todas em `public`, dono `postgres`. "interna" = nenhum papel da API executa (rodam dentro de funções `SECURITY DEFINER` ou como trigger). Erros detalhados em `docs/dados/erros.md`.

| Assinatura | Retorno | SECURITY DEFINER | Volatilidade | EXECUTE | Descrição / erros |
|---|---|---|---|---|---|
| `can_access_room(p_room uuid)` | `boolean` | sim | stable | authenticated | Banido: nenhuma sala. general: qualquer autenticado; class: membro da turma; direct: participante. Admin (is_admin: aal2 + sessão viva) acessa todas. |
| `complete_game_session(p_session_id uuid, p_correct integer, p_wrong integer, p_items integer, p_word_results jsonb)` | `jsonb` | sim | volatile | authenticated | Encerra a partida com validação autoritativa (SESSION_EXPIRED/INVALID_COUNTS/TOO_FAST/INVALID_WORD_RESULTS gravam status rejected sem raise) e aplica XP, sequência, Leitner, etapa e conquistas. Itens: [min_items \| review_min_items no modo review, max_items]. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, SESSION_NOT_FOUND, SESSION_ALREADY_CLOSED. |
| `consume_ai_quota()` | `boolean` | sim | volatile | authenticated | Consome 1 uso do tutor de IA no dia (Brasília). true = permitido; false = limite (settings.ai_daily_limit) atingido. Erros: AUTH_REQUIRED, ACCOUNT_BANNED. |
| `delete_my_account()` | `void` | sim | volatile | authenticated | LGPD: exclui a própria conta (auth.users → cascade/anonimização + tombstone). Exige login por senha há ≤ 5 min (amr, SR-DA-50). Idempotente. Vale também para conta banida (direito de exclusão, LGPD art. 18 VI): é a única RPC do aluno sem assert_active_user. Erros: AUTH_REQUIRED, REAUTH_REQUIRED, LAST_ADMIN. |
| `due_reviews(p_limit integer)` | `TABLE(word_id uuid, key text, en text, pt text, part_of_speech part_of_speech, emoji text, example_en text, example_pt text, distractors_en text[], distractors_pt text[], crossword_clue text, box smallint, next_review_date date)` | sim | stable | authenticated | Palavras vencidas do aluno (Leitner), publicadas, ordem next_review_date, box. p_limit 1..50. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT. |
| `get_home_summary()` | `jsonb` | sim | stable | authenticated | Resumo da home: perfil, moderação (suspended_until da suspensão de chat), sequência exibida, hoje/meta, XP/nível, continuar, revisões, turma (posição semanal) e conquistas. Erros: AUTH_REQUIRED, ACCOUNT_BANNED. |
| `get_my_chat_rooms()` | `TABLE(room_id uuid, kind room_kind, title text, class_id uuid, other_user_id uuid, other_display_name text, other_avatar_key text, last_message_at timestamp with time zone, last_message_preview text, last_message_sender_id uuid, unread_count integer)` | sim | stable | authenticated | Salas do usuário (geral, turma, DMs com o outro participante; ordem geral → turma → DM, depois `last_message_at desc nulls last`). Última mensagem **visível** (remetente não bloqueado pelo chamador): `last_message_at`, `last_message_preview` = `left(body, 120)` ou null se apagada pela moderação, `last_message_sender_id`. `unread_count`: visíveis, não apagadas, de outros (autor removido conta), depois do marco (`chat_reads` ou entrada na sala); **teto 100** (= "100 ou mais"). Alterada na O3-DA-03.1 (drop + create; as 8 colunas antigas iguais). Erros: AUTH_REQUIRED, ACCOUNT_BANNED. |
| `get_or_create_direct_room(p_other uuid)` | `uuid` | sim | volatile | authenticated | Sala de DM idempotente (direct_key). Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT, DM_SELF, CHAT_SUSPENDED, DM_UNAVAILABLE (inexistente/banido/bloqueio), DM_DAILY_LIMIT (10 novas/dia). |
| `get_public_profile(p_profile_id uuid)` | `TABLE(id uuid, display_name text, avatar_key text, level integer, class_id uuid, class_name text, class_emblem_symbol text, class_emblem_color text, achievements text[], blocked_by_me boolean)` | sim | stable | authenticated | Perfil público (`/u/[id]`): nome, avatar, nível (`level_for_xp`, sem XP), turma (id, nome, emblema; nunca `invite_code`), códigos de conquistas na ordem de `achievements.sort_order` (`{}` se nenhuma; sem datas) e `blocked_by_me`. **0 linhas** se o perfil não existe ou está banido. Nunca revela se o perfil bloqueou o chamador. Funciona para o próprio perfil. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT (nulo). |
| `get_public_profiles(p_ids uuid[])` | `TABLE(id uuid, display_name text, avatar_key text)` | sim | stable | authenticated | Nome e avatar de até 100 perfis (chat/ranking). Ids inexistentes são omitidos ("usuário removido"). Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT. |
| `get_ranking(p_scope text, p_period text, p_mode text, p_limit integer, p_my_class_only boolean)` | `TABLE(rank integer, entity_id uuid, name text, avatar_key text, emblem_symbol text, emblem_color text, xp bigint, members integer, is_me boolean)` | sim | stable | authenticated | Ranking people\|classes × week\|month\|season × sum\|avg (avg só turmas). Top p_limit (1..100) + linha do chamador (is_me; rank null se sem XP). Exclui banidos; nunca devolve invite_code. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT. |
| `get_stage_content(p_stage_id uuid)` | `jsonb` | sim | stable | authenticated | Etapa publicada completa (palavras, frases, jogos ativos com `apt`/`min_apt`/`compatible`, `compatible_games`, `suggested_games` (até 3), `crossword` (layout ou null), desbloqueio e progresso — campos em §5.5). Erros: AUTH_REQUIRED, ACCOUNT_BANNED, STAGE_NOT_AVAILABLE. |
| `get_study_path()` | `jsonb` | sim | stable | authenticated | Níveis → etapas publicadas com unlocked/completed/games_completed/`compatible_games` do aluno. Erros: AUTH_REQUIRED, ACCOUNT_BANNED. |
| `is_admin()` | `boolean` | sim | stable | authenticated | true só se: profiles.role = admin, JWT com aal2 (MFA TOTP), sessão do claim session_id viva em auth.sessions (aal2, not_after futuro ou nulo) e sem ban ativo (D-A3, SR-DA-16). |
| `join_class_by_code(p_code text)` | `jsonb` | sim | volatile | authenticated | Entra na turma pelo código (normaliza "raio7k2" → RAIO-7K2). Status: joined \| invalid_code \| already_member \| rate_limited (≥ 10 tentativas/hora ou ≥ 20/24 h). Toda tentativa é gravada. Erros: AUTH_REQUIRED, ACCOUNT_BANNED. |
| `leave_class()` | `void` | sim | volatile | authenticated | Sai da turma atual. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, CLASS_NOT_MEMBER. |
| `mark_room_read(p_room_id uuid)` | `timestamp with time zone` | sim | volatile | authenticated | Marca a sala como lida até agora (upsert monotônico `greatest(atual, now())` em `chat_reads`) e devolve o marco gravado. Só salas do próprio usuário: geral, a da sua turma, DM em que participa (admin também — lê DMs alheias para moderar, mas não marca leitura nelas); sala inexistente = mesma resposta. Suspenso pode. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT, CHAT_ROOM_FORBIDDEN. |
| `my_class_id()` | `uuid` | sim | stable | authenticated | Turma do usuário autenticado (ou null). SECURITY DEFINER para uso em policies sem recursão de RLS. |
| `report_content(p_word_id uuid, p_sentence_id uuid, p_stage_id uuid, p_game_type text, p_reason content_report_reason, p_details text)` | `uuid` | sim | volatile | authenticated | Reporta erro de conteúdo (≥ 1 alvo visível ao aluno). Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT, NOT_FOUND, REPORT_RATE_LIMITED. |
| `report_message(p_message_id uuid, p_reason report_reason, p_details text)` | `uuid` | sim | volatile | authenticated | Denuncia mensagem visível ao usuário (snapshot do texto). Uma por mensagem. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT, NOT_FOUND, ALREADY_REPORTED, REPORT_RATE_LIMITED. |
| `report_user(p_user_id uuid, p_reason report_reason, p_details text)` | `uuid` | sim | volatile | authenticated | Denuncia uma pessoa (uma por pessoa). Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT, NOT_FOUND, ALREADY_REPORTED, REPORT_RATE_LIMITED. |
| `save_push_subscription(p_endpoint text, p_p256dh text, p_auth_key text, p_user_agent text)` | `uuid` | sim | volatile | authenticated | Salva/atualiza a inscrição Web Push (upsert por endpoint; host na allow-list FCM/Mozilla/Apple/WNS; máx. 5 por usuário). Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT. |
| `search_public_profiles(p_query text, p_limit integer default 20)` | `TABLE(id uuid, display_name text, avatar_key text)` | sim | stable | authenticated | Busca de pessoas por nome ("Nova mensagem privada"): `unaccent(lower(display_name))` contém o termo (`\`, `%`, `_` escapados); quem começa com o termo primeiro, depois `lower(display_name)`, `id`. Exclui o chamador, banidos e bloqueios nos dois sentidos. Só dados públicos. `p_query` limpo (`clean_user_text`, espaços colapsados) com 2..40 caracteres; `p_limit` 1..50. Custo: Seq Scan em `profiles` (1.049 perfis: 1,2 ms na consulta, 1,8 ms na RPC); gatilho para GIN `pg_trgm` sobre `unaccent(lower(display_name))` (wrapper immutable): > 50 mil perfis. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT. |
| `start_game_session(p_stage_id uuid, p_game_type text, p_mode session_mode)` | `jsonb` | sim | volatile | authenticated | Abre uma partida (relógio do servidor) e expira as outras abertas. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT, SESSION_RATE_LIMITED, GAME_TYPE_INVALID, STAGE_NOT_AVAILABLE, STAGE_LOCKED. Suspensão (só chat) não impede jogar. |
| `award_weekly_class_champions()` | `jsonb` | sim | volatile | service_role | Serviço/cron: turma(s) 1ª da semana anterior (soma, XP > 0) → class-champion aos membros atuais que ganharam XP na semana. |
| `claim_streak_reminder_targets()` | `TABLE(user_id uuid, subscription_id uuid, endpoint text, p256dh text, auth_key text, current_streak integer)` | sim | volatile | service_role | Serviço: reivindica atomicamente (streak_reminders) quem tem sequência ≥ 1, jogou ontem e ainda não hoje, sem ban, e devolve uma linha por inscrição push. 2ª chamada no mesmo dia não devolve ninguém. |
| `record_push_results(p_ok uuid[] default '{}', p_failed uuid[] default '{}', p_gone uuid[] default '{}')` | `jsonb` | sim | volatile | service_role | Serviço (cron de push): `p_gone` apaga; `p_failed` faz `failure_count = least(failure_count + 1, 1000)` uma vez por id e apaga as que ficam com ≥ 5; `p_ok` grava `last_success_at = now()` e zera `failure_count`. Precedência `gone > failed > ok`; null = vazio; elementos nulos e ids inexistentes ignorados. Retorna `{"ok", "failed", "purged", "gone"}` (linhas afetadas). Sem `assert_active_user` (não há usuário). Erros: INVALID_ARGUMENT (> 10.000 elementos somados). |
| `purge_expired_data()` | `jsonb` | sim | volatile | service_role | Serviço/cron: retenção — game_sessions 90 d, messages 180 d, class_join_attempts 7 d, reports/content_reports resolvidos 365 d, audit_log 24 meses, push com ≥ 5 falhas, tombstones 60 d, streak_reminders 7 d, ai_usage 30 d. |
| `admin_ban_user(p_user_id uuid, p_reason text)` | `void` | sim | volatile | authenticated | Admin: ban permanente (sem chat, sem jogos, fora do ranking); não a si nem outro admin. Idempotente. Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND, TARGET_IS_ADMIN. |
| `admin_create_class(p_name text, p_emblem_symbol text, p_emblem_color text)` | `jsonb` | sim | volatile | authenticated | Admin: cria turma (código gerado, sala de chat criada por trigger). Erros: FORBIDDEN, INVALID_ARGUMENT, CLASS_NAME_TAKEN. |
| `admin_delete_message(p_message_id uuid, p_reason text)` | `void` | sim | volatile | authenticated | Admin: apaga logicamente (body = '', deleted_at); texto original em moderated_messages; auditoria só com ids. Erros: FORBIDDEN, INVALID_ARGUMENT (motivo > 200), NOT_FOUND. |
| `admin_delete_user(p_user_id uuid, p_reason text default null)` | `void` | sim | volatile | authenticated | Admin: exclui a conta (mesmo caminho de delete_my_account). `p_reason` (≤ 500, opcional) → `details.reason` da linha `user.delete`. Erros: FORBIDDEN, INVALID_ARGUMENT (nulo, motivo > 500), NOT_FOUND, LAST_ADMIN. |
| `admin_lift_suspension(p_user_id uuid)` | `void` | sim | volatile | authenticated | Admin: encerra a suspensão. Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND. |
| `admin_list_classes()` | `TABLE(id uuid, name text, emblem_symbol text, emblem_color text, invite_code text, members integer, created_at timestamp with time zone)` | sim | stable | authenticated | Admin: turmas com invite_code e nº de membros (única leitura do código além das RPCs admin de turma). Sem auditoria (leitura). Erros: AUTH_REQUIRED, FORBIDDEN. |
| `admin_list_users(p_search text default null, p_limit integer default 50, p_offset integer default 0, p_role app_role default null, p_status text default null, p_class_id uuid default null, p_no_class boolean default false, p_order text default 'created_at')` | `TABLE(id uuid, email text, display_name text, avatar_key text, role app_role, class_id uuid, class_name text, created_at timestamp with time zone, last_sign_in_at timestamp with time zone, suspended_until timestamp with time zone, banned boolean, xp_total integer, current_streak integer, last_active_date date, total_count bigint)` | sim | stable | authenticated | Admin: lista pessoas (com e-mail de `auth.users`), ≤ 100 por página + `total_count` (`count(*) over ()` antes do limit/offset; 0 linhas se `offset ≥ total`). Busca: `ilike` em nome/e-mail **ou** UUID completo → `id =` **ou** ≥ 8 caracteres só de `[0-9a-f-]` → prefixo de `id::text`. Filtros: `p_role`; `p_status ∈ {active, suspended, banned}` (banned = `is_banned`; suspended = não banido e `suspended_until > now()`; active = nenhum); `p_class_id` **ou** `p_no_class`. `p_order ∈ {created_at (desc, id), last_sign_in (desc nulls last, lower(nome), id), display_name (lower(nome), id)}`. Sem auditoria (leitura). Erros: AUTH_REQUIRED, FORBIDDEN, INVALID_ARGUMENT (limit fora de 1..100, offset < 0, busca > 100, status/ordem desconhecidos ou nulos, `p_class_id` com `p_no_class`). |
| `admin_list_xp_anomalies(p_days integer)` | `TABLE(user_id uuid, display_name text, reason text, days_at_cap integer, completed_games integer, median_time_ratio numeric)` | sim | stable | authenticated | Admin: alunos que bateram o teto diário em ≥ 5 dos últimos p_days (1..90) dias ou com ≥ 10 partidas concluídas e mediana de duração < 1,1 × mínimo do jogo. Sem auditoria (leitura). Erros: FORBIDDEN, INVALID_ARGUMENT. |
| `admin_move_users(p_user_ids uuid[], p_class_id uuid, p_reason text default null)` | `integer` | sim | volatile | authenticated | Admin: move até 200 alunos para a turma (null = remove da turma). Retorna quantos mudaram. `p_reason` (≤ 500, opcional) → `details.reason` em cada linha `user.move_class` (`"from": null` preservado). Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND. |
| `admin_regenerate_invite_code(p_class_id uuid, p_reason text default null)` | `text` | sim | volatile | authenticated | Admin: novo código de convite (o antigo deixa de valer; o código nunca vai para a auditoria). `p_reason` (≤ 500, opcional) → `details.reason` de `class.regenerate_code`. Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND. |
| `admin_resolve_content_report(p_id uuid, p_status report_status, p_note text)` | `void` | sim | volatile | authenticated | Admin: resolve/descarta/reabre erro de conteúdo. Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND. |
| `admin_resolve_report(p_report_id uuid, p_status report_status, p_note text)` | `void` | sim | volatile | authenticated | Admin: resolve/descarta/reabre denúncia (open desfaz). Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND. |
| `admin_restore_message(p_message_id uuid)` | `void` | sim | volatile | authenticated | Admin: restaura mensagem apagada a partir de moderated_messages (e apaga a cópia). Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND. |
| `admin_set_published(p_entity text, p_id uuid, p_published boolean, p_reason text default null)` | `void` | sim | volatile | authenticated | Admin: (des)publica level\|stage\|word\|sentence (auditado pelo trigger de conteúdo, uma linha `<tabela>.update`). `p_reason` (≤ 500, opcional) → `details.reason` dessa linha, via GUC local `bitenglish.audit_reason` gravado antes do UPDATE e zerado logo depois (não vaza para outra escrita da transação). Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND. |
| `admin_set_role(p_user_id uuid, p_role app_role, p_reason text default null)` | `void` | sim | volatile | authenticated | Admin: muda o papel de outra pessoa (nunca o próprio). `p_reason` (≤ 500, opcional) → `details.reason` de `user.set_role`. Erros: FORBIDDEN, INVALID_ARGUMENT, TARGET_IS_SELF, NOT_FOUND, LAST_ADMIN. |
| `admin_suspend_user(p_user_id uuid, p_until timestamp with time zone, p_reason text)` | `void` | sim | volatile | authenticated | Admin: suspende o chat até p_until (≤ 365 dias); não a si nem outro admin. Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND, TARGET_IS_ADMIN. |
| `admin_unban_user(p_user_id uuid)` | `void` | sim | volatile | authenticated | Admin: revoga bans ativos (idempotente). Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND. |
| `admin_update_class(p_class_id uuid, p_name text, p_emblem_symbol text, p_emblem_color text)` | `jsonb` | sim | volatile | authenticated | Admin: edita nome/emblema (null = mantém). Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND, CLASS_NAME_TAKEN. |
| `admin_update_settings(p_patch jsonb, p_reason text default null)` | `jsonb` | sim | volatile | authenticated | Admin: aplica patch parcial em settings (só chaves conhecidas, tipos e faixas válidas). `p_reason` (≤ 500, opcional) → `details.reason` de `settings.update` (junto de `changes`). Erros: FORBIDDEN, INVALID_ARGUMENT (motivo > 500), SETTINGS_INVALID. |
| `app_period_bounds(p_period text)` | `TABLE(start_day date, end_day date)` | não | stable | interna (só dono) | week = segunda..domingo corrente; month = mês corrente; season = settings.season_start..season_end (Brasília). Período inválido → 0 linhas. |
| `app_today()` | `date` | não | stable | interna (só dono) | Dia corrente no fuso America/Sao_Paulo. Base de streak, daily_stats, meta, ranking e limites diários. |
| `assert_active_user()` | `uuid` | sim | stable | interna (só dono) | Interno: retorna auth.uid() se há perfil e não há ban ativo; senão AUTH_REQUIRED (inclui JWT de conta excluída) ou ACCOUNT_BANNED (D-A5). |
| `assert_admin()` | `void` | sim | stable | interna (só dono) | Interno: AUTH_REQUIRED/FORBIDDEN se o chamador não for admin. |
| `award_achievement(p_user_id uuid, p_code text, p_context jsonb)` | `boolean` | sim | volatile | interna (só dono) | Interno: concede a conquista (idempotente). true = concedida agora. |
| `calc_game_xp(p_correct integer, p_items integer, p_wrong integer, p_base integer, p_per_correct integer, p_cap integer, p_perfect_bonus integer)` | `integer` | não | immutable | interna (só dono) | XP da partida antes do teto diário: 0 se wrong>=5; senão least(base+per_correct*correct, cap) + bônus se perfeita (wrong=0 e correct=items). |
| `class_to_jsonb(p_class_id uuid)` | `jsonb` | sim | stable | interna (só dono) | Interno: turma em JSON (com invite_code) para as RPCs admin. |
| `clean_user_text(p_text text, p_allow_newline boolean)` | `text` | não | immutable | interna (só dono) | NFKC + remove controle/bidi/zero-width + trim (threat model SR-DA-30). |
| `contains_contact_info(p_text text)` | `boolean` | não | immutable | interna (só dono) | true se o texto tem URL, www., domínio com TLD comum, e-mail, telefone BR/CPF (10–13 dígitos) ou UUID. |
| `contains_profanity(p_text text)` | `boolean` | sim | stable | interna (só dono) | true se o texto normalizado (ou a variante com letras soltas unidas) contém algum termo de profanity_terms como palavra inteira. |
| `delete_user_cascade(p_user_id uuid, p_action text, p_details jsonb default '{}')` | `void` | sim | volatile | interna (só dono) | Interno: audita (`p_action`, `details = p_details`), apaga auth.users (FKs propagam) e grava tombstone em private.deleted_accounts. `delete_my_account` chama com 2 argumentos. LAST_ADMIN, NOT_FOUND. |
| `display_name_error(p_name text)` | `text` | sim | stable | interna (só dono) | Interno: null se o nome é válido; senão DISPLAY_NAME_INVALID (2..20, charset), DISPLAY_NAME_RESERVED ou DISPLAY_NAME_PROFANITY. |
| `generate_invite_code()` | `text` | sim | volatile | interna (só dono) | Interno: gera código de convite único (CSPRNG; retry em colisão ou termo ofensivo). |
| `is_banned(p_user_id uuid)` | `boolean` | sim | stable | interna (só dono) | Interno: true se o usuário tem ban (kind=ban) ativo. |
| `leitner_interval_days(p_box integer)` | `integer` | não | immutable | interna (só dono) | Intervalo em dias da caixa Leitner (1,2,4,7,15). Caixa fora de 1..5 → null. |
| `level_for_xp(p_xp integer)` | `integer` | não | immutable | interna (só dono) | Nível para um XP total (0→1, 100→2, 300→3, 600→4, 1000→5…). |
| `normalize_chat_text(p_text text)` | `text` | não | stable | interna (só dono) | Normaliza texto para o filtro de palavrões (unaccent, lower, leetspeak, pontuação→espaço, colapsa repetição ≥3). |
| `normalize_audit_reason(p_reason text)` | `text` | não | immutable | interna (só dono) | Interno: motivo do admin para `audit_log.details.reason` — `clean_user_text` (NFKC, sem controle/bidi/zero-width, trim); vazio → null; > 500 caracteres → INVALID_ARGUMENT. Chamada logo depois de `assert_admin()`. |
| `report_rate_limited(p_user_id uuid)` | `boolean` | sim | stable | interna (só dono) | Interno: true se o usuário já fez ≥ 10 denúncias/reportes na última hora ou ≥ 30 no dia de Brasília. |
| `streak_display(p_current integer, p_last_active_date date, p_freezes integer, p_today date)` | `integer` | não | immutable | interna (só dono) | Sequência exibida: 0 se não jogou hoje e a lacuna até ontem não é coberta pelos protetores. |
| `streak_next(p_current integer, p_longest integer, p_last_active_date date, p_freezes integer, p_today date, OUT current integer, OUT longest integer, OUT freezes integer, OUT extended boolean, OUT freezes_used integer)` | `record` | não | immutable | interna (só dono) | Transição pura da sequência ao concluir um jogo em p_today (regras em docs/dados/gamificacao.md). |
| `stage_crossword_layout(p_stage_id uuid)` | `jsonb` | não | stable | interna (só dono) | Layout das cruzadas da etapa `{rows, cols, entries[]}` se válido — 5..7 entries; palavras publicadas, A–Z, 3..7 letras; cabe em 7 × 7; 1 entry por célula e direção; mesma letra (upper) nos cruzamentos; toda entry cruza outra —, senão null. |
| `stage_game_compat(p_stage_ids uuid[])` | `TABLE(stage_id uuid, game_type text, sort_order smallint, apt integer, min_apt smallint, compatible boolean)` | não | stable | interna (só dono) | Set-based: etapa pedida × jogo ativo; `apt` pelas regras de `conteudo.md` §7 (palavras publicadas via `stage_words`, frases publicadas; crossword = nº de entries do layout válido) e `compatible = apt >= min_apt`. |
| `study_path_rows(p_user_id uuid)` | `TABLE(ord integer, level_id uuid, level_code text, level_position smallint, level_cefr text, level_title text, level_description text, stage_id uuid, stage_key text, stage_position smallint, stage_title text, game_types_completed text[], games_completed integer, completed boolean, unlocked boolean)` | sim | stable | interna (só dono) | Interno: trilha publicada com progresso/desbloqueio do usuário (ordem nível → etapa). |
| `time_window_achievement(p_ts timestamp with time zone)` | `text` | não | immutable | interna (só dono) | early-bird (05:00–07:59) ou night-owl-mode (22:00–01:59) no horário de Brasília; senão null. |
| `write_audit(p_action text, p_target_type text, p_target_id text, p_details jsonb)` | `void` | sim | volatile | interna (só dono) | Interno: grava uma linha em audit_log com actor_id = auth.uid(). |
| `xp_for_level(p_level integer)` | `integer` | não | immutable | interna (só dono) | XP total para alcançar o nível L = 50 × (L−1) × L. |
| `audit_log_immutable()` | `trigger` | não | volatile | interna (só dono) | Trigger: audit_log é append-only (UPDATE proibido; DELETE/TRUNCATE só pelo dono postgres — retenção). |
| `classes_after_insert()` | `trigger` | sim | volatile | interna (só dono) | Trigger AFTER INSERT em classes: cria a sala de chat da turma. |
| `content_audit()` | `trigger` | sim | volatile | interna (só dono) | Trigger AFTER I/U/D em conteúdo e profanity_terms: grava audit_log (ação <tabela>.<op>) quando auth.uid() não é nulo; acrescenta `details.reason` quando o GUC local `bitenglish.audit_reason` não é vazio (`admin_set_published`). |
| `handle_new_user()` | `trigger` | sim | volatile | interna (só dono) | Trigger AFTER INSERT em auth.users: exige terms_version + adult_confirmed (TERMS_NOT_ACCEPTED); cria profiles (role student; nome validado ou "Aluno NNNN"), streaks e user_stats. |
| `messages_after_insert()` | `trigger` | sim | volatile | interna (só dono) | Trigger AFTER INSERT em messages: user_stats.messages_sent += 1; concede fast-talker em ≥ 50. |
| `messages_before_insert()` | `trigger` | sim | volatile | interna (só dono) | Trigger BEFORE INSERT em messages: AUTH_REQUIRED → ACCOUNT_BANNED → (reenvio: mesmo remetente + `client_id` já gravado → `return null`, no-op) → CHAT_SUSPENDED → CHAT_ROOM_FORBIDDEN → DM_UNAVAILABLE → CHAT_EMPTY → CHAT_TOO_LONG → CHAT_RATE_MINUTE → CHAT_RATE_DAY → CHAT_CONTACT_BLOCKED → CHAT_PROFANITY. |
| `profanity_terms_normalize()` | `trigger` | sim | volatile | interna (só dono) | Trigger: grava profanity_terms.term normalizado. |
| `profiles_before_write()` | `trigger` | sim | volatile | interna (só dono) | Trigger: aluno não altera role/suspended_until/timezone/termos/id/created_at (FORBIDDEN); saneia display_name e valida (DISPLAY_NAME_INVALID/RESERVED/PROFANITY). |
| `set_updated_at()` | `trigger` | não | volatile | interna (só dono) | Trigger BEFORE UPDATE genérico que grava updated_at = now(). |

## 9. Triggers
| Tabela | Trigger | Momento | Função |
|---|---|---|---|
| `public.achievements` | `achievements_audit` | AFTER INSERT OR UPDATE OR DELETE (row) | `content_audit` |
| `public.achievements` | `achievements_set_updated_at` | BEFORE UPDATE (row) | `set_updated_at` |
| `public.audit_log` | `audit_log_immutable_row` | BEFORE UPDATE OR DELETE (row) | `audit_log_immutable` |
| `public.audit_log` | `audit_log_immutable_truncate` | BEFORE TRUNCATE (statement) | `audit_log_immutable` |
| `public.classes` | `classes_after_insert` | AFTER INSERT (row) | `classes_after_insert` |
| `public.classes` | `classes_set_updated_at` | BEFORE UPDATE (row) | `set_updated_at` |
| `public.game_types` | `game_types_audit` | AFTER INSERT OR UPDATE OR DELETE (row) | `content_audit` |
| `public.game_types` | `game_types_set_updated_at` | BEFORE UPDATE (row) | `set_updated_at` |
| `public.levels` | `levels_audit` | AFTER INSERT OR UPDATE OR DELETE (row) | `content_audit` |
| `public.levels` | `levels_set_updated_at` | BEFORE UPDATE (row) | `set_updated_at` |
| `public.messages` | `messages_after_insert` | AFTER INSERT (row) | `messages_after_insert` |
| `public.messages` | `messages_before_insert` | BEFORE INSERT (row) | `messages_before_insert` |
| `public.profanity_terms` | `profanity_terms_audit` | AFTER INSERT OR UPDATE OR DELETE (row) | `content_audit` |
| `public.profanity_terms` | `profanity_terms_normalize` | BEFORE INSERT OR UPDATE (row) | `profanity_terms_normalize` |
| `public.profiles` | `profiles_before_write` | BEFORE INSERT OR UPDATE (row) | `profiles_before_write` |
| `public.sentences` | `sentences_audit` | AFTER INSERT OR UPDATE OR DELETE (row) | `content_audit` |
| `public.sentences` | `sentences_set_updated_at` | BEFORE UPDATE (row) | `set_updated_at` |
| `public.settings` | `settings_set_updated_at` | BEFORE UPDATE (row) | `set_updated_at` |
| `public.stage_progress` | `stage_progress_set_updated_at` | BEFORE UPDATE (row) | `set_updated_at` |
| `public.stage_crossword_entries` | `stage_crossword_entries_audit` | AFTER INSERT OR UPDATE OR DELETE (row) | `content_audit` |
| `public.stage_words` | `stage_words_audit` | AFTER INSERT OR UPDATE OR DELETE (row) | `content_audit` |
| `public.stages` | `stages_audit` | AFTER INSERT OR UPDATE OR DELETE (row) | `content_audit` |
| `public.stages` | `stages_set_updated_at` | BEFORE UPDATE (row) | `set_updated_at` |
| `public.streaks` | `streaks_set_updated_at` | BEFORE UPDATE (row) | `set_updated_at` |
| `public.user_stats` | `user_stats_set_updated_at` | BEFORE UPDATE (row) | `set_updated_at` |
| `auth.users` | `on_auth_user_created` | AFTER INSERT (row) | `handle_new_user` |
| `public.words` | `words_audit` | AFTER INSERT OR UPDATE OR DELETE (row) | `content_audit` |
| `public.words` | `words_set_updated_at` | BEFORE UPDATE (row) | `set_updated_at` |

## 10. Exclusão de conta (LGPD) e caminho até os backups
**Desenho adotado (preferido do briefing D10 + SR-DA-50 opção b):** `delete_my_account()` (executável por `authenticated`):
- `AUTH_REQUIRED` sem usuário; **idempotente** — se a conta já não existe em `auth.users`, retorna sem erro;
- **reautenticação**: o JWT precisa ter em `amr` um item `{"method":"password","timestamp":<epoch s>}` com `timestamp ≥ now() − 300 s` → senão `REAUTH_REQUIRED`. Formato conferido decodificando o `access_token` do GoTrue local: `"amr":[{"method":"password","timestamp":1793321034}]`, `"aal":"aal1"`. O frontend pede a senha de novo (`signInWithPassword`) imediatamente antes e chama a RPC com o token novo;
- chama `delete_user_cascade(uid, 'account_deleted')` (`SECURITY DEFINER`, dono `postgres`):
1. se o usuário é o último admin → `LAST_ADMIN` (nada é apagado);
2. grava `audit_log('account_deleted', actor = uid, target = uid)`;
3. `delete from auth.users where id = uid` — **verificado no Supabase local**: `postgres` tem `DELETE` em `auth.users` (ACL padrão `supabase_auth_admin → postgres=arwdDxtm`). O Auth remove em cascata identidades, sessões, refresh tokens e fatores MFA;
4. grava o tombstone `private.deleted_accounts(user_id, deleted_at)`.

Efeito das FKs (testado no smoke): **apagados** — `profiles` e, por cascata, `streaks`, `user_stats`, `class_members`, `class_join_attempts`, `game_sessions`, `daily_stats`, `word_progress`, `stage_progress`, `user_achievements`, `chat_members`, `chat_reads`, `blocks` (dos dois lados), `bans`, `push_subscriptions`, `streak_reminders`, `ai_usage`; **anonimizados (`set null`)** — `messages.sender_id` ("usuário removido", texto mantido até completar 180 dias), `messages.deleted_by`, `moderated_messages.deleted_by`, `chat_rooms.created_by`, `reports.reporter_id/reported_user_id/resolved_by`, `content_reports.reporter_id/resolved_by`, `classes.created_by`, `bans.created_by/revoked_by`, `settings.updated_by`; **mantido** — `audit_log` (só ids) até a retenção.
`admin_delete_user(uid, p_reason)` usa a mesma rotina (ação `user.delete`, `details = {"reason": …}` quando há motivo), sem exigência de `amr` do alvo.

O JWT já emitido continua válido até expirar (≤ 1 h), mas sem `profiles` as RPCs falham/retornam vazio. A rota do frontend deve apagar os cookies `sb-*`. A reautenticação é exigida pelo banco (SR-DA-50 opção b: `amr` de senha ≤ 5 min, senão `REAUTH_REQUIRED`). Conta banida também pode se excluir (D-A5: `delete_my_account` não passa por `assert_active_user`).

**Backups**: o backup lógico semanal do lead-infra (proposta do `lgpd.md`: 5 cópias, 35 dias) continua contendo o titular até a cópia mais antiga expirar → o dado excluído some de todos os backups em **≤ 5 semanas**. Ao restaurar um backup, reaplicar as exclusões: `delete from auth.users where id in (select user_id from private.deleted_accounts);` (tombstones retidos 60 dias > vida do backup mais antigo).

## 11. Retenção e jobs (pg_cron)
`pg_cron` está disponível em todos os planos do Supabase (inclusive Free) e é instalado no schema `pg_catalog` (`create extension pg_cron with schema pg_catalog`); os jobs rodam como o usuário que os agendou (`postgres`) em UTC (`cron.timezone = GMT`, conferido localmente).

| Job (`cron.job.jobname`) | Agenda (UTC) | Brasília | Comando |
|---|---|---|---|
| `bitenglish-purge-expired-data` | `30 6 * * *` | 03:30 diário | `select public.purge_expired_data();` |
| `bitenglish-weekly-class-champions` | `5 3 * * 1` | segunda 00:05 | `select public.award_weekly_class_champions();` |

`purge_expired_data()` (lotes de 5.000, até 40 lotes por tabela por execução; retorna as contagens em `jsonb`):
| Dado | Prazo | Critério |
|---|---|---|
| `game_sessions` abertas | 1 dia | `status = 'started'` há > 1 dia → `expired` / `SESSION_EXPIRED` |
| `game_sessions` | 90 dias | `started_at` |
| `messages` | 180 dias | `created_at` (denúncias mantêm `message_snapshot`) |
| `class_join_attempts` | 7 dias | `attempted_at` |
| `reports`, `content_reports` | 365 dias após resolução/descarte | `status <> 'open' and resolved_at` |
| `audit_log` | 24 meses (D-A7) | `created_at` |
| `push_subscriptions` | ≥ 5 falhas | `failure_count`: a rota de push chama `record_push_results` (404/410 → `p_gone`, apaga; falha → `p_failed`, +1 e apaga em 5; sucesso → `p_ok`, zera); `purge_expired_data` ainda apaga qualquer linha com ≥ 5 (rede de segurança) |
| `private.deleted_accounts` | 60 dias | `deleted_at` |
| `streak_reminders` | 7 dias | `day` |
| `ai_usage` | 30 dias | `day` |
| `moderated_messages` | junto com a mensagem (cascade, 180 dias) | — |
| Agregados (`daily_stats`, `word_progress`, `streaks`, `user_stats`, `stage_progress`, `user_achievements`), perfil, turma | enquanto a conta existir | exclusão de conta |

**Fallback sem pg_cron**: Vercel Cron chamando `rpc('purge_expired_data')` e `rpc('award_weekly_class_champions')` com a secret key (ambas executáveis por `service_role`).
**Lembrete diário** (rota `/api/cron/streak-reminder`, service role): `rpc('claim_streak_reminder_targets')` — reivindica e devolve os alvos do dia numa única transação; chamar de novo no mesmo dia devolve 0 linhas (sem envio duplo mesmo com retry do cron). Depois do envio, **uma** chamada `rpc('record_push_results', { p_ok, p_failed, p_gone })` grava o resultado (antes eram 3 escritas diretas em `push_subscriptions`, recusadas com `42501` porque a `service_role` não tem DML em `public`).

## 12. Estimativa de armazenamento (Supabase Free: 500 MB de banco)
Medida com carga sintética local (`EXPLAIN` no relatório O0-DA-01.1): 300 mil `messages` = 78 MB; 180 mil `game_sessions` = 42 MB; 120 mil `word_progress` = 23 MB; 90 mil `daily_stats` = 17 MB; banco vazio com schema = 13 MB.

| Tabela | Linhas em regime (12 meses) | Tamanho estimado |
|---|---|---|
| `messages` (180 d × 3 mil/dia) | ~540 mil | ~145 MB |
| `game_sessions` (90 d × 1.800/dia) | ~162 mil | ~40 MB |
| `word_progress` (1.000 × ~150; teto 600) | ~150 mil (teto 600 mil) | ~30 MB (teto ~115 MB) |
| `daily_stats` (300/dia × 365) | ~110 mil | ~21 MB |
| demais tabelas de `public` | < 50 mil somadas | < 10 MB |
| schema `auth`, sistema, catálogos | — | ~20–30 MB |
| **Total** | | **~270 MB típico; ~360 MB no pior caso** (todos com 600 palavras em revisão) |

**Gatilhos de ação**: banco > **350 MB** (70 %) → reduzir retenção de `messages` para 90 dias (−~70 MB) ou migrar para o Pro; `messages` > 1 M linhas; `word_progress` > 500 mil; conexões Realtime simultâneas > 150 (limite Free 200); > 1.000 alunos ativos ou monetização → Pro (PLANO §11). Particionamento (`messages`/`game_sessions` por mês) só no Pro, se passar de ~5 M linhas.

## 13. Alinhamento com `docs/seguranca/threat-model.md` (SR-DA)
Situação após a O0-DA-02 (decisões do techlead em `docs/techlead/decisoes-autonomas.md`). Teste citado entre parênteses.

| Situação | Requisitos |
|---|---|
| **Atendido** | SR-DA-01, 02, 03, 05, 07 (gate `000_security_gate`), 04 (EXECUTE de PUBLIC/anon revogado, inclusive em funções futuras — `000_security_gate`, `72_onda0_decisoes`), 08, 09, 10, 11 (`timezone` e termos fora do UPDATE — `01_rls_profiles_classes`, `72_onda0_decisoes`), 12, 13, 14, 15, **16** (`is_admin()` com aal2 + sessão viva + sem ban, D-A3 — `70_admin_mfa`, `auth-smoke.mjs`), 17, 18/39, 19, **21** (ban bloqueia toda RPC do aluno; suspensão só o chat, D-A5 — `71_ban_suspension`), 23, **24** (contagens com `wrong` = vidas, aceito pelo techlead em D-A6 — `10_game_session`, `72_onda0_decisoes`), 25, 26 (dia sempre em Brasília, fuso não editável), 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, **50** (opção b: `amr` de senha ≤ 5 min — `40_account_deletion`, `72_onda0_decisoes`, `auth-smoke.mjs` com JWT real), 51, 52, **53** (pg_graphql ausente; `graphql_public` fora de `[api] schemas` — `000_security_gate`, `auth-smoke.mjs`: PostgREST responde `PGRST106`), **54** (gate §9.5 + suíte tabela × papel), 55, 56, 57, 59 (Termos + 18+, D-A9 — `01_rls_profiles_classes`, `72_onda0_decisoes`), 60, 61 |
| **Atendido com desvio aceito** | SR-DA-22 (1 partida aberta + 30 inícios/hora, mais estrito que "5 abertas"); SR-DA-21 na parte "suspensão bloqueia o jogo" (D-A5: suspensão bloqueia só o chat) |
| **Configuração do Auth (fora do Postgres)** | senha mínima 8 (D-A8; o ASVS sugere 12 — decisão do techlead, compensada pelo MFA do admin); confirmação de e-mail desligada no MVP (D-A2) — ambos verificados por `auth-smoke.mjs` |
| **Próximas frentes** | SR-DA-20 (script do 1º admin — Onda 5), 58 (revisão cruzada com `lgpd.md` no gate da Onda 4) |

## 14. Riscos e dependências
- **Cadastro depende do metadata**: sem `terms_version`/`adult_confirmed` o GoTrue responde 500 (ver §15) — o formulário precisa validar antes de chamar `signUp`.
- **Filtro de contato** tem falsos positivos possíveis (ex.: lista longa de números "10 20 30 40 50 60") e falsos negativos (contato escrito por extenso); a denúncia cobre o resto.
- **Nomes reservados por contenção** recusam nomes legítimos raros (ex.: "Staffan" contém "staff") — aceito por segurança.
- **Evasão de ban por recadastro**: `bans` é apagado com a conta (decisão do `lgpd.md` §3); um banido pode excluir a conta e criar outra com outro e-mail. Mitigação fora do banco (CAPTCHA/limites do Auth) — threat model §10 D-13.
- **Emblemas** seguem os nomes dos assets (D-A13); trocar um asset de nome = migration que altera o CHECK (e `admin_create_class`/`admin_update_class`).
- **`auth.sessions` lido por `is_admin()`**: confirmado no local (`postgres` tem SELECT); conferir no projeto hospedado na O5 (`select has_table_privilege('postgres','auth.sessions','select')`).
- **Tempos mínimos por jogo** (`game_types`) são proposta inicial; calibrar com dados reais (o admin pode alterar, auditado).
- **Bloqueio de login do banido** no Auth (Admin API `ban_duration`) é da rota de servidor (lead-frontend).
- **Portas locais 553xx** precisam constar no `.env.example`/docs do lead-infra (`NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321`).
- **`unread_count`** (O3-DA-03.1) lê no máximo 100 linhas por sala quando elas passam nos filtros; numa sala em que quase tudo depois do marco é do próprio usuário, apagado ou de bloqueados, a faixa `(room_id, created_at > marco)` é lida até achar 100 (limitada pelo volume da sala desde o marco). Medido com 200 mil mensagens na geral: 0,2 ms na consulta, ~1 ms na RPC. Se aparecer sala com marco antigo e muito volume filtrado, gravar o marco ao entrar na sala (o frontend já chama `mark_room_read`).
- **`admin_list_users`** chama `is_banned()` por perfil (1 sonda de índice cada) e conta tudo para o `total_count`: 1.050 perfis = 8,5 ms. Linear; acima de ~20 mil perfis trocar por `left join` com os bans ativos e/ou contagem estimada.
- **Importador de conteúdo** (O1-DA-02) deve rodar como `postgres`/service role com `published = true` e usar as chaves naturais; o trigger de auditoria não registra imports.
- **Secret key sem DML** (O3-DA-03): fixtures de teste não promovem admin nem mexem em tabelas pela secret key (`42501` é o esperado); usam o `psql` do contêiner local como `postgres` (o `tests/e2e/social.spec.ts` já faz esse fallback). O script do 1º admin (SR-DA-20, Onda 5) também roda como `postgres`, não pela Data API.
- **`client_id` é visível** aos membros da sala (SELECT e Realtime entregam a linha inteira): é um uuid aleatório sem conteúdo, mas não deve ser derivado de nada do aparelho.
- **Backlog fora do escopo da O3-DA-03** (pedido do frontend, não implementado): `get_ranking` com mais de 100 linhas (paginação por cursor de XP); emblema da turma em `get_home_summary().class` (hoje custa 1 leitura extra); "respostas aceitas" (sinônimos/variações) em `words` para os jogos de digitação — muda o contrato de conteúdo (`conteudo.md`) e o validador.

## 15. Contrato do cadastro (frontend)
```ts
await supabase.auth.signUp({
  email,
  password,                                  // ≥ 8 caracteres (config.toml)
  options: {
    emailRedirectTo: `${origin}/auth/callback`, // só usado se a confirmação de e-mail for religada (D-A2)
    data: {
      display_name,                          // opcional; inválido/reservado/palavrão vira "Aluno NNNN"
      terms_version: '2026-10',              // obrigatório: 1..20 de [A-Za-z0-9._-] — versão dos Termos/Privacidade exibida
      adult_confirmed: true,                 // obrigatório: boolean true (declaração 18+); string "true" é recusada
    },
  },
})
```
- Sem `terms_version` válido ou com `adult_confirmed` ≠ `true` (boolean): o trigger `handle_new_user` levanta `TERMS_NOT_ACCEPTED` e o GoTrue responde **HTTP 500** com corpo `{"code":"P0001","message":"TERMS_NOT_ACCEPTED"}` — o usuário **não** é criado (verificado no GoTrue local). Validar no formulário antes (checkboxes obrigatórios).
- Nenhuma chave de papel do metadata é lida (`"role":"admin"` no signup é ignorado — verificado: perfil `student`).
- `terms_version`, `terms_accepted_at` (= `now()` do cadastro) e `adult_confirmed` ficam em `profiles` e não são editáveis pelo aluno. Novo aceite de termos (versão nova) exigirá RPC própria (fora do MVP).
- Troca de nome depois: `update profiles set display_name` → erros `DISPLAY_NAME_INVALID` / `DISPLAY_NAME_RESERVED` / `DISPLAY_NAME_PROFANITY` (`erros.md`).

### 15.1 Confirmação de e-mail (D-A2)
- `enable_confirmations = false`: o `signUp` já devolve `session` (access + refresh token) e `user.email_confirmed_at` preenchido. O onboarding segue direto, sem tela de "confira seu e-mail".
- Recuperação de senha continua pelo e-mail embutido do Supabase (2 e-mails/h no Free) até haver SMTP próprio (`docs/infra/smtp.md`). Religar a confirmação = `enable_confirmations = true` + SMTP configurado; nenhuma mudança de schema.

### 15.2 Ban, suspensão e o frontend (D-A5)
- **Ban**: qualquer RPC responde `P0001 ACCOUNT_BANNED` (inclusive `get_home_summary`, que não traz mais `moderation.banned`). O app trata `ACCOUNT_BANNED` vindo de qualquer chamada como "conta banida" (tela própria + `signOut`). O bloqueio de login no Auth (Admin API `ban_duration`) continua na rota de servidor (SR-FE-17).
- **Suspensão**: o app funciona normalmente; só escrever no chat e abrir DM nova respondem `CHAT_SUSPENDED`. `get_home_summary().moderation.suspended_until` dá a data para a mensagem.
- `delete_my_account` funciona também para conta banida (direito de exclusão).

### 15.3 Verificação do Auth local
`node supabase/scripts/auth-smoke.mjs` (com `pnpm db:start` rodando) confere, contra o GoTrue local: senha de 7 caracteres → `422 weak_password`; cadastro sem Termos/18+ → recusado e nenhum usuário criado; senha de 8 + Termos → `200` com sessão e e-mail confirmado; `delete_my_account` com o `amr` real do login; MFA do admin (§15.4); GraphQL fora. Recusa rodar contra host que não seja local.

### 15.4 MFA do admin (D-A3) — como o admin passa, no app e nos testes
- **Regra**: `is_admin()` só é verdadeiro com `aal = aal2` no JWT **e** a sessão `session_id` existente em `auth.sessions` com `aal = aal2` (e `not_after` nulo ou futuro) **e** sem ban. Logout (`signOut`) apaga a sessão e derruba o acesso admin na hora, mesmo com o JWT ainda válido.
- **No app** (lead-frontend, SR-FE-08): o admin entra com e-mail e senha (aal1); a área `/admin` exige aal2 e, sem fator verificado, abre o cadastro: `supabase.auth.mfa.enroll({ factorType: 'totp' })` → QR/segredo → `mfa.challengeAndVerify({ factorId, code })` → sessão aal2. Nos acessos seguintes: `mfa.getAuthenticatorAssuranceLevel()` → se `nextLevel = aal2` e `currentLevel = aal1`, pedir o código.
- **Admin local do seed** (`admin@bitenglish.test`): nasce **sem** fator TOTP. Para testar à mão, cadastre o app autenticador no 1º acesso à área Admin. Depois de um `pnpm db:reset` o fator some (o seed recria o usuário).
- **E2E (lead-qa)**: o mesmo fluxo do `auth-smoke.mjs` — `mfa.enroll` devolve `totp.secret`; o teste calcula o código TOTP (RFC 6238, SHA-1, 30 s, 6 dígitos) e chama `challengeAndVerify`; no fim, `mfa.unenroll` (exige aal2) para não acumular fatores.
- **pgTAP**: `tests.authenticate_as()` (`supabase/tests/_helpers/helpers.psql`) emite para quem tem `role = admin` os claims do JWT pós-TOTP (`aal2` + `session_id` de uma linha aal2 criada em `auth.sessions`); alunos recebem aal1. Casos negativos passam `{"aal":"aal1"}` ou um `session_id` sem linha (`70_admin_mfa`).

## 16. Contrato das RPCs da Onda 3 para o frontend (O3-DA-03.1)
Migration `20261101130000_onda3_db_gaps.sql`. Toda chamada atual continua válida: os nomes de parâmetro não mudaram e todo parâmetro novo tem default. Funções com assinatura nova foram recriadas (drop + create) **sem sobrecarga** — chamadas nomeadas do PostgREST não ficam ambíguas (`PGRST203`). Depois do reset do lead, regenerar os tipos (`pnpm db:types`).

| RPC | Assinatura exata | Executa |
|---|---|---|
| `record_push_results` | `(p_ok uuid[] default '{}', p_failed uuid[] default '{}', p_gone uuid[] default '{}') returns jsonb` | service_role |
| `mark_room_read` | `(p_room_id uuid) returns timestamptz` | authenticated |
| `get_my_chat_rooms` | `() returns table (room_id uuid, kind room_kind, title text, class_id uuid, other_user_id uuid, other_display_name text, other_avatar_key text, last_message_at timestamptz, last_message_preview text, last_message_sender_id uuid, unread_count integer)` | authenticated |
| `search_public_profiles` | `(p_query text, p_limit integer default 20) returns table (id uuid, display_name text, avatar_key text)` | authenticated |
| `get_public_profile` | `(p_profile_id uuid) returns table (id uuid, display_name text, avatar_key text, level integer, class_id uuid, class_name text, class_emblem_symbol text, class_emblem_color text, achievements text[], blocked_by_me boolean)` | authenticated |
| `admin_list_users` | `(p_search text default null, p_limit integer default 50, p_offset integer default 0, p_role app_role default null, p_status text default null, p_class_id uuid default null, p_no_class boolean default false, p_order text default 'created_at') returns table (… 14 colunas atuais …, total_count bigint)` | authenticated (admin) |
| `admin_move_users` | `(p_user_ids uuid[], p_class_id uuid, p_reason text default null) returns integer` | authenticated (admin) |
| `admin_set_role` | `(p_user_id uuid, p_role app_role, p_reason text default null) returns void` | authenticated (admin) |
| `admin_regenerate_invite_code` | `(p_class_id uuid, p_reason text default null) returns text` | authenticated (admin) |
| `admin_set_published` | `(p_entity text, p_id uuid, p_published boolean, p_reason text default null) returns void` | authenticated (admin) |
| `admin_delete_user` | `(p_user_id uuid, p_reason text default null) returns void` | authenticated (admin) |
| `admin_update_settings` | `(p_patch jsonb, p_reason text default null) returns jsonb` | authenticated (admin) |

**O que muda nas chamadas atuais**
- **Cron de push** (`/api/cron/streak-reminder`): as 3 escritas diretas em `push_subscriptions` (apagar 404/410, `failure_count + 1`, `last_success_at`) — hoje recusadas com `42501` — viram **1 RPC** no fim do envio: `admin.rpc('record_push_results', { p_ok: [...ids enviados], p_failed: [...ids com erro transitório], p_gone: [...ids com 404/410] })` → `{ ok, failed, purged, gone }` (linhas afetadas; registrar no log sem endpoint/chave). Mesmo id em mais de uma lista: vale `gone > failed > ok`. Mais de 10.000 ids somados → `INVALID_ARGUMENT` (dividir em lotes). A secret key **não** tem mais SELECT/UPDATE/DELETE em nenhuma tabela de `public`.
- **Envio de mensagem com `client_id`**: gerar `client_id = crypto.randomUUID()` por bolha e reutilizá-lo nos reenvios: `supabase.from('messages').insert({ room_id, body, client_id }).select(cols).maybeSingle()`. `data = null` **sem erro** ou erro `23505` (`messages_sender_client_id_key`) = a mensagem já estava gravada → buscar por `client_id` (`.select(cols).eq('client_id', id).eq('sender_id', eu).maybeSingle()`). O reenvio não conta nos limites e não dá `CHAT_SUSPENDED`/`CHAT_RATE_*`; `ACCOUNT_BANNED` continua vindo antes.
- **Lista do chat**: `get_my_chat_rooms()` já traz `last_message_preview` (≤ 120 caracteres; `null` = sem mensagem ou última apagada pela moderação), `last_message_sender_id` e `unread_count` (`100` = "100 ou mais" → mostrar `99+`) — dispensa o `limit 1` por sala e o localStorage de não lidas. Mensagens de quem **eu** bloqueei não entram na prévia nem na contagem. Ao abrir/rolar até o fim de uma sala: `rpc('mark_room_read', { p_room_id })` (devolve o marco; nunca anda para trás). Sala que não é minha → `CHAT_ROOM_FORBIDDEN`.
- **Nova mensagem privada**: `rpc('search_public_profiles', { p_query, p_limit })` (2..40 caracteres; `INVALID_ARGUMENT` fora disso — validar no Zod antes; debounce no input).
- **Perfil `/u/[id]`**: `rpc('get_public_profile', { p_profile_id })` → 0 linhas = 404 (inexistente ou banido). `blocked_by_me` controla "Desbloquear"; se o perfil bloqueou o usuário, o botão "Enviar mensagem" continua e a DM responde `DM_UNAVAILABLE`.
- **Admin › Pessoas sem varredura em memória**: filtros, ordem e paginação vão para `admin_list_users` (`p_role`, `p_status`, `p_class_id` **ou** `p_no_class`, `p_order`, `p_limit ≤ 100`, `p_offset`); o total da paginação vem em `total_count` de qualquer linha (0 linhas ⇒ sem total — tratar como fim). A busca aceita nome, e-mail, UUID completo ou prefixo de id (≥ 8 caracteres hexadecimais).
- **Motivo nas ações admin**: passar `p_reason` (opcional, até 500 caracteres; vazio = sem motivo) nas 6 RPCs; o histórico lê `audit_log.details.reason` (a chave só existe quando há motivo). Motivo > 500 → `INVALID_ARGUMENT` sem efeito nem auditoria. Não usar o motivo para dado pessoal (fica 24 meses na auditoria).

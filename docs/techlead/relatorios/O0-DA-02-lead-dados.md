# Relatório O0-DA-02 — Decisões e alinhamentos da Onda 0 (dados)

STATUS: APROVADO_COM_RESSALVAS
Tarefa: O0-DA-02 | Lead: lead-dados | Tipo: CORRECAO | Data: 2026-11-01

As ressalvas são contratos que outras áreas precisam consumir (§6) e duas frentes que ficam para a O1-DA-02. Nenhuma bloqueia a Onda 1. Nenhum commit foi feito.

## 1. Delegações
| Sub | Frente | Resultado |
|---|---|---|
| — | — | Nenhuma. Tarefa de CORRECAO feita pelo lead, inclusive os testes novos (a delegação ao dados-warehouse-qualidade era opcional; o sub não tem permissão de `db reset`, e os testes dependiam de cada correção) |

## 2. Itens da tarefa → mudança → teste
| # | Item | O que mudou | Teste que comprova |
|---|---|---|---|
| 1 | **D-A3** `is_admin()` com MFA | `is_admin()` (plpgsql, SECURITY DEFINER) exige papel admin, claim `aal = aal2`, `session_id` do JWT existente em `auth.sessions` com `aal2` e `not_after` nulo/futuro, e usuário sem ban. Admin sem TOTP é tratado como aluno em toda policy e RPC. | `70_admin_mfa` (24 asserções: aal1, claim aal2 com sessão aal1, sessão inexistente/malformada/nula/vencida/de outro usuário, logout com o mesmo JWT, aluno aal2, admin banido, anon). Ponta a ponta no GoTrue: `auth-smoke.mjs` (login aal1 → `is_admin` false e `FORBIDDEN`; `mfa.enroll` + TOTP calculado → aal2 → true; logout → o mesmo JWT volta a false) |
| 1 | Como o admin local passa pelo MFA | Documentado em `docs/dados/modelo.md` §15.4: no app (enroll no 1º acesso, `challengeAndVerify` depois); admin do seed nasce sem fator; E2E calcula o TOTP do `totp.secret` (RFC 6238) e faz `unenroll` no fim; no pgTAP, `tests.authenticate_as` emite aal2 + sessão real para quem é admin | `70_admin_mfa`, `auth-smoke.mjs` |
| 2 | **D-A5** ban × suspensão | `assert_active_user()` recusa ban ativo (`ACCOUNT_BANNED`) e passou a abrir **todas** as RPCs do aluno (antes 9; agora 17, mais o trigger do chat). Única exceção: `delete_my_account` (direito de exclusão, LGPD art. 18 VI). `CHAT_BANNED` deixou de existir. Suspensão só bloqueia escrever no chat e abrir DM (`CHAT_SUSPENDED`). `get_home_summary().moderation` perdeu `banned` (inalcançável). | `71_ban_suspension` (41: as 17 RPCs + chat → `ACCOUNT_BANNED`; teste estrutural que falha se uma RPC nova do aluno não chamar `assert_active_user`; suspenso joga, pontua, vê home/ranking/revisão, denuncia, usa IA, salva push, lê salas, mas não escreve nem abre DM; ban vencido/revogado libera; banido exclui a conta) |
| 3 | **D-A6** `wrong` = vidas | Mantido (docs passam a citar a aceitação do techlead) | `72_onda0_decisoes` (`correct + wrong > items` aceito; 5 vidas → failed; 6 → `INVALID_COUNTS`; item sem resolução → `INVALID_COUNTS`) + G-12..G-17 em `10_game_session` |
| 3 | **D-A7** `audit_log` 24 meses | Já implementado; docs sem "a confirmar" | `72_onda0_decisoes` (job pg_cron `30 6 * * *` → `purge_expired_data()`, que apaga > 24 meses) + `50_retention_cron` (efeito: 25 meses sai, 23 fica) |
| 3 | **D-A8** senha mínima 8 | Mantido; comentário do `config.toml` registra a decisão e a compensação (MFA do admin) | Configuração do GoTrue, fora do Postgres: `auth-smoke.mjs` (7 caracteres → `422 weak_password`; 8 → 200) |
| 3 | **D-A9** Termos + 18+ | Mantido | `72_onda0_decisoes` (sem 18+ / sem Termos → `TERMS_NOT_ACCEPTED`; CHECK de `adult_confirmed`) + `01_rls_profiles_classes` + `auth-smoke.mjs` (signup real recusado, nenhum usuário criado) |
| 4 | **D-A2** confirmação de e-mail | `enable_confirmations = false`, com comentário do motivo e de como religar | `auth-smoke.mjs`: signup → 200 com sessão e `email_confirmed_at` preenchido. A stack local foi reiniciada (`db:stop` + `db:start`) porque o `db reset` não recarrega o GoTrue |
| 5 | **D-A13** emblemas | CHECK, `admin_create_class`/`admin_update_class`, seed (Turma Raio = `lightning`/`full`) e fixtures: `emblem_symbol ∈ {crown, flame, lightning, mountain, planet, rocket, stars, wave}`, `emblem_color ∈ {full, gray, navy}`, iguais aos 24 arquivos de `public/brand/emblems/` | `72_onda0_decisoes` (24 combinações aceitas; `bolt`, `star`, `gold` recusados no CHECK e na RPC) + `30_admin_rpcs`, `20_classes_join`, `01_rls_profiles_classes` |
| 5 | Códigos dos 12 jogos | Conferidos contra `docs/design/ux/jogos/README.md`: snake_case = slug com `_`, exceção mantida `scramble` ↔ `word-scramble` (D-A13 atualizada; não renomeado) | `72_onda0_decisoes` (`set_eq` dos 12 códigos; regex snake_case) |
| 5 | Restrições por jogo | `game_types.review_min_items` (quick_quiz 1, match_pairs 4; CHECK preenchido ⇔ `review_allowed`); `fill_blank` e `true_false` medem o material pelas **palavras** (antes pelas frases: 10 afirmações numa etapa de 5 frases eram rejeitadas, bug real); `fill_blank.min_items` 4 → 3; `crossword_clue` em inglês simples, 3..60. Contrato de conteúdo 1.1.0: aptidão do design (grade 7 × 7 → caça-palavras e cruzadas com 3..7 letras; forca 3..10 só A–Z; embaralhada 3..8; limites de caracteres; "mín. para sortear") | `72_onda0_decisoes` (toda partida do design cabe nos limites; revisão quick_quiz com 1 e 4; piso 5 fora da revisão; match_pairs revisão 3/4; fill_blank 3; true_false 10; crossword 7; pista 60/61) + `10_game_session` G-30, G-35, G-36. Exemplo da §11 do `conteudo.md` valida no Ajv 2020 strict; pista com acento ou com 61 caracteres é recusada |
| 6 | `timezone` não editável | Já atendido | `72_onda0_decisoes` (privilégio UPDATE só em 4 colunas; aluno → 42501; valor inalterado) + `01_rls_profiles_classes` |
| 6 | `graphql_public` não exposto | Já atendido (`[api] schemas = ["public"]`, pg_graphql ausente) | `000_security_gate`, `72_onda0_decisoes`; `auth-smoke.mjs`: PostgREST responde `406 PGRST106` para `Accept-Profile: graphql_public` e `/graphql/v1` não introspecta |
| 6 | EXECUTE de `anon` revogado | Já atendido para as funções existentes. **O gate achou um furo**: função nova criada por `postgres` nascia executável por `anon` (via PUBLIC), porque a regra de default privileges "in schema public" não remove o EXECUTE embutido. Corrigido com `alter default privileges for role postgres revoke execute on functions from public` (global) | `000_security_gate` (allowlist vazia; função criada no teste nasce fechada) + `72_onda0_decisoes` (0 funções com EXECUTE para anon e para PUBLIC) |
| 6 | Reautenticação em `delete_my_account` | Já atendido (opção b do SR-DA-50: `amr` de senha ≤ 5 min) | `40_account_deletion`, `72_onda0_decisoes` (10 min → `REAUTH_REQUIRED`; 1 min → aceito) e `auth-smoke.mjs` com o `amr` real do GoTrue |
| 6 | Gate pgTAP §9.5 | `supabase/tests/000_security_gate.test.sql`: as 4 consultas de §9.5 sem alteração + pg_graphql ausente + anon sem privilégio em tabela/view + função nova nasce fechada (7 asserções, roda antes da suíte) | Provado que detecta: tabela sem RLS, view sem `security_invoker`, SECURITY DEFINER sem `search_path` e função executável por anon criadas numa transação foram todas listadas |
| 7 | Tipos e docs | `supabase/types/database.ts` regenerado (`pnpm db:types`; compila com `tsc --strict`); `docs/dados/modelo.md` 1.3, `erros.md` 1.3, `gamificacao.md` 1.2, `conteudo.md` 1.1.0 | — |

## 3. Revisão (checklist da área e universal)
| Item | Situação |
|---|---|
| Migrations aplicam do zero (`pnpm db:reset`) | OK, 4 vezes nesta tarefa |
| `supabase db lint --level warning` | OK, "No schema errors found" |
| Rollback documentado | OK, cabeçalhos mantidos; nada aplicado fora do local |
| `modelo.md`: entidades, índices, LGPD, retenção; ERD | OK; ERD de `game_types` atualizado (`uses_sentences`, `review_min_items`); catálogo de funções (§8) regenerado dos comentários do banco |
| Consultas quentes com `EXPLAIN` | Sem consulta quente nova. A checagem de sessão do `is_admin()` usa índice de `auth.sessions` (`sessions_user_id_idx`/PK) e roda 1 vez por comando (initPlan) |
| Zero downtime | N/A (ainda antes do 1º deploy) |
| Retenção de tabelas sem limite | OK, inalterada; `audit_log` 24 meses confirmado |
| Analytics fora do OLTP | OK, inalterado |
| Seeds determinísticos e sem dados reais | OK; pistas do seed em inglês, emblema novo |
| Segredos | OK. A senha local do admin do seed já estava em `seed.sql`; o smoke a reutiliza e só roda contra host local |
| Escopo | OK: alterei só `supabase/**`, `content/schema.json`, `docs/dados/**` e este relatório. Os demais arquivos com data recente são de outras áreas, em paralelo |

## 4. Correções feitas pelo lead (arquivos)
- `supabase/migrations/20261029120100_profiles_classes.sql`: `is_admin()` (D-A3), `assert_active_user()` com ban (D-A5), CHECK e comentários dos emblemas (D-A13).
- `…120200_content.sql`: `game_types.review_min_items` + CHECK, `uses_sentences` de `fill_blank`/`true_false`, `fill_blank.min_items` 3, `crossword_clue` 3..60, comentários.
- `…120400_chat.sql`: trigger do chat sem `CHAT_BANNED` (ban vem do `assert_active_user`).
- `…120600_functions_game.sql`: guarda em `due_reviews`, `get_stage_content`, `get_study_path`, `get_ranking`, `get_home_summary`; piso de revisão em `complete_game_session`; `moderation.banned` removido; comentários com os erros.
- `…120700_functions_social.sql`: guarda em `leave_class`, `get_my_chat_rooms`, `get_public_profiles`; checagens de ban redundantes removidas; `delete_my_account` documentado como exceção.
- `…120800_functions_admin.sql`: listas de emblema.
- `…121000_grants.sql`: default privileges globais sem EXECUTE para PUBLIC.
- `supabase/config.toml`: D-A2, comentários de D-A3 e D-A8.
- `supabase/seed.sql`: emblema e pistas em inglês; nota do MFA do admin.
- `supabase/tests/`: novos `000_security_gate`, `70_admin_mfa`, `71_ban_suspension`, `72_onda0_decisoes`; helper com sessão real e aal2 para admin (`tests.create_session`, `tests.role_of`); ajustes de contrato em `01`, `04`, `10`, `13`, `20`, `21`, `22`, `30`, `40`.
- `supabase/scripts/auth-smoke.mjs` (novo): smoke do GoTrue local.
- `content/schema.json`: `crossword_clue` ASCII 3..60 e descrições de aptidão.
- `docs/dados/modelo.md`, `erros.md`, `gamificacao.md`, `conteudo.md`.

## 5. Evidências finais
- `pnpm db:reset` → 11 migrations e seed aplicados sem erro.
- `pnpm db:test` → `Files=21, Tests=1249, Result: PASS`. Eram 17 arquivos e 1.132 testes. Novos: gate 7, `70` 24, `71` 41, `72` 43, e mais 3 em `10_game_session`.
- `supabase db lint --level warning` → sem erros.
- Tabelas de `public` sem RLS: **0 de 32**. Funções executáveis por `anon`: 0. Funções: 76, sendo 40 para `authenticated`. `pg_graphql`: ausente.
- `node supabase/scripts/auth-smoke.mjs` → 22/22 ok, duas execuções seguidas (é idempotente: limpa os usuários e o fator TOTP que cria).
- `tsc --noEmit --strict` em `supabase/types/database.ts` → OK.
- Ajv 2020 strict (`ajv-cli@5.0.0`) → exemplo da §11 de `conteudo.md` válido. Pista com acento → `pattern`; com 61 caracteres → `maxLength`.

## 6. Contratos alterados (consumidores precisam saber)
**lead-frontend (O1-FE-01 em andamento)**
1. `ACCOUNT_BANNED` agora vem de **qualquer** RPC do aluno e do chat. Tratar em um ponto só: tela de conta banida e `signOut`. `CHAT_BANNED` não existe mais: há uma entrada sobrando em `src/lib/errors.ts:39`.
2. `get_home_summary().moderation` agora é só `{ suspended_until }`. Conta sem perfil recebe `AUTH_REQUIRED`, não mais `NOT_FOUND`.
3. Cadastro: com a confirmação desligada, `signUp` já devolve sessão. Não há tela de "confira seu e-mail" no MVP.
4. Admin: `is_admin()` exige aal2 **e** sessão viva. Depois do `signOut` o acesso admin cai na hora. O `src/lib/auth/dal.ts` já segue esse desenho.
5. Emblemas: usar as chaves dos assets (`<symbol>-<color>.svg`).
6. `game_types`: tem a coluna nova `review_min_items`. `fill_blank` usa `words.example_en` e `true_false` usa `words.en/pt`; nenhum dos dois usa `sentences`. A pista das cruzadas está em inglês.

**lead-qa**: o fluxo de MFA para o E2E está em `modelo.md` §15.4; o `auth-smoke.mjs` serve de referência.

**lead-infra**: o job `db-security` (SR-IN-43) já encontra o gate em `supabase/tests/000_security_gate.test.sql`. Se mudar o bloco `[auth]` do `config.toml`, a stack precisa de `db:stop` + `db:start`.

**lead-seguranca**: as divergências de §10/§9.5 estão fechadas. SR-DA-16, 21, 24, 50, 53 e 54 estão atendidos, e os testes estão citados em `modelo.md` §13.

## 7. Pendências e riscos
- **O1-DA-02 (lead-dados)**: o design pede duas coisas que ainda não estão no contrato nem no banco, ambas registradas em `conteudo.md` §13:
  - P7: layout pré-gerado das palavras cruzadas, com 5 a 7 palavras em grade de até 7 × 7;
  - P8: compatibilidade etapa × jogo calculada no servidor.
- **O1-DA-02**: com 3 a 7 letras no caça-palavras e nas cruzadas, a meta de 6 palavras aptas por etapa fica mais difícil no B1.
- **O5 (lead-infra)**: confirmar no projeto hospedado que `postgres` tem SELECT em `auth.sessions`. O `is_admin()` depende disso; no ambiente local isso foi verificado.
- O `supabase gen types` gera o arquivo sem formatação. O prettier e o eslint ignoram `supabase/`, e o arquivo compila.
- A stack local foi reiniciada uma vez (`db:stop`/`db:start`, com backup do volume) para aplicar o D-A2. Terminou com `db reset` limpo e no ar.

STATUS: APROVADO_COM_RESSALVAS
Tarefa: O3-DA-03 | Lead: lead-dados

Ressalva única: o `pnpm verify` completo sai com 1, mas a falha não é desta tarefa. O primeiro passo (`prettier --check .`)
reprova 11 arquivos em `tests/e2e/**`, que o lead-qa está escrevendo agora (O4-QA-01). Com só `tests/e2e/` fora da checagem de
formatação, os outros passos passam (§5). Nenhum arquivo de `src/**` foi alterado.

## 1. Delegações
| Sub | Frente | Resultado |
|---|---|---|
| `dados-modelagem` (O3-DA-03.1) | Itens 1–3 do briefing: migration `20261101130000_onda3_db_gaps.sql` (A–H), pgTAP `90_onda3_db_gaps` (207 asserções), inventário do `00`, `modelo.md` 1.5 e `erros.md` 1.4 | Aprovado sem retrabalho. Contrato fixado pelo lead no briefing (`docs/techlead/tarefas/O3-DA-03.1-dados-modelagem.md`). Relatório: `docs/techlead/relatorios/O3-DA-03.1-dados-modelagem.md` |

Reclassificação (PROTOCOLO §4): a tarefa veio como CORRECAO, mas os itens 1–3 são funcionalidade nova (4 RPCs, 1 tabela, 1 coluna,
7 assinaturas novas). Por isso foram delegados. O item 4 (testes frágeis) e a investigação da `service_role` são correção, e o lead fez
pessoalmente. Só um sub foi acionado (modo enxuto, D-A1): pipelines e warehouse não tinham trabalho.

## 2. Decisões tomadas pelo lead (execução autônoma)
| # | Decisão | Motivo |
|---|---|---|
| L1 | **`service_role` sem nenhum privilégio de tabela ou sequência em `public`**. O modelo foi corrigido (revoke explícito + default privileges), não o contrário | Causa: `auto_expose_new_tables = false` faz a CLI dar à `service_role` só `Dxtm` (TRUNCATE, REFERENCES, TRIGGER, MAINTAIN) nas tabelas criadas por `postgres` e só `w` nas sequências. No projeto hospedado, o resultado dependeria do botão "expor novas tabelas". A secret key só precisa de RPCs: abrir DML seria mais permissão que o necessário |
| L2 | Marcador de leitura numa tabela nova, `chat_reads (user_id, room_id, last_read_at)` | `chat_members` só existe para DMs. Geral e turma não têm linha de membro |
| L3 | `unread_count` com teto 100 e marco padrão na entrada da sala (geral: cadastro; turma: `joined_at`; DM: `joined_at`) | A geral pode ter ~540 mil linhas. O teto mantém a RPC em ~3 ms com 200 mil mensagens (medido) |
| L4 | Mensagens de quem **eu** bloqueei ficam fora de prévia, `last_message_at` e não lidas | A UI esconde essas mensagens (chat.md › Bloquear). Contá-las criaria um badge sem mensagem visível |
| L5 | Reenvio com o mesmo `client_id` vira **no-op no trigger** (0 linhas, sem erro), antes de `CHAT_SUSPENDED` e dos limites | O reenvio de uma mensagem já gravada não pode virar `CHAT_RATE_MINUTE` ou `CHAT_SUSPENDED`. Uma corrida entre dois reenvios cai na UNIQUE (`23505`) |
| L6 | `get_public_profile` devolve 0 linhas para perfil banido ou inexistente, nunca revela que o perfil bloqueou o chamador e não traz XP nem datas de conquistas | O mesmo critério de "fora do ranking"; minimização (LGPD) |
| L7 | `search_public_profiles` exclui o bloqueio **nos dois sentidos**, como pede o briefing | O UX (`chat.md` › Iniciar DM) mostra "Bloqueado" para quem eu bloqueei. O contrato do techlead vence; a divergência vai para o frontend (§7) |
| L8 | `admin_list_users` ganhou também `p_order` (created_at, last_sign_in, display_name) | O Admin › Pessoas ordena por último acesso. Sem ordenação no servidor, a paginação no servidor não serviria |
| L9 | Motivo do admin em `details.reason` (a chave que o frontend já lê). `admin_set_published` passa o motivo ao trigger `content_audit` por um GUC local da transação | Mantém uma única linha de auditoria por publicação, sem duplicar |

## 3. Revisão
- Checklist da área: 12/15 itens ok; 3 não se aplicam (sem Prisma, sem pipelines, sem dbt).
  - Migration aplicada do zero (`pnpm db:reset`), com rollback por item documentado no cabeçalho.
  - Índices justificados: `chat_reads_room_id_idx` (FK em cascata) e a UNIQUE `(sender_id, client_id)`, que serve ao reenvio.
  - `EXPLAIN (ANALYZE, BUFFERS)` sem Seq Scan em `messages` com 200 mil linhas.
  - Nenhum analytics contra o OLTP; seeds intactos; nenhum segredo.
- Checklist universal: 9/9.
  - Escopo: o sub só tocou nos arquivos do briefing (conferido com `git status`).
  - Os outros arquivos alterados no repositório (`tests/e2e/**`, `src/lib/**/*.test.ts`, `package.json`, `vitest.config.ts`, `pnpm-lock.yaml`, `playwright.config.ts`) são do lead-qa, que trabalha em paralelo.
- Pontos conferidos na migration:
  - Toda função nova ou recriada é `SECURITY DEFINER` com `search_path = ''`, exceto `normalize_audit_reason`, que é pura, interna e sem EXECUTE.
  - Nenhuma sobrecarga ficou para trás (drop + create).
  - GRANT mínimo: `record_push_results` só para `service_role`; `chat_reads` sem privilégio para os 3 papéis.
  - `assert_active_user()` está nas 3 RPCs novas do aluno (o teste estrutural `71` passa).
  - A ordem do trigger está documentada.
  - O GUC do motivo é zerado depois do UPDATE (há teste).
- Desvios do sub, aceitos:
  - `normalize_audit_reason` é INVOKER.
  - `p_order` nulo → `INVALID_ARGUMENT`.
  - `mark_room_read` numa sala inexistente → `CHAT_ROOM_FORBIDDEN`, para não revelar se a sala existe.
  - `order by` na subconsulta do `unread_count`: sem ele, o planner escolhia Seq Scan (36 ms).

## 4. Correções feitas pelo lead (item 4 + revisão)
Para achar os testes frágeis, o lead escreveu um harness: cada arquivo pgTAP roda numa transação que antes insere dados "alheios"
(30 usuários, 3 admins, 31 bloqueios, mensagens, DMs, denúncias, push com sequência elegível, XP de 2 semanas, class-champion,
bans e `settings` alterado), e tudo termina em rollback. Antes das correções, ele reprovou 7 arquivos. Depois, os 23 passam, com e sem a migration nova.
- `supabase/tests/04_rls_chat.test.sql` #42 (SR-DA-38): conta só o bloqueio A→BLK, e não mais todos os bloqueios do banco.
- `supabase/tests/12_stage_achievements.test.sql` #46/#50: class-champion filtrado pelos usuários do arquivo.
- `supabase/tests/30_admin_rpcs.test.sql`: "nenhuma auditoria após as recusas" e "leituras não auditam" usam `tests.audit_mine()` (só os atores do arquivo). Antes contavam o `audit_log` inteiro e falhariam com um admin do E2E agindo em paralelo.
- `supabase/tests/05_rls_admin_ops.test.sql` (SR-DA-15): troca o `count(*)` antes/depois por "os ids de antes continuam" + "nenhuma linha `x.y`", que não depende de concorrência.
- `supabase/tests/00_schema_privileges.test.sql` #87: confere o DEFAULT das colunas de `settings` no catálogo, e não a linha atual (que o admin do E2E pode ter mudado).
- `supabase/tests/_helpers/helpers.psql`:
  - `tests.reset_settings()` roda no `\ir`. Corrige 03 #33, 10 #10/#12, 11 #6 e 72 #1, que dependiam dos valores padrão de XP e da meta diária.
  - `tests.sys_count`/`sys_value` passam a STABLE: a comparação "admin vê tudo = total" usa o mesmo snapshot dos dois lados.
  - A regra "nunca contar linhas globais" ficou escrita no cabeçalho do arquivo.
- `docs/dados/modelo.md`:
  - changelog 1.5 do lead;
  - §2, linha da suíte;
  - §14: secret key sem DML nos fixtures, `client_id` visível na sala, backlog.

## 5. Evidências finais (rodadas pelo lead)
| Comando | Resultado |
|---|---|
| `pnpm db:reset` | 13 migrations aplicadas, incluindo `20261101130000_onda3_db_gaps.sql`, e os 2 seeds |
| `pnpm db:test`, 1ª vez | `Files=23, Tests=1601, Result: PASS` |
| `pnpm db:test`, 2ª vez, sem reset | `Files=23, Tests=1601, Result: PASS` |
| Harness com dados alheios, 23 arquivos (com e sem `PRE_SQL` da migration) | 0 `not ok`. Antes das correções: 7 arquivos falhavam |
| Catálogo depois do reset | `information_schema.role_table_grants` sem nenhuma linha de `service_role` ou `anon` em `public`; default ACL de `postgres` em `public` só com `postgres` |
| `get_my_chat_rooms()` com 200 mil mensagens na geral (numa transação com rollback) | 10,6 ms na 1ª chamada, 2,9 ms na 2ª. Subconsulta do `unread_count`: Index Scan em `messages_room_created_idx`, 9 buffers, 0,13 ms |
| `pnpm db:types` | `supabase/types/database.ts` regenerado: `chat_reads`, `messages.client_id`, 4 RPCs novas, `p_reason?` opcional nas 6 RPCs admin, `total_count` |
| `pnpm verify` | exit 1 no `format:check`: 11 arquivos de `tests/e2e/**` do lead-qa (em edição) |
| `pnpm test` (vitest) | 129 arquivos; 1.287 testes passam, 3 com falha esperada (`expected fail`) |
| `tsc --noEmit` só sobre `src/**`, `supabase/types/**` e os `*.ts` da raiz (tsconfig temporário no scratchpad) | exit 0: os tipos regenerados não quebram o `src/` |
| `eslint src supabase --max-warnings=0` · `prettier --check src *.ts *.json *.mjs` | exit 0 · exit 0 |
| `pnpm lint` · `pnpm typecheck` · `pnpm build` (projeto inteiro) | `lint`: 4 erros em `tests/e2e/fixtures/test.ts`. `typecheck`: `tests/e2e/fixtures/games.ts:317`. `build`: compila (`✓ Compiled successfully`); a checagem de tipos falha em `tests/e2e/fixtures/games.ts` e `tests/lighthouse/run.ts`. Todos são arquivos do lead-qa em edição (O4-QA-01); nenhum erro em `src/` ou `supabase/` |

EXPLAIN do sub (222 mil mensagens, 1.049 perfis): `search_public_profiles` 1,8 ms (Seq Scan em ~1 mil perfis; gatilho para pg_trgm
acima de 50 mil); `admin_list_users` 8,5 ms (linear; rever acima de 20 mil perfis).

## 6. Contratos publicados/alterados
- `supabase/migrations/20261101130000_onda3_db_gaps.sql` (nova) e `supabase/types/database.ts` (regenerado).
- `docs/dados/modelo.md` 1.5: §5.12b `chat_reads`, §5.13 `client_id`, §6, §7.4 reescrito, §8, §11, §14 e **§16 Contrato das RPCs da Onda 3 para o frontend**.
- `docs/dados/erros.md` 1.4: nenhum código novo; nova ordem do trigger do chat; retornos sem raise.

### Assinaturas novas e alteradas (exatas)
- `record_push_results(p_ok uuid[] default '{}', p_failed uuid[] default '{}', p_gone uuid[] default '{}') returns jsonb {ok, failed, purged, gone}`. Só `service_role`.
- `mark_room_read(p_room_id uuid) returns timestamptz`
- `get_my_chat_rooms() returns table(room_id, kind, title, class_id, other_user_id, other_display_name, other_avatar_key, last_message_at, last_message_preview text, last_message_sender_id uuid, unread_count integer)`
- `search_public_profiles(p_query text, p_limit integer default 20) returns table(id uuid, display_name text, avatar_key text)`
- `get_public_profile(p_profile_id uuid) returns table(id, display_name, avatar_key, level integer, class_id, class_name, class_emblem_symbol, class_emblem_color, achievements text[], blocked_by_me boolean)`
- `admin_list_users(p_search text default null, p_limit int default 50, p_offset int default 0, p_role app_role default null, p_status text default null, p_class_id uuid default null, p_no_class boolean default false, p_order text default 'created_at')`: as 14 colunas atuais + `total_count bigint`.
- `p_reason text default null` (≤ 500) no fim de `admin_move_users`, `admin_set_role`, `admin_regenerate_invite_code`, `admin_set_published`, `admin_delete_user` e `admin_update_settings`.
- `messages.client_id uuid`: INSERT de `authenticated` em `(room_id, body, client_id)`.

## 7. O que o frontend deve trocar em `src/**` (fora do escopo do lead-dados)
1. **ALTA** — `src/app/api/cron/streak-reminder/route.ts`: trocar `deleteSubscriptions`, `recordFailures` e `recordSuccesses` (3 escritas diretas, hoje recusadas com 42501) por uma chamada `admin.rpc('record_push_results', { p_ok, p_failed, p_gone })` no fim do envio. 404/410 → `p_gone`; outra falha → `p_failed`. Registrar `{ok, failed, purged, gone}` no log, sem ids. O campo `bookkeepingFailed` passa a refletir só o erro da RPC.
2. `src/components/chat/chat-room.tsx` (`deliver`): enviar `client_id` (o `clientId` da bolha) e trocar `.single()` por `.maybeSingle()`. `data = null` sem erro, ou erro `23505` (`messages_sender_client_id_key`), significa que a mensagem já estava gravada: buscar `eq('client_id', id).eq('sender_id', me)`. Reenvio sempre seguro, inclusive depois de erro com resposta.
3. Lista do chat (`src/lib/chat/queries.ts`, `actions.ts`, `home-chat-card.tsx`): usar `unread_count` (100 → "99+"), `last_message_preview` e `last_message_sender_id` de `get_my_chat_rooms`. Remover o `limit 1` por sala e o localStorage de não lidas. Chamar `mark_room_read(room)` ao abrir a sala e ao chegar ao fim dela.
4. "Nova mensagem privada": `search_public_profiles` com 2..40 caracteres e debounce. Pessoas bloqueadas **não** voltam na busca (decisão L7); o rótulo "Bloqueado" do UX só aparece no perfil e em Configurações › Bloqueados.
5. `/u/[perfilId]`: `get_public_profile`, com `.maybeSingle()` → `null` = 404. Usar `blocked_by_me` para mostrar "Desbloquear para conversar".
6. Admin › Pessoas (`src/lib/admin/queries/people.ts`, `people-query.ts`): parar a varredura em memória de até 2.000 pessoas. Passar `p_role`, `p_status` (`active|suspended|banned`), `p_class_id` ou `p_no_class`, `p_order: 'last_sign_in'`, `p_limit`/`p_offset`; o total vem de `total_count`. A busca por id (UUID completo ou prefixo ≥ 8) também serve ao `findPersonRow`.
7. Ações admin: pedir "Motivo" e passar `p_reason` nas 6 RPCs. O histórico já lê `details.reason`.

## 8. Pendências, riscos e dependências de outras áreas
- **lead-frontend**: itens da §7. Até o item 1 entrar, as inscrições mortas continuam recebendo envio diário, sem custo.
- **lead-qa**:
  - `tests/e2e/social.spec.ts` `promoteToAdmin`: o caminho pela secret key fica recusado em definitivo (42501); o fallback por `psql` é o caminho correto.
  - `pnpm verify` depende da formatação dos arquivos novos de `tests/e2e/**`.
- **lead-seguranca** (gate da Onda 4): conferir SR-DA-03/04 com a `service_role` agora sem DML. `chat_reads` (metadado de leitura, pessoal) e `messages.client_id` entram no mapa de `docs/seguranca/lgpd.md`, arquivo que não é do lead-dados.
- **Escala**: `admin_list_users` é linear (rever acima de 20 mil perfis); `search_public_profiles` precisa de pg_trgm acima de 50 mil perfis. As duas notas estão no `modelo.md` §14.
- **Backlog fora de escopo**: `get_ranking` com mais de 100 linhas; emblema em `get_home_summary`; "respostas aceitas" em `words` (exige mudança no contrato de conteúdo). Registrados no `modelo.md` §14.
- Nenhum commit, push ou deploy.

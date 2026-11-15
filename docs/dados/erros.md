# Catálogo de erros e estados do banco — BitEnglish

| Versão | Data | Autor | Fonte |
|---|---|---|---|
| 1.3 | 2026-11-01 | lead-dados (O0-DA-02, decisões D-A3/D-A5) | `supabase/migrations/*.sql` |
| 1.4 | 2026-11-01 | dados-modelagem (O3-DA-03.1) | `supabase/migrations/20261101130000_onda3_db_gaps.sql` |

## Changelog
- 1.4 — O3-DA-03.1 (nenhum código novo): `INVALID_ARGUMENT` também em `record_push_results` (> 10.000 ids), `mark_room_read` (sala nula), `search_public_profiles` (termo fora de 2..40, `p_limit` fora de 1..50), `get_public_profile` (nulo), `admin_list_users` (status/ordem desconhecidos, `p_class_id` com `p_no_class`) e nas 6 RPCs admin com `p_reason` > 500; `CHAT_ROOM_FORBIDDEN` também em `mark_room_read`; `ACCOUNT_BANNED` também em `mark_room_read`, `search_public_profiles`, `get_public_profile`; **ordem do trigger do chat** ganha o no-op de reenvio (`client_id`) logo depois de `ACCOUNT_BANNED`; `23505` documentado para a corrida de reenvio; retornos sem raise: `record_push_results`, `get_public_profile` com 0 linhas, `insert` reenviado com 0 linhas.
- 1.3 — D-A5: **`CHAT_BANNED` removido** (substituído por `ACCOUNT_BANNED`, que agora sai de **toda** RPC do aluno e do trigger do chat, antes de qualquer outra validação — exceção: `delete_my_account`); `get_home_summary` sem perfil passa de `NOT_FOUND` para `AUTH_REQUIRED` (mesma guarda das demais); `get_home_summary().moderation` perde `banned`. D-A3: `FORBIDDEN` também para admin sem TOTP (aal1), com sessão encerrada ou banido.
- 1.2 — correções do lead após a suíte pgTAP (O0-DA-01.3): `AUTH_REQUIRED` passa a valer também para JWT ainda válido de **conta já excluída** nas RPCs de escrita e no chat (antes vazava `23503`); `ACCOUNT_BANNED` também em `report_message`, `report_user` e `report_content`; `CHAT_ROOM_FORBIDDEN` também para admin que tenta escrever em DM de terceiros.
- 1.1 — alinhamento ao threat model (O0-DA-01.1b): **removidos** `DM_BLOCKED` e `CHAT_BLOCKED` (substituídos por `DM_UNAVAILABLE`, que não revela bloqueio); **novos** `DM_UNAVAILABLE`, `DM_DAILY_LIMIT`, `CHAT_CONTACT_BLOCKED`, `TARGET_IS_SELF`, `ALREADY_REPORTED`, `REAUTH_REQUIRED`, `TERMS_NOT_ACCEPTED`, `DISPLAY_NAME_INVALID`, `DISPLAY_NAME_RESERVED`; `REPORT_RATE_LIMITED` passa a 10/h e 30/dia; `ACCOUNT_BANNED` também em `consume_ai_quota`.
- 1.0 — catálogo inicial (D5 do briefing O0-DA-01.1) + códigos acrescentados pelo endurecimento do threat model: `SESSION_RATE_LIMITED`, `TARGET_IS_ADMIN`, `DISPLAY_NAME_PROFANITY`, `CLASS_NAME_TAKEN`, `AUDIT_LOG_IMMUTABLE`, `INVITE_CODE_EXHAUSTED`.

## 1. Convenção (contrato com o frontend)

1. **Erro que aborta** — as RPCs e triggers fazem `raise exception using errcode = 'P0001', message = '<CODIGO>'`.
   - O PostgREST responde **HTTP 400** com corpo `{"code":"P0001","message":"<CODIGO>","details":null,"hint":null}`.
   - No `supabase-js`: `error.code === 'P0001'` e `error.message === '<CODIGO>'`. O frontend traduz pelo código; **nunca** mostra `error.message` cru.
   - Códigos em `UPPER_SNAKE`, estáveis. Mudar o significado de um código = versão nova deste arquivo.
   - Nenhuma mensagem contém SQL, nome de coluna interna ou dado de outro usuário. `admin_update_settings` pode trazer `details` com `{"key":"<chave>"}`.
2. **Resultado que precisa persistir** (tentativa registrada mesmo quando "falha") — **não** há `raise`; a RPC devolve `jsonb` com `status` (e `reason` quando aplicável). É o caso de `complete_game_session` (sessão rejeitada) e `join_class_by_code`.
3. **Erros nativos** que o frontend ainda pode ver (tratar como genéricos):
   | `error.code` | Quando | Tratamento sugerido |
   |---|---|---|
   | `42501` | tentativa de operação sem privilégio (ex.: `update profiles set role`/`timezone`, `select=*` ou `select=invite_code` em `classes` — liste as colunas, `select` em `class_join_attempts`, RPC sem `EXECUTE`, `insert` em `messages` com `sender_id`, qualquer `select/insert/update/delete` direto da `service_role` em tabela de `public` — ela só usa RPCs desde a O3-DA-03.1, `chat_reads` por qualquer papel) ou violação de RLS (`new row violates row-level security policy`) | "Você não tem permissão para isso." |
   | `23505` | `unique_violation` (ex.: bloquear duas vezes a mesma pessoa em `blocks`; dois reenvios **simultâneos** da mesma mensagem com o mesmo `client_id` — constraint `messages_sender_client_id_key`) | tratar como sucesso idempotente ou "Já feito." (mensagem: buscar a já gravada por `client_id`) |
   | `23514` | `check_violation` em escrita direta permitida (ex.: `profiles.avatar_key` fora de `avatar-01..12`, `daily_goal_minutes` ≠ 5/10/15) | validar no formulário (Zod) antes de enviar |
   | `PGRST*` | erros do PostgREST (JWT expirado `PGRST301`, função inexistente `PGRST202` etc.) | renovar sessão / erro genérico |

## 2. Códigos de erro (raise `P0001`)

### 2.1 Gerais

| Código | Onde ocorre | Significado | Mensagem PT-BR sugerida |
|---|---|---|---|
| `AUTH_REQUIRED` | todas as RPCs de aluno/admin; trigger de `messages` | chamada sem usuário autenticado (`auth.uid()` nulo) ou com JWT de conta já excluída (todas as RPCs do aluno e o chat, via `assert_active_user`) — o frontend deve encerrar a sessão | "Entre na sua conta para continuar." |
| `FORBIDDEN` | todas as `admin_*` (inclusive com `p_reason` inválido: `FORBIDDEN` vem antes); trigger de `profiles` (aluno tentando mudar `role`/`suspended_until`) | o usuário não é admin **com MFA**: papel diferente de admin, JWT aal1 (TOTP não verificado nesta sessão), sessão encerrada/revogada ou admin banido (D-A3) / não pode alterar aquele campo. Na área admin, `FORBIDDEN` com papel admin = pedir o código TOTP (`mfa.challengeAndVerify`) | "Você não tem permissão para fazer isso." |
| `NOT_FOUND` | `get_or_create_direct_room` (pessoa não existe), `report_*` (alvo inexistente ou invisível), `admin_*` (alvo inexistente), `admin_restore_message` (texto original não está mais na auditoria) | o recurso não existe ou não é visível para você | "Não encontramos o que você procurou." |
| `INVALID_ARGUMENT` | qualquer RPC com parâmetro fora do formato/faixa (ex.: `get_ranking('people','week','avg')`, `due_reviews(0)`, `start_game_session` em modo `review` com etapa, nome de turma com 1 caractere, denúncia > 500 caracteres, motivo de exclusão de mensagem > 200, banir a si mesmo, inscrição push fora da allow-list, `admin_list_xp_anomalies(0)`; O3-DA-03.1: `record_push_results` com > 10.000 ids somados, `mark_room_read(null)`, `search_public_profiles` com termo fora de 2..40 caracteres depois da limpeza ou `p_limit` fora de 1..50/nulo, `get_public_profile(null)`, `admin_list_users` com `p_status`/`p_order` desconhecido ou nulo (`p_order`) ou `p_class_id` junto de `p_no_class = true`, e `p_reason` > 500 caracteres em `admin_move_users`, `admin_set_role`, `admin_regenerate_invite_code`, `admin_set_published`, `admin_delete_user`, `admin_update_settings` — validado logo depois de `assert_admin`, antes de qualquer efeito ou auditoria) | parâmetros inválidos | "Algo deu errado com o pedido. Tente de novo." |

### 2.2 Conta e moderação

| Código | Onde ocorre | Significado | Mensagem PT-BR sugerida |
|---|---|---|---|
| `ACCOUNT_BANNED` | **toda RPC do aluno** (`start/complete_game_session`, `due_reviews`, `get_stage_content`, `get_study_path`, `get_ranking`, `get_home_summary`, `join_class_by_code`, `leave_class`, `get_or_create_direct_room`, `get_my_chat_rooms`, `get_public_profiles`, `report_*`, `save_push_subscription`, `consume_ai_quota`; O3-DA-03.1: `mark_room_read`, `search_public_profiles`, `get_public_profile`) e `insert` em `messages` (inclusive um reenvio com `client_id` já gravado) — vem logo depois de `AUTH_REQUIRED`, antes de qualquer validação. Única exceção: `delete_my_account` | conta banida (D-A5): o app inteiro fica bloqueado; o JWT ainda válido não ajuda. O frontend trata o código vindo de qualquer chamada: tela de conta banida + `signOut` | "Sua conta está bloqueada. Fale com o suporte." |
| `TERMS_NOT_ACCEPTED` | cadastro (`supabase.auth.signUp`) — trigger `handle_new_user` | faltou `terms_version` (1..20 de `[A-Za-z0-9._-]`) ou `adult_confirmed: true` (boolean) no `options.data`. **O GoTrue responde HTTP 500** com corpo `{"code":"P0001","message":"TERMS_NOT_ACCEPTED"}`; a conta não é criada | "Aceite os Termos e confirme que tem 18 anos ou mais." |
| `REAUTH_REQUIRED` | `delete_my_account` | o token não tem login por senha nos últimos 5 minutos (claim `amr`) — peça a senha de novo (`signInWithPassword`) e repita | "Confirme sua senha para excluir a conta." |
| `DISPLAY_NAME_INVALID` | `update profiles set display_name` (trigger) | menos de 2 ou mais de 20 caracteres, ou caractere fora de letras latinas (com acento), dígitos, espaço, `_`, `.`, `-` (emoji, símbolos, outros alfabetos) | "Use de 2 a 20 letras, números, espaço, _ . ou -." |
| `DISPLAY_NAME_RESERVED` | idem | nome contém admin, administrador, suporte, support, bitenglish, moderador, moderator, oficial, sistema, staff, ou é "adm"/"mod" (comparação sem acento, maiúsculas, pontuação e com leetspeak) | "Esse nome é reservado. Escolha outro." |
| `DISPLAY_NAME_PROFANITY` | idem | o nome contém termo da lista de palavrões | "Escolha outro nome — esse não é permitido." |
| `LAST_ADMIN` | `admin_delete_user` / `delete_my_account` (excluir o último admin); `admin_set_role` (salvaguarda) | o sistema precisa de pelo menos um admin | "Não é possível: este é o último administrador." |
| `TARGET_IS_SELF` | `admin_set_role` | o admin não muda o próprio papel (outro admin precisa fazer) | "Você não pode alterar o seu próprio papel." |
| `TARGET_IS_ADMIN` | `admin_ban_user`, `admin_suspend_user` | não se bane/suspende outro admin (rebaixe antes) | "Não é possível banir ou suspender um administrador." |
| `SETTINGS_INVALID` | `admin_update_settings` | chave desconhecida, tipo errado ou valor fora da faixa (`details` pode trazer `{"key": ...}`) | "Configuração inválida. Confira os valores." |
| `AUDIT_LOG_IMMUTABLE` | trigger de `audit_log` (UPDATE/DELETE/TRUNCATE fora da retenção) | a auditoria é somente inserção | (não aparece no app; erro de operação) |

### 2.3 Jogo e progresso

| Código | Onde ocorre | Significado | Mensagem PT-BR sugerida |
|---|---|---|---|
| `GAME_TYPE_INVALID` | `start_game_session` | jogo inexistente/inativo, ou jogo que não aceita revisão (só `quick_quiz` e `match_pairs`) | "Este jogo não está disponível agora." |
| `STAGE_NOT_AVAILABLE` | `start_game_session`, `get_stage_content` | etapa inexistente ou não publicada (ou nível não publicado) | "Esta etapa não está disponível." |
| `STAGE_LOCKED` | `start_game_session` (modos `stage`/`free`) | a etapa anterior ainda não foi concluída | "Conclua a etapa anterior para desbloquear esta." |
| `SESSION_RATE_LIMITED` | `start_game_session` | ≥ 30 partidas iniciadas na última hora | "Muitas partidas seguidas. Respire e volte daqui a pouco." |
| `SESSION_NOT_FOUND` | `complete_game_session` | a sessão não existe ou não é do usuário | "Não encontramos esta partida. Comece de novo." |
| `SESSION_ALREADY_CLOSED` | `complete_game_session` | a sessão já foi encerrada (concluída, rejeitada, expirada ou substituída) | "Esta partida já foi encerrada." |

### 2.4 Turmas

| Código | Onde ocorre | Significado | Mensagem PT-BR sugerida |
|---|---|---|---|
| `CLASS_NOT_MEMBER` | `leave_class` | o aluno não está em nenhuma turma | "Você não está em nenhuma turma." |
| `CLASS_NAME_TAKEN` | `admin_create_class`, `admin_update_class` | já existe turma com esse nome (sem diferenciar maiúsculas) | "Já existe uma turma com esse nome." |
| `INVITE_CODE_EXHAUSTED` | `admin_create_class`, `admin_regenerate_invite_code` | 20 tentativas sem achar código livre (probabilidade desprezível) | "Não foi possível gerar o código. Tente de novo." |

### 2.5 Chat (trigger `BEFORE INSERT` em `messages` e `get_or_create_direct_room`)

A ordem de verificação no trigger é contrato (testes pgTAP dependem dela):
`AUTH_REQUIRED → ACCOUNT_BANNED → (reenvio: no-op) → CHAT_SUSPENDED → CHAT_ROOM_FORBIDDEN → DM_UNAVAILABLE (bloqueio na DM) → CHAT_EMPTY → CHAT_TOO_LONG → CHAT_RATE_MINUTE → CHAT_RATE_DAY → CHAT_CONTACT_BLOCKED → CHAT_PROFANITY`.
**Reenvio (O3-DA-03.1)**: se o `insert` traz `client_id` e já existe mensagem do mesmo remetente com esse `client_id`, o trigger devolve `null` — o INSERT vira no-op: **sem erro, sem linha nova, sem contar** nos limites por minuto/dia, mesmo suspenso ou no limite. Com `.select().maybeSingle()` o cliente recebe `data = null`; corrida de dois reenvios simultâneos → `23505` (§1.3). Nos dois casos: buscar a mensagem por `client_id`.
Ordem em `mark_room_read`: `AUTH_REQUIRED → ACCOUNT_BANNED → INVALID_ARGUMENT → CHAT_ROOM_FORBIDDEN` (suspenso pode marcar).
Ordem em `get_or_create_direct_room`: `AUTH_REQUIRED → ACCOUNT_BANNED → INVALID_ARGUMENT → DM_SELF → CHAT_SUSPENDED → DM_UNAVAILABLE → DM_DAILY_LIMIT` (este só quando a sala ainda não existe).

| Código | Onde ocorre | Significado | Mensagem PT-BR sugerida |
|---|---|---|---|
| `CHAT_SUSPENDED` | `insert` em `messages`; `get_or_create_direct_room` | suspensão de chat em vigor (`profiles.suspended_until > now()`); continua lendo e todo o resto do app funciona (D-A5: suspensão bloqueia só o chat) | "Seu chat está suspenso até {data}." (ler `suspended_until` em `get_home_summary().moderation`) |
| `CHAT_ROOM_FORBIDDEN` | `insert` em `messages`; `mark_room_read` (sala que não é do usuário: turma alheia, DM em que não participa — inclusive para o admin —, ou sala inexistente) | o usuário não participa da sala (turma alheia, DM alheia — inclusive admin: ele lê DMs para moderar, mas só escreve nas próprias) | "Você não participa desta conversa." |
| `DM_UNAVAILABLE` | `get_or_create_direct_room` (pessoa inexistente, banida ou bloqueio em qualquer direção); `insert` em `messages` numa DM com bloqueio | resposta única que não revela o motivo | "Não é possível conversar com esta pessoa." |
| `DM_DAILY_LIMIT` | `get_or_create_direct_room` | o usuário já abriu 10 conversas novas hoje (Brasília); reabrir conversa existente não conta | "Você já iniciou muitas conversas hoje. Tente amanhã." |
| `CHAT_CONTACT_BLOCKED` | `insert` em `messages` | a mensagem tem link (`http(s)://`, `www.`, domínio .com/.br/.ly…), e-mail, telefone/CPF (10–13 dígitos) ou UUID (chave PIX) | "Por segurança, não compartilhe links nem contatos no chat." |
| `CHAT_EMPTY` | `insert` em `messages` | texto vazio depois da limpeza (espaços, quebras de linha, caracteres invisíveis) | "Escreva uma mensagem." |
| `CHAT_TOO_LONG` | `insert` em `messages` | mais que `settings.chat_max_length` (padrão 500) caracteres | "Mensagem longa demais (máx. 500 caracteres)." |
| `CHAT_RATE_MINUTE` | `insert` em `messages` | ≥ `settings.chat_max_per_minute` (padrão 20) mensagens nos últimos 60 s | "Calma! Espere um pouco antes de enviar de novo." |
| `CHAT_RATE_DAY` | `insert` em `messages` | ≥ `settings.chat_max_per_day` (padrão 300) mensagens no dia (Brasília) | "Você atingiu o limite de mensagens de hoje." |
| `CHAT_PROFANITY` | `insert` em `messages` | o texto contém termo da lista de palavrões (PT/EN), após normalização | "Sua mensagem tem palavras não permitidas." |
| `DM_SELF` | `get_or_create_direct_room` | DM consigo mesmo | "Você não pode conversar com você mesmo." |

### 2.6 Denúncias

| Código | Onde ocorre | Significado | Mensagem PT-BR sugerida |
|---|---|---|---|
| `REPORT_RATE_LIMITED` | `report_message`, `report_user`, `report_content` | ≥ 10 denúncias + reportes de conteúdo na última hora ou ≥ 30 no dia (Brasília) | "Você já enviou muitas denúncias. Tente mais tarde." |
| `ALREADY_REPORTED` | `report_message`, `report_user` | o usuário já denunciou esta mensagem / esta pessoa | "Você já denunciou isso. Nossa equipe vai analisar." |

## 3. Estados devolvidos em `jsonb` (sem raise)

### 3.1 `complete_game_session` — `status`

| `status` | `reason` | Significado | Efeito | Mensagem PT-BR sugerida |
|---|---|---|---|---|
| `completed` | — | partida concluída e válida | XP, sequência, Leitner, etapa, conquistas (payload completo — ver `gamificacao.md` §9) | (tela de recompensa) |
| `failed` | — | perdeu as 5 vidas (`wrong = 5`) | 0 XP; conta Leitner e minutos; **não** conta sequência nem etapa | "Acabaram as vidas! Tente de novo." |
| `rejected` | `SESSION_EXPIRED` | mais de 60 min entre o início e o envio | sessão gravada como `rejected`, 0 XP | "A partida expirou. Comece de novo." |
| `rejected` | `INVALID_COUNTS` | contagens incoerentes (itens fora da faixa do jogo ou acima do material publicado da etapa, `correct > items`, `wrong > 5`, `correct + wrong < items` sem ter falhado) | idem | "Não conseguimos validar esta partida." |
| `rejected` | `TOO_FAST` | duração pelo relógio do servidor menor que o mínimo do jogo | idem | "Rápido demais! Jogue com calma para ganhar XP." |
| `rejected` | `INVALID_WORD_RESULTS` | `p_word_results` mal formado (> 50 itens, chave extra, id inválido), mais palavras distintas que `items`, ou palavra fora da etapa (modo stage/free) / fora do `word_progress` (modo review) | idem | "Não conseguimos validar esta partida." |

Resposta de rejeição: `{"status":"rejected","reason":"<REASON>","xp_awarded":0}`.

Valor interno sem resposta ao cliente: `game_sessions.reject_reason = 'SUPERSEDED'` com `status = 'expired'` quando o aluno abre outra partida antes de terminar a atual (uma partida aberta por vez); e `SESSION_EXPIRED` com `status = 'expired'` para sessões abertas há mais de 1 dia (limpeza do `purge_expired_data`). Completar uma delas devolve `SESSION_ALREADY_CLOSED`.

### 3.2 `join_class_by_code` — `status`

Toda chamada grava uma linha em `class_join_attempts` (inclusive as limitadas).

| `status` | Campos extras | Significado | Mensagem PT-BR sugerida |
|---|---|---|---|
| `joined` | `class: {id, name, emblem_symbol, emblem_color, members}` | entrou na turma | "Bem-vindo à {name}!" |
| `invalid_code` | — | formato inválido, código inexistente ou já regenerado (resposta idêntica nos três casos) | "Código inválido. Confira com seu professor ou admin." |
| `already_member` | `same_class: bool`, `class: {id, name, emblem_symbol, emblem_color}` | o aluno já está numa turma (`same_class` diz se é a mesma do código) | `same_class` ? "Você já está nesta turma." : "Você já está na {name}. Saia dela para entrar em outra." |
| `rate_limited` | `retry_after_seconds: int` | ≥ 10 tentativas na última hora ou ≥ 20 em 24 h (o código nem é consultado) | "Muitas tentativas. Tente de novo em {minutos} min." |

## 4. Códigos de `reject_reason` × `status` em `game_sessions` (para relatórios admin)

| `status` | `reject_reason` possíveis |
|---|---|
| `started` | null |
| `completed`, `failed` | null |
| `rejected` | `TOO_FAST`, `INVALID_COUNTS`, `INVALID_WORD_RESULTS`, `SESSION_EXPIRED` |
| `expired` | `SUPERSEDED` (nova partida aberta) ou `SESSION_EXPIRED` (limpeza diária) |

## 5. Retornos booleanos/vazios relevantes
| RPC | Retorno | Significado |
|---|---|---|
| `consume_ai_quota()` | `true` / `false` | `false` = cota diária do tutor (`settings.ai_daily_limit`, padrão 20) esgotada — "Você usou todas as perguntas ao tutor hoje." |
| `select` direto em `chat_rooms`/`messages` | 0 linhas para banido | banido não acessa nenhuma sala (RLS; as RPCs respondem `ACCOUNT_BANNED`) |
| `delete_my_account()` | `void` | também sem erro quando a conta já foi excluída (idempotente); funciona para conta banida (LGPD) |
| `claim_streak_reminder_targets()` (service role) | 0 linhas na 2ª chamada do dia | alvos já reivindicados hoje |
| `record_push_results(…)` (service role) | `{"ok": n, "failed": n, "purged": n, "gone": n}` | linhas atualizadas com sucesso / com falha incrementada / apagadas por chegar a 5 falhas / apagadas por 404-410. Ids inexistentes e nulos são ignorados (não é erro); listas vazias ou nulas → tudo 0 |
| `get_public_profile(p_profile_id)` | 0 linhas | perfil inexistente **ou** banido (resposta igual) → página 404. Nunca indica que o perfil bloqueou o chamador |
| `search_public_profiles(…)` | 0 linhas | ninguém casou (o chamador, banidos e bloqueios nos dois sentidos nunca aparecem) |
| `insert` em `messages` com `client_id` repetido | 0 linhas, sem erro | reenvio já gravado (no-op do trigger, §2.5) — `maybeSingle()` devolve `data = null`; buscar por `client_id` |
| `mark_room_read(p_room_id)` | `timestamptz` | o marco gravado: `greatest(marco atual, now())` — nunca volta |
| `get_my_chat_rooms()` | `unread_count = 100` | 100 **ou mais** não lidas (teto) — mostrar `99+` |

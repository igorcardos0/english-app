STATUS: APROVADO_COM_RESSALVAS
Tarefa: O3-FE-04 | Lead: lead-frontend | Tipo: CORRECAO (itens 6–7 delegados por serem funcionalidade nova)

Ressalvas:
1. `pnpm test` sai com 1 por causa de 14 testes em 2 arquivos novos do lead-qa (`src/lib/chat/queries.test.ts` com 6 e
   `src/lib/admin/queries/people.test.ts` com 8). Eles cobrem o comportamento que a tarefa mandou remover: `limit 1` por sala,
   varredura de 2.000 pessoas e busca pelo nome no detalhe. Não editei esses arquivos (§6).
2. Não consegui subir o build novo na porta 3100. O `next start --port 3100` que estava lá (PID 6224, quebrado desde ~11:38,
   sem BUILD_ID) não é meu, e o sistema de permissões bloqueou o `Stop-Process`. Rodei o E2E com um `next start` meu na 3200,
   sobre o mesmo build, e depois desliguei esse servidor. Avisei o qa-e2e-visual-a11y (§7).

## 1. Delegações
| Sub | Frente | Resultado |
|---|---|---|
| `frontend-ui` (O3-FE-04.1) | Itens 6, 7 e 8: Admin › Pessoas no servidor, motivo opcional nas 6 RPCs e remoção do placeholder | Aprovado com 2 correções do lead (§4). Briefing: `docs/techlead/tarefas/O3-FE-04.1-frontend-ui.md`. Relatório: `docs/techlead/relatorios/O3-FE-04.1-frontend-ui.md` |

Itens 1–5 (cron, chat, não lidas, busca de DM, perfil) foram feitos pelo lead: são interdependentes (`chat-room`, `use-chat-unread`,
`queries`, `actions`), e um briefing custaria mais que a implementação. Só um sub foi acionado. `performance-seo` e `cro-analytics`
não tinham trabalho.

## 2. O que mudou (por entregável)
1. **ALTA — cron de push** (`src/app/api/cron/streak-reminder/route.ts`, `src/lib/push/reminder.ts`):
   - `ReminderDeps` agora tem um único `recordResults({ok, failed, gone})`, chamado **uma vez** no fim. A rota faz
     `admin.rpc('record_push_results', { p_ok, p_failed, p_gone })`.
   - 404/410 → `p_gone`. Outra falha, e endpoint fora da allow-list → `p_failed`.
   - O log tem só `{ok, failed, purged, gone}`. `bookkeepingFailed: 1` aparece só com erro ou exceção da RPC.
   - `chunkPushResults` divide em lotes de ≤ 10.000 ids. Hoje nunca divide: o teto é de 5.000 alvos.
   - Nenhum `from()` em tabela.
2. **Envio com `client_id`** (`src/lib/chat/send.ts`, novo):
   - `deliverMessage` faz `insert({room_id, body, client_id}).select().maybeSingle()`.
   - `data=null` sem erro (no-op do trigger) ou `23505` → busca por `client_id` + `sender_id` e confirma a bolha.
   - `newClientId()` gera uuid v4, com fallback por `getRandomValues`. O fallback antigo (`Date.now()-…`) não era uuid e
     quebraria a coluna fora de contexto seguro.
   - O eco do Realtime traz `client_id` (`echoOf`) e `mergeMessages` casa por ele. Assim, uma bolha "Não enviada" que na
     verdade foi gravada é trocada sozinha.
3. **Não lidas do servidor**:
   - `get_my_chat_rooms` alimenta `unreadCount` (teto 100 → "99+"), `lastMessagePreview` e `lastMessageSenderId`
     (`queries.ts`).
   - A lista não faz mais o `limit 1` por sala. Os nomes dos autores das salas coletivas vêm de um único `get_public_profiles`.
   - `getChatUnreadAction()` é 1 RPC, sem parâmetros.
   - Estado da aba em memória (`use-chat-unread.ts`): recontagem a cada ≥ 30 s e ao voltar à aba. A lista e o Início semeiam o
     estado com o RSC (`useSeedChatUnread`, sem CLS). A sala aberta conta 0.
   - `use-mark-room-read.ts` chama `mark_room_read` ao abrir, ao chegar mensagem com a lista no fim, ao rolar até o fim e no
     botão "N novas". No máximo 1 chamada em voo; com a aba escondida, espera ela voltar.
   - O separador "Novas mensagens" vem do `unread_count` (`initialUnreadMarker`, mesmo critério da RPC).
   - O localStorage de não lidas foi removido. As chaves antigas `bt-chat-*` são apagadas na 1ª carga.
   - Badge e frase usam "99+" (`unread.ts`).
4. **Nova mensagem privada** (`src/components/chat/new-dm-dialog.tsx`, novo):
   - `searchPeopleAction` (Zod 2..40, junta espaços) → `search_public_profiles` (até 20). Espera de 300 ms; "Digite pelo menos
     2 letras."; "Ninguém com esse nome."; erro com "Tentar de novo"; skeleton.
   - Contagem anunciada ("2 pessoas encontradas"). ↓ do campo vai para a lista; ↑/↓ andam; Enter ou toque abre a DM
     (`startDirectMessageAction`).
   - Bloqueados não aparecem (L7). Por isso o rótulo "Bloqueado" do UX não existe na busca.
5. **`/u/[perfilId]`** (`getPublicProfilePage`): `get_public_profile` + `.maybeSingle()`; 0 linhas → `notFound()` com 404 real.
   - Mostra "Nível n", o emblema e o nome da turma (ou "Sem turma"), as conquistas desbloqueadas em grade compacta ou
     "{nome} ainda não tem conquistas.", e `blocked_by_me` → "Desbloquear para conversar".
   - Erro de leitura → ErrorState com "Tentar de novo".
6. **Admin › Pessoas** (sub):
   - Uma chamada `admin_list_users` por página, com `p_role`, `p_status`, `p_class_id` **ou** `p_no_class`, `p_order` e
     `p_limit`/`p_offset`, e total de `total_count`. Página além do fim: no máximo +2 chamadas.
   - Select "Ordenar por" (`?ordem=nome|cadastro`; o padrão é Último acesso) e `aria-sort` coerente.
   - `findPersonRow` faz 1 chamada pelo UUID.
   - Saíram a varredura e o aviso de 2.000.
7. **Motivo opcional** (sub):
   - `optionalReasonSchema`: vazio = sem motivo; com texto, 5..300.
   - `ReasonConfirmDialog reasonOptional` ("Motivo (opcional)") em Mover/Remover (pessoa, lote, turma), Mudar papel, Excluir
     conta, Gerar novo código, Publicar/Despublicar e nos diálogos de Temporada e Ligar tutor.
   - As 6 actions só mandam `p_reason` quando há texto.
8. `admin-section-placeholder.tsx` foi apagado: não tinha uso.

## 3. Decisões do lead (execução autônoma)
| # | Decisão | Motivo |
|---|---|---|
| D1 | Busca de pessoas por Server Action, não pelo cliente Supabase do navegador | A lista `/chat` não carrega supabase-js nem Realtime (regra de bundle das O3) |
| D2 | Estado de não lidas em memória com semeio pelo RSC, não em cache de localStorage | Não lidas deixam de existir no aparelho. Entre abas vale a recontagem de ≥ 30 s e a do `visibilitychange` |
| D3 | `getRoomPreviews` virou casca `@deprecated` vazia | O `next build` checa os tipos de todo `*.ts`. Removida de vez, `src/lib/chat/queries.test.ts` (lead-qa) quebraria o build do time. Nada do app chama |
| D4 | `PeopleFilters.order` opcional (padrão Último acesso) | O mesmo motivo: o fixture de `src/lib/admin/queries/people.test.ts` não tem `order` |
| D5 | Sem `loading.tsx` em `/u/[perfilId]` | Testei: com ele, o streaming transforma `notFound()` em 200 (soft 404) |
| D6 | O E2E de `social.spec.ts` foi rodado nas specs que o substituíram | O lead-qa consolidou `social.spec.ts` em `chat`, `admin`, `routes` e `push.spec.ts` (arquivo apagado no working tree), e `tests/**` está em edição por ele |
| D7 | Cada bolha confirmada conta 1 para o fast-talker, também no reenvio | No reenvio, a 1ª tentativa gravou mas a resposta se perdeu. A bolha confirma uma vez só |

## 4. Revisão e correções feitas pelo lead
- Revisão da .1: diff inteiro de `src/lib/admin/**`, `src/components/admin/**` e `src/app/admin/**`. Contrato das RPCs
  conferido com o `modelo.md` §16 e com o corpo de `admin_list_users`. "Desfazer", "Tirar suspensão", "Reativar" e "Restaurar"
  ficaram sem motivo, como pedido.
- Correção 1 (D4): `order` opcional em `people-query.ts`, `queries/people.ts` e `pessoas/page.tsx`.
- Correção 2: comentário de `schemas.ts` acima da largura de linha, reescrito.
- Correção 3 (minha): as edições por script no Windows gravaram CRLF em 21 arquivos de `src/`. Normalizei para LF. O
  `docs/frontend/rotas.md` já estava com CRLF no working tree (no HEAD é LF) e também voltou para LF.

## 5. Evidências (rodadas pelo lead)
| Comando | Resultado |
|---|---|
| `pnpm format:check` (repo inteiro) | exit 0 |
| `pnpm lint` (repo inteiro) | exit 0 |
| `pnpm typecheck` (repo inteiro) | exit 0 |
| `pnpm build` (2×, a 2ª depois de tirar o `loading.tsx`) | exit 0, com typecheck |
| `pnpm test` | 136 arquivos: 134 passam, 2 falham. 1.335 testes passam, 14 falham, 3 são `expected fail`. As 14 falhas são só dos 2 arquivos do lead-qa (§6) |
| Testes novos ou reescritos | `route.test.ts` (11: **uma** chamada a `record_push_results`, nenhum `from()`, `bookkeepingFailed` só com erro da RPC ou rede), `reminder.test.ts` (3), `send.test.ts` (6: **reenvio idempotente**, corrida 23505, recusa sem busca), `messages.test.ts` (+4: `echoOf`, `newClientId`), `unread.test.ts` e `unread-action.test.ts` reescritos, `use-chat-unread.test.ts` (5), `new-dm-dialog.test.tsx` (6), `home-chat-activity.test.tsx` (2); .1: `optional-reason-actions.test.ts`, `people-server.test.ts` e 4 atualizados |
| `pnpm db:reset` | 13 migrations + seeds |
| `record_push_results` com a secret key (PostgREST) | `{"ok":0,"gone":0,"failed":0,"purged":0}`, sem 42501 |
| E2E `chat`, `admin`, `routes` e `push.spec.ts` (sucessoras de `social.spec.ts`), Pixel 7 + iPhone 14, `next start` na 3200 | 10 passam e 4 são `skip` próprios das specs no WebKit. As 2 falhas (1 por projeto) são o `test.fail` do lead-qa para o achado QA-E2E-02 (§7) e saem como esperado |
| Spec de verificação do lead (scratchpad, fixtures do lead-qa), 3× seguidas | 2/2 nas 3 execuções |

O que a spec de verificação do lead cobre:
- A frase do Início sai do SSR ("3 novas na sala geral.") e o header mostra "Chat, 3 mensagens não lidas".
- Nenhuma chave `bt-chat-*` no localStorage.
- Busca de DM: foco inicial, regra das 2 letras, contagem anunciada e caso sem resultado; abre a DM.
- Separador "Novas mensagens"; `mark_room_read` → `unread_count = 0` no banco.
- **Reenvio idempotente real**: o 1º INSERT chega ao banco (201) e a resposta é descartada; a bolha fica "Não enviada"; o
  reenvio com o mesmo `client_id` confirma; o banco tem **1** linha, o mesmo id antes e depois.
- Mensagem ao vivo com a sala aberta → novo `mark_room_read`.
- `/u/[id]`: nível, turma, conquistas vazias e axe sem serious/critical; id inexistente → **404**.
- 1440 px: o badge do trilho some ao abrir a sala; Admin › Pessoas com `ordem=nome` → `aria-sort="ascending"` e axe limpo;
  diálogo com "Motivo (opcional)".

**Bundle** (gzip nível 9 dos `<script src>` do HTML inicial, mesmo método do `rotas.md`):
| Rota | Agora | Antes |
|---|---|---|
| `/inicio` | 167,6 KB (14 scripts) | 167,8 KB — **não piorou** |
| `/chat` | 171,5 KB | 168,0 KB (+3,5 KB: busca de DM e estado) |
| `/chat/geral` | 253,8 KB | 252,2 KB |
| `/u/[id]` | 171,1 KB | — |
| `/perfil` | 163,8 KB | — |

Screenshots (Pixel 7 e 1440 px) ficam no scratchpad desta sessão, pasta `shots/`: `mobile-chromium-{inicio,nova-dm,perfil}.png` e
`desktop-{chat-lista,chat-sala,admin-pessoas,admin-motivo}.png`.

## 6. Testes do lead-qa que quebram por mudança de contrato (não editados)
- `src/lib/chat/queries.test.ts`:
  - `getMyChatRooms` "maps rooms": a linha agora tem 3 campos novos.
  - `getRoomPreviews` (2 testes): a função virou casca (D3).
  - `getChatListData` (3 testes): a prévia vem da RPC, não de `messages` com `limit 1`.
  - Trocar por asserções sobre `last_message_preview`, `last_message_sender_id` e `unread_count` e apagar o bloco de
    `getRoomPreviews` (e a casca junto).
- `src/lib/admin/queries/people.test.ts` (8 testes): varredura de 100 em 100, teto de 2.000 e `findPersonRow` pelo nome.
  Base para a reescrita: `src/lib/admin/queries/people-server.test.ts`, da .1.
- `src/lib/chat/actions.test.ts` (lead-qa): continua verde.

## 7. Pendências e riscos
- **Infra local (qa)**: o PID 6224 (`next start --port 3100`, quebrado) precisa ser reiniciado por quem o subiu ou pelo usuário.
  O `.next` atual está pronto (SITE_URL 3100). Avisei o qa-e2e-visual-a11y.
- **QA-E2E-02** (lead-qa, `chat.spec.ts`): o ConfirmDialog de "Bloquear {nome}?" usa `role="dialog"`, e o `chat.md` pede
  `alertdialog`. Fora do escopo desta tarefa. Proposta: variante `alertdialog` no `ConfirmDialog` para ações destrutivas, numa
  próxima correção do frontend.
- Escala: a busca de pessoas é Seq Scan até ~50 mil perfis, e `admin_list_users` é linear até ~20 mil (`modelo.md` §14).
- Não lidas entre abas: uma 2ª aba só vê a leitura feita na 1ª depois da recontagem (≤ 30 s ou ao voltar o foco). Aceitável.
- Contrato da busca: pessoas que eu bloqueei não aparecem (L7). O UX mostrava "Bloqueado"; vale a decisão do lead-dados.
- Lição de teste: texto de mensagem com 13 dígitos (timestamp) cai no filtro de contato (`CHAT_CONTACT_BLOCKED`).
- Nenhum commit, push ou deploy.

## 8. Arquivos
- Novos: `src/lib/chat/send.ts`, `src/components/chat/{new-dm-dialog.tsx,use-mark-room-read.ts}`, os testes do §5,
  `docs/techlead/tarefas/O3-FE-04.1-frontend-ui.md`.
- Alterados (lead): `src/app/api/cron/streak-reminder/route{,.test}.ts`, `src/lib/push/reminder.ts`,
  `src/lib/chat/{actions,messages,queries,schema,types,unread}.ts`,
  `src/components/chat/{chat-room,chat-room-list,chat-room-screen,home-chat-activity,home-chat-card,use-chat-unread}.tsx/ts`,
  `src/app/(app)/(main)/u/[perfilId]/page.tsx`, `docs/frontend/{push,rotas}.md`.
- Alterados (.1): ver o relatório da .1. Apagado: `src/components/admin/admin-section-placeholder.tsx`.

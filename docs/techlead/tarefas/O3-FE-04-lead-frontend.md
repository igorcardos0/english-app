# Tarefa O3-FE-04 — Consumir as novas RPCs do banco (O3-DA-03)
Para: lead-frontend | De: techlead | Onda: 3 | Tipo: CORRECAO

## Contexto
O lead-dados fechou as lacunas que você levantou na O3-FE-03. Migration `supabase/migrations/20261101130000_onda3_db_gaps.sql`; tipos já regenerados em `supabase/types/database.ts`.
Assinaturas exatas e lista de trocas em `docs/techlead/relatorios/O3-DA-03-lead-dados.md` (§ "Novas assinaturas" e §7); modelo em `docs/dados/modelo.md` 1.5, erros em `erros.md` 1.4.
Em paralelo o lead-qa edita `tests/**` e cria arquivos `*.test.ts(x)` novos em `src/**`. Não edite os arquivos de teste que ele criou. Se um teste dele quebrar por mudança sua, registre no relatório.

## Entregáveis
1. **ALTA:** a rota do cron de push usa `rpc('record_push_results')` no lugar das 3 escritas diretas. O `bookkeepingFailed` só aparece se a RPC falhar.
2. O envio do chat passa `client_id` (gerado no cliente, mantido no reenvio) e usa `.maybeSingle()`.
3. A lista do chat usa `unread_count` (100 = "99+") e `last_message_preview` da RPC, e chama `mark_room_read` ao abrir a sala e ao receber mensagem com a sala aberta. Remova o localStorage de não lidas e as consultas `limit 1` por sala. O badge da nav e o `getChatUnreadAction` passam a usar o servidor.
4. "Nova mensagem privada": busca via `search_public_profiles`, com debounce e no mínimo 2 caracteres.
5. `/u/[id]` com `get_public_profile`: nível, turma com emblema e conquistas; 0 linhas → `notFound()`.
6. Admin › Pessoas: filtros (papel, status, turma, sem turma), busca, ordenação e paginação no servidor, com `total_count`.
7. Ações admin que antes não tinham motivo passam a pedir motivo opcional pelo `ReasonConfirmDialog` e enviam `p_reason`.
8. Apague `admin-section-placeholder.tsx` se continuar sem uso.

## Critérios de aceite
- [ ] `pnpm verify` exit 0 só para o que é seu. Se a falha vier de arquivos em edição pelo lead-qa (`tests/**`), registre e siga.
- [ ] Teste unitário do cron provando a chamada única a `record_push_results`; teste do reenvio idempotente; E2E `social.spec.ts` verde depois de `pnpm db:reset`.
- [ ] Bundle de `/inicio` não piora (≈168 KB gzip).
- [ ] Nenhum commit.

## Escopo de arquivos
Pode: `src/**` (exceto `tokens.css` e os testes novos do lead-qa), `tests/e2e/social.spec.ts`, `docs/frontend/**`. Não pode: `supabase/**`, `content/**`, `.github/**`.

## Entrega
Relatório em `docs/techlead/relatorios/O3-FE-04-lead-frontend.md`; resumo ≤ 30 linhas.

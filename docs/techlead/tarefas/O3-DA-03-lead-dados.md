# Tarefa O3-DA-03 — Pendências de banco da Onda 3
Para: lead-dados | De: techlead | Onda: 3 | Tipo: CORRECAO

## Contexto
A Onda 3 (social, admin, push e tutor) foi entregue e commitada (`6402099`). O lead-frontend levantou lacunas no banco:
veja `docs/techlead/relatorios/O3-FE-03-lead-frontend.md` §7 (itens 1, 3 e 4), `docs/frontend/push.md` §5 e o contrato
`docs/techlead/tarefas/O3-FE-03-contrato-social.md` §8. Modo enxuto (D-A1). Em paralelo o lead-qa trabalha em `tests/**`, sem tocar `supabase/**`.

## Entregáveis
1. **ALTA, push:** RPC `record_push_results(p_ok uuid[], p_failed uuid[], p_gone uuid[])` com `SECURITY DEFINER`, `search_path` fixo e EXECUTE só para `service_role`.
   - `p_ok` atualiza `last_success_at` e zera `failure_count`.
   - `p_failed` soma +1 em `failure_count` e expurga a inscrição com ≥ 5 falhas.
   - `p_gone` apaga a inscrição.

   Também investigue por que `service_role` local não tem DML em `public` (modelo.md §7 diz que tem): corrija o modelo ou o doc, sem abrir permissões além do necessário.
2. **MÉDIA, auditoria:** aceitar `p_reason text` (opcional, até 500 caracteres) e gravá-lo no `audit_log` em `admin_move_users`, `admin_set_role`, `admin_regenerate_invite_code`, `admin_set_published`, `admin_delete_user` e `admin_update_settings`. As chamadas atuais não podem quebrar: use default `null`.
3. **MÉDIA, RPCs sociais:**
   - `search_public_profiles(p_query, p_limit)`: só dados públicos; exclui banidos e quem bloqueou ou foi bloqueado.
   - `get_my_chat_rooms`: incluir `unread_count` e `last_message_preview`, com o marcador de leitura no servidor (`chat_members.last_read_at` ou equivalente) e uma RPC `mark_room_read(p_room_id)`.
   - `get_public_profile(p_profile_id)`: nível, turma (nome e emblema) e conquistas desbloqueadas.
   - `messages.client_id uuid`: único por autor, para tornar o reenvio idempotente.
   - `admin_list_users`: filtros (papel, status, turma), busca por e-mail, nome ou id, paginação com contagem total.
4. **Teste frágil:** `supabase/tests/04_rls_chat.test.sql` #42 (SR-DA-38) conta todos os bloqueios e falha quando há dados de E2E no banco local (have 31, want 1). Filtre pelos ids do próprio teste. Revise os outros testes com o mesmo padrão.
5. Atualizar `docs/dados/{modelo,erros}.md` e os tipos em `supabase/types/database.ts` (`pnpm db:types`), e escrever pgTAP para todos os itens acima, incluindo RLS e GRANT negativos para `anon` e `authenticated`.

## Fora de escopo
`get_ranking` com mais de 100 linhas, emblema em `get_home_summary`, "respostas aceitas" em `words`. Registre como backlog.

## Critérios de aceite
- [ ] `pnpm db:reset` e `pnpm db:test` passam. Rodar `db:test` **duas vezes seguidas sem reset** também passa.
- [ ] `pnpm verify` exit 0, com os tipos regenerados sem quebrar o `src/`.
- [ ] Nenhum commit.

## Escopo de arquivos
Pode: `supabase/**`, `docs/dados/**`. Não pode: `src/**` (diga no relatório o que o frontend deve trocar), `tests/**`, `content/**`, `.github/**`.

## Entrega
Relatório em `docs/techlead/relatorios/O3-DA-03-lead-dados.md`; resumo ≤ 40 linhas, com a lista exata das novas assinaturas para o frontend.

-- =====================================================================================
-- BitEnglish · 20261029121000_grants.sql
-- Privilégios finais e explícitos (mínimo privilégio). RLS decide as linhas; estes GRANTs
-- decidem quais operações/colunas cada papel pode tentar.
--   anon          → nada em public (nem tabelas, nem funções).
--   authenticated → SELECT/escritas que as policies precisam + EXECUTE só nas RPCs públicas.
--   service_role  → tabelas (padrão da plataforma, ignora RLS) + EXECUTE só nas 3 funções de serviço.
-- Funções internas (triggers, helpers puros, award/purge, write_audit…) não são executáveis
-- por anon/authenticated; rodam dentro de funções SECURITY DEFINER (dono: postgres).
--
-- Rollback: reexecutar os GRANTs padrão da plataforma (não recomendado).
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- 1) Zera tudo de anon/authenticated em public
-- -------------------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated, service_role;

-- Objetos futuros criados por postgres em public nascem fechados (exigem GRANT explícito).
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated, service_role;
-- O EXECUTE para PUBLIC é padrão embutido do Postgres e só sai pela regra GLOBAL (sem "in schema"): a regra por
-- schema só soma privilégios. Sem esta linha, toda função nova de uma migration futura nasceria executável por
-- anon via PUBLIC até alguém revogar (achado do gate 000_security_gate na O0-DA-02, SR-DA-04).
alter default privileges for role postgres revoke execute on functions from public;

-- -------------------------------------------------------------------------------------
-- 2) Tabelas → authenticated
-- -------------------------------------------------------------------------------------
-- Perfis e turmas
grant select on public.profiles to authenticated;
-- timezone e termos não são editáveis pelo aluno (SR-DA-11/59)
grant update (display_name, avatar_key, daily_goal_minutes, onboarded_at) on public.profiles to authenticated;
-- invite_code fora do SELECT (SR-DA-41): só admin lê, via admin_list_classes()/RPCs de turma.
-- Consequência: o cliente deve listar colunas (select=id,name,...); select=* falha com 42501.
grant select (id, name, emblem_symbol, emblem_color, created_by, created_at, updated_at) on public.classes to authenticated;
grant select on public.class_members to authenticated;
-- class_join_attempts: nenhum privilégio (interna)

-- Conteúdo (escrita só passa na RLS para admin; auditada por trigger)
grant select, insert, update, delete on
  public.levels, public.stages, public.words, public.stage_words, public.sentences,
  public.game_types, public.achievements
to authenticated;

-- Jogo e progresso (escrita só via RPC)
grant select on
  public.game_sessions, public.daily_stats, public.word_progress, public.streaks,
  public.user_stats, public.stage_progress, public.user_achievements
to authenticated;

-- Chat
grant select on public.chat_rooms, public.chat_members to authenticated;
grant select on public.messages to authenticated;
grant insert (room_id, body) on public.messages to authenticated;
grant select, delete on public.blocks to authenticated;
grant insert (blocker_id, blocked_id) on public.blocks to authenticated;
grant select, insert, delete on public.profanity_terms to authenticated;
grant select on public.moderated_messages to authenticated;   -- RLS: só admin

-- Operação/moderação
grant select on public.settings, public.bans, public.reports, public.content_reports, public.audit_log to authenticated;
grant select, delete on public.push_subscriptions to authenticated;
grant select on public.ai_usage to authenticated;             -- RLS: própria linha (admin: todas)
-- streak_reminders: nenhum privilégio (interna)

-- -------------------------------------------------------------------------------------
-- 3) Funções → authenticated (RPCs do aluno, do admin e helpers usados em policies)
-- -------------------------------------------------------------------------------------
-- helpers chamados pelas policies (avaliadas com o papel do usuário)
grant execute on function public.is_admin() to authenticated;
grant execute on function public.can_access_room(uuid) to authenticated;
grant execute on function public.my_class_id() to authenticated;

-- aluno
grant execute on function public.start_game_session(uuid, text, public.session_mode) to authenticated;
grant execute on function public.complete_game_session(uuid, integer, integer, integer, jsonb) to authenticated;
grant execute on function public.due_reviews(integer) to authenticated;
grant execute on function public.get_stage_content(uuid) to authenticated;
grant execute on function public.get_study_path() to authenticated;
grant execute on function public.get_ranking(text, text, text, integer, boolean) to authenticated;
grant execute on function public.get_home_summary() to authenticated;
grant execute on function public.join_class_by_code(text) to authenticated;
grant execute on function public.leave_class() to authenticated;
grant execute on function public.get_or_create_direct_room(uuid) to authenticated;
grant execute on function public.get_my_chat_rooms() to authenticated;
grant execute on function public.get_public_profiles(uuid[]) to authenticated;
grant execute on function public.report_message(uuid, public.report_reason, text) to authenticated;
grant execute on function public.report_user(uuid, public.report_reason, text) to authenticated;
grant execute on function public.report_content(uuid, uuid, uuid, text, public.content_report_reason, text) to authenticated;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.consume_ai_quota() to authenticated;

-- admin (cada uma valida is_admin() → FORBIDDEN)
grant execute on function public.admin_set_role(uuid, public.app_role) to authenticated;
grant execute on function public.admin_move_users(uuid[], uuid) to authenticated;
grant execute on function public.admin_suspend_user(uuid, timestamptz, text) to authenticated;
grant execute on function public.admin_lift_suspension(uuid) to authenticated;
grant execute on function public.admin_ban_user(uuid, text) to authenticated;
grant execute on function public.admin_unban_user(uuid) to authenticated;
grant execute on function public.admin_list_users(text, integer, integer) to authenticated;
grant execute on function public.admin_delete_user(uuid) to authenticated;
grant execute on function public.admin_delete_message(uuid, text) to authenticated;
grant execute on function public.admin_restore_message(uuid) to authenticated;
grant execute on function public.admin_resolve_report(uuid, public.report_status, text) to authenticated;
grant execute on function public.admin_resolve_content_report(uuid, public.report_status, text) to authenticated;
grant execute on function public.admin_create_class(text, text, text) to authenticated;
grant execute on function public.admin_update_class(uuid, text, text, text) to authenticated;
grant execute on function public.admin_regenerate_invite_code(uuid) to authenticated;
grant execute on function public.admin_set_published(text, uuid, boolean) to authenticated;
grant execute on function public.admin_update_settings(jsonb) to authenticated;
grant execute on function public.admin_list_classes() to authenticated;
grant execute on function public.admin_list_xp_anomalies(integer) to authenticated;

-- audit_log: append-only também para a service_role (SR-DA-15). Só funções SECURITY DEFINER inserem.
revoke insert, update, delete, truncate on public.audit_log from service_role;
revoke all on sequence public.audit_log_id_seq from service_role;

-- -------------------------------------------------------------------------------------
-- 4) Funções → service_role (rotas de servidor/cron da Vercel)
-- -------------------------------------------------------------------------------------
grant execute on function public.claim_streak_reminder_targets() to service_role;
grant execute on function public.purge_expired_data() to service_role;
grant execute on function public.award_weekly_class_champions() to service_role;

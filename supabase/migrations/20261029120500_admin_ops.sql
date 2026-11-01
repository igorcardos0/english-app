-- =====================================================================================
-- BitEnglish · 20261029120500_admin_ops.sql
-- Operação e moderação: settings (linha única), bans, reports, content_reports, audit_log,
-- push_subscriptions. Também app_period_bounds() (depende de settings).
--
-- Rollback: drop table ai_usage, streak_reminders, push_subscriptions, audit_log,
-- content_reports, reports, bans, settings cascade; drop table private.deleted_accounts; drop schema private;
-- drop function app_period_bounds(text), audit_log_immutable().
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- settings (linha única tipada)
-- -------------------------------------------------------------------------------------
create table public.settings (
  id                         smallint primary key default 1,
  season_name                text not null,
  season_start               date not null,
  season_end                 date not null,
  default_daily_goal_minutes smallint not null default 10,
  chat_max_per_minute        smallint not null default 20,
  chat_max_per_day           smallint not null default 300,
  chat_max_length            smallint not null default 500,
  ai_tutor_enabled           boolean not null default false,
  ai_daily_limit             smallint not null default 20,
  xp_game_base               smallint not null default 10,
  xp_per_correct             smallint not null default 1,
  xp_game_cap                smallint not null default 20,
  xp_perfect_bonus           smallint not null default 5,
  xp_daily_cap               smallint not null default 600,
  updated_at                 timestamptz not null default now(),
  updated_by                 uuid references public.profiles (id) on delete set null,
  constraint settings_singleton check (id = 1),
  constraint settings_season_name_len check (char_length(btrim(season_name)) between 1 and 40),
  constraint settings_season_range check (season_end > season_start),
  constraint settings_default_goal_check check (default_daily_goal_minutes in (5, 10, 15)),
  constraint settings_chat_per_minute_range check (chat_max_per_minute between 1 and 60),
  constraint settings_chat_per_day_range check (chat_max_per_day between 10 and 2000),
  constraint settings_chat_max_length_range check (chat_max_length between 50 and 500),
  constraint settings_xp_base_range check (xp_game_base between 0 and 100),
  constraint settings_xp_per_correct_range check (xp_per_correct between 0 and 10),
  constraint settings_xp_cap_range check (xp_game_cap between 1 and 150),
  constraint settings_xp_bonus_range check (xp_perfect_bonus between 0 and 50),
  constraint settings_xp_daily_cap_range check (xp_daily_cap between 100 and 2000),
  constraint settings_ai_daily_limit_range check (ai_daily_limit between 1 and 200)
);
comment on table public.settings is
  'Configuração global (linha única id=1): temporada, meta padrão, limites do chat, tutor de IA, constantes de XP. Todas as colunas são públicas por desenho (nenhum segredo) — todo autenticado lê.';

create index settings_updated_by_idx on public.settings (updated_by) where updated_by is not null;

create trigger settings_set_updated_at before update on public.settings for each row execute function public.set_updated_at();

insert into public.settings (id, season_name, season_start, season_end)
values (1, 'Temporada 1', date '2026-10-01', date '2026-12-31');

alter table public.settings enable row level security;

create policy settings_select_authenticated on public.settings
  for select to authenticated using (true);

-- Fronteiras do período do ranking (inclusive), no calendário de Brasília.
create or replace function public.app_period_bounds(p_period text)
returns table (start_day date, end_day date)
language sql
stable
set search_path = ''
as $$
  select
    case p_period
      when 'week'   then date_trunc('week', public.app_today()::timestamp)::date
      when 'month'  then date_trunc('month', public.app_today()::timestamp)::date
      when 'season' then (select s.season_start from public.settings s where s.id = 1)
    end,
    case p_period
      when 'week'   then (date_trunc('week', public.app_today()::timestamp) + interval '6 days')::date
      when 'month'  then (date_trunc('month', public.app_today()::timestamp) + interval '1 month - 1 day')::date
      when 'season' then (select s.season_end from public.settings s where s.id = 1)
    end
  where p_period in ('week', 'month', 'season');
$$;
comment on function public.app_period_bounds(text) is
  'week = segunda..domingo corrente; month = mês corrente; season = settings.season_start..season_end (Brasília). Período inválido → 0 linhas.';

-- -------------------------------------------------------------------------------------
-- bans (histórico de suspensões e banimentos)
-- -------------------------------------------------------------------------------------
create table public.bans (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       public.ban_kind not null,
  reason     text not null,
  starts_at  timestamptz not null default now(),
  expires_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references public.profiles (id) on delete set null,
  constraint bans_reason_len check (char_length(btrim(reason)) between 1 and 500),
  constraint bans_expiry_after_start check (expires_at is null or expires_at > starts_at),
  constraint bans_suspension_has_expiry check (kind <> 'suspension' or expires_at is not null),
  constraint bans_revoked_coherence check ((revoked_at is null) or (revoked_at >= created_at))
);
comment on table public.bans is
  'Suspensão (sem chat até expires_at, espelhada em profiles.suspended_until) e ban (sem chat, sem jogos, fora do ranking; expires_at null = permanente).';

create index bans_user_active_idx on public.bans (user_id) where revoked_at is null;
create index bans_user_created_idx on public.bans (user_id, created_at desc);
create index bans_created_by_idx on public.bans (created_by) where created_by is not null;
create index bans_revoked_by_idx on public.bans (revoked_by) where revoked_by is not null;

alter table public.bans enable row level security;

create policy bans_select_own_or_admin on public.bans
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- -------------------------------------------------------------------------------------
-- reports (denúncias de mensagem/pessoa)
-- -------------------------------------------------------------------------------------
create table public.reports (
  id               uuid primary key default gen_random_uuid(),
  reporter_id      uuid references public.profiles (id) on delete set null,
  message_id       uuid references public.messages (id) on delete set null,
  reported_user_id uuid references public.profiles (id) on delete set null,
  reason           public.report_reason not null,
  details          text,
  message_snapshot text,
  status           public.report_status not null default 'open',
  resolution_note  text,
  resolved_by      uuid references public.profiles (id) on delete set null,
  resolved_at      timestamptz,
  created_at       timestamptz not null default now(),
  constraint reports_details_len check (details is null or char_length(details) <= 500),
  constraint reports_snapshot_len check (message_snapshot is null or char_length(message_snapshot) <= 500),
  constraint reports_note_len check (resolution_note is null or char_length(resolution_note) <= 1000),
  constraint reports_resolution_coherence check ((status = 'open') = (resolved_at is null)),
  constraint reports_message_has_snapshot check (message_id is null or message_snapshot is not null)
);
comment on table public.reports is
  'Denúncias de mensagem/pessoa. message_snapshot guarda o texto (a mensagem pode ser apagada pela retenção) e distingue denúncia de mensagem (not null) de denúncia de pessoa (null).';

create index reports_status_created_idx on public.reports (status, created_at);
create index reports_reporter_created_idx on public.reports (reporter_id, created_at desc);
create index reports_message_id_idx on public.reports (message_id) where message_id is not null;
create index reports_reported_user_idx on public.reports (reported_user_id) where reported_user_id is not null;
create index reports_resolved_by_idx on public.reports (resolved_by) where resolved_by is not null;
-- Uma denúncia por (denunciante, mensagem) e por (denunciante, pessoa) — ALREADY_REPORTED.
-- Denúncia de pessoa = sem snapshot; quando a retenção apaga a mensagem (message_id → null) a
-- denúncia de mensagem mantém o snapshot e não colide com o índice de pessoa.
create unique index reports_unique_message on public.reports (reporter_id, message_id) where message_id is not null;
create unique index reports_unique_person on public.reports (reporter_id, reported_user_id) where message_snapshot is null;

alter table public.reports enable row level security;

create policy reports_select_own_or_admin on public.reports
  for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.is_admin()));

-- -------------------------------------------------------------------------------------
-- content_reports (erro em palavra/frase/etapa/jogo)
-- -------------------------------------------------------------------------------------
create table public.content_reports (
  id              uuid primary key default gen_random_uuid(),
  reporter_id     uuid references public.profiles (id) on delete set null,
  word_id         uuid references public.words (id) on delete set null,
  sentence_id     uuid references public.sentences (id) on delete set null,
  stage_id        uuid references public.stages (id) on delete set null,
  game_type       text references public.game_types (code) on update cascade on delete restrict,
  reason          public.content_report_reason not null,
  details         text,
  status          public.report_status not null default 'open',
  resolution_note text,
  resolved_by     uuid references public.profiles (id) on delete set null,
  resolved_at     timestamptz,
  created_at      timestamptz not null default now(),
  constraint content_reports_has_target check (
    word_id is not null or sentence_id is not null or stage_id is not null or game_type is not null
  ),
  constraint content_reports_details_len check (details is null or char_length(details) <= 500),
  constraint content_reports_note_len check (resolution_note is null or char_length(resolution_note) <= 1000),
  constraint content_reports_resolution_coherence check ((status = 'open') = (resolved_at is null))
);
comment on table public.content_reports is 'Erros de conteúdo reportados pelos alunos (RF-25). Tratados no Admin › Conteúdo.';

create index content_reports_status_created_idx on public.content_reports (status, created_at);
create index content_reports_reporter_created_idx on public.content_reports (reporter_id, created_at desc);
create index content_reports_word_id_idx on public.content_reports (word_id) where word_id is not null;
create index content_reports_sentence_id_idx on public.content_reports (sentence_id) where sentence_id is not null;
create index content_reports_stage_id_idx on public.content_reports (stage_id) where stage_id is not null;
create index content_reports_resolved_by_idx on public.content_reports (resolved_by) where resolved_by is not null;

alter table public.content_reports enable row level security;

create policy content_reports_select_own_or_admin on public.content_reports
  for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.is_admin()));

-- -------------------------------------------------------------------------------------
-- audit_log (append-only; só funções SECURITY DEFINER inserem; só admin lê)
-- -------------------------------------------------------------------------------------
create table public.audit_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid,
  action      text not null,
  target_type text not null,
  target_id   text,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  constraint audit_log_action_format check (action ~ '^[a-z_]+(\.[a-z_]+)?$' and char_length(action) <= 60),
  constraint audit_log_target_type_len check (char_length(target_type) between 1 and 40),
  constraint audit_log_details_object check (jsonb_typeof(details) = 'object')
);
comment on table public.audit_log is
  'Auditoria de ações administrativas e exclusões de conta. actor_id sem FK (guarda só o id). Retenção 24 meses.';

create index audit_log_created_idx on public.audit_log (created_at desc);
create index audit_log_target_idx on public.audit_log (target_type, target_id);
create index audit_log_actor_created_idx on public.audit_log (actor_id, created_at desc);

alter table public.audit_log enable row level security;

create policy audit_log_admin_select on public.audit_log
  for select to authenticated using ((select public.is_admin()));

-- Append-only: UPDATE nunca; DELETE/TRUNCATE só quando quem executa é o dono (postgres), isto é,
-- a retenção purge_expired_data() (SECURITY DEFINER) ou manutenção manual. service_role é recusado.
create or replace function public.audit_log_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op in ('DELETE', 'TRUNCATE') and current_user = 'postgres' then
    return case when tg_level = 'ROW' then old else null end;
  end if;
  raise exception using errcode = 'P0001', message = 'AUDIT_LOG_IMMUTABLE';
end;
$$;
comment on function public.audit_log_immutable() is
  'Trigger: audit_log é append-only (UPDATE proibido; DELETE/TRUNCATE só pelo dono postgres — retenção).';

create trigger audit_log_immutable_row
  before update or delete on public.audit_log
  for each row execute function public.audit_log_immutable();
create trigger audit_log_immutable_truncate
  before truncate on public.audit_log
  for each statement execute function public.audit_log_immutable();

-- -------------------------------------------------------------------------------------
-- private.deleted_accounts: tombstone (só id + data) para reaplicar exclusões de conta após
-- restaurar um backup lógico. Schema `private` não é exposto pela Data API. Retenção 60 dias.
-- -------------------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated, service_role;

create table private.deleted_accounts (
  user_id    uuid primary key,
  deleted_at timestamptz not null default now()
);
comment on table private.deleted_accounts is
  'Tombstone LGPD: contas excluídas (sem e-mail). Reaplicar após restore de backup; retenção 60 dias.';

create index deleted_accounts_deleted_at_idx on private.deleted_accounts (deleted_at);

alter table private.deleted_accounts enable row level security;
revoke all on private.deleted_accounts from public, anon, authenticated, service_role;

-- -------------------------------------------------------------------------------------
-- push_subscriptions (Web Push; opt-in)
-- -------------------------------------------------------------------------------------
create table public.push_subscriptions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  endpoint        text not null,
  p256dh          text not null,
  auth_key        text not null,
  user_agent      text,
  created_at      timestamptz not null default now(),
  last_success_at timestamptz,
  failure_count   smallint not null default 0,
  constraint push_subscriptions_endpoint_key unique (endpoint),
  constraint push_subscriptions_endpoint_format check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  constraint push_subscriptions_p256dh_format check (p256dh ~ '^[A-Za-z0-9_-]+={0,2}$' and char_length(p256dh) between 20 and 200),
  constraint push_subscriptions_auth_format check (auth_key ~ '^[A-Za-z0-9_-]+={0,2}$' and char_length(auth_key) between 8 and 100),
  constraint push_subscriptions_user_agent_len check (user_agent is null or char_length(user_agent) <= 200),
  constraint push_subscriptions_failure_range check (failure_count between 0 and 1000)
);
comment on table public.push_subscriptions is
  'Inscrições Web Push (VAPID). Gravadas por save_push_subscription(); removidas após 5 falhas ou pelo dono.';

create index push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy push_subscriptions_select_own on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy push_subscriptions_delete_own on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));

-- -------------------------------------------------------------------------------------
-- streak_reminders: marcador idempotente do lembrete diário (claim_streak_reminder_targets).
-- Interna: RLS sem policies, nenhum privilégio para a API. Retenção 7 dias.
-- -------------------------------------------------------------------------------------
create table public.streak_reminders (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  day        date not null,
  created_at timestamptz not null default now(),
  constraint streak_reminders_pkey primary key (user_id, day)
);
comment on table public.streak_reminders is
  'Quem já foi reivindicado para o lembrete de sequência no dia (Brasília). Evita envio duplo. Retenção 7 dias.';

create index streak_reminders_day_idx on public.streak_reminders (day);

alter table public.streak_reminders enable row level security;

-- -------------------------------------------------------------------------------------
-- ai_usage: cota diária do tutor de IA (consume_ai_quota). Retenção 30 dias.
-- -------------------------------------------------------------------------------------
create table public.ai_usage (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  day        date not null,
  count      smallint not null default 0,
  updated_at timestamptz not null default now(),
  constraint ai_usage_pkey primary key (user_id, day),
  constraint ai_usage_count_range check (count between 0 and 200)
);
comment on table public.ai_usage is 'Uso diário do tutor de IA por aluno (dia de Brasília). Escrita só por consume_ai_quota().';

create index ai_usage_day_idx on public.ai_usage (day);

alter table public.ai_usage enable row level security;

create policy ai_usage_select_own_or_admin on public.ai_usage
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

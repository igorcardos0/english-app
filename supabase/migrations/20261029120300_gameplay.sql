-- =====================================================================================
-- BitEnglish · 20261029120300_gameplay.sql
-- Sessões de jogo (eventos, retidos 90 dias) e agregados permanentes por aluno:
-- daily_stats, word_progress (Leitner), streaks, user_stats, stage_progress, user_achievements.
-- Escrita só pelas funções SECURITY DEFINER (complete_game_session etc.); aluno só lê o próprio.
--
-- Rollback: drop table user_achievements, stage_progress, user_stats, streaks,
-- word_progress, daily_stats, game_sessions cascade.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- game_sessions
-- -------------------------------------------------------------------------------------
create table public.game_sessions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  stage_id         uuid references public.stages (id) on delete set null,
  mode             public.session_mode not null,
  game_type        text not null references public.game_types (code) on update cascade on delete restrict,
  status           public.session_status not null default 'started',
  started_at       timestamptz not null default now(),
  completed_at     timestamptz,
  items            smallint,
  correct          smallint,
  wrong            smallint,
  xp_awarded       smallint not null default 0,
  perfect          boolean not null default false,
  duration_seconds integer,
  reject_reason    text,
  local_day        date,
  constraint game_sessions_items_range check (items is null or items between 1 and 50),
  constraint game_sessions_correct_range check (correct is null or (correct >= 0 and (items is null or correct <= items))),
  constraint game_sessions_wrong_range check (wrong is null or wrong between 0 and 5),
  constraint game_sessions_xp_range check (xp_awarded between 0 and 200),
  constraint game_sessions_duration_range check (duration_seconds is null or duration_seconds >= 0),
  constraint game_sessions_reject_reason_check check (
    reject_reason is null
    or reject_reason in ('TOO_FAST', 'INVALID_COUNTS', 'INVALID_WORD_RESULTS', 'SESSION_EXPIRED', 'SUPERSEDED')
  ),
  constraint game_sessions_reject_status check (
    (status <> 'rejected' or reject_reason is not null)
    and (reject_reason is null or status in ('rejected', 'expired'))
  ),
  constraint game_sessions_completion_check check ((status = 'started') = (completed_at is null)),
  constraint game_sessions_review_no_stage check (mode <> 'review' or stage_id is null),
  constraint game_sessions_xp_only_completed check (status = 'completed' or (xp_awarded = 0 and not perfect))
);
comment on table public.game_sessions is
  'Uma partida (evento). started_at é sempre o relógio do servidor. Retenção 90 dias (purge_expired_data).';
comment on column public.game_sessions.wrong is 'Erros = vidas perdidas (0..5). wrong=5 ⇒ status failed.';
comment on column public.game_sessions.local_day is 'Dia (Brasília) em que a partida foi encerrada; base do daily_stats.';
comment on column public.game_sessions.reject_reason is
  'TOO_FAST | INVALID_COUNTS | INVALID_WORD_RESULTS | SESSION_EXPIRED (rejected) ou SUPERSEDED (expired por nova partida).';

create index game_sessions_user_started_idx on public.game_sessions (user_id, started_at desc);
create index game_sessions_stage_id_idx on public.game_sessions (stage_id) where stage_id is not null;
create index game_sessions_started_brin on public.game_sessions using brin (started_at);

alter table public.game_sessions enable row level security;

create policy game_sessions_select_own_or_admin on public.game_sessions
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- -------------------------------------------------------------------------------------
-- daily_stats (agregado diário por aluno — base do ranking e da meta)
-- -------------------------------------------------------------------------------------
create table public.daily_stats (
  user_id         uuid not null references public.profiles (id) on delete cascade,
  day             date not null,
  xp              integer not null default 0,
  active_seconds  integer not null default 0,
  games_completed integer not null default 0,
  games_failed    integer not null default 0,
  perfect_games   integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint daily_stats_pkey primary key (user_id, day),
  constraint daily_stats_xp_nonneg check (xp >= 0),
  constraint daily_stats_active_seconds_range check (active_seconds between 0 and 86400),
  constraint daily_stats_counters_nonneg check (games_completed >= 0 and games_failed >= 0 and perfect_games >= 0)
);
comment on table public.daily_stats is 'XP/minutos/jogos por aluno por dia (Brasília). Mantido enquanto a conta existir.';

create index daily_stats_day_user_idx on public.daily_stats (day, user_id) include (xp);

alter table public.daily_stats enable row level security;

create policy daily_stats_select_own_or_admin on public.daily_stats
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- -------------------------------------------------------------------------------------
-- word_progress (Leitner)
-- -------------------------------------------------------------------------------------
create table public.word_progress (
  user_id          uuid not null references public.profiles (id) on delete cascade,
  word_id          uuid not null references public.words (id) on delete cascade,
  box              smallint not null default 1,
  next_review_date date not null,
  times_correct    integer not null default 0,
  times_wrong      integer not null default 0,
  last_seen_at     timestamptz not null default now(),
  learned_at       timestamptz,
  created_at       timestamptz not null default now(),
  constraint word_progress_pkey primary key (user_id, word_id),
  constraint word_progress_box_range check (box between 1 and 5),
  constraint word_progress_counters_nonneg check (times_correct >= 0 and times_wrong >= 0)
);
comment on table public.word_progress is
  'Caixa Leitner por aluno × palavra (intervalos 1,2,4,7,15 dias). last_seen_at faz o papel de updated_at.';
comment on column public.word_progress.learned_at is 'Primeira vez em caixa ≥ 3 ("aprendida").';

create index word_progress_user_next_review_idx on public.word_progress (user_id, next_review_date);
create index word_progress_word_id_idx on public.word_progress (word_id);

alter table public.word_progress enable row level security;

create policy word_progress_select_own_or_admin on public.word_progress
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- -------------------------------------------------------------------------------------
-- streaks
-- -------------------------------------------------------------------------------------
create table public.streaks (
  user_id          uuid primary key references public.profiles (id) on delete cascade,
  current          integer not null default 0,
  longest          integer not null default 0,
  last_active_date date,
  freezes          smallint not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint streaks_current_nonneg check (current >= 0),
  constraint streaks_longest_ge_current check (longest >= current),
  constraint streaks_freezes_range check (freezes between 0 and 2)
);
comment on table public.streaks is 'Sequência de dias com ≥ 1 jogo concluído (Brasília) e protetores (0..2).';

create trigger streaks_set_updated_at before update on public.streaks for each row execute function public.set_updated_at();

alter table public.streaks enable row level security;

create policy streaks_select_own_or_admin on public.streaks
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- -------------------------------------------------------------------------------------
-- user_stats (contadores permanentes — sobrevivem à retenção de sessões/mensagens)
-- -------------------------------------------------------------------------------------
create table public.user_stats (
  user_id          uuid primary key references public.profiles (id) on delete cascade,
  xp_total         integer not null default 0,
  games_completed  integer not null default 0,
  perfect_games    integer not null default 0,
  stages_completed integer not null default 0,
  words_learned    integer not null default 0,
  messages_sent    integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint user_stats_nonneg check (
    xp_total >= 0 and games_completed >= 0 and perfect_games >= 0
    and stages_completed >= 0 and words_learned >= 0 and messages_sent >= 0
  )
);
comment on table public.user_stats is 'Totais por aluno (XP, jogos, etapas, palavras aprendidas, mensagens).';

create trigger user_stats_set_updated_at before update on public.user_stats for each row execute function public.set_updated_at();

alter table public.user_stats enable row level security;

create policy user_stats_select_own_or_admin on public.user_stats
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- -------------------------------------------------------------------------------------
-- stage_progress
-- -------------------------------------------------------------------------------------
create table public.stage_progress (
  user_id              uuid not null references public.profiles (id) on delete cascade,
  stage_id             uuid not null references public.stages (id) on delete cascade,
  game_types_completed text[] not null default '{}',
  completed_at         timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint stage_progress_pkey primary key (user_id, stage_id),
  constraint stage_progress_game_types_len check (cardinality(game_types_completed) <= 12)
);
comment on table public.stage_progress is
  'Tipos de jogo distintos concluídos por etapa (modo stage). Etapa concluída com 3 tipos distintos.';

create index stage_progress_stage_id_idx on public.stage_progress (stage_id);

create trigger stage_progress_set_updated_at before update on public.stage_progress for each row execute function public.set_updated_at();

alter table public.stage_progress enable row level security;

create policy stage_progress_select_own_or_admin on public.stage_progress
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- -------------------------------------------------------------------------------------
-- user_achievements
-- -------------------------------------------------------------------------------------
create table public.user_achievements (
  user_id          uuid not null references public.profiles (id) on delete cascade,
  achievement_code text not null references public.achievements (code) on update cascade on delete restrict,
  unlocked_at      timestamptz not null default now(),
  context          jsonb not null default '{}'::jsonb,
  constraint user_achievements_pkey primary key (user_id, achievement_code),
  constraint user_achievements_context_object check (jsonb_typeof(context) = 'object')
);
comment on table public.user_achievements is 'Conquistas desbloqueadas (uma vez cada). context: ex. semana/turma do class-champion.';

alter table public.user_achievements enable row level security;

create policy user_achievements_select_own_or_admin on public.user_achievements
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

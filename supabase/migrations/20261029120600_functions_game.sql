-- =====================================================================================
-- BitEnglish · 20261029120600_functions_game.sql
-- RPCs de jogo/progresso (autoritativas) e helpers internos de gamificação.
-- Regras e casos de teste: docs/dados/gamificacao.md. Erros: docs/dados/erros.md.
--
-- Rollback: drop function de cada função deste arquivo (nenhuma tabela é alterada).
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Interno: concede conquista uma única vez. Retorna true se foi concedida agora.
-- -------------------------------------------------------------------------------------
create or replace function public.award_achievement(p_user_id uuid, p_code text, p_context jsonb default '{}'::jsonb)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_rows integer;
begin
  insert into public.user_achievements (user_id, achievement_code, context)
  values (p_user_id, p_code, coalesce(p_context, '{}'::jsonb))
  on conflict (user_id, achievement_code) do nothing;
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;
comment on function public.award_achievement(uuid, text, jsonb) is 'Interno: concede a conquista (idempotente). true = concedida agora.';

-- -------------------------------------------------------------------------------------
-- Interno: trilha publicada (nível → etapa) com progresso e desbloqueio de um usuário.
-- Desbloqueio: 1ª etapa do 1º nível publicado, etapa já concluída, ou etapa anterior concluída.
-- -------------------------------------------------------------------------------------
create or replace function public.study_path_rows(p_user_id uuid)
returns table (
  ord                  integer,
  level_id             uuid,
  level_code           text,
  level_position       smallint,
  level_cefr           text,
  level_title          text,
  level_description    text,
  stage_id             uuid,
  stage_key            text,
  stage_position       smallint,
  stage_title          text,
  game_types_completed text[],
  games_completed      integer,
  completed            boolean,
  unlocked             boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with o as (
    select
      row_number() over (order by l.position, s.position)::integer as ord,
      l.id as level_id, l.code as level_code, l.position as level_position, l.cefr as level_cefr,
      l.title as level_title, l.description as level_description,
      s.id as stage_id, s.key as stage_key, s.position as stage_position, s.title as stage_title
    from public.stages s
    join public.levels l on l.id = s.level_id
    where s.published and l.published
  ), p as (
    select
      o.*,
      coalesce(sp.game_types_completed, '{}'::text[]) as game_types_completed,
      coalesce(cardinality(sp.game_types_completed), 0) as games_completed,
      (sp.completed_at is not null) as completed
    from o
    left join public.stage_progress sp on sp.stage_id = o.stage_id and sp.user_id = p_user_id
  )
  select
    p.ord, p.level_id, p.level_code, p.level_position, p.level_cefr, p.level_title, p.level_description,
    p.stage_id, p.stage_key, p.stage_position, p.stage_title,
    p.game_types_completed, p.games_completed, p.completed,
    (p.ord = 1 or p.completed or coalesce(lag(p.completed) over (order by p.ord), false)) as unlocked
  from p
  order by p.ord;
$$;
comment on function public.study_path_rows(uuid) is 'Interno: trilha publicada com progresso/desbloqueio do usuário (ordem nível → etapa).';

-- -------------------------------------------------------------------------------------
-- start_game_session
-- -------------------------------------------------------------------------------------
create or replace function public.start_game_session(
  p_stage_id uuid,
  p_game_type text,
  p_mode public.session_mode default 'stage'
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_gt public.game_types%rowtype;
  v_unlocked boolean;
  v_id uuid;
  v_started timestamptz;
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED
  if p_mode is null then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  -- antiautomação: no máximo 30 partidas iniciadas por hora
  if (select count(*) from public.game_sessions gs
       where gs.user_id = v_uid and gs.started_at > now() - interval '1 hour') >= 30 then
    raise exception using errcode = 'P0001', message = 'SESSION_RATE_LIMITED';
  end if;

  select * into v_gt from public.game_types g where g.code = p_game_type and g.active;
  if not found then
    raise exception using errcode = 'P0001', message = 'GAME_TYPE_INVALID';
  end if;

  if p_mode = 'review' then
    if p_stage_id is not null then
      raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
    end if;
    if not v_gt.review_allowed then
      raise exception using errcode = 'P0001', message = 'GAME_TYPE_INVALID';
    end if;
  else
    if p_stage_id is null then
      raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
    end if;
    select r.unlocked into v_unlocked from public.study_path_rows(v_uid) r where r.stage_id = p_stage_id;
    if not found then
      raise exception using errcode = 'P0001', message = 'STAGE_NOT_AVAILABLE';
    end if;
    if not v_unlocked then
      raise exception using errcode = 'P0001', message = 'STAGE_LOCKED';
    end if;
  end if;

  -- Uma partida aberta por vez: as anteriores ainda abertas expiram.
  update public.game_sessions gs
     set status = 'expired', completed_at = now(), reject_reason = 'SUPERSEDED'
   where gs.user_id = v_uid and gs.status = 'started';

  insert into public.game_sessions (user_id, stage_id, mode, game_type)
  values (v_uid, case when p_mode = 'review' then null else p_stage_id end, p_mode, v_gt.code)
  returning id, started_at into v_id, v_started;

  return jsonb_build_object('session_id', v_id, 'started_at', v_started);
end;
$$;
comment on function public.start_game_session(uuid, text, public.session_mode) is
  'Abre uma partida (relógio do servidor) e expira as outras abertas. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT, SESSION_RATE_LIMITED, GAME_TYPE_INVALID, STAGE_NOT_AVAILABLE, STAGE_LOCKED. Suspensão (só chat) não impede jogar.';

-- -------------------------------------------------------------------------------------
-- complete_game_session
-- -------------------------------------------------------------------------------------
create or replace function public.complete_game_session(
  p_session_id uuid,
  p_correct integer,
  p_wrong integer,
  p_items integer,
  p_word_results jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_uuid_re constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_today date := public.app_today();
  v_s public.game_sessions%rowtype;
  v_gt public.game_types%rowtype;
  v_cfg public.settings%rowtype;
  v_wr jsonb := coalesce(p_word_results, '[]'::jsonb);
  v_agg jsonb := '[]'::jsonb;
  v_elapsed numeric;
  v_duration integer;
  v_reason text;
  v_counts_ok boolean := false;
  v_material integer;
  v_failed boolean;
  v_perfect boolean;
  v_status public.session_status;
  v_xp_raw integer;
  v_xp integer;
  v_xp_today_before integer;
  v_xp_today integer;
  v_active_today integer;
  v_old_total integer;
  v_new_total integer;
  v_st public.streaks%rowtype;
  v_next record;
  v_streak_json jsonb;
  v_streak_current integer;
  v_types text[];
  v_sp_completed_before timestamptz;
  v_sp_completed_after timestamptz;
  v_just_completed boolean := false;
  v_stage_json jsonb := null;
  v_next_stage uuid;
  v_words_learned integer;
  v_stages_completed integer;
  v_goal smallint;
  v_new_ach jsonb := '[]'::jsonb;
  v_code text;
  v_min_items smallint;
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED

  select * into v_s from public.game_sessions gs
   where gs.id = p_session_id and gs.user_id = v_uid
   for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'SESSION_NOT_FOUND';
  end if;
  if v_s.status <> 'started' then
    raise exception using errcode = 'P0001', message = 'SESSION_ALREADY_CLOSED';
  end if;

  select * into v_gt from public.game_types g where g.code = v_s.game_type;
  select * into v_cfg from public.settings s where s.id = 1;
  -- revisão tem piso próprio (D-A13: Quiz relâmpago com 1..4 palavras vencidas)
  v_min_items := case when v_s.mode = 'review' then coalesce(v_gt.review_min_items, v_gt.min_items) else v_gt.min_items end;

  v_elapsed := extract(epoch from (v_now - v_s.started_at));
  v_duration := greatest(floor(v_elapsed), 0)::integer;

  -- material publicado da etapa (modos stage/free): frases para jogos de frase, senão palavras
  if v_s.mode in ('stage', 'free') then
    if v_gt.uses_sentences then
      select count(*) into v_material from public.sentences s
       where s.stage_id = v_s.stage_id and s.published;
    else
      select count(*) into v_material from public.stage_words sw join public.words w on w.id = sw.word_id
       where sw.stage_id = v_s.stage_id and w.published;
    end if;
  end if;

  -- 1) expiração → 2) contagens → 3) tempo mínimo → 4) resultados por palavra
  if v_elapsed > 3600 then
    v_reason := 'SESSION_EXPIRED';
  elsif p_items is null or p_correct is null or p_wrong is null
     or p_items < v_min_items or p_items > v_gt.max_items
     or p_correct < 0 or p_correct > p_items
     or p_wrong < 0 or p_wrong > 5
     or (p_wrong < 5 and p_correct + p_wrong < p_items)
     or (v_material is not null and p_items > v_material) then
    v_reason := 'INVALID_COUNTS';
  else
    v_counts_ok := true;
    if v_elapsed < greatest(v_gt.min_seconds::numeric, v_gt.min_seconds_per_item * p_items) then
      v_reason := 'TOO_FAST';
    elsif jsonb_typeof(v_wr) <> 'array' or jsonb_array_length(v_wr) > 50 then
      v_reason := 'INVALID_WORD_RESULTS';
    elsif exists (select 1 from jsonb_array_elements(v_wr) e where jsonb_typeof(e) <> 'object') then
      v_reason := 'INVALID_WORD_RESULTS';
    elsif exists (
      select 1 from jsonb_array_elements(v_wr) e
      where coalesce(jsonb_typeof(e -> 'word_id'), '') <> 'string'
         or coalesce(jsonb_typeof(e -> 'correct'), '') <> 'boolean'
         or (e ->> 'word_id') !~ c_uuid_re
         or exists (select 1 from jsonb_object_keys(e) k where k not in ('word_id', 'correct'))
    ) then
      v_reason := 'INVALID_WORD_RESULTS';
    else
      -- agrega por palavra: qualquer erro na partida = errou
      select coalesce(jsonb_agg(jsonb_build_object('word_id', x.word_id, 'ok', x.ok)), '[]'::jsonb)
        into v_agg
        from (
          select (e ->> 'word_id')::uuid as word_id, bool_and((e ->> 'correct')::boolean) as ok
          from jsonb_array_elements(v_wr) e
          group by 1
        ) x;

      -- palavras distintas não podem passar do nº de itens da partida
      if jsonb_array_length(v_agg) > p_items then
        v_reason := 'INVALID_WORD_RESULTS';
      elsif v_s.mode = 'review' then
        if exists (
          select 1 from jsonb_to_recordset(v_agg) as r(word_id uuid, ok boolean)
          where not exists (select 1 from public.word_progress wp where wp.user_id = v_uid and wp.word_id = r.word_id)
        ) then
          v_reason := 'INVALID_WORD_RESULTS';
        end if;
      else
        if exists (
          select 1 from jsonb_to_recordset(v_agg) as r(word_id uuid, ok boolean)
          where v_s.stage_id is null
             or not exists (select 1 from public.stage_words sw where sw.stage_id = v_s.stage_id and sw.word_id = r.word_id)
        ) then
          v_reason := 'INVALID_WORD_RESULTS';
        end if;
      end if;
    end if;
  end if;

  if v_reason is not null then
    update public.game_sessions gs
       set status = 'rejected',
           reject_reason = v_reason,
           completed_at = v_now,
           duration_seconds = v_duration,
           local_day = v_today,
           items = case when v_counts_ok then p_items end,
           correct = case when v_counts_ok then p_correct end,
           wrong = case when v_counts_ok then p_wrong end
     where gs.id = v_s.id;
    return jsonb_build_object('status', 'rejected', 'reason', v_reason, 'xp_awarded', 0);
  end if;

  v_failed := p_wrong >= 5;
  v_status := case when v_failed then 'failed'::public.session_status else 'completed'::public.session_status end;
  v_perfect := (not v_failed) and p_wrong = 0 and p_correct = p_items;

  -- XP com teto diário
  insert into public.daily_stats (user_id, day) values (v_uid, v_today) on conflict (user_id, day) do nothing;
  select ds.xp into v_xp_today_before from public.daily_stats ds where ds.user_id = v_uid and ds.day = v_today for update;

  v_xp_raw := case when v_failed then 0 else public.calc_game_xp(
    p_correct, p_items, p_wrong, v_cfg.xp_game_base, v_cfg.xp_per_correct, v_cfg.xp_game_cap, v_cfg.xp_perfect_bonus
  ) end;
  v_xp := greatest(least(v_xp_raw, v_cfg.xp_daily_cap - v_xp_today_before), 0);

  update public.daily_stats ds
     set xp = ds.xp + v_xp,
         active_seconds = least(ds.active_seconds + least(v_duration, 900), 86400),
         games_completed = ds.games_completed + case when v_failed then 0 else 1 end,
         games_failed = ds.games_failed + case when v_failed then 1 else 0 end,
         perfect_games = ds.perfect_games + case when v_perfect then 1 else 0 end,
         updated_at = v_now
   where ds.user_id = v_uid and ds.day = v_today
  returning ds.xp, ds.active_seconds into v_xp_today, v_active_today;

  update public.game_sessions gs
     set status = v_status,
         completed_at = v_now,
         items = p_items,
         correct = p_correct,
         wrong = p_wrong,
         xp_awarded = v_xp,
         perfect = v_perfect,
         duration_seconds = v_duration,
         local_day = v_today
   where gs.id = v_s.id;

  -- Totais
  insert into public.user_stats (user_id) values (v_uid) on conflict (user_id) do nothing;
  select us.xp_total into v_old_total from public.user_stats us where us.user_id = v_uid for update;
  update public.user_stats us
     set xp_total = us.xp_total + v_xp,
         games_completed = us.games_completed + case when v_failed then 0 else 1 end,
         perfect_games = us.perfect_games + case when v_perfect then 1 else 0 end
   where us.user_id = v_uid
  returning us.xp_total into v_new_total;

  -- Sequência (só partida concluída)
  insert into public.streaks (user_id) values (v_uid) on conflict (user_id) do nothing;
  select * into v_st from public.streaks s where s.user_id = v_uid for update;
  if not v_failed then
    select * into v_next from public.streak_next(v_st.current, v_st.longest, v_st.last_active_date, v_st.freezes, v_today);
    if v_next.extended then
      update public.streaks s
         set current = v_next.current, longest = v_next.longest, freezes = v_next.freezes, last_active_date = v_today
       where s.user_id = v_uid;
    end if;
    v_streak_current := v_next.current;
    v_streak_json := jsonb_build_object(
      'current', v_next.current, 'longest', v_next.longest, 'freezes', v_next.freezes,
      'extended', v_next.extended, 'freezes_used', v_next.freezes_used
    );
  else
    v_streak_current := public.streak_display(v_st.current, v_st.last_active_date, v_st.freezes, v_today);
    v_streak_json := jsonb_build_object(
      'current', v_streak_current, 'longest', v_st.longest, 'freezes', v_st.freezes,
      'extended', false, 'freezes_used', 0
    );
  end if;

  -- Leitner (conta também em partida falhada)
  insert into public.word_progress as wp (user_id, word_id, box, next_review_date, times_correct, times_wrong, last_seen_at)
  select v_uid, r.word_id, 1, v_today + 1,
         case when r.ok then 1 else 0 end, case when r.ok then 0 else 1 end, v_now
  from jsonb_to_recordset(v_agg) as r(word_id uuid, ok boolean)
  on conflict (user_id, word_id) do update set
    box = case
      when excluded.times_wrong > 0 then 1
      when wp.next_review_date <= v_today then least(wp.box + 1, 5)
      else wp.box end,
    next_review_date = case
      when excluded.times_wrong > 0 then v_today + 1
      when wp.next_review_date <= v_today then v_today + public.leitner_interval_days(least(wp.box + 1, 5))
      else wp.next_review_date end,
    times_correct = wp.times_correct + excluded.times_correct,
    times_wrong = wp.times_wrong + excluded.times_wrong,
    last_seen_at = excluded.last_seen_at,
    learned_at = coalesce(
      wp.learned_at,
      case when excluded.times_wrong = 0 and wp.next_review_date <= v_today and least(wp.box + 1, 5) >= 3
           then excluded.last_seen_at end
    );

  update public.user_stats us
     set words_learned = (select count(*) from public.word_progress wp where wp.user_id = v_uid and wp.learned_at is not null)
   where us.user_id = v_uid
  returning us.words_learned, us.stages_completed into v_words_learned, v_stages_completed;

  -- Progresso da etapa (só modo stage e partida concluída)
  if v_s.stage_id is not null and v_s.mode in ('stage', 'free') then
    if v_s.mode = 'stage' and not v_failed then
      insert into public.stage_progress (user_id, stage_id) values (v_uid, v_s.stage_id)
      on conflict (user_id, stage_id) do nothing;
      select sp.completed_at, sp.game_types_completed into v_sp_completed_before, v_types
        from public.stage_progress sp where sp.user_id = v_uid and sp.stage_id = v_s.stage_id for update;
      select array_agg(distinct t order by t) into v_types from unnest(v_types || v_s.game_type) as t;
      update public.stage_progress sp
         set game_types_completed = v_types,
             completed_at = coalesce(sp.completed_at, case when cardinality(v_types) >= 3 then v_now end)
       where sp.user_id = v_uid and sp.stage_id = v_s.stage_id
      returning sp.completed_at into v_sp_completed_after;
      v_just_completed := v_sp_completed_before is null and v_sp_completed_after is not null;
      if v_just_completed then
        update public.user_stats us set stages_completed = us.stages_completed + 1
         where us.user_id = v_uid
        returning us.stages_completed into v_stages_completed;
      end if;
    end if;

    select r2.stage_id into v_next_stage
      from public.study_path_rows(v_uid) r1
      join public.study_path_rows(v_uid) r2 on r2.ord = r1.ord + 1
     where r1.stage_id = v_s.stage_id;

    select jsonb_build_object(
             'stage_id', v_s.stage_id,
             'games_completed', coalesce(cardinality(sp.game_types_completed), 0),
             'game_types_completed', coalesce(to_jsonb(sp.game_types_completed), '[]'::jsonb),
             'completed', coalesce(sp.completed_at is not null, false),
             'just_completed', v_just_completed,
             'next_stage_id', v_next_stage)
      into v_stage_json
      from (select 1) one
      left join public.stage_progress sp on sp.user_id = v_uid and sp.stage_id = v_s.stage_id;
  end if;

  -- Conquistas
  for v_code in
    select c from unnest(array[
      case when v_stages_completed >= 1 then 'first-lesson' end,
      case when not v_failed and v_streak_current >= 7 then 'streak-7-days' end,
      case when not v_failed and v_streak_current >= 30 then 'streak-30-days' end,
      case when v_words_learned >= 100 then 'words-100' end,
      case when v_words_learned >= 500 then 'words-500' end,
      case when v_perfect then 'perfect-round' end,
      case when not v_failed then public.time_window_achievement(v_now) end
    ]) as c
    where c is not null
  loop
    if public.award_achievement(v_uid, v_code, jsonb_build_object('session_id', v_s.id)) then
      v_new_ach := v_new_ach || jsonb_build_array(
        (select jsonb_build_object('code', a.code, 'title_pt', a.title_pt) from public.achievements a where a.code = v_code)
      );
    end if;
  end loop;

  select p.daily_goal_minutes into v_goal from public.profiles p where p.id = v_uid;

  return jsonb_build_object(
    'status', v_status,
    'xp_awarded', v_xp,
    'xp_today', v_xp_today,
    'daily_cap_reached', v_xp_today >= v_cfg.xp_daily_cap,
    'xp_total', v_new_total,
    'level', public.level_for_xp(v_new_total),
    'level_up', public.level_for_xp(v_new_total) > public.level_for_xp(v_old_total),
    'streak', v_streak_json,
    'daily_goal', jsonb_build_object(
      'minutes_today', v_active_today / 60,
      'goal_minutes', v_goal,
      'reached', (v_active_today / 60) >= v_goal
    ),
    'stage', v_stage_json,
    'words_learned', v_words_learned,
    'new_achievements', v_new_ach
  );
end;
$$;
comment on function public.complete_game_session(uuid, integer, integer, integer, jsonb) is
  'Encerra a partida com validação autoritativa (SESSION_EXPIRED/INVALID_COUNTS/TOO_FAST/INVALID_WORD_RESULTS gravam status rejected sem raise) e aplica XP, sequência, Leitner, etapa e conquistas. Itens: [min_items | review_min_items no modo review, max_items]. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, SESSION_NOT_FOUND, SESSION_ALREADY_CLOSED.';

-- -------------------------------------------------------------------------------------
-- due_reviews
-- -------------------------------------------------------------------------------------
create or replace function public.due_reviews(p_limit integer default 20)
returns table (
  word_id          uuid,
  key              text,
  en               text,
  pt               text,
  part_of_speech   public.part_of_speech,
  emoji            text,
  example_en       text,
  example_pt       text,
  distractors_en   text[],
  distractors_pt   text[],
  crossword_clue   text,
  box              smallint,
  next_review_date date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)
  if p_limit is null or p_limit not between 1 and 50 then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  return query
    select w.id, w.key, w.en, w.pt, w.part_of_speech, w.emoji, w.example_en, w.example_pt,
           w.distractors_en, w.distractors_pt, w.crossword_clue, wp.box, wp.next_review_date
      from public.word_progress wp
      join public.words w on w.id = wp.word_id
     where wp.user_id = v_uid
       and wp.next_review_date <= public.app_today()
       and w.published
     order by wp.next_review_date, wp.box, w.id
     limit p_limit;
end;
$$;
comment on function public.due_reviews(integer) is 'Palavras vencidas do aluno (Leitner), publicadas, ordem next_review_date, box. p_limit 1..50. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT.';

-- -------------------------------------------------------------------------------------
-- get_stage_content (RNF-03: etapa em 1 requisição)
-- -------------------------------------------------------------------------------------
create or replace function public.get_stage_content(p_stage_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row record;
  v_result jsonb;
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)

  select * into v_row from public.study_path_rows(v_uid) r where r.stage_id = p_stage_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'STAGE_NOT_AVAILABLE';
  end if;

  select jsonb_build_object(
    'stage', jsonb_build_object('id', v_row.stage_id, 'key', v_row.stage_key, 'position', v_row.stage_position, 'title', v_row.stage_title),
    'level', jsonb_build_object('id', v_row.level_id, 'code', v_row.level_code, 'position', v_row.level_position,
                                'cefr', v_row.level_cefr, 'title', v_row.level_title),
    'unlocked', v_row.unlocked,
    'progress', jsonb_build_object(
      'game_types_completed', to_jsonb(v_row.game_types_completed),
      'games_completed', v_row.games_completed,
      'games_required', 3,
      'completed', v_row.completed),
    'words', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', w.id, 'key', w.key, 'en', w.en, 'pt', w.pt, 'part_of_speech', w.part_of_speech,
               'emoji', w.emoji, 'example_en', w.example_en, 'example_pt', w.example_pt,
               'distractors_en', to_jsonb(w.distractors_en), 'distractors_pt', to_jsonb(w.distractors_pt),
               'crossword_clue', w.crossword_clue, 'position', sw.position) order by sw.position)
        from public.stage_words sw
        join public.words w on w.id = sw.word_id
       where sw.stage_id = p_stage_id and w.published), '[]'::jsonb),
    'sentences', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', s.id, 'key', s.key, 'position', s.position, 'en', s.en, 'pt', s.pt,
               'target_word_id', s.target_word_id) order by s.position)
        from public.sentences s
       where s.stage_id = p_stage_id and s.published), '[]'::jsonb),
    'game_types', coalesce((
      select jsonb_agg(jsonb_build_object(
               'code', g.code, 'name_pt', g.name_pt, 'min_items', g.min_items, 'max_items', g.max_items,
               'uses_sentences', g.uses_sentences) order by g.sort_order)
        from public.game_types g where g.active), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;
comment on function public.get_stage_content(uuid) is
  'Etapa publicada completa (palavras, frases, jogos ativos, desbloqueio e progresso). Erros: AUTH_REQUIRED, ACCOUNT_BANNED, STAGE_NOT_AVAILABLE.';

-- -------------------------------------------------------------------------------------
-- get_study_path
-- -------------------------------------------------------------------------------------
create or replace function public.get_study_path()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)
  return coalesce((
    select jsonb_agg(lvl.obj order by lvl.level_position)
    from (
      select r.level_position,
             jsonb_build_object(
               'id', r.level_id, 'code', r.level_code, 'position', r.level_position, 'cefr', r.level_cefr,
               'title', r.level_title, 'description', r.level_description,
               'stages', jsonb_agg(jsonb_build_object(
                  'id', r.stage_id, 'key', r.stage_key, 'position', r.stage_position, 'title', r.stage_title,
                  'unlocked', r.unlocked, 'completed', r.completed, 'games_completed', r.games_completed,
                  'game_types_completed', to_jsonb(r.game_types_completed)) order by r.stage_position)
             ) as obj
      from public.study_path_rows(v_uid) r
      group by r.level_id, r.level_code, r.level_position, r.level_cefr, r.level_title, r.level_description
    ) lvl
  ), '[]'::jsonb);
end;
$$;
comment on function public.get_study_path() is 'Níveis → etapas publicadas com unlocked/completed/games_completed do aluno. Erros: AUTH_REQUIRED, ACCOUNT_BANNED.';

-- -------------------------------------------------------------------------------------
-- get_ranking
-- -------------------------------------------------------------------------------------
create or replace function public.get_ranking(
  p_scope text,
  p_period text,
  p_mode text default 'sum',
  p_limit integer default 50,
  p_my_class_only boolean default false
)
returns table (
  rank          integer,
  entity_id     uuid,
  name          text,
  avatar_key    text,
  emblem_symbol text,
  emblem_color  text,
  xp            bigint,
  members       integer,
  is_me         boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_start date;
  v_end date;
  v_class uuid;
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)
  if p_scope is null or p_scope not in ('people', 'classes')
     or p_period is null or p_period not in ('week', 'month', 'season')
     or p_mode is null or p_mode not in ('sum', 'avg')
     or (p_scope = 'people' and p_mode = 'avg')
     or p_limit is null or p_limit not between 1 and 100
     or p_my_class_only is null then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;

  select b.start_day, b.end_day into v_start, v_end from public.app_period_bounds(p_period) b;
  select m.class_id into v_class from public.class_members m where m.user_id = v_uid;

  if p_scope = 'people' then
    return query
    with agg as (
      select ds.user_id, sum(ds.xp)::bigint as xp
        from public.daily_stats ds
       where ds.day between v_start and v_end
         and (not p_my_class_only
              or ds.user_id in (select cm.user_id from public.class_members cm where cm.class_id = v_class))
       group by ds.user_id
    ), eligible as (
      select a.user_id, a.xp
        from agg a
       where a.xp > 0
         and not exists (
           select 1 from public.bans b
            where b.user_id = a.user_id and b.kind = 'ban' and b.revoked_at is null
              and b.starts_at <= now() and (b.expires_at is null or b.expires_at > now()))
    ), ranked as (
      select e.user_id, e.xp,
             rank() over (order by e.xp desc)::integer as rk,
             row_number() over (order by e.xp desc, e.user_id) as rn
        from eligible e
    ), result as (
      select r.rk, p.id, p.display_name, p.avatar_key, r.xp, (p.id = v_uid) as me, r.rn
        from ranked r join public.profiles p on p.id = r.user_id
       where r.rn <= p_limit or r.user_id = v_uid
      union all
      select null::integer, p.id, p.display_name, p.avatar_key, 0::bigint, true, null::bigint
        from public.profiles p
       where p.id = v_uid and not exists (select 1 from ranked r where r.user_id = v_uid)
    )
    select res.rk, res.id, res.display_name, res.avatar_key, null::text, null::text, res.xp, null::integer, res.me
      from result res
     order by res.rn nulls last;
  else
    return query
    with mem as (
      select cm.class_id, cm.user_id
        from public.class_members cm
       where not exists (
         select 1 from public.bans b
          where b.user_id = cm.user_id and b.kind = 'ban' and b.revoked_at is null
            and b.starts_at <= now() and (b.expires_at is null or b.expires_at > now()))
    ), cnt as (
      select m.class_id, count(*)::integer as members from mem m group by m.class_id
    ), agg as (
      select m.class_id, sum(ds.xp)::bigint as xp
        from mem m
        join public.daily_stats ds on ds.user_id = m.user_id and ds.day between v_start and v_end
       group by m.class_id
    ), val as (
      select c.id, c.name, c.emblem_symbol, c.emblem_color, cnt.members,
             case when p_mode = 'sum' then coalesce(a.xp, 0)
                  else round(coalesce(a.xp, 0)::numeric / cnt.members)::bigint end as xp
        from public.classes c
        join cnt on cnt.class_id = c.id
        left join agg a on a.class_id = c.id
    ), ranked as (
      select v.*, rank() over (order by v.xp desc)::integer as rk,
             row_number() over (order by v.xp desc, v.name) as rn
        from val v
       where v.xp > 0
    ), result as (
      select r.rk, r.id, r.name, r.emblem_symbol, r.emblem_color, r.xp, r.members, (r.id = v_class) as me, r.rn
        from ranked r
       where r.rn <= p_limit or r.id = v_class
      union all
      select null::integer, c.id, c.name, c.emblem_symbol, c.emblem_color, 0::bigint,
             coalesce((select cnt.members from cnt where cnt.class_id = c.id), 0), true, null::bigint
        from public.classes c
       where c.id = v_class and not exists (select 1 from ranked r where r.id = v_class)
    )
    select res.rk, res.id, res.name, null::text, res.emblem_symbol, res.emblem_color, res.xp, res.members, res.me
      from result res
     order by res.rn nulls last;
  end if;
end;
$$;
comment on function public.get_ranking(text, text, text, integer, boolean) is
  'Ranking people|classes × week|month|season × sum|avg (avg só turmas). Top p_limit (1..100) + linha do chamador (is_me; rank null se sem XP). Exclui banidos; nunca devolve invite_code. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT.';

-- -------------------------------------------------------------------------------------
-- get_home_summary
-- -------------------------------------------------------------------------------------
create or replace function public.get_home_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := public.app_today();
  v_p public.profiles%rowtype;
  v_st public.streaks%rowtype;
  v_us public.user_stats%rowtype;
  v_ds public.daily_stats%rowtype;
  v_display integer;
  v_level integer;
  v_continue jsonb;
  v_class jsonb;
  v_class_id uuid;
  v_rank record;
  v_cfg public.settings%rowtype;
begin
  -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5): o banido recebe o erro em vez
  -- da home, e o perfil sempre existe daqui em diante
  perform public.assert_active_user();

  select * into v_p from public.profiles p where p.id = v_uid;
  select * into v_st from public.streaks s where s.user_id = v_uid;
  select * into v_us from public.user_stats us where us.user_id = v_uid;
  select * into v_ds from public.daily_stats ds where ds.user_id = v_uid and ds.day = v_today;
  select * into v_cfg from public.settings s where s.id = 1;

  v_display := public.streak_display(v_st.current, v_st.last_active_date, v_st.freezes, v_today);
  v_level := public.level_for_xp(coalesce(v_us.xp_total, 0));

  select jsonb_build_object(
           'level_id', r.level_id, 'level_code', r.level_code, 'level_position', r.level_position, 'level_title', r.level_title,
           'stage_id', r.stage_id, 'stage_key', r.stage_key, 'stage_position', r.stage_position, 'stage_title', r.stage_title,
           'games_completed', r.games_completed, 'games_required', 3)
    into v_continue
    from public.study_path_rows(v_uid) r
   where r.unlocked and not r.completed
   order by r.ord
   limit 1;

  select m.class_id into v_class_id from public.class_members m where m.user_id = v_uid;
  if v_class_id is not null then
    select g.rank, g.xp into v_rank from public.get_ranking('classes', 'week', 'sum', 100, false) g where g.is_me;
    select jsonb_build_object(
             'id', c.id, 'name', c.name, 'emblem_symbol', c.emblem_symbol, 'emblem_color', c.emblem_color,
             'week_rank', v_rank.rank, 'week_xp', coalesce(v_rank.xp, 0),
             'members', (select count(*) from public.class_members m
                          where m.class_id = c.id and not public.is_banned(m.user_id)))
      into v_class
      from public.classes c where c.id = v_class_id;
  end if;

  return jsonb_build_object(
    'profile', jsonb_build_object(
      'id', v_p.id, 'display_name', v_p.display_name, 'avatar_key', v_p.avatar_key, 'role', v_p.role,
      'daily_goal_minutes', v_p.daily_goal_minutes, 'onboarded_at', v_p.onboarded_at),
    'moderation', jsonb_build_object(
      'suspended_until', case when v_p.suspended_until > now() then v_p.suspended_until end),
    'streak', jsonb_build_object(
      'current', v_display,
      'longest', coalesce(v_st.longest, 0),
      'freezes', coalesce(v_st.freezes, 0),
      'played_today', coalesce(v_st.last_active_date = v_today, false),
      'at_risk', v_display > 0 and v_st.last_active_date is distinct from v_today),
    'today', jsonb_build_object(
      'xp', coalesce(v_ds.xp, 0),
      'daily_cap', v_cfg.xp_daily_cap,
      'minutes', coalesce(v_ds.active_seconds, 0) / 60,
      'goal_minutes', v_p.daily_goal_minutes,
      'goal_reached', coalesce(v_ds.active_seconds, 0) / 60 >= v_p.daily_goal_minutes),
    'xp', jsonb_build_object(
      'total', coalesce(v_us.xp_total, 0),
      'level', v_level,
      'level_xp_start', public.xp_for_level(v_level),
      'next_level_xp', public.xp_for_level(v_level + 1),
      'xp_to_next', public.xp_for_level(v_level + 1) - coalesce(v_us.xp_total, 0)),
    'continue', v_continue,
    'reviews_due', (
      select count(*) from public.word_progress wp join public.words w on w.id = wp.word_id
       where wp.user_id = v_uid and wp.next_review_date <= v_today and w.published),
    'class', v_class,
    'achievements', coalesce((
      select jsonb_agg(jsonb_build_object('code', ua.achievement_code, 'title_pt', a.title_pt, 'unlocked_at', ua.unlocked_at)
                       order by ua.unlocked_at)
        from public.user_achievements ua join public.achievements a on a.code = ua.achievement_code
       where ua.user_id = v_uid), '[]'::jsonb),
    'season', jsonb_build_object('name', v_cfg.season_name, 'start', v_cfg.season_start, 'end', v_cfg.season_end)
  );
end;
$$;
comment on function public.get_home_summary() is
  'Resumo da home: perfil, moderação (suspended_until da suspensão de chat), sequência exibida, hoje/meta, XP/nível, continuar, revisões, turma (posição semanal) e conquistas. Erros: AUTH_REQUIRED, ACCOUNT_BANNED.';

-- -------------------------------------------------------------------------------------
-- Serviço: conquista class-champion da semana anterior (pg_cron segunda 03:05 UTC)
-- -------------------------------------------------------------------------------------
create or replace function public.award_weekly_class_champions()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_week_start date := date_trunc('week', public.app_today()::timestamp)::date - 7;
  v_week_end date := date_trunc('week', public.app_today()::timestamp)::date - 1;
  v_champions uuid[];
  v_awarded integer := 0;
begin
  with mem as (
    select cm.class_id, cm.user_id
      from public.class_members cm
     where not public.is_banned(cm.user_id)
  ), agg as (
    select m.class_id, sum(ds.xp)::bigint as xp
      from mem m
      join public.daily_stats ds on ds.user_id = m.user_id and ds.day between v_week_start and v_week_end
     group by m.class_id
  )
  select coalesce(array_agg(a.class_id), '{}'::uuid[]) into v_champions
    from agg a
   where a.xp > 0 and a.xp = (select max(a2.xp) from agg a2);

  insert into public.user_achievements (user_id, achievement_code, context)
  select cm.user_id, 'class-champion',
         jsonb_build_object('week_start', v_week_start, 'week_end', v_week_end, 'class_id', cm.class_id)
    from public.class_members cm
   where cm.class_id = any (v_champions)
     and not public.is_banned(cm.user_id)
     and exists (
       select 1 from public.daily_stats ds
        where ds.user_id = cm.user_id and ds.day between v_week_start and v_week_end and ds.xp > 0)
  on conflict (user_id, achievement_code) do nothing;
  get diagnostics v_awarded = row_count;

  return jsonb_build_object(
    'week_start', v_week_start, 'week_end', v_week_end,
    'champion_class_ids', to_jsonb(v_champions), 'awarded', v_awarded);
end;
$$;
comment on function public.award_weekly_class_champions() is
  'Serviço/cron: turma(s) 1ª da semana anterior (soma, XP > 0) → class-champion aos membros atuais que ganharam XP na semana.';

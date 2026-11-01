-- =====================================================================================
-- BitEnglish · 20261029120700_functions_social.sql
-- RPCs sociais do aluno: turmas, chat (DM, salas, perfis públicos), denúncias, push,
-- exclusão da própria conta (LGPD) e alvos do lembrete diário (serviço).
--
-- Rollback: drop function de cada função deste arquivo (nenhuma tabela é alterada).
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Interno: auditoria (actor = auth.uid())
-- -------------------------------------------------------------------------------------
create or replace function public.write_audit(
  p_action text,
  p_target_type text,
  p_target_id text,
  p_details jsonb default '{}'::jsonb
)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), p_action, p_target_type, p_target_id, coalesce(p_details, '{}'::jsonb));
$$;
comment on function public.write_audit(text, text, text, jsonb) is 'Interno: grava uma linha em audit_log com actor_id = auth.uid().';

-- -------------------------------------------------------------------------------------
-- Interno: limite de denúncias (reports + content_reports).
-- -------------------------------------------------------------------------------------
create or replace function public.report_rate_limited(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- 10 por hora e 30 por dia de Brasília, somando denúncias (reports) e reportes de conteúdo
  with r as (
    select x.created_at from public.reports x
     where x.reporter_id = p_user_id
       and x.created_at >= least(now() - interval '1 hour', public.app_today()::timestamp at time zone 'America/Sao_Paulo')
    union all
    select y.created_at from public.content_reports y
     where y.reporter_id = p_user_id
       and y.created_at >= least(now() - interval '1 hour', public.app_today()::timestamp at time zone 'America/Sao_Paulo')
  )
  select count(*) filter (where r.created_at > now() - interval '1 hour') >= 10
      or count(*) filter (where r.created_at >= public.app_today()::timestamp at time zone 'America/Sao_Paulo') >= 30
    from r;
$$;
comment on function public.report_rate_limited(uuid) is
  'Interno: true se o usuário já fez ≥ 10 denúncias/reportes na última hora ou ≥ 30 no dia de Brasília.';

-- -------------------------------------------------------------------------------------
-- join_class_by_code (toda tentativa persiste: retorna status em vez de raise)
-- -------------------------------------------------------------------------------------
create or replace function public.join_class_by_code(p_code text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_hour integer;
  v_day integer;
  v_free_hour timestamptz;
  v_free_day timestamptz;
  v_class public.classes%rowtype;
  v_current uuid;
  v_class_json jsonb;
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)

  -- serializa tentativas do mesmo usuário (limite exato)
  perform pg_advisory_xact_lock(hashtextextended('join:' || v_uid::text, 0));

  select count(*) filter (where a.attempted_at > now() - interval '1 hour'),
         count(*)
    into v_hour, v_day
    from public.class_join_attempts a
   where a.user_id = v_uid and a.attempted_at > now() - interval '24 hours';

  insert into public.class_join_attempts (user_id, success) values (v_uid, false);

  -- limites: 10 tentativas por hora e 20 por 24 h (sucesso e falha contam; esta também é gravada)
  if v_hour >= 10 or v_day >= 20 then
    -- a janela libera quando a N-ésima tentativa mais recente (contando esta) sair da janela
    select a.attempted_at + interval '1 hour' into v_free_hour
      from public.class_join_attempts a
     where a.user_id = v_uid and a.attempted_at > now() - interval '1 hour'
     order by a.attempted_at desc, a.id desc
     offset 9 limit 1;
    select a.attempted_at + interval '24 hours' into v_free_day
      from public.class_join_attempts a
     where a.user_id = v_uid and a.attempted_at > now() - interval '24 hours'
     order by a.attempted_at desc, a.id desc
     offset 19 limit 1;
    return jsonb_build_object(
      'status', 'rate_limited',
      'retry_after_seconds', greatest(1, ceil(extract(epoch from (
        greatest(coalesce(v_free_hour, now()), coalesce(v_free_day, now())) - now())))::integer));
  end if;

  v_code := regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g');
  if char_length(v_code) = 7 then
    v_code := substr(v_code, 1, 4) || '-' || substr(v_code, 5, 3);
  end if;

  if v_code !~ '^[A-Z]{4}-[0-9][A-Z][0-9]$' then
    return jsonb_build_object('status', 'invalid_code');
  end if;

  select * into v_class from public.classes c where c.invite_code = v_code;
  if not found then
    return jsonb_build_object('status', 'invalid_code');
  end if;

  select m.class_id into v_current from public.class_members m where m.user_id = v_uid;
  if v_current is not null then
    select jsonb_build_object('id', c.id, 'name', c.name, 'emblem_symbol', c.emblem_symbol, 'emblem_color', c.emblem_color)
      into v_class_json from public.classes c where c.id = v_current;
    return jsonb_build_object('status', 'already_member', 'same_class', v_current = v_class.id, 'class', v_class_json);
  end if;

  insert into public.class_members (user_id, class_id) values (v_uid, v_class.id);
  update public.class_join_attempts a set success = true
   where a.id = (select max(a2.id) from public.class_join_attempts a2 where a2.user_id = v_uid);

  return jsonb_build_object(
    'status', 'joined',
    'class', jsonb_build_object(
      'id', v_class.id, 'name', v_class.name, 'emblem_symbol', v_class.emblem_symbol, 'emblem_color', v_class.emblem_color,
      'members', (select count(*) from public.class_members m where m.class_id = v_class.id)));
end;
$$;
comment on function public.join_class_by_code(text) is
  'Entra na turma pelo código (normaliza "raio7k2" → RAIO-7K2). Status: joined | invalid_code | already_member | rate_limited (≥ 10 tentativas/hora ou ≥ 20/24 h). Toda tentativa é gravada. Erros: AUTH_REQUIRED, ACCOUNT_BANNED.';

-- -------------------------------------------------------------------------------------
-- leave_class
-- -------------------------------------------------------------------------------------
create or replace function public.leave_class()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)
  delete from public.class_members m where m.user_id = v_uid;
  if not found then
    raise exception using errcode = 'P0001', message = 'CLASS_NOT_MEMBER';
  end if;
end;
$$;
comment on function public.leave_class() is 'Sai da turma atual. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, CLASS_NOT_MEMBER.';

-- -------------------------------------------------------------------------------------
-- get_or_create_direct_room
-- -------------------------------------------------------------------------------------
create or replace function public.get_or_create_direct_room(p_other uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_key text;
  v_room uuid;
  v_new integer;
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)
  if p_other is null then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  if p_other = v_uid then
    raise exception using errcode = 'P0001', message = 'DM_SELF';
  end if;
  -- suspensão bloqueia só o chat (D-A5): não abre DM nova
  if exists (select 1 from public.profiles p where p.id = v_uid and p.suspended_until > now()) then
    raise exception using errcode = 'P0001', message = 'CHAT_SUSPENDED';
  end if;
  -- resposta única para alvo inexistente, banido ou com bloqueio em qualquer direção
  if not exists (select 1 from public.profiles p where p.id = p_other)
     or public.is_banned(p_other)
     or exists (
       select 1 from public.blocks b
        where (b.blocker_id = v_uid and b.blocked_id = p_other)
           or (b.blocker_id = p_other and b.blocked_id = v_uid)) then
    raise exception using errcode = 'P0001', message = 'DM_UNAVAILABLE';
  end if;

  v_key := least(v_uid, p_other)::text || ':' || greatest(v_uid, p_other)::text;

  select r.id into v_room from public.chat_rooms r where r.direct_key = v_key;
  if v_room is null then
    -- no máximo 10 novas DMs abertas pelo usuário por dia (Brasília); reabrir não conta
    perform pg_advisory_xact_lock(hashtextextended('dm:' || v_uid::text, 0));
    select count(*) into v_new from public.chat_rooms r
     where r.created_by = v_uid and r.kind = 'direct'
       and r.created_at >= (public.app_today()::timestamp at time zone 'America/Sao_Paulo');
    if v_new >= 10 then
      raise exception using errcode = 'P0001', message = 'DM_DAILY_LIMIT';
    end if;
    insert into public.chat_rooms (kind, direct_key, created_by) values ('direct', v_key, v_uid)
    on conflict (direct_key) do nothing;
    select r.id into v_room from public.chat_rooms r where r.direct_key = v_key;
  end if;

  insert into public.chat_members (room_id, user_id)
  values (v_room, v_uid), (v_room, p_other)
  on conflict (room_id, user_id) do nothing;

  return v_room;
end;
$$;
comment on function public.get_or_create_direct_room(uuid) is
  'Sala de DM idempotente (direct_key). Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT, DM_SELF, CHAT_SUSPENDED, DM_UNAVAILABLE (inexistente/banido/bloqueio), DM_DAILY_LIMIT (10 novas/dia).';

-- -------------------------------------------------------------------------------------
-- get_my_chat_rooms
-- -------------------------------------------------------------------------------------
create or replace function public.get_my_chat_rooms()
returns table (
  room_id            uuid,
  kind               public.room_kind,
  title              text,
  class_id           uuid,
  other_user_id      uuid,
  other_display_name text,
  other_avatar_key   text,
  last_message_at    timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)
  return query
  with rooms as (
    select r.id, r.kind, 'Geral'::text as title, null::uuid as class_id, null::uuid as other_id, 0 as sort_group
      from public.chat_rooms r
     where r.kind = 'general'
    union all
    select r.id, r.kind, c.name, c.id, null::uuid, 1
      from public.class_members m
      join public.chat_rooms r on r.class_id = m.class_id
      join public.classes c on c.id = m.class_id
     where m.user_id = v_uid
    union all
    select r.id, r.kind, null::text, null::uuid,
           (select cm2.user_id from public.chat_members cm2 where cm2.room_id = r.id and cm2.user_id <> v_uid limit 1), 2
      from public.chat_members cm
      join public.chat_rooms r on r.id = cm.room_id and r.kind = 'direct'
     where cm.user_id = v_uid
  )
  select rm.id, rm.kind, coalesce(rm.title, p.display_name, 'Usuário removido'), rm.class_id,
         rm.other_id, p.display_name, p.avatar_key, lm.created_at
    from rooms rm
    left join public.profiles p on p.id = rm.other_id
    left join lateral (
      select msg.created_at from public.messages msg
       where msg.room_id = rm.id
       order by msg.created_at desc
       limit 1
    ) lm on true
   order by rm.sort_group, lm.created_at desc nulls last;
end;
$$;
comment on function public.get_my_chat_rooms() is
  'Salas do usuário: geral, turma e DMs (com o outro participante) + última mensagem. Erros: AUTH_REQUIRED, ACCOUNT_BANNED.';

-- -------------------------------------------------------------------------------------
-- get_public_profiles (nome/avatar de terceiros sem SELECT em profiles)
-- -------------------------------------------------------------------------------------
create or replace function public.get_public_profiles(p_ids uuid[])
returns table (id uuid, display_name text, avatar_key text)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)
  if p_ids is null or cardinality(p_ids) > 100 then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  return query
    select p.id, p.display_name, p.avatar_key
      from public.profiles p
     where p.id = any (p_ids);
end;
$$;
comment on function public.get_public_profiles(uuid[]) is 'Nome e avatar de até 100 perfis (chat/ranking). Ids inexistentes são omitidos ("usuário removido"). Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT.';

-- -------------------------------------------------------------------------------------
-- Denúncias
-- -------------------------------------------------------------------------------------
create or replace function public.report_message(p_message_id uuid, p_reason public.report_reason, p_details text default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_msg public.messages%rowtype;
  v_details text := nullif(public.clean_user_text(p_details, true), '');
  v_id uuid;
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)
  if p_message_id is null or p_reason is null or char_length(coalesce(v_details, '')) > 500 then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  select * into v_msg from public.messages m where m.id = p_message_id;
  if not found or not public.can_access_room(v_msg.room_id) then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  if v_msg.sender_id = v_uid then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('report:' || v_uid::text, 0));
  if exists (select 1 from public.reports r where r.reporter_id = v_uid and r.message_id = p_message_id) then
    raise exception using errcode = 'P0001', message = 'ALREADY_REPORTED';
  end if;
  if public.report_rate_limited(v_uid) then
    raise exception using errcode = 'P0001', message = 'REPORT_RATE_LIMITED';
  end if;

  insert into public.reports (reporter_id, message_id, reported_user_id, reason, details, message_snapshot)
  values (v_uid, v_msg.id, v_msg.sender_id, p_reason, v_details, v_msg.body)
  returning id into v_id;
  return v_id;
end;
$$;
comment on function public.report_message(uuid, public.report_reason, text) is
  'Denuncia mensagem visível ao usuário (snapshot do texto). Uma por mensagem. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT, NOT_FOUND, ALREADY_REPORTED, REPORT_RATE_LIMITED.';

create or replace function public.report_user(p_user_id uuid, p_reason public.report_reason, p_details text default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_details text := nullif(public.clean_user_text(p_details, true), '');
  v_id uuid;
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)
  if p_user_id is null or p_reason is null or p_user_id = v_uid or char_length(coalesce(v_details, '')) > 500 then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('report:' || v_uid::text, 0));
  if exists (select 1 from public.reports r
              where r.reporter_id = v_uid and r.reported_user_id = p_user_id and r.message_snapshot is null) then
    raise exception using errcode = 'P0001', message = 'ALREADY_REPORTED';
  end if;
  if public.report_rate_limited(v_uid) then
    raise exception using errcode = 'P0001', message = 'REPORT_RATE_LIMITED';
  end if;

  insert into public.reports (reporter_id, reported_user_id, reason, details)
  values (v_uid, p_user_id, p_reason, v_details)
  returning id into v_id;
  return v_id;
end;
$$;
comment on function public.report_user(uuid, public.report_reason, text) is
  'Denuncia uma pessoa (uma por pessoa). Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT, NOT_FOUND, ALREADY_REPORTED, REPORT_RATE_LIMITED.';

create or replace function public.report_content(
  p_word_id uuid,
  p_sentence_id uuid,
  p_stage_id uuid,
  p_game_type text,
  p_reason public.content_report_reason,
  p_details text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_details text := nullif(public.clean_user_text(p_details, true), '');
  v_id uuid;
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)
  if p_reason is null
     or (p_word_id is null and p_sentence_id is null and p_stage_id is null and p_game_type is null)
     or char_length(coalesce(v_details, '')) > 500 then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  -- visibilidade igual à das policies de conteúdo: frase exige etapa e nível publicados;
  -- etapa exige nível publicado (achado F2 da O0-DA-01.3)
  if (p_word_id is not null and not exists (select 1 from public.words w where w.id = p_word_id and w.published))
     or (p_sentence_id is not null and not exists (
           select 1 from public.sentences s
             join public.stages st on st.id = s.stage_id
             join public.levels l on l.id = st.level_id
            where s.id = p_sentence_id and s.published and st.published and l.published))
     or (p_stage_id is not null and not exists (
           select 1 from public.stages st
             join public.levels l on l.id = st.level_id
            where st.id = p_stage_id and st.published and l.published))
     or (p_game_type is not null and not exists (select 1 from public.game_types g where g.code = p_game_type)) then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('report:' || v_uid::text, 0));
  if public.report_rate_limited(v_uid) then
    raise exception using errcode = 'P0001', message = 'REPORT_RATE_LIMITED';
  end if;

  insert into public.content_reports (reporter_id, word_id, sentence_id, stage_id, game_type, reason, details)
  values (v_uid, p_word_id, p_sentence_id, p_stage_id, p_game_type, p_reason, v_details)
  returning id into v_id;
  return v_id;
end;
$$;
comment on function public.report_content(uuid, uuid, uuid, text, public.content_report_reason, text) is
  'Reporta erro de conteúdo (≥ 1 alvo visível ao aluno). Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT, NOT_FOUND, REPORT_RATE_LIMITED.';

-- -------------------------------------------------------------------------------------
-- save_push_subscription (upsert por endpoint, reatribui ao usuário atual)
-- -------------------------------------------------------------------------------------
create or replace function public.save_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth_key text,
  p_user_agent text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)
  if p_endpoint is null or char_length(p_endpoint) > 1000
     or p_endpoint !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'
     or p_p256dh is null or p_p256dh !~ '^[A-Za-z0-9_-]+={0,2}$' or char_length(p_p256dh) not between 20 and 200
     or p_auth_key is null or p_auth_key !~ '^[A-Za-z0-9_-]+={0,2}$' or char_length(p_auth_key) not between 8 and 100 then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth_key, user_agent)
  values (v_uid, p_endpoint, p_p256dh, p_auth_key, left(nullif(btrim(coalesce(p_user_agent, '')), ''), 200))
  on conflict (endpoint) do update
    set user_id = excluded.user_id,
        p256dh = excluded.p256dh,
        auth_key = excluded.auth_key,
        user_agent = excluded.user_agent,
        failure_count = 0
  returning id into v_id;

  -- no máximo 5 inscrições por usuário: mantém a atual e as mais recentes
  delete from public.push_subscriptions ps
   where ps.id in (
     select x.id from public.push_subscriptions x
      where x.user_id = v_uid
      order by (x.id = v_id) desc, x.created_at desc
      offset 5);
  return v_id;
end;
$$;
comment on function public.save_push_subscription(text, text, text, text) is
  'Salva/atualiza a inscrição Web Push (upsert por endpoint; host na allow-list FCM/Mozilla/Apple/WNS; máx. 5 por usuário). Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT.';

-- -------------------------------------------------------------------------------------
-- Interno: caminho único de exclusão de conta (delete_my_account e admin_delete_user).
-- Apaga auth.users → cascades/set null (ver docs/dados/modelo.md §Exclusão).
-- -------------------------------------------------------------------------------------
create or replace function public.delete_user_cascade(p_user_id uuid, p_action text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  -- impede remover o último admin
  if exists (select 1 from public.profiles p where p.id = p_user_id and p.role = 'admin') then
    perform 1 from public.profiles p where p.role = 'admin' for update;
    if (select count(*) from public.profiles p where p.role = 'admin') <= 1 then
      raise exception using errcode = 'P0001', message = 'LAST_ADMIN';
    end if;
  end if;

  perform public.write_audit(p_action, 'user', p_user_id::text, '{}'::jsonb);
  delete from auth.users u where u.id = p_user_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  -- tombstone para reaplicar a exclusão após restaurar backup (LGPD)
  insert into private.deleted_accounts (user_id) values (p_user_id)
  on conflict (user_id) do update set deleted_at = excluded.deleted_at;
end;
$$;
comment on function public.delete_user_cascade(uuid, text) is 'Interno: audita, apaga auth.users (FKs propagam) e grava tombstone em private.deleted_accounts. LAST_ADMIN, NOT_FOUND.';

create or replace function public.delete_my_account()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_amr jsonb := auth.jwt() -> 'amr';
begin
  -- sem assert_active_user de propósito: o banido mantém o direito de excluir a conta (LGPD)
  if v_uid is null then
    raise exception using errcode = 'P0001', message = 'AUTH_REQUIRED';
  end if;
  -- idempotente: conta já excluída → nada a fazer
  if not exists (select 1 from auth.users u where u.id = v_uid) then
    return;
  end if;
  -- reautenticação: o JWT precisa ter login por senha nos últimos 5 minutos
  -- (claim amr do GoTrue: [{"method":"password","timestamp":<epoch s>}])
  if coalesce(jsonb_typeof(v_amr), '') <> 'array' or not exists (
       select 1 from jsonb_array_elements(v_amr) e
        where e ->> 'method' = 'password'
          and jsonb_typeof(e -> 'timestamp') = 'number'
          and (e ->> 'timestamp')::numeric >= extract(epoch from now()) - 300) then
    raise exception using errcode = 'P0001', message = 'REAUTH_REQUIRED';
  end if;
  perform public.delete_user_cascade(v_uid, 'account_deleted');
end;
$$;
comment on function public.delete_my_account() is
  'LGPD: exclui a própria conta (auth.users → cascade/anonimização + tombstone). Exige login por senha há ≤ 5 min (amr, SR-DA-50). Idempotente. Vale também para conta banida (direito de exclusão, LGPD art. 18 VI): é a única RPC do aluno sem assert_active_user. Erros: AUTH_REQUIRED, REAUTH_REQUIRED, LAST_ADMIN.';

-- -------------------------------------------------------------------------------------
-- Serviço: alvos do lembrete diário de sequência (Vercel Cron com service_role), idempotente
-- -------------------------------------------------------------------------------------
create or replace function public.claim_streak_reminder_targets()
returns table (
  user_id         uuid,
  subscription_id uuid,
  endpoint        text,
  p256dh          text,
  auth_key        text,
  current_streak  integer
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_today date := public.app_today();
begin
  return query
    with eligible as (
      select s.user_id
        from public.streaks s
       where s.current >= 1
         and s.last_active_date = v_today - 1
         and not public.is_banned(s.user_id)
         and exists (select 1 from public.push_subscriptions ps
                      where ps.user_id = s.user_id and ps.failure_count < 5)
    ), claimed as (
      insert into public.streak_reminders (user_id, day)
      select e.user_id, v_today from eligible e
      on conflict (user_id, day) do nothing
      returning streak_reminders.user_id
    )
    select c.user_id, ps.id, ps.endpoint, ps.p256dh, ps.auth_key, s.current
      from claimed c
      join public.streaks s on s.user_id = c.user_id
      join public.push_subscriptions ps on ps.user_id = c.user_id and ps.failure_count < 5
     order by c.user_id, ps.id;
end;
$$;
comment on function public.claim_streak_reminder_targets() is
  'Serviço: reivindica atomicamente (streak_reminders) quem tem sequência ≥ 1, jogou ontem e ainda não hoje, sem ban, e devolve uma linha por inscrição push. 2ª chamada no mesmo dia não devolve ninguém.';

-- -------------------------------------------------------------------------------------
-- consume_ai_quota: cota diária atômica do tutor de IA (settings.ai_daily_limit)
-- -------------------------------------------------------------------------------------
create or replace function public.consume_ai_quota()
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_limit smallint;
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)
  select s.ai_daily_limit into v_limit from public.settings s where s.id = 1;

  insert into public.ai_usage as u (user_id, day, count)
  values (v_uid, public.app_today(), 1)
  on conflict (user_id, day) do update
    set count = u.count + 1, updated_at = now()
    where u.count < coalesce(v_limit, 20);
  return found;
end;
$$;
comment on function public.consume_ai_quota() is
  'Consome 1 uso do tutor de IA no dia (Brasília). true = permitido; false = limite (settings.ai_daily_limit) atingido. Erros: AUTH_REQUIRED, ACCOUNT_BANNED.';

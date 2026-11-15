-- =====================================================================================
-- BitEnglish · 20261101130000_onda3_db_gaps.sql  (O3-DA-03.1 — lacunas do banco achadas pelo frontend na Onda 3)
--   A. service_role sem nenhum privilégio de tabela/sequência em public (a secret key só usa RPCs) — no FIM do arquivo.
--   B. record_push_results(uuid[], uuid[], uuid[])   serviço: resultado do envio Web Push numa chamada (ok/failed/gone).
--   C. p_reason (≤ 500) gravado em audit_log.details.reason em 6 RPCs admin; normalize_audit_reason() interna;
--      delete_user_cascade ganha p_details; content_audit() lê o motivo de admin_set_published (GUC local).
--   D. chat_reads (marcador de leitura por usuário × sala), mark_room_read(uuid), get_my_chat_rooms() com
--      last_message_preview, last_message_sender_id e unread_count (teto 100).
--   E. messages.client_id + UNIQUE (sender_id, client_id): reenvio idempotente (trigger devolve no-op).
--   F. search_public_profiles(text, integer)          busca de pessoas por nome (dados públicos).
--   G. get_public_profile(uuid)                         perfil público (nível, turma, conquistas, blocked_by_me).
--   H. admin_list_users(...)                            filtros (papel, status, turma, sem turma), ordem, busca por id e total_count.
-- Assinaturas novas = drop da antiga + create (sem sobrecarga: com parâmetros default a chamada nomeada do PostgREST
-- ficaria ambígua → PGRST203). Toda função nova nasce fechada (default privileges) e recebe GRANT explícito abaixo.
-- Sem "create index concurrently": a CLI aplica a migration numa transação e o banco ainda não foi publicado.
--
-- Rollback (ainda não há deploy; em produção, numa migration nova, na ordem inversa):
--   A: grant references, trigger, truncate on all tables in schema public to service_role;      -- estado anterior (Dxtm)
--      alter default privileges for role postgres in schema public grant references, trigger, truncate, maintain on tables to service_role;
--      (o estado anterior do default ACL era o da CLI: service_role=Dxtm em tabelas, =w em sequências);
--   B: drop function public.record_push_results(uuid[], uuid[], uuid[]);
--   C: drop das 6 RPCs admin com p_reason e de delete_user_cascade(uuid, text, jsonb) → recriar as versões de
--      20261029120700_functions_social.sql / 20261029120800_functions_admin.sql e reaplicar os GRANTs de
--      20261029121000_grants.sql; drop function public.normalize_audit_reason(text);
--      recriar content_audit() de 20261029120200_content.sql;
--   D: drop function public.mark_room_read(uuid); drop function public.get_my_chat_rooms() → recriar a de
--      20261029120700 (8 colunas) + grant; drop table public.chat_reads;
--   E: recriar messages_before_insert() de 20261029120400_chat.sql; revoke insert (client_id) on public.messages from authenticated;
--      alter table public.messages drop constraint messages_sender_client_id_key, drop column client_id;
--   F/G: drop function public.search_public_profiles(text, integer); drop function public.get_public_profile(uuid);
--   H: drop function public.admin_list_users(text, integer, integer, public.app_role, text, uuid, boolean, text) →
--      recriar a de 20261029120800 + grant.
-- =====================================================================================

set lock_timeout = '5s';

-- -------------------------------------------------------------------------------------
-- B) record_push_results — a rota /api/cron/streak-reminder grava o resultado do envio numa chamada
-- -------------------------------------------------------------------------------------
create function public.record_push_results(
  p_ok     uuid[] default '{}',
  p_failed uuid[] default '{}',
  p_gone   uuid[] default '{}'
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_gone   uuid[];
  v_failed uuid[];
  v_ok     uuid[];
  v_n_ok     integer;
  v_n_failed integer;
  v_n_purged integer;
  v_n_gone   integer;
begin
  -- sem assert_active_user: não há usuário (EXECUTE só para service_role)
  if coalesce(cardinality(p_ok), 0) + coalesce(cardinality(p_failed), 0) + coalesce(cardinality(p_gone), 0) > 10000 then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;

  -- null = vazio; elementos nulos ignorados; repetidos contam uma vez; precedência gone > failed > ok (EXCEPT = conjunto)
  v_gone := array(select distinct x from unnest(coalesce(p_gone, '{}'::uuid[])) u(x) where x is not null);
  v_failed := array(select x from unnest(coalesce(p_failed, '{}'::uuid[])) u(x) where x is not null
                    except select g from unnest(v_gone) gg(g));
  v_ok := array(select x from unnest(coalesce(p_ok, '{}'::uuid[])) u(x) where x is not null
                except select g from unnest(v_gone || v_failed) gg(g));

  -- 404/410 do serviço de push: a inscrição morreu
  delete from public.push_subscriptions ps where ps.id = any (v_gone);
  get diagnostics v_n_gone = row_count;

  -- falha transitória: +1 (teto do CHECK), e expurgo de quem chegou a 5
  update public.push_subscriptions ps
     set failure_count = least(ps.failure_count + 1, 1000)
   where ps.id = any (v_failed);
  get diagnostics v_n_failed = row_count;
  delete from public.push_subscriptions ps where ps.id = any (v_failed) and ps.failure_count >= 5;
  get diagnostics v_n_purged = row_count;

  -- sucesso: zera as falhas
  update public.push_subscriptions ps
     set last_success_at = now(), failure_count = 0
   where ps.id = any (v_ok);
  get diagnostics v_n_ok = row_count;

  return jsonb_build_object('ok', v_n_ok, 'failed', v_n_failed, 'purged', v_n_purged, 'gone', v_n_gone);
end;
$$;
comment on function public.record_push_results(uuid[], uuid[], uuid[]) is
  'Serviço (cron de push): p_gone apaga; p_failed faz failure_count + 1 (uma vez por id; teto 1000) e apaga as que chegam a ≥ 5; p_ok grava last_success_at = now() e zera failure_count. Precedência gone > failed > ok; null = vazio; nulos/inexistentes ignorados. Retorna {ok, failed, purged, gone} (linhas afetadas). Erros: INVALID_ARGUMENT (> 10.000 elementos somados).';

-- -------------------------------------------------------------------------------------
-- C) Motivo (p_reason) na auditoria das RPCs admin
-- -------------------------------------------------------------------------------------
-- Interno, puro: SECURITY INVOKER como os demais helpers puros (clean_user_text) — só roda dentro das RPCs admin
-- (SECURITY DEFINER, dono postgres); nenhum papel da API executa.
create function public.normalize_audit_reason(p_reason text)
returns text
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
declare
  v text := nullif(public.clean_user_text(p_reason, false), '');
begin
  if char_length(v) > 500 then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  return v;
end;
$$;
comment on function public.normalize_audit_reason(text) is
  'Interno: motivo do admin para audit_log.details.reason — clean_user_text (NFKC, sem controle/bidi/zero-width, trim); vazio → null; > 500 caracteres → INVALID_ARGUMENT.';

-- delete_user_cascade: + p_details (a linha de auditoria de admin_delete_user leva o motivo).
-- delete_my_account continua chamando com 2 argumentos (plpgsql resolve na execução; o default cobre).
drop function public.delete_user_cascade(uuid, text);
create function public.delete_user_cascade(p_user_id uuid, p_action text, p_details jsonb default '{}'::jsonb)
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

  perform public.write_audit(p_action, 'user', p_user_id::text, coalesce(p_details, '{}'::jsonb));
  delete from auth.users u where u.id = p_user_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  -- tombstone para reaplicar a exclusão após restaurar backup (LGPD)
  insert into private.deleted_accounts (user_id) values (p_user_id)
  on conflict (user_id) do update set deleted_at = excluded.deleted_at;
end;
$$;
comment on function public.delete_user_cascade(uuid, text, jsonb) is
  'Interno: audita (p_action, details = p_details), apaga auth.users (FKs propagam) e grava tombstone em private.deleted_accounts. LAST_ADMIN, NOT_FOUND.';

drop function public.admin_set_role(uuid, public.app_role);
create function public.admin_set_role(p_user_id uuid, p_role public.app_role, p_reason text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_old public.app_role;
  v_reason text;
begin
  perform public.assert_admin();
  v_reason := public.normalize_audit_reason(p_reason);
  if p_user_id is null or p_role is null then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  if p_user_id = auth.uid() then
    raise exception using errcode = 'P0001', message = 'TARGET_IS_SELF';
  end if;
  -- trava os admins para a contagem ser consistente
  perform 1 from public.profiles p where p.role = 'admin' for update;
  select p.role into v_old from public.profiles p where p.id = p_user_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  if v_old = p_role then
    return;
  end if;
  if v_old = 'admin' and (select count(*) from public.profiles p where p.role = 'admin') <= 1 then
    raise exception using errcode = 'P0001', message = 'LAST_ADMIN';
  end if;
  update public.profiles p set role = p_role where p.id = p_user_id;
  perform public.write_audit('user.set_role', 'user', p_user_id::text,
    jsonb_build_object('from', v_old, 'to', p_role)
    || case when v_reason is null then '{}'::jsonb else jsonb_build_object('reason', v_reason) end);
end;
$$;
comment on function public.admin_set_role(uuid, public.app_role, text) is
  'Admin: muda o papel de outra pessoa (nunca o próprio). p_reason (≤ 500, opcional) vai em details.reason. Erros: FORBIDDEN, INVALID_ARGUMENT, TARGET_IS_SELF, NOT_FOUND, LAST_ADMIN.';

drop function public.admin_move_users(uuid[], uuid);
create function public.admin_move_users(p_user_ids uuid[], p_class_id uuid, p_reason text default null)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_from uuid;
  v_count integer := 0;
  v_reason text;
begin
  perform public.assert_admin();
  v_reason := public.normalize_audit_reason(p_reason);
  if p_user_ids is null or cardinality(p_user_ids) = 0 or cardinality(p_user_ids) > 200 then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  if p_class_id is not null and not exists (select 1 from public.classes c where c.id = p_class_id) then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  if exists (select 1 from unnest(p_user_ids) u(id) where not exists (select 1 from public.profiles p where p.id = u.id)) then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;

  for v_uid in select distinct u.id from unnest(p_user_ids) u(id) loop
    select m.class_id into v_from from public.class_members m where m.user_id = v_uid;
    if v_from is not distinct from p_class_id then
      continue;
    end if;
    if p_class_id is null then
      delete from public.class_members m where m.user_id = v_uid;
    else
      insert into public.class_members (user_id, class_id) values (v_uid, p_class_id)
      on conflict (user_id) do update set class_id = excluded.class_id, joined_at = now();
    end if;
    -- "from": null (sem turma) é informação: nada de jsonb_strip_nulls no objeto todo
    perform public.write_audit('user.move_class', 'user', v_uid::text,
      jsonb_build_object('from', v_from, 'to', p_class_id)
      || case when v_reason is null then '{}'::jsonb else jsonb_build_object('reason', v_reason) end);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
comment on function public.admin_move_users(uuid[], uuid, text) is
  'Admin: move até 200 alunos para a turma (null = remove da turma). Retorna quantos mudaram. p_reason (≤ 500, opcional) vai em details.reason de cada linha user.move_class. Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND.';

drop function public.admin_regenerate_invite_code(uuid);
create function public.admin_regenerate_invite_code(p_class_id uuid, p_reason text default null)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_code text;
  v_reason text;
begin
  perform public.assert_admin();
  v_reason := public.normalize_audit_reason(p_reason);
  if p_class_id is null then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  v_code := public.generate_invite_code();
  update public.classes c set invite_code = v_code where c.id = p_class_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  -- o código nunca vai para a auditoria
  perform public.write_audit('class.regenerate_code', 'class', p_class_id::text,
    case when v_reason is null then '{}'::jsonb else jsonb_build_object('reason', v_reason) end);
  return v_code;
end;
$$;
comment on function public.admin_regenerate_invite_code(uuid, text) is
  'Admin: novo código de convite (o antigo deixa de valer; o código não vai para a auditoria). p_reason (≤ 500, opcional) vai em details.reason. Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND.';

drop function public.admin_set_published(text, uuid, boolean);
create function public.admin_set_published(p_entity text, p_id uuid, p_published boolean, p_reason text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_reason text;
  v_found boolean;
begin
  perform public.assert_admin();
  v_reason := public.normalize_audit_reason(p_reason);
  if p_entity is null or p_entity not in ('level', 'stage', 'word', 'sentence') or p_id is null or p_published is null then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  -- auditoria: trigger content_audit (ação <tabela>.update com o diff de published); o motivo vai por um GUC local
  -- da transação, lido pelo trigger, e volta a '' logo depois do UPDATE (não vaza para outra escrita de conteúdo).
  perform set_config('bitenglish.audit_reason', coalesce(v_reason, ''), true);
  if p_entity = 'level' then
    update public.levels t set published = p_published where t.id = p_id;
  elsif p_entity = 'stage' then
    update public.stages t set published = p_published where t.id = p_id;
  elsif p_entity = 'word' then
    update public.words t set published = p_published where t.id = p_id;
  else
    update public.sentences t set published = p_published where t.id = p_id;
  end if;
  v_found := found;
  perform set_config('bitenglish.audit_reason', '', true);
  if not v_found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
end;
$$;
comment on function public.admin_set_published(text, uuid, boolean, text) is
  'Admin: (des)publica level|stage|word|sentence (auditado pelo trigger de conteúdo, uma linha <tabela>.update). p_reason (≤ 500, opcional) vai em details.reason dessa linha. Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND.';

drop function public.admin_delete_user(uuid);
create function public.admin_delete_user(p_user_id uuid, p_reason text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_reason text;
begin
  perform public.assert_admin();
  v_reason := public.normalize_audit_reason(p_reason);
  if p_user_id is null then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  perform public.delete_user_cascade(p_user_id, 'user.delete',
    case when v_reason is null then '{}'::jsonb else jsonb_build_object('reason', v_reason) end);
end;
$$;
comment on function public.admin_delete_user(uuid, text) is
  'Admin: exclui a conta (mesmo caminho de delete_my_account). p_reason (≤ 500, opcional) vai em details.reason da linha user.delete. Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND, LAST_ADMIN.';

drop function public.admin_update_settings(jsonb);
create function public.admin_update_settings(p_patch jsonb, p_reason text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_int_keys constant text[] := array[
    'default_daily_goal_minutes', 'chat_max_per_minute', 'chat_max_per_day', 'chat_max_length',
    'xp_game_base', 'xp_per_correct', 'xp_game_cap', 'xp_perfect_bonus', 'xp_daily_cap', 'ai_daily_limit'];
  c_date_keys constant text[] := array['season_start', 'season_end'];
  v_key text;
  v_val jsonb;
  v_before jsonb;
  v_after jsonb;
  v_new public.settings%rowtype;
  v_reason text;
begin
  perform public.assert_admin();
  v_reason := public.normalize_audit_reason(p_reason);
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' or p_patch = '{}'::jsonb then
    raise exception using errcode = 'P0001', message = 'SETTINGS_INVALID';
  end if;

  for v_key, v_val in select e.key, e.value from jsonb_each(p_patch) e loop
    if v_key = any (c_int_keys) then
      if jsonb_typeof(v_val) <> 'number' or (v_val #>> '{}') !~ '^-?[0-9]+$' then
        raise exception using errcode = 'P0001', message = 'SETTINGS_INVALID', detail = jsonb_build_object('key', v_key)::text;
      end if;
    elsif v_key = any (c_date_keys) then
      if jsonb_typeof(v_val) <> 'string' or (v_val #>> '{}') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
        raise exception using errcode = 'P0001', message = 'SETTINGS_INVALID', detail = jsonb_build_object('key', v_key)::text;
      end if;
    elsif v_key = 'season_name' then
      if jsonb_typeof(v_val) <> 'string' then
        raise exception using errcode = 'P0001', message = 'SETTINGS_INVALID', detail = jsonb_build_object('key', v_key)::text;
      end if;
    elsif v_key = 'ai_tutor_enabled' then
      if jsonb_typeof(v_val) <> 'boolean' then
        raise exception using errcode = 'P0001', message = 'SETTINGS_INVALID', detail = jsonb_build_object('key', v_key)::text;
      end if;
    else
      raise exception using errcode = 'P0001', message = 'SETTINGS_INVALID', detail = jsonb_build_object('key', v_key)::text;
    end if;
  end loop;

  select to_jsonb(s) into v_before from public.settings s where s.id = 1 for update;

  begin
    v_new := jsonb_populate_record(null::public.settings, v_before || p_patch);
    update public.settings s
       set season_name = btrim(v_new.season_name),
           season_start = v_new.season_start,
           season_end = v_new.season_end,
           default_daily_goal_minutes = v_new.default_daily_goal_minutes,
           chat_max_per_minute = v_new.chat_max_per_minute,
           chat_max_per_day = v_new.chat_max_per_day,
           chat_max_length = v_new.chat_max_length,
           ai_tutor_enabled = v_new.ai_tutor_enabled,
           ai_daily_limit = v_new.ai_daily_limit,
           xp_game_base = v_new.xp_game_base,
           xp_per_correct = v_new.xp_per_correct,
           xp_game_cap = v_new.xp_game_cap,
           xp_perfect_bonus = v_new.xp_perfect_bonus,
           xp_daily_cap = v_new.xp_daily_cap,
           updated_by = auth.uid()
     where s.id = 1;
  exception
    when check_violation or not_null_violation or numeric_value_out_of_range
      or invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
      raise exception using errcode = 'P0001', message = 'SETTINGS_INVALID';
  end;

  select to_jsonb(s) into v_after from public.settings s where s.id = 1;
  perform public.write_audit('settings.update', 'settings', '1', jsonb_build_object(
    'changes', (select jsonb_object_agg(k, jsonb_build_array(v_before -> k, v_after -> k))
                  from jsonb_object_keys(p_patch) k))
    || case when v_reason is null then '{}'::jsonb else jsonb_build_object('reason', v_reason) end);
  return v_after;
end;
$$;
comment on function public.admin_update_settings(jsonb, text) is
  'Admin: aplica patch parcial em settings (só chaves conhecidas, tipos e faixas válidas). p_reason (≤ 500, opcional) vai em details.reason (junto de changes). Erros: FORBIDDEN, INVALID_ARGUMENT (motivo > 500), SETTINGS_INVALID.';

-- content_audit: mesmo corpo de 20261029120200_content.sql + "reason" (GUC local gravado por admin_set_published).
create or replace function public.content_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_target text;
  v_details jsonb;
  v_reason text := nullif(current_setting('bitenglish.audit_reason', true), '');
begin
  if auth.uid() is null then
    return null;
  end if;

  v_target := coalesce(
    v_row ->> 'id',
    v_row ->> 'code',
    case when v_row ? 'stage_id' and v_row ? 'word_id' then (v_row ->> 'stage_id') || ':' || (v_row ->> 'word_id') end
  );

  if tg_op = 'UPDATE' then
    select coalesce(jsonb_object_agg(n.key, jsonb_build_array(v_old -> n.key, n.value)), '{}'::jsonb)
      into v_details
      from jsonb_each(v_new) n
     where n.key <> 'updated_at' and (v_old -> n.key) is distinct from n.value;
    if v_details = '{}'::jsonb then
      return null;
    end if;
    v_details := jsonb_build_object('changes', v_details);
  elsif tg_op = 'INSERT' then
    v_details := jsonb_build_object('row', v_new);
  else
    v_details := jsonb_build_object('row', v_old);
  end if;

  if v_reason is not null then
    v_details := v_details || jsonb_build_object('reason', v_reason);
  end if;

  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), tg_table_name || '.' || lower(tg_op), tg_table_name, v_target, v_details);
  return null;
end;
$$;
comment on function public.content_audit() is
  'Trigger AFTER I/U/D em conteúdo e profanity_terms: grava audit_log (ação <tabela>.<op>) quando auth.uid() não é nulo; acrescenta details.reason quando o GUC local bitenglish.audit_reason não é vazio (admin_set_published).';

-- -------------------------------------------------------------------------------------
-- D) chat_reads — marcador de leitura por usuário × sala (chat_members.last_read_at não serve: só existe para DMs)
-- -------------------------------------------------------------------------------------
create table public.chat_reads (
  user_id      uuid not null references public.profiles (id) on delete cascade,
  room_id      uuid not null references public.chat_rooms (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  constraint chat_reads_pkey primary key (user_id, room_id)
);
comment on table public.chat_reads is
  'Até quando o usuário leu cada sala (geral, turma, DM). Gravada só por mark_room_read() (monotônica); lida por get_my_chat_rooms() (unread_count). Sem privilégio para os papéis da API.';
comment on column public.chat_reads.last_read_at is 'Marco de leitura (greatest(atual, now())); faz o papel de updated_at.';

-- FK cascade de chat_rooms (DM apagada, turma apagada). A PK (user_id, room_id) atende a leitura de get_my_chat_rooms
-- e a FK de profiles.
create index chat_reads_room_id_idx on public.chat_reads (room_id);

alter table public.chat_reads enable row level security;
-- sem policies; sem privilégio para anon/authenticated/service_role (só as RPCs SECURITY DEFINER leem/escrevem)
revoke all on public.chat_reads from anon, authenticated, service_role;

create function public.mark_room_read(p_room_id uuid)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_kind public.room_kind;
  v_class uuid;
  v_at timestamptz;
begin
  v_uid := public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5); suspenso pode
  if p_room_id is null then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  -- só as salas do próprio usuário: geral, a da sua turma, DM em que participa (admin também: lê DMs alheias para
  -- moderar, mas não marca leitura nelas). Sala inexistente = mesma resposta.
  select r.kind, r.class_id into v_kind, v_class from public.chat_rooms r where r.id = p_room_id;
  if not found
     or (v_kind = 'class' and not exists (
           select 1 from public.class_members m where m.user_id = v_uid and m.class_id = v_class))
     or (v_kind = 'direct' and not exists (
           select 1 from public.chat_members cm where cm.room_id = p_room_id and cm.user_id = v_uid)) then
    raise exception using errcode = 'P0001', message = 'CHAT_ROOM_FORBIDDEN';
  end if;

  insert into public.chat_reads as cr (user_id, room_id, last_read_at)
  values (v_uid, p_room_id, now())
  on conflict (user_id, room_id) do update
    set last_read_at = greatest(cr.last_read_at, excluded.last_read_at)
  returning cr.last_read_at into v_at;
  return v_at;
end;
$$;
comment on function public.mark_room_read(uuid) is
  'Marca a sala como lida até agora (upsert monotônico em chat_reads) e devolve o marco gravado. Só salas do próprio usuário (geral, sua turma, DM em que participa); suspenso pode. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT, CHAT_ROOM_FORBIDDEN.';

drop function public.get_my_chat_rooms();
create function public.get_my_chat_rooms()
returns table (
  room_id                uuid,
  kind                   public.room_kind,
  title                  text,
  class_id               uuid,
  other_user_id          uuid,
  other_display_name     text,
  other_avatar_key       text,
  last_message_at        timestamptz,
  last_message_preview   text,
  last_message_sender_id uuid,
  unread_count           integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_blocked uuid[];
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)
  -- "mensagem visível" = remetente não bloqueado pelo chamador (a UI esconde as dos bloqueados)
  v_blocked := array(select b.blocked_id from public.blocks b where b.blocker_id = v_uid);
  return query
  with rooms as (
    select r.id, r.kind, 'Geral'::text as title, null::uuid as class_id, null::uuid as other_id, 0 as sort_group,
           (select p0.created_at from public.profiles p0 where p0.id = v_uid) as base_at
      from public.chat_rooms r
     where r.kind = 'general'
    union all
    select r.id, r.kind, c.name, c.id, null::uuid, 1, m.joined_at
      from public.class_members m
      join public.chat_rooms r on r.class_id = m.class_id
      join public.classes c on c.id = m.class_id
     where m.user_id = v_uid
    union all
    select r.id, r.kind, null::text, null::uuid,
           (select cm2.user_id from public.chat_members cm2 where cm2.room_id = r.id and cm2.user_id <> v_uid limit 1), 2,
           cm.joined_at
      from public.chat_members cm
      join public.chat_rooms r on r.id = cm.room_id and r.kind = 'direct'
     where cm.user_id = v_uid
  )
  select rm.id, rm.kind, coalesce(rm.title, p.display_name, 'Usuário removido'), rm.class_id,
         rm.other_id, p.display_name, p.avatar_key,
         lm.created_at,
         case when lm.deleted_at is null then left(lm.body, 120) end,
         lm.sender_id,
         uc.n
    from rooms rm
    left join public.profiles p on p.id = rm.other_id
    left join public.chat_reads cr on cr.user_id = v_uid and cr.room_id = rm.id
    -- última mensagem visível: messages_room_created_idx (room_id, created_at desc), para na 1ª visível
    left join lateral (
      select msg.created_at, msg.body, msg.sender_id, msg.deleted_at
        from public.messages msg
       where msg.room_id = rm.id
         and (msg.sender_id is null or msg.sender_id <> all (v_blocked))
       order by msg.created_at desc
       limit 1
    ) lm on true
    -- não lidas: faixa (room_id, created_at > marco) no mesmo índice, no máximo 100 linhas (100 = "100 ou mais").
    -- O "order by" é de propósito: sem ele, com o valor real do marco (custom plan) o planner preferiu Limit + Seq Scan
    -- em messages (148 mil linhas lidas com 200 mil na geral); com ele, o caminho é o Index Scan do índice da sala.
    cross join lateral (
      select count(*)::integer as n
        from (select 1
                from public.messages msg
               where msg.room_id = rm.id
                 and msg.created_at > coalesce(cr.last_read_at, rm.base_at)
                 and msg.deleted_at is null
                 and msg.sender_id is distinct from v_uid
                 and (msg.sender_id is null or msg.sender_id <> all (v_blocked))
               order by msg.created_at desc
               limit 100) x
    ) uc
   order by rm.sort_group, lm.created_at desc nulls last, rm.id;
end;
$$;
comment on function public.get_my_chat_rooms() is
  'Salas do usuário: geral, turma e DMs (com o outro participante) + última mensagem visível (remetente não bloqueado pelo chamador: last_message_at, last_message_preview = left(body, 120) ou null se apagada, last_message_sender_id) e unread_count (visíveis, não apagadas, de outros, depois do marco chat_reads ou da entrada na sala; teto 100). Erros: AUTH_REQUIRED, ACCOUNT_BANNED.';

-- -------------------------------------------------------------------------------------
-- E) messages.client_id — reenvio idempotente
-- -------------------------------------------------------------------------------------
alter table public.messages add column client_id uuid;
alter table public.messages add constraint messages_sender_client_id_key unique (sender_id, client_id);   -- nulos não colidem
comment on column public.messages.client_id is
  'Id gerado pelo cliente para o reenvio idempotente: o trigger ignora (no-op) um INSERT do mesmo remetente com client_id já gravado; corrida → 23505 (messages_sender_client_id_key).';

-- Moderação na escrita: mesmo corpo e ordem de 20261029120400_chat.sql + o no-op de reenvio logo depois de ACCOUNT_BANNED.
create or replace function public.messages_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_kind public.room_kind;
  v_max_len smallint;
  v_per_min smallint;
  v_per_day smallint;
  v_day_start timestamptz;
begin
  -- AUTH_REQUIRED (inclui JWT de conta excluída) e ACCOUNT_BANNED (D-A5)
  perform public.assert_active_user();

  -- reenvio (mesmo remetente + mesmo client_id já gravado): o INSERT vira no-op — sem erro, sem linha nova e sem
  -- contar nos limites; vale mesmo suspenso ou no limite por minuto. Corrida de 2 reenvios simultâneos → 23505.
  if new.client_id is not null and exists (
       select 1 from public.messages m where m.sender_id = v_uid and m.client_id = new.client_id) then
    return null;
  end if;

  new.sender_id := v_uid;
  new.created_at := now();
  new.deleted_at := null;
  new.deleted_by := null;

  -- suspensão bloqueia só o chat (D-A5)
  if exists (select 1 from public.profiles p where p.id = v_uid and p.suspended_until > now()) then
    raise exception using errcode = 'P0001', message = 'CHAT_SUSPENDED';
  end if;
  if not public.can_access_room(new.room_id) then
    raise exception using errcode = 'P0001', message = 'CHAT_ROOM_FORBIDDEN';
  end if;

  select r.kind into v_kind from public.chat_rooms r where r.id = new.room_id;
  -- DM: só os 2 participantes escrevem (admin lê para moderar, mas não escreve em DM alheia)
  if v_kind = 'direct' and not exists (
    select 1 from public.chat_members m where m.room_id = new.room_id and m.user_id = v_uid) then
    raise exception using errcode = 'P0001', message = 'CHAT_ROOM_FORBIDDEN';
  end if;
  if v_kind = 'direct' and exists (
    select 1
    from public.chat_members m
    join public.blocks b
      on (b.blocker_id = v_uid and b.blocked_id = m.user_id)
      or (b.blocker_id = m.user_id and b.blocked_id = v_uid)
    where m.room_id = new.room_id and m.user_id <> v_uid
  ) then
    raise exception using errcode = 'P0001', message = 'DM_UNAVAILABLE';   -- não revela o bloqueio
  end if;

  new.body := public.clean_user_text(new.body, true);   -- NFKC, sem controle/bidi/zero-width
  if new.body = '' then
    raise exception using errcode = 'P0001', message = 'CHAT_EMPTY';
  end if;

  select s.chat_max_length, s.chat_max_per_minute, s.chat_max_per_day
    into v_max_len, v_per_min, v_per_day
    from public.settings s where s.id = 1;

  if char_length(new.body) > coalesce(v_max_len, 500) then
    raise exception using errcode = 'P0001', message = 'CHAT_TOO_LONG';
  end if;

  -- serializa os envios do mesmo usuário para o limite ser exato
  perform pg_advisory_xact_lock(hashtextextended('chat:' || v_uid::text, 0));

  if (select count(*) from public.messages m
       where m.sender_id = v_uid and m.created_at > now() - interval '60 seconds') >= coalesce(v_per_min, 20) then
    raise exception using errcode = 'P0001', message = 'CHAT_RATE_MINUTE';
  end if;

  v_day_start := public.app_today()::timestamp at time zone 'America/Sao_Paulo';
  if (select count(*) from public.messages m
       where m.sender_id = v_uid and m.created_at >= v_day_start) >= coalesce(v_per_day, 300) then
    raise exception using errcode = 'P0001', message = 'CHAT_RATE_DAY';
  end if;

  if public.contains_contact_info(new.body) then
    raise exception using errcode = 'P0001', message = 'CHAT_CONTACT_BLOCKED';
  end if;

  if public.contains_profanity(new.body) then
    raise exception using errcode = 'P0001', message = 'CHAT_PROFANITY';
  end if;

  return new;
end;
$$;
comment on function public.messages_before_insert() is
  'Trigger BEFORE INSERT em messages: AUTH_REQUIRED → ACCOUNT_BANNED → (reenvio com client_id já gravado: no-op) → CHAT_SUSPENDED → CHAT_ROOM_FORBIDDEN → DM_UNAVAILABLE → CHAT_EMPTY → CHAT_TOO_LONG → CHAT_RATE_MINUTE → CHAT_RATE_DAY → CHAT_CONTACT_BLOCKED → CHAT_PROFANITY.';

-- -------------------------------------------------------------------------------------
-- F) search_public_profiles — "Nova mensagem privada": busca de pessoas por nome (só dados públicos)
-- Custo: Seq Scan em profiles (~1.000 linhas no MVP, < 1 ms). Gatilho para índice GIN pg_trgm sobre
-- unaccent(lower(display_name)) (exige wrapper immutable): > 50 mil perfis.
-- -------------------------------------------------------------------------------------
create function public.search_public_profiles(p_query text, p_limit integer default 20)
returns table (id uuid, display_name text, avatar_key text)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid;
  v_q text;
  v_esc text;
begin
  v_uid := public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)
  v_q := regexp_replace(public.clean_user_text(p_query, false), '\s+', ' ', 'g');
  if char_length(v_q) not between 2 and 40 then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  if p_limit is null or p_limit not between 1 and 50 then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  -- forma de 2 argumentos: não depende do search_path para achar o dicionário
  v_q := extensions.unaccent('extensions.unaccent'::regdictionary, lower(v_q));
  v_esc := replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_');

  return query
    select p.id, p.display_name, p.avatar_key
      from public.profiles p
      cross join lateral (
        select extensions.unaccent('extensions.unaccent'::regdictionary, lower(p.display_name)) as norm
      ) n
     where n.norm like '%' || v_esc || '%'
       and p.id <> v_uid
       and not public.is_banned(p.id)
       and not exists (
         select 1 from public.blocks b
          where (b.blocker_id = v_uid and b.blocked_id = p.id)
             or (b.blocker_id = p.id and b.blocked_id = v_uid))
     order by n.norm like v_esc || '%' desc, lower(p.display_name), p.id
     limit p_limit;
end;
$$;
comment on function public.search_public_profiles(text, integer) is
  'Busca pessoas pelo nome (contém o termo, sem acento/caixa; quem começa com o termo primeiro, depois nome e id). Só id, display_name, avatar_key. Exclui o chamador, banidos e bloqueios nos dois sentidos. p_query 2..40 caracteres (limpo, espaços colapsados), p_limit 1..50. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT.';

-- -------------------------------------------------------------------------------------
-- G) get_public_profile — perfil público de um aluno (/u/[id])
-- -------------------------------------------------------------------------------------
create function public.get_public_profile(p_profile_id uuid)
returns table (
  id                  uuid,
  display_name        text,
  avatar_key          text,
  level               integer,
  class_id            uuid,
  class_name          text,
  class_emblem_symbol text,
  class_emblem_color  text,
  achievements        text[],
  blocked_by_me       boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid;
begin
  v_uid := public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)
  if p_profile_id is null then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  -- 0 linhas para perfil inexistente ou banido (404 no frontend). Nunca revela se o perfil bloqueou o chamador.
  return query
    select p.id, p.display_name, p.avatar_key,
           public.level_for_xp(coalesce(us.xp_total, 0)),
           c.id, c.name, c.emblem_symbol, c.emblem_color,
           coalesce((select array_agg(ua.achievement_code order by a.sort_order, a.code)
                       from public.user_achievements ua
                       join public.achievements a on a.code = ua.achievement_code
                      where ua.user_id = p.id), '{}'::text[]),
           exists (select 1 from public.blocks b where b.blocker_id = v_uid and b.blocked_id = p.id)
      from public.profiles p
      left join public.user_stats us on us.user_id = p.id
      left join public.class_members m on m.user_id = p.id
      left join public.classes c on c.id = m.class_id
     where p.id = p_profile_id
       and not public.is_banned(p.id);
end;
$$;
comment on function public.get_public_profile(uuid) is
  'Perfil público: nome, avatar, nível (level_for_xp; sem XP), turma (id, nome, emblema; nunca invite_code), códigos de conquistas na ordem de achievements.sort_order (sem datas) e blocked_by_me. 0 linhas se o perfil não existe ou está banido. Funciona para o próprio perfil. Erros: AUTH_REQUIRED, ACCOUNT_BANNED, INVALID_ARGUMENT.';

-- -------------------------------------------------------------------------------------
-- H) admin_list_users — filtros, ordem, busca por id e total_count (Admin › Pessoas sem varredura em memória)
-- -------------------------------------------------------------------------------------
drop function public.admin_list_users(text, integer, integer);
create function public.admin_list_users(
  p_search   text default null,
  p_limit    integer default 50,
  p_offset   integer default 0,
  p_role     public.app_role default null,
  p_status   text default null,
  p_class_id uuid default null,
  p_no_class boolean default false,
  p_order    text default 'created_at'
)
returns table (
  id               uuid,
  email            text,
  display_name     text,
  avatar_key       text,
  role             public.app_role,
  class_id         uuid,
  class_name       text,
  created_at       timestamptz,
  last_sign_in_at  timestamptz,
  suspended_until  timestamptz,
  banned           boolean,
  xp_total         integer,
  current_streak   integer,
  last_active_date date,
  total_count      bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
  v_pattern text;
  v_id uuid;
  v_prefix text;
  v_no_class boolean := coalesce(p_no_class, false);
begin
  perform public.assert_admin();
  if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset < 0
     or char_length(coalesce(p_search, '')) > 100
     or (p_status is not null and p_status not in ('active', 'suspended', 'banned'))
     or p_order is null or p_order not in ('created_at', 'last_sign_in', 'display_name')
     or (p_class_id is not null and v_no_class) then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  if v_search is not null then
    v_pattern := '%' || replace(replace(replace(v_search, '\', '\\'), '%', '\%'), '_', '\_') || '%';
    -- UUID completo → igualdade; ≥ 8 caracteres só de [0-9a-f-] → prefixo de id::text
    if v_search ~* '^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$' then
      v_id := v_search::uuid;
    elsif char_length(v_search) >= 8 and v_search ~* '^[0-9a-f-]+$' then
      v_prefix := lower(v_search);
    end if;
  end if;

  return query
    select p.id, u.email::text, p.display_name, p.avatar_key, p.role, m.class_id, c.name,
           p.created_at, u.last_sign_in_at,
           case when p.suspended_until > now() then p.suspended_until end,
           bn.banned, coalesce(us.xp_total, 0), coalesce(s.current, 0), s.last_active_date,
           count(*) over ()
      from public.profiles p
      join auth.users u on u.id = p.id
      cross join lateral (select public.is_banned(p.id) as banned) bn
      left join public.class_members m on m.user_id = p.id
      left join public.classes c on c.id = m.class_id
      left join public.user_stats us on us.user_id = p.id
      left join public.streaks s on s.user_id = p.id
     where (v_search is null
            or p.display_name ilike v_pattern
            or u.email ilike v_pattern
            or p.id = v_id
            or (v_prefix is not null and p.id::text like v_prefix || '%'))
       and (p_role is null or p.role = p_role)
       and (p_status is null
            or (p_status = 'banned' and bn.banned)
            or (p_status = 'suspended' and not bn.banned and p.suspended_until > now())
            or (p_status = 'active' and not bn.banned and not coalesce(p.suspended_until > now(), false)))
       and (p_class_id is null or m.class_id = p_class_id)
       and (not v_no_class or m.user_id is null)
     order by case when p_order = 'created_at' then p.created_at end desc,
              case when p_order = 'last_sign_in' then u.last_sign_in_at end desc nulls last,
              case when p_order in ('last_sign_in', 'display_name') then lower(p.display_name) end,
              p.id
     limit p_limit offset p_offset;
end;
$$;
comment on function public.admin_list_users(text, integer, integer, public.app_role, text, uuid, boolean, text) is
  'Admin: lista pessoas (com e-mail de auth.users), ≤ 100 por página + total_count (antes do limit/offset). Busca: ilike em nome/e-mail, UUID completo → id, ≥ 8 caracteres de [0-9a-f-] → prefixo do id. Filtros: p_role, p_status (active|suspended|banned), p_class_id ou p_no_class. p_order: created_at (desc) | last_sign_in (desc, nulos no fim) | display_name. Sem auditoria (leitura). Erros: AUTH_REQUIRED, FORBIDDEN, INVALID_ARGUMENT.';

-- -------------------------------------------------------------------------------------
-- GRANTs das funções novas/recriadas (nascem fechadas pelos default privileges; nada para anon)
-- -------------------------------------------------------------------------------------
revoke all on function public.record_push_results(uuid[], uuid[], uuid[]) from public, anon, authenticated;
revoke all on function public.normalize_audit_reason(text) from public, anon, authenticated, service_role;
revoke all on function public.delete_user_cascade(uuid, text, jsonb) from public, anon, authenticated, service_role;

grant execute on function public.record_push_results(uuid[], uuid[], uuid[]) to service_role;

grant execute on function public.mark_room_read(uuid) to authenticated;
grant execute on function public.get_my_chat_rooms() to authenticated;
grant execute on function public.search_public_profiles(text, integer) to authenticated;
grant execute on function public.get_public_profile(uuid) to authenticated;

grant execute on function public.admin_set_role(uuid, public.app_role, text) to authenticated;
grant execute on function public.admin_move_users(uuid[], uuid, text) to authenticated;
grant execute on function public.admin_regenerate_invite_code(uuid, text) to authenticated;
grant execute on function public.admin_set_published(text, uuid, boolean, text) to authenticated;
grant execute on function public.admin_delete_user(uuid, text) to authenticated;
grant execute on function public.admin_update_settings(jsonb, text) to authenticated;
grant execute on function public.admin_list_users(text, integer, integer, public.app_role, text, uuid, boolean, text) to authenticated;

-- messages: INSERT por coluna continua só em room_id, body e agora client_id (sender_id forçado pelo trigger; nenhum UPDATE)
grant insert (client_id) on public.messages to authenticated;

-- -------------------------------------------------------------------------------------
-- A) service_role sem DML em public (por último, depois da tabela nova)
-- Causa: com auto_expose_new_tables = false (config.toml, SR-DA-03) a CLI cria o default ACL de postgres em public
-- dando à service_role só Dxtm em tabelas (TRUNCATE, REFERENCES, TRIGGER, MAINTAIN) e w em sequências; no projeto
-- hospedado dependeria do botão "expor novas tabelas". Decisão: mínimo privilégio explícito e determinístico — a secret
-- key só usa RPCs (EXECUTE: claim_streak_reminder_targets, purge_expired_data, award_weekly_class_champions,
-- record_push_results).
-- -------------------------------------------------------------------------------------
revoke all on all tables    in schema public from service_role;
revoke all on all sequences in schema public from service_role;
alter default privileges for role postgres in schema public revoke all on tables    from service_role;
alter default privileges for role postgres in schema public revoke all on sequences from service_role;

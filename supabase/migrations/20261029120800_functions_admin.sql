-- =====================================================================================
-- BitEnglish · 20261029120800_functions_admin.sql
-- RPCs da área Admin. Todas: AUTH_REQUIRED se anônimo, FORBIDDEN se não admin, e gravam
-- audit_log (exceto as leituras admin_list_users, admin_list_classes e admin_list_xp_anomalies;
-- admin_set_published é auditado pelo trigger de conteúdo, uma linha por alteração).
--
-- Rollback: drop function de cada função deste arquivo.
-- =====================================================================================

-- Interno: exige admin.
create or replace function public.assert_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception using errcode = 'P0001', message = 'AUTH_REQUIRED';
  end if;
  if not public.is_admin() then
    raise exception using errcode = 'P0001', message = 'FORBIDDEN';
  end if;
end;
$$;
comment on function public.assert_admin() is 'Interno: AUTH_REQUIRED/FORBIDDEN se o chamador não for admin.';

-- -------------------------------------------------------------------------------------
-- Pessoas
-- -------------------------------------------------------------------------------------
create or replace function public.admin_set_role(p_user_id uuid, p_role public.app_role)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_old public.app_role;
begin
  perform public.assert_admin();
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
  perform public.write_audit('user.set_role', 'user', p_user_id::text, jsonb_build_object('from', v_old, 'to', p_role));
end;
$$;
comment on function public.admin_set_role(uuid, public.app_role) is 'Admin: muda o papel de outra pessoa (nunca o próprio). Erros: FORBIDDEN, INVALID_ARGUMENT, TARGET_IS_SELF, NOT_FOUND, LAST_ADMIN.';

create or replace function public.admin_move_users(p_user_ids uuid[], p_class_id uuid)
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
begin
  perform public.assert_admin();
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
    perform public.write_audit('user.move_class', 'user', v_uid::text, jsonb_build_object('from', v_from, 'to', p_class_id));
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
comment on function public.admin_move_users(uuid[], uuid) is
  'Admin: move até 200 alunos para a turma (null = remove da turma). Retorna quantos mudaram. Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND.';

create or replace function public.admin_suspend_user(p_user_id uuid, p_until timestamptz, p_reason text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  perform public.assert_admin();
  if p_user_id is null or p_until is null or p_until <= now() or p_until > now() + interval '365 days'
     or char_length(v_reason) not between 1 and 500 or p_user_id = auth.uid() then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  if exists (select 1 from public.profiles p where p.id = p_user_id and p.role = 'admin') then
    raise exception using errcode = 'P0001', message = 'TARGET_IS_ADMIN';
  end if;
  -- substitui suspensão ativa anterior
  update public.bans b set revoked_at = now(), revoked_by = auth.uid()
   where b.user_id = p_user_id and b.kind = 'suspension' and b.revoked_at is null;
  insert into public.bans (user_id, kind, reason, expires_at, created_by)
  values (p_user_id, 'suspension', v_reason, p_until, auth.uid());
  update public.profiles p set suspended_until = p_until where p.id = p_user_id;
  perform public.write_audit('user.suspend', 'user', p_user_id::text, jsonb_build_object('until', p_until, 'reason', v_reason));
end;
$$;
comment on function public.admin_suspend_user(uuid, timestamptz, text) is
  'Admin: suspende o chat até p_until (≤ 365 dias); não a si nem outro admin. Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND, TARGET_IS_ADMIN.';

create or replace function public.admin_lift_suspension(p_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  if p_user_id is null then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  update public.profiles p set suspended_until = null where p.id = p_user_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  update public.bans b set revoked_at = now(), revoked_by = auth.uid()
   where b.user_id = p_user_id and b.kind = 'suspension' and b.revoked_at is null;
  perform public.write_audit('user.lift_suspension', 'user', p_user_id::text, '{}'::jsonb);
end;
$$;
comment on function public.admin_lift_suspension(uuid) is 'Admin: encerra a suspensão. Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND.';

create or replace function public.admin_ban_user(p_user_id uuid, p_reason text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  perform public.assert_admin();
  if p_user_id is null or char_length(v_reason) not between 1 and 500 or p_user_id = auth.uid() then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  if exists (select 1 from public.profiles p where p.id = p_user_id and p.role = 'admin') then
    raise exception using errcode = 'P0001', message = 'TARGET_IS_ADMIN';
  end if;
  if public.is_banned(p_user_id) then
    return;   -- idempotente
  end if;
  insert into public.bans (user_id, kind, reason, expires_at, created_by)
  values (p_user_id, 'ban', v_reason, null, auth.uid());
  perform public.write_audit('user.ban', 'user', p_user_id::text, jsonb_build_object('reason', v_reason));
end;
$$;
comment on function public.admin_ban_user(uuid, text) is
  'Admin: ban permanente (sem chat, sem jogos, fora do ranking); não a si nem outro admin. Idempotente. Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND, TARGET_IS_ADMIN.';

create or replace function public.admin_unban_user(p_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  perform public.assert_admin();
  if p_user_id is null then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  update public.bans b set revoked_at = now(), revoked_by = auth.uid()
   where b.user_id = p_user_id and b.kind = 'ban' and b.revoked_at is null;
  get diagnostics v_count = row_count;
  if v_count > 0 then
    perform public.write_audit('user.unban', 'user', p_user_id::text, jsonb_build_object('revoked', v_count));
  end if;
end;
$$;
comment on function public.admin_unban_user(uuid) is 'Admin: revoga bans ativos (idempotente). Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND.';

create or replace function public.admin_list_users(p_search text default null, p_limit integer default 50, p_offset integer default 0)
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
  last_active_date date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_pattern text;
begin
  perform public.assert_admin();
  if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset < 0
     or char_length(coalesce(p_search, '')) > 100 then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  if nullif(btrim(coalesce(p_search, '')), '') is not null then
    v_pattern := '%' || replace(replace(replace(btrim(p_search), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  end if;
  return query
    select p.id, u.email::text, p.display_name, p.avatar_key, p.role, m.class_id, c.name,
           p.created_at, u.last_sign_in_at,
           case when p.suspended_until > now() then p.suspended_until end,
           public.is_banned(p.id), coalesce(us.xp_total, 0), coalesce(s.current, 0), s.last_active_date
      from public.profiles p
      join auth.users u on u.id = p.id
      left join public.class_members m on m.user_id = p.id
      left join public.classes c on c.id = m.class_id
      left join public.user_stats us on us.user_id = p.id
      left join public.streaks s on s.user_id = p.id
     where v_pattern is null
        or p.display_name ilike v_pattern
        or u.email ilike v_pattern
     order by p.created_at desc, p.id
     limit p_limit offset p_offset;
end;
$$;
comment on function public.admin_list_users(text, integer, integer) is
  'Admin: lista pessoas (com e-mail de auth.users), busca ilike em nome/e-mail, ≤ 100 por página. Sem auditoria (leitura).';

create or replace function public.admin_delete_user(p_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  if p_user_id is null then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  perform public.delete_user_cascade(p_user_id, 'user.delete');
end;
$$;
comment on function public.admin_delete_user(uuid) is 'Admin: exclui a conta (mesmo caminho de delete_my_account). Erros: FORBIDDEN, NOT_FOUND, LAST_ADMIN.';

-- -------------------------------------------------------------------------------------
-- Moderação do chat
-- -------------------------------------------------------------------------------------
create or replace function public.admin_delete_message(p_message_id uuid, p_reason text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_msg public.messages%rowtype;
  v_reason text := nullif(public.clean_user_text(p_reason, false), '');
begin
  perform public.assert_admin();
  if p_message_id is null or char_length(coalesce(v_reason, '')) > 200 then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  select * into v_msg from public.messages m where m.id = p_message_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  if v_msg.deleted_at is not null then
    return;   -- idempotente
  end if;
  -- texto original só em moderated_messages (some junto com a mensagem na retenção)
  insert into public.moderated_messages (message_id, original_body, reason, deleted_by)
  values (v_msg.id, v_msg.body, v_reason, auth.uid())
  on conflict (message_id) do update
    set original_body = excluded.original_body, reason = excluded.reason,
        deleted_by = excluded.deleted_by, deleted_at = now();
  update public.messages m
     set body = '', deleted_at = now(), deleted_by = auth.uid()
   where m.id = v_msg.id;
  -- auditoria só com ids (nenhum texto de mensagem)
  perform public.write_audit('message.delete', 'message', v_msg.id::text, jsonb_build_object(
    'room_id', v_msg.room_id, 'sender_id', v_msg.sender_id, 'has_reason', v_reason is not null));
end;
$$;
comment on function public.admin_delete_message(uuid, text) is
  'Admin: apaga logicamente (body = '''', deleted_at); texto original em moderated_messages; auditoria só com ids. Erros: FORBIDDEN, INVALID_ARGUMENT (motivo > 200), NOT_FOUND.';

create or replace function public.admin_restore_message(p_message_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_msg public.messages%rowtype;
  v_body text;
begin
  perform public.assert_admin();
  if p_message_id is null then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  select * into v_msg from public.messages m where m.id = p_message_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  if v_msg.deleted_at is null then
    return;   -- nada a restaurar
  end if;
  delete from public.moderated_messages mm where mm.message_id = p_message_id
  returning mm.original_body into v_body;
  if v_body is null then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  update public.messages m set body = v_body, deleted_at = null, deleted_by = null where m.id = v_msg.id;
  perform public.write_audit('message.restore', 'message', v_msg.id::text,
    jsonb_build_object('room_id', v_msg.room_id, 'sender_id', v_msg.sender_id));
end;
$$;
comment on function public.admin_restore_message(uuid) is
  'Admin: restaura mensagem apagada a partir de moderated_messages (e apaga a cópia). Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND.';

create or replace function public.admin_resolve_report(p_report_id uuid, p_status public.report_status, p_note text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_old public.report_status;
begin
  perform public.assert_admin();
  if p_report_id is null or p_status is null or char_length(coalesce(p_note, '')) > 1000 then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  select r.status into v_old from public.reports r where r.id = p_report_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  update public.reports r
     set status = p_status,
         resolution_note = nullif(btrim(coalesce(p_note, '')), ''),
         resolved_by = case when p_status = 'open' then null else auth.uid() end,
         resolved_at = case when p_status = 'open' then null else now() end
   where r.id = p_report_id;
  perform public.write_audit('report.resolve', 'report', p_report_id::text,
    jsonb_build_object('from', v_old, 'to', p_status, 'note', nullif(btrim(coalesce(p_note, '')), '')));
end;
$$;
comment on function public.admin_resolve_report(uuid, public.report_status, text) is
  'Admin: resolve/descarta/reabre denúncia (open desfaz). Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND.';

create or replace function public.admin_resolve_content_report(p_id uuid, p_status public.report_status, p_note text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_old public.report_status;
begin
  perform public.assert_admin();
  if p_id is null or p_status is null or char_length(coalesce(p_note, '')) > 1000 then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  select r.status into v_old from public.content_reports r where r.id = p_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  update public.content_reports r
     set status = p_status,
         resolution_note = nullif(btrim(coalesce(p_note, '')), ''),
         resolved_by = case when p_status = 'open' then null else auth.uid() end,
         resolved_at = case when p_status = 'open' then null else now() end
   where r.id = p_id;
  perform public.write_audit('content_report.resolve', 'content_report', p_id::text,
    jsonb_build_object('from', v_old, 'to', p_status, 'note', nullif(btrim(coalesce(p_note, '')), '')));
end;
$$;
comment on function public.admin_resolve_content_report(uuid, public.report_status, text) is
  'Admin: resolve/descarta/reabre erro de conteúdo. Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND.';

-- -------------------------------------------------------------------------------------
-- Turmas
-- -------------------------------------------------------------------------------------
create or replace function public.class_to_jsonb(p_class_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', c.id, 'name', c.name, 'emblem_symbol', c.emblem_symbol, 'emblem_color', c.emblem_color,
    'invite_code', c.invite_code, 'created_at', c.created_at,
    'members', (select count(*) from public.class_members m where m.class_id = c.id))
  from public.classes c where c.id = p_class_id;
$$;
comment on function public.class_to_jsonb(uuid) is 'Interno: turma em JSON (com invite_code) para as RPCs admin.';

create or replace function public.admin_list_classes()
returns table (
  id            uuid,
  name          text,
  emblem_symbol text,
  emblem_color  text,
  invite_code   text,
  members       integer,
  created_at    timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.assert_admin();
  return query
    select c.id, c.name, c.emblem_symbol, c.emblem_color, c.invite_code,
           (select count(*) from public.class_members m where m.class_id = c.id)::integer,
           c.created_at
      from public.classes c
     order by c.name;
end;
$$;
comment on function public.admin_list_classes() is
  'Admin: turmas com invite_code e nº de membros (única leitura do código além das RPCs admin de turma). Sem auditoria (leitura). Erros: AUTH_REQUIRED, FORBIDDEN.';

create or replace function public.admin_create_class(p_name text, p_emblem_symbol text, p_emblem_color text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_id uuid;
begin
  perform public.assert_admin();
  if char_length(v_name) not between 2 and 40
     or p_emblem_symbol is null or p_emblem_symbol not in ('crown', 'flame', 'lightning', 'mountain', 'planet', 'rocket', 'stars', 'wave')
     or p_emblem_color is null or p_emblem_color not in ('full', 'gray', 'navy') then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  if exists (select 1 from public.classes c where lower(c.name) = lower(v_name)) then
    raise exception using errcode = 'P0001', message = 'CLASS_NAME_TAKEN';
  end if;
  insert into public.classes (name, emblem_symbol, emblem_color, invite_code, created_by)
  values (v_name, p_emblem_symbol, p_emblem_color, public.generate_invite_code(), auth.uid())
  returning id into v_id;
  perform public.write_audit('class.create', 'class', v_id::text,
    jsonb_build_object('name', v_name, 'emblem_symbol', p_emblem_symbol, 'emblem_color', p_emblem_color));
  return public.class_to_jsonb(v_id);
end;
$$;
comment on function public.admin_create_class(text, text, text) is
  'Admin: cria turma (código gerado, sala de chat criada por trigger). Erros: FORBIDDEN, INVALID_ARGUMENT, CLASS_NAME_TAKEN.';

create or replace function public.admin_update_class(p_class_id uuid, p_name text, p_emblem_symbol text, p_emblem_color text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_old public.classes%rowtype;
  v_name text;
  v_symbol text;
  v_color text;
begin
  perform public.assert_admin();
  if p_class_id is null then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  select * into v_old from public.classes c where c.id = p_class_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  v_name := coalesce(regexp_replace(btrim(p_name), '\s+', ' ', 'g'), v_old.name);
  v_symbol := coalesce(p_emblem_symbol, v_old.emblem_symbol);
  v_color := coalesce(p_emblem_color, v_old.emblem_color);
  if char_length(v_name) not between 2 and 40
     or v_symbol not in ('crown', 'flame', 'lightning', 'mountain', 'planet', 'rocket', 'stars', 'wave')
     or v_color not in ('full', 'gray', 'navy') then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  if exists (select 1 from public.classes c where lower(c.name) = lower(v_name) and c.id <> p_class_id) then
    raise exception using errcode = 'P0001', message = 'CLASS_NAME_TAKEN';
  end if;
  update public.classes c set name = v_name, emblem_symbol = v_symbol, emblem_color = v_color where c.id = p_class_id;
  perform public.write_audit('class.update', 'class', p_class_id::text, jsonb_build_object(
    'from', jsonb_build_object('name', v_old.name, 'emblem_symbol', v_old.emblem_symbol, 'emblem_color', v_old.emblem_color),
    'to', jsonb_build_object('name', v_name, 'emblem_symbol', v_symbol, 'emblem_color', v_color)));
  return public.class_to_jsonb(p_class_id);
end;
$$;
comment on function public.admin_update_class(uuid, text, text, text) is
  'Admin: edita nome/emblema (null = mantém). Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND, CLASS_NAME_TAKEN.';

create or replace function public.admin_regenerate_invite_code(p_class_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  perform public.assert_admin();
  if p_class_id is null then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  v_code := public.generate_invite_code();
  update public.classes c set invite_code = v_code where c.id = p_class_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
  perform public.write_audit('class.regenerate_code', 'class', p_class_id::text, '{}'::jsonb);
  return v_code;
end;
$$;
comment on function public.admin_regenerate_invite_code(uuid) is 'Admin: novo código de convite (o antigo deixa de valer). Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND.';

-- -------------------------------------------------------------------------------------
-- Conteúdo e configurações
-- -------------------------------------------------------------------------------------
create or replace function public.admin_set_published(p_entity text, p_id uuid, p_published boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  if p_entity is null or p_entity not in ('level', 'stage', 'word', 'sentence') or p_id is null or p_published is null then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  -- auditoria: trigger content_audit (ação <tabela>.update com o diff de published)
  if p_entity = 'level' then
    update public.levels t set published = p_published where t.id = p_id;
  elsif p_entity = 'stage' then
    update public.stages t set published = p_published where t.id = p_id;
  elsif p_entity = 'word' then
    update public.words t set published = p_published where t.id = p_id;
  else
    update public.sentences t set published = p_published where t.id = p_id;
  end if;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;
end;
$$;
comment on function public.admin_set_published(text, uuid, boolean) is
  'Admin: (des)publica level|stage|word|sentence (auditado pelo trigger de conteúdo). Erros: FORBIDDEN, INVALID_ARGUMENT, NOT_FOUND.';

create or replace function public.admin_update_settings(p_patch jsonb)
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
begin
  perform public.assert_admin();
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
                  from jsonb_object_keys(p_patch) k)));
  return v_after;
end;
$$;
comment on function public.admin_update_settings(jsonb) is
  'Admin: aplica patch parcial em settings (só chaves conhecidas, tipos e faixas válidas). Erros: FORBIDDEN, SETTINGS_INVALID.';

-- -------------------------------------------------------------------------------------
-- Antifraude: alunos com padrão suspeito de XP (SR-DA-28)
-- -------------------------------------------------------------------------------------
create or replace function public.admin_list_xp_anomalies(p_days integer default 7)
returns table (
  user_id          uuid,
  display_name     text,
  reason           text,
  days_at_cap      integer,
  completed_games  integer,
  median_time_ratio numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_cap smallint;
  v_from_day date;
begin
  perform public.assert_admin();
  if p_days is null or p_days not between 1 and 90 then
    raise exception using errcode = 'P0001', message = 'INVALID_ARGUMENT';
  end if;
  select s.xp_daily_cap into v_cap from public.settings s where s.id = 1;
  v_from_day := public.app_today() - (p_days - 1);

  return query
    with cap as (
      select ds.user_id, count(*)::integer as days_at_cap
        from public.daily_stats ds
       where ds.day between v_from_day and public.app_today() and ds.xp >= v_cap
       group by ds.user_id
    ), fast as (
      -- razão duração / mínimo exigido do jogo, por partida concluída no período
      select gs.user_id, count(*)::integer as completed_games,
             round(percentile_cont(0.5) within group (
               order by gs.duration_seconds::numeric / greatest(gt.min_seconds::numeric, gt.min_seconds_per_item * gs.items, 1)
             )::numeric, 2) as median_time_ratio
        from public.game_sessions gs
        join public.game_types gt on gt.code = gs.game_type
       where gs.status = 'completed'
         and gs.started_at >= (v_from_day::timestamp at time zone 'America/Sao_Paulo')
       group by gs.user_id
    ), flagged as (
      select coalesce(c.user_id, f.user_id) as user_id,
             coalesce(c.days_at_cap, 0) >= 5 as cap_flag,
             (coalesce(f.completed_games, 0) >= 10 and f.median_time_ratio < 1.1) as fast_flag,
             coalesce(c.days_at_cap, 0) as days_at_cap,
             coalesce(f.completed_games, 0) as completed_games,
             f.median_time_ratio
        from cap c
        full join fast f on f.user_id = c.user_id
    )
    select fl.user_id, p.display_name,
           case when fl.cap_flag and fl.fast_flag then 'daily_cap_and_fast_sessions'
                when fl.cap_flag then 'daily_cap'
                else 'fast_sessions' end,
           fl.days_at_cap, fl.completed_games, fl.median_time_ratio
      from flagged fl
      join public.profiles p on p.id = fl.user_id
     where fl.cap_flag or fl.fast_flag
     order by fl.days_at_cap desc, fl.median_time_ratio nulls last;
end;
$$;
comment on function public.admin_list_xp_anomalies(integer) is
  'Admin: alunos que bateram o teto diário em ≥ 5 dos últimos p_days (1..90) dias ou com ≥ 10 partidas concluídas e mediana de duração < 1,1 × mínimo do jogo. Sem auditoria (leitura). Erros: FORBIDDEN, INVALID_ARGUMENT.';

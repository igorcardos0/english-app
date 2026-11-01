-- =====================================================================================
-- BitEnglish · 20261029120400_chat.sql
-- Chat: salas (geral, turma, DM), membros de DM, mensagens (Realtime), bloqueios e lista de
-- palavrões. Moderação no trigger BEFORE INSERT de messages (ADR-006).
--
-- Rollback: alter publication supabase_realtime drop table public.messages; drop table
-- moderated_messages, messages, chat_members, chat_rooms, blocks, profanity_terms cascade;
-- drop function dos helpers/triggers deste arquivo.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- profanity_terms + contains_profanity
-- -------------------------------------------------------------------------------------
create table public.profanity_terms (
  id         uuid primary key default gen_random_uuid(),
  term       text not null,
  lang       text not null,
  created_at timestamptz not null default now(),
  constraint profanity_terms_term_key unique (term),
  constraint profanity_terms_lang_check check (lang in ('pt', 'en')),
  constraint profanity_terms_term_format check (
    char_length(term) between 2 and 40 and term ~ '^[a-z0-9]+( [a-z0-9]+)*$'
  )
);
comment on table public.profanity_terms is
  'Palavrões/ofensas PT+EN já normalizados (normalize_chat_text). Casamento por palavra inteira (\m…\M).';

-- Normaliza o termo na escrita (admin pode digitar com acento/maiúscula).
-- SECURITY DEFINER: normalize_chat_text é interna (sem EXECUTE para authenticated); sem isso o
-- INSERT do admin pela Data API falhava com 42501 (achado F1 da O0-DA-01.3).
create or replace function public.profanity_terms_normalize()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.term := public.normalize_chat_text(new.term);
  return new;
end;
$$;
comment on function public.profanity_terms_normalize() is 'Trigger: grava profanity_terms.term normalizado.';

create trigger profanity_terms_normalize
  before insert or update of term on public.profanity_terms
  for each row execute function public.profanity_terms_normalize();

create or replace function public.contains_profanity(p_text text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_norm text := public.normalize_chat_text(p_text);
  v_joined text;
begin
  if v_norm = '' then
    return false;
  end if;
  -- variante com letras soltas consecutivas unidas ("f d p" → "fdp", "s h i t" → "shit")
  v_joined := regexp_replace(v_norm, '\m([a-z0-9]) (?=[a-z0-9]\M)', '\1', 'g');
  return exists (
    select 1 from public.profanity_terms t
    where v_norm ~ ('\m' || t.term || '\M')
       or (v_joined <> v_norm and v_joined ~ ('\m' || t.term || '\M'))
  );
end;
$$;
-- Dados de contato no chat (SR-DA-32): URL, www., domínio com TLD comum, e-mail, telefone BR
-- (10–13 dígitos com +55, parênteses, espaço, ponto ou hífen), CPF (11 dígitos ou ###.###.###-##)
-- e UUID (chave PIX aleatória). Números curtos ("I am 25", "1990", "7.30") passam.
create or replace function public.contains_contact_info(p_text text)
returns boolean
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
declare
  v text := lower(public.clean_user_text(p_text, true));
  v_candidate text;
begin
  if v = '' then
    return false;
  end if;
  -- URL e www.
  if v ~ 'https?://' or v ~ '\mwww\.' then
    return true;
  end if;
  -- domínio com TLD comum (bit.ly/x, site.com.br)
  if v ~ '\m[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|net|org|br|io|me|ly|gg|app|xyz|info|co|link|site|online|shop)\M' then
    return true;
  end if;
  -- e-mail
  if v ~ '[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+' then
    return true;
  end if;
  -- UUID (chave PIX aleatória)
  if v ~ '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' then
    return true;
  end if;
  -- telefone BR / CPF: trechos de dígitos e separadores com 10 a 13 dígitos
  for v_candidate in
    select m[1] from regexp_matches(v, '([+(]?[0-9][0-9 ().-]{6,}[0-9])', 'g') as m
  loop
    if char_length(regexp_replace(v_candidate, '[^0-9]', '', 'g')) between 10 and 13 then
      return true;
    end if;
  end loop;
  return false;
end;
$$;
comment on function public.contains_contact_info(text) is
  'true se o texto tem URL, www., domínio com TLD comum, e-mail, telefone BR/CPF (10–13 dígitos) ou UUID.';

comment on function public.contains_profanity(text) is
  'true se o texto normalizado (ou a variante com letras soltas unidas) contém algum termo de profanity_terms como palavra inteira.';

-- Lista inicial (PT + EN). Sem termos que geram falso positivo óbvio em inglês básico
-- ("ass" de class/glass, "cock" = galo, "cu" = see you, "pica" de pica-pau, "macaco"/"monkey").
insert into public.profanity_terms (term, lang) values
  ('fuck', 'en'), ('fucker', 'en'), ('fucking', 'en'), ('fucked', 'en'), ('motherfucker', 'en'),
  ('shit', 'en'), ('shitty', 'en'), ('bullshit', 'en'), ('bitch', 'en'), ('bitches', 'en'),
  ('bastard', 'en'), ('asshole', 'en'), ('dickhead', 'en'), ('cunt', 'en'), ('slut', 'en'),
  ('whore', 'en'), ('nigger', 'en'), ('nigga', 'en'), ('faggot', 'en'), ('retard', 'en'),
  ('wanker', 'en'), ('twat', 'en'), ('cocksucker', 'en'), ('jackass', 'en'), ('dumbass', 'en'),
  ('porra', 'pt'), ('caralho', 'pt'), ('puta', 'pt'), ('puto', 'pt'), ('putaria', 'pt'),
  ('merda', 'pt'), ('foda', 'pt'), ('fodase', 'pt'), ('foder', 'pt'), ('fodido', 'pt'),
  ('fdp', 'pt'), ('buceta', 'pt'), ('boceta', 'pt'), ('piroca', 'pt'), ('cacete', 'pt'),
  ('cuzao', 'pt'), ('cuzinho', 'pt'), ('arrombado', 'pt'), ('arrombada', 'pt'), ('viado', 'pt'),
  ('viadinho', 'pt'), ('bicha', 'pt'), ('vagabunda', 'pt'), ('otario', 'pt'), ('otaria', 'pt'),
  ('babaca', 'pt'), ('retardado', 'pt'), ('desgracado', 'pt'), ('desgracada', 'pt'), ('corno', 'pt'),
  ('xoxota', 'pt'), ('punheta', 'pt'), ('escroto', 'pt'), ('escrota', 'pt'), ('krl', 'pt'),
  ('pqp', 'pt'), ('vsf', 'pt'), ('tnc', 'pt'), ('vtnc', 'pt');

create trigger profanity_terms_audit
  after insert or update or delete on public.profanity_terms
  for each row execute function public.content_audit();

alter table public.profanity_terms enable row level security;

create policy profanity_terms_admin_select on public.profanity_terms
  for select to authenticated using ((select public.is_admin()));
create policy profanity_terms_admin_insert on public.profanity_terms
  for insert to authenticated with check ((select public.is_admin()));
create policy profanity_terms_admin_delete on public.profanity_terms
  for delete to authenticated using ((select public.is_admin()));

-- -------------------------------------------------------------------------------------
-- chat_rooms
-- -------------------------------------------------------------------------------------
create table public.chat_rooms (
  id         uuid primary key default gen_random_uuid(),
  kind       public.room_kind not null,
  class_id   uuid references public.classes (id) on delete cascade,
  direct_key text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint chat_rooms_class_id_key unique (class_id),
  constraint chat_rooms_direct_key_key unique (direct_key),
  constraint chat_rooms_kind_coherence check (
    (kind = 'general' and class_id is null and direct_key is null)
    or (kind = 'class' and class_id is not null and direct_key is null)
    or (kind = 'direct' and class_id is null and direct_key is not null)
  ),
  constraint chat_rooms_direct_key_format check (
    direct_key is null
    or direct_key ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  )
);
comment on table public.chat_rooms is
  'Salas: general (única), class (1 por turma, criada por trigger) e direct (direct_key = menor_uuid:maior_uuid).';

comment on column public.chat_rooms.created_by is 'Quem abriu a DM (limite de 10 novas DMs por dia). Null para geral/turma.';

-- Limite diário de novas DMs por usuário e FK set null (só DMs têm created_by).
create index chat_rooms_created_by_idx on public.chat_rooms (created_by, created_at) where created_by is not null;

-- Garante uma única sala geral.
create unique index chat_rooms_single_general on public.chat_rooms (kind) where kind = 'general';

-- A sala geral existe em todo ambiente (produção inclusive).
insert into public.chat_rooms (kind) values ('general');

alter table public.chat_rooms enable row level security;

-- -------------------------------------------------------------------------------------
-- chat_members (só DMs)
-- -------------------------------------------------------------------------------------
create table public.chat_members (
  room_id   uuid not null references public.chat_rooms (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  constraint chat_members_pkey primary key (room_id, user_id)
);
comment on table public.chat_members is 'Participantes de salas direct (DM). Turma/geral não usam esta tabela.';

create index chat_members_user_id_idx on public.chat_members (user_id);

alter table public.chat_members enable row level security;

-- -------------------------------------------------------------------------------------
-- can_access_room
-- -------------------------------------------------------------------------------------
create or replace function public.can_access_room(p_room uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_kind public.room_kind;
  v_class uuid;
begin
  if v_uid is null or p_room is null then
    return false;
  end if;
  if public.is_admin() then
    return exists (select 1 from public.chat_rooms r where r.id = p_room);
  end if;

  if public.is_banned(v_uid) then
    return false;   -- banido não lê nem escreve em nenhuma sala
  end if;

  select r.kind, r.class_id into v_kind, v_class from public.chat_rooms r where r.id = p_room;
  if not found then
    return false;
  end if;

  if v_kind = 'general' then
    return true;
  elsif v_kind = 'class' then
    return exists (select 1 from public.class_members m where m.class_id = v_class and m.user_id = v_uid);
  else
    return exists (select 1 from public.chat_members cm where cm.room_id = p_room and cm.user_id = v_uid);
  end if;
end;
$$;
comment on function public.can_access_room(uuid) is
  'Banido: nenhuma sala. general: qualquer autenticado; class: membro da turma; direct: participante. Admin (is_admin: aal2 + sessão viva) acessa todas.';

create policy chat_rooms_select_accessible on public.chat_rooms
  for select to authenticated
  using (public.can_access_room(id));

create policy chat_members_select_accessible on public.chat_members
  for select to authenticated
  using (public.can_access_room(room_id));

-- -------------------------------------------------------------------------------------
-- messages
-- -------------------------------------------------------------------------------------
create table public.messages (
  id         uuid primary key default gen_random_uuid(),
  room_id    uuid not null references public.chat_rooms (id) on delete cascade,
  sender_id  uuid references public.profiles (id) on delete set null,
  body       text not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles (id) on delete set null,
  constraint messages_body_len check (char_length(body) <= 500),
  constraint messages_body_state check (
    (deleted_at is null and char_length(btrim(body)) >= 1)
    or (deleted_at is not null and body = '')
  )
);
comment on table public.messages is
  'Mensagens do chat (Realtime). sender_id null = "usuário removido". Apagada pelo admin: body = '''' + deleted_at. Retenção 180 dias.';

create index messages_room_created_idx on public.messages (room_id, created_at desc);
create index messages_sender_created_idx on public.messages (sender_id, created_at desc);
create index messages_created_brin on public.messages using brin (created_at);
create index messages_deleted_by_idx on public.messages (deleted_by) where deleted_by is not null;

alter table public.messages enable row level security;

create policy messages_select_accessible on public.messages
  for select to authenticated
  using (public.can_access_room(room_id));

create policy messages_insert_own_accessible on public.messages
  for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.can_access_room(room_id));

-- Moderação na escrita. Ordem dos erros é contrato (docs/dados/erros.md).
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
  'Trigger BEFORE INSERT em messages: AUTH_REQUIRED → ACCOUNT_BANNED → CHAT_SUSPENDED → CHAT_ROOM_FORBIDDEN → DM_UNAVAILABLE → CHAT_EMPTY → CHAT_TOO_LONG → CHAT_RATE_MINUTE → CHAT_RATE_DAY → CHAT_CONTACT_BLOCKED → CHAT_PROFANITY.';

create trigger messages_before_insert
  before insert on public.messages
  for each row execute function public.messages_before_insert();

-- Contador permanente + conquista fast-talker (award_achievement é criada em functions_game).
create or replace function public.messages_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sent integer;
begin
  if new.sender_id is null then
    return null;
  end if;
  update public.user_stats us
     set messages_sent = us.messages_sent + 1
   where us.user_id = new.sender_id
  returning us.messages_sent into v_sent;
  if coalesce(v_sent, 0) >= 50 then
    perform public.award_achievement(new.sender_id, 'fast-talker', '{}'::jsonb);
  end if;
  return null;
end;
$$;
comment on function public.messages_after_insert() is
  'Trigger AFTER INSERT em messages: user_stats.messages_sent += 1; concede fast-talker em ≥ 50.';

create trigger messages_after_insert
  after insert on public.messages
  for each row execute function public.messages_after_insert();

-- Realtime (Postgres Changes respeita a policy de SELECT acima).
alter publication supabase_realtime add table public.messages;

-- -------------------------------------------------------------------------------------
-- moderated_messages: texto original de mensagens apagadas pelo admin (nunca no audit_log).
-- Cascade com a mensagem: a cópia some junto quando a retenção de 180 dias apaga a mensagem.
-- -------------------------------------------------------------------------------------
create table public.moderated_messages (
  message_id    uuid primary key references public.messages (id) on delete cascade,
  original_body text not null,
  reason        text,
  deleted_by    uuid references public.profiles (id) on delete set null,
  deleted_at    timestamptz not null default now(),
  constraint moderated_messages_body_len check (char_length(original_body) between 1 and 500),
  constraint moderated_messages_reason_len check (reason is null or char_length(reason) <= 200)
);
comment on table public.moderated_messages is
  'Texto original de mensagem apagada por admin_delete_message (restaurável por admin_restore_message). Só admin lê.';

create index moderated_messages_deleted_by_idx on public.moderated_messages (deleted_by) where deleted_by is not null;

alter table public.moderated_messages enable row level security;

create policy moderated_messages_admin_select on public.moderated_messages
  for select to authenticated using ((select public.is_admin()));

-- -------------------------------------------------------------------------------------
-- blocks
-- -------------------------------------------------------------------------------------
create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint blocks_pkey primary key (blocker_id, blocked_id),
  constraint blocks_not_self check (blocker_id <> blocked_id)
);
comment on table public.blocks is 'Bloqueios entre alunos (impede DM nos dois sentidos).';

create index blocks_blocked_id_idx on public.blocks (blocked_id);

alter table public.blocks enable row level security;

create policy blocks_select_own_or_admin on public.blocks
  for select to authenticated
  using (blocker_id = (select auth.uid()) or (select public.is_admin()));
create policy blocks_insert_own on public.blocks
  for insert to authenticated
  with check (blocker_id = (select auth.uid()));
create policy blocks_delete_own on public.blocks
  for delete to authenticated
  using (blocker_id = (select auth.uid()));

-- -------------------------------------------------------------------------------------
-- Sala da turma criada junto com a turma
-- -------------------------------------------------------------------------------------
create or replace function public.classes_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.chat_rooms (kind, class_id) values ('class', new.id);
  return null;
end;
$$;
comment on function public.classes_after_insert() is 'Trigger AFTER INSERT em classes: cria a sala de chat da turma.';

create trigger classes_after_insert
  after insert on public.classes
  for each row execute function public.classes_after_insert();

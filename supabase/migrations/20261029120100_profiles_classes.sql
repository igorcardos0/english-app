-- =====================================================================================
-- BitEnglish · 20261029120100_profiles_classes.sql
-- Perfis (1:1 com auth.users), turmas, membros e tentativas de entrada por código.
-- Helpers de autorização usados nas policies: is_admin(), my_class_id(), is_banned().
--
-- Rollback: drop trigger on_auth_user_created on auth.users; drop table
-- class_join_attempts, class_members, classes, profiles cascade; drop function dos helpers.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- profiles
-- -------------------------------------------------------------------------------------
create table public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  display_name       text not null,
  avatar_key         text not null default 'avatar-01',
  role               public.app_role not null default 'student',
  daily_goal_minutes smallint not null default 10,
  timezone           text not null default 'America/Sao_Paulo',
  onboarded_at       timestamptz,
  suspended_until    timestamptz,
  terms_version      text not null,
  terms_accepted_at  timestamptz not null,
  adult_confirmed    boolean not null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint profiles_display_name_len check (char_length(display_name) between 2 and 20),
  constraint profiles_display_name_charset check (
    display_name = btrim(display_name)
    and display_name ~ '^[A-Za-z0-9\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F _.-]+$'
  ),
  constraint profiles_terms_version_format check (terms_version ~ '^[A-Za-z0-9._-]{1,20}$'),
  constraint profiles_adult_confirmed check (adult_confirmed),
  constraint profiles_avatar_key_format check (avatar_key ~ '^avatar-(0[1-9]|1[0-2])$'),
  constraint profiles_daily_goal_check check (daily_goal_minutes in (5, 10, 15)),
  constraint profiles_timezone_format check (
    char_length(timezone) <= 64 and timezone ~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+){0,2}$'
  )
);
comment on table public.profiles is
  'Perfil do aluno/admin (1:1 com auth.users). Sem e-mail (fica em auth.users). Criado por handle_new_user().';
comment on column public.profiles.timezone is
  'Guardado para o futuro; no MVP todo "dia" do produto usa America/Sao_Paulo.';
comment on column public.profiles.suspended_until is
  'Suspensão de chat até este instante (null = sem suspensão). Alterado só por admin.';
comment on column public.profiles.terms_version is
  'Versão dos Termos/Privacidade aceita no cadastro (raw_user_meta_data.terms_version). Não editável pelo aluno.';
comment on column public.profiles.adult_confirmed is
  'Declaração 18+ feita no cadastro (sempre true; sem ela o cadastro falha com TERMS_NOT_ACCEPTED).';

alter table public.profiles enable row level security;

-- -------------------------------------------------------------------------------------
-- Helpers de autorização
-- -------------------------------------------------------------------------------------
-- Admin = papel admin + MFA (D-A3, SR-DA-16): o JWT precisa ter aal = aal2 (TOTP verificado),
-- a sessão do JWT (claim session_id) ainda existe em auth.sessions com aal2 e sem not_after
-- vencido (logout/revogação encerram o acesso na hora, mesmo com o JWT válido por até 1 h) e o
-- usuário não está banido. Sem o fator TOTP verificado o admin é tratado como aluno.
-- Em plpgsql porque is_banned() lê public.bans, criada em 20261029120500_admin_ops.sql.
create or replace function public.is_admin()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_claims jsonb := auth.jwt();
  v_sid text := v_claims ->> 'session_id';
begin
  if v_uid is null
     or coalesce(v_claims ->> 'aal', '') <> 'aal2'
     or coalesce(v_sid, '') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    return false;
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_uid and p.role = 'admin') then
    return false;
  end if;
  if not exists (
    select 1 from auth.sessions s
     where s.id = v_sid::uuid
       and s.user_id = v_uid
       and s.aal = 'aal2'
       and (s.not_after is null or s.not_after > now())) then
    return false;
  end if;
  return not public.is_banned(v_uid);
end;
$$;
comment on function public.is_admin() is
  'true só se: profiles.role = admin, JWT com aal2 (MFA TOTP), sessão do claim session_id viva em auth.sessions (aal2, not_after futuro ou nulo) e sem ban ativo (D-A3, SR-DA-16).';

-- Usuário autenticado, com perfil e sem ban ativo: guarda de TODA RPC do aluno (D-A5, SR-DA-21).
-- JWT ainda válido de conta já excluída (≤ 1 h) → AUTH_REQUIRED (código estável em vez de 23503);
-- ban ativo → ACCOUNT_BANNED, mesmo com o JWT válido. Suspensão NÃO passa por aqui: ela só bloqueia
-- o chat (trigger de messages e get_or_create_direct_room → CHAT_SUSPENDED).
-- Única RPC do aluno sem esta guarda: delete_my_account (o banido mantém o direito de exclusão, LGPD art. 18 VI).
create or replace function public.assert_active_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not exists (select 1 from public.profiles p where p.id = v_uid) then
    raise exception using errcode = 'P0001', message = 'AUTH_REQUIRED';
  end if;
  if public.is_banned(v_uid) then
    raise exception using errcode = 'P0001', message = 'ACCOUNT_BANNED';
  end if;
  return v_uid;
end;
$$;
comment on function public.assert_active_user() is
  'Interno: retorna auth.uid() se há perfil e não há ban ativo; senão AUTH_REQUIRED (inclui JWT de conta excluída) ou ACCOUNT_BANNED (D-A5).';

-- Ban ativo (kind = ban). Em plpgsql porque a tabela bans é criada em 20261029120500_admin_ops.sql.
create or replace function public.is_banned(p_user_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return exists (
    select 1 from public.bans b
    where b.user_id = p_user_id
      and b.kind = 'ban'
      and b.revoked_at is null
      and b.starts_at <= now()
      and (b.expires_at is null or b.expires_at > now())
  );
end;
$$;
comment on function public.is_banned(uuid) is 'Interno: true se o usuário tem ban (kind=ban) ativo.';

create policy profiles_select_own_or_admin on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Validação de display_name (já limpo por clean_user_text e com espaços colapsados).
-- Retorna null se válido, senão o código de erro. Letras latinas (inclusive acentuadas), dígitos,
-- espaço, "_", "." e "-": conjunto explícito (independe do locale e barra homóglifos cirílicos/gregos
-- que contornariam os nomes reservados). Reservados comparados no texto dobrado
-- (normalize_chat_text sem espaços/pontuação): contenção para admin, administrador, suporte, support,
-- bitenglish, moderador, moderator, oficial, sistema, staff; igualdade para adm, mod.
create or replace function public.display_name_error(p_name text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_fold text;
begin
  if p_name is null or char_length(p_name) not between 2 and 20 then
    return 'DISPLAY_NAME_INVALID';
  end if;
  if p_name !~ '^[A-Za-z0-9\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F _.-]+$' then
    return 'DISPLAY_NAME_INVALID';
  end if;
  v_fold := regexp_replace(public.normalize_chat_text(p_name), '[^a-z0-9]', '', 'g');
  if v_fold in ('adm', 'mod')
     or v_fold ~ '(admin|administrador|suporte|support|bitenglish|moderador|moderator|oficial|sistema|staff)' then
    return 'DISPLAY_NAME_RESERVED';
  end if;
  if public.contains_profanity(p_name) then
    return 'DISPLAY_NAME_PROFANITY';
  end if;
  return null;
end;
$$;
comment on function public.display_name_error(text) is
  'Interno: null se o nome é válido; senão DISPLAY_NAME_INVALID (2..20, charset), DISPLAY_NAME_RESERVED ou DISPLAY_NAME_PROFANITY.';

-- Guarda de colunas + saneamento do nome. SECURITY DEFINER porque chama contains_profanity()
-- (não executável por authenticated) e is_admin().
create or replace function public.profiles_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_err text;
begin
  if tg_op = 'UPDATE' then
    if (new.id is distinct from old.id
        or new.role is distinct from old.role
        or new.suspended_until is distinct from old.suspended_until
        or new.timezone is distinct from old.timezone
        or new.terms_version is distinct from old.terms_version
        or new.terms_accepted_at is distinct from old.terms_accepted_at
        or new.adult_confirmed is distinct from old.adult_confirmed
        or new.created_at is distinct from old.created_at)
       and auth.uid() is not null
       and not public.is_admin() then
      raise exception using errcode = 'P0001', message = 'FORBIDDEN';
    end if;
    new.updated_at := now();
  end if;

  new.display_name := regexp_replace(public.clean_user_text(new.display_name, false), '\s+', ' ', 'g');

  if tg_op = 'INSERT' or new.display_name is distinct from old.display_name then
    v_err := public.display_name_error(new.display_name);
    if v_err is not null then
      raise exception using errcode = 'P0001', message = v_err;
    end if;
  end if;
  return new;
end;
$$;
comment on function public.profiles_before_write() is
  'Trigger: aluno não altera role/suspended_until/timezone/termos/id/created_at (FORBIDDEN); saneia display_name e valida (DISPLAY_NAME_INVALID/RESERVED/PROFANITY).';

create trigger profiles_before_write
  before insert or update on public.profiles
  for each row execute function public.profiles_before_write();

-- -------------------------------------------------------------------------------------
-- classes
-- -------------------------------------------------------------------------------------
create table public.classes (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  emblem_symbol text not null,
  emblem_color  text not null,
  invite_code   text not null,
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint classes_name_len check (char_length(name) between 2 and 40 and name = btrim(name) and name !~ '[[:cntrl:]]'),
  constraint classes_emblem_symbol_check check (
    emblem_symbol in ('crown', 'flame', 'lightning', 'mountain', 'planet', 'rocket', 'stars', 'wave')
  ),
  constraint classes_emblem_color_check check (emblem_color in ('full', 'gray', 'navy')),
  constraint classes_invite_code_format check (invite_code ~ '^[A-Z]{4}-[0-9][A-Z][0-9]$'),
  constraint classes_invite_code_key unique (invite_code)
);
comment on table public.classes is 'Turmas (nome, emblema, código de convite). Escrita só por RPCs admin_*.';
comment on column public.classes.emblem_symbol is
  'Símbolo do emblema (D-A13): crown, flame, lightning, mountain, planet, rocket, stars, wave. Asset: public/brand/emblems/<symbol>-<color>.svg.';
comment on column public.classes.emblem_color is
  'Variante de cor do emblema (D-A13): full, gray, navy — iguais aos nomes dos assets de public/brand/emblems/.';
comment on column public.classes.invite_code is 'Código AAAA-9A9. Lido só por membros e admin; ranking nunca devolve.';

create unique index classes_name_lower_key on public.classes (lower(name));
create index classes_created_by_idx on public.classes (created_by) where created_by is not null;

create trigger classes_set_updated_at
  before update on public.classes
  for each row execute function public.set_updated_at();

alter table public.classes enable row level security;

-- -------------------------------------------------------------------------------------
-- class_members (PK user_id ⇒ no máximo uma turma por aluno)
-- -------------------------------------------------------------------------------------
create table public.class_members (
  user_id   uuid primary key references public.profiles (id) on delete cascade,
  class_id  uuid not null references public.classes (id) on delete cascade,
  joined_at timestamptz not null default now()
);
comment on table public.class_members is 'Membro de turma. PK em user_id garante uma turma por aluno.';

create index class_members_class_id_idx on public.class_members (class_id);

alter table public.class_members enable row level security;

create or replace function public.my_class_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.class_id from public.class_members m where m.user_id = auth.uid();
$$;
comment on function public.my_class_id() is
  'Turma do usuário autenticado (ou null). SECURITY DEFINER para uso em policies sem recursão de RLS.';

create policy classes_select_member_or_admin on public.classes
  for select to authenticated
  using (id = (select public.my_class_id()) or (select public.is_admin()));

create policy class_members_select_self_classmates_admin on public.class_members
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or class_id = (select public.my_class_id())
    or (select public.is_admin())
  );

-- -------------------------------------------------------------------------------------
-- class_join_attempts (interna: RLS sem policies; só join_class_by_code grava)
-- -------------------------------------------------------------------------------------
create table public.class_join_attempts (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  attempted_at timestamptz not null default now(),
  success      boolean not null default false
);
comment on table public.class_join_attempts is
  'Tentativas de entrar em turma por código (rate limit 10/hora). Interna; retenção 7 dias.';

create index class_join_attempts_user_time_idx on public.class_join_attempts (user_id, attempted_at);
create index class_join_attempts_time_brin on public.class_join_attempts using brin (attempted_at);

alter table public.class_join_attempts enable row level security;

-- -------------------------------------------------------------------------------------
-- Gerador de código de convite: 4 letras + '-' + dígito + letra + dígito.
-- Letras sem I/O (24), dígitos 2–9 (8): 24^4 × 8 × 24 × 8 ≈ 5,1 × 10^8 combinações.
-- Aleatoriedade criptográfica (gen_random_bytes, 2 bytes por caractere → viés < 0,03 %).
-- -------------------------------------------------------------------------------------
create or replace function public.generate_invite_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_letters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  c_digits  constant text := '23456789';
  v_bytes bytea;
  v_code  text;
begin
  for v_attempt in 1..20 loop
    v_bytes := extensions.gen_random_bytes(14);
    v_code :=
         substr(c_letters, ((get_byte(v_bytes, 0) * 256 + get_byte(v_bytes, 1)) % 24) + 1, 1)
      || substr(c_letters, ((get_byte(v_bytes, 2) * 256 + get_byte(v_bytes, 3)) % 24) + 1, 1)
      || substr(c_letters, ((get_byte(v_bytes, 4) * 256 + get_byte(v_bytes, 5)) % 24) + 1, 1)
      || substr(c_letters, ((get_byte(v_bytes, 6) * 256 + get_byte(v_bytes, 7)) % 24) + 1, 1)
      || '-'
      || substr(c_digits,  ((get_byte(v_bytes, 8) * 256 + get_byte(v_bytes, 9)) % 8) + 1, 1)
      || substr(c_letters, ((get_byte(v_bytes, 10) * 256 + get_byte(v_bytes, 11)) % 24) + 1, 1)
      || substr(c_digits,  ((get_byte(v_bytes, 12) * 256 + get_byte(v_bytes, 13)) % 8) + 1, 1);
    -- descarta código que contenha termo ofensivo (ex.: "AFDP-…") ou já usado
    if not exists (select 1 from public.classes c where c.invite_code = v_code)
       and not exists (
         select 1 from public.profanity_terms t
          where char_length(t.term) >= 3 and t.term !~ ' '
            and strpos(lower(replace(v_code, '-', '')), t.term) > 0) then
      return v_code;
    end if;
  end loop;
  raise exception using errcode = 'P0001', message = 'INVITE_CODE_EXHAUSTED';
end;
$$;
comment on function public.generate_invite_code() is 'Interno: gera código de convite único (CSPRNG; retry em colisão ou termo ofensivo).';

-- -------------------------------------------------------------------------------------
-- handle_new_user: cria profiles + streaks + user_stats para cada usuário do Auth.
-- Exige aceite dos Termos/Privacidade e declaração 18+ no metadata do signup
-- ({terms_version: '1..20 [A-Za-z0-9._-]', adult_confirmed: true}) → senão TERMS_NOT_ACCEPTED
-- (o cadastro inteiro falha; o GoTrue responde 500 "Database error saving new user").
-- Nome inválido/reservado/palavrão NÃO falha o cadastro: vira "Aluno NNNN".
-- O papel é sempre student (nenhuma chave de papel do metadata é lida).
-- -------------------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_name text;
  v_terms text;
  v_goal smallint;
begin
  v_terms := btrim(coalesce(v_meta ->> 'terms_version', ''));
  if v_terms !~ '^[A-Za-z0-9._-]{1,20}$'
     or coalesce(jsonb_typeof(v_meta -> 'adult_confirmed'), '') <> 'boolean'
     or not (v_meta -> 'adult_confirmed')::boolean then
    raise exception using errcode = 'P0001', message = 'TERMS_NOT_ACCEPTED';
  end if;

  v_name := regexp_replace(public.clean_user_text(v_meta ->> 'display_name', false), '\s+', ' ', 'g');
  if public.display_name_error(v_name) is not null then
    v_name := 'Aluno ' || lpad(floor(random() * 10000)::integer::text, 4, '0');
  end if;

  select s.default_daily_goal_minutes into v_goal from public.settings s where s.id = 1;

  insert into public.profiles (id, display_name, daily_goal_minutes, terms_version, terms_accepted_at, adult_confirmed)
  values (new.id, v_name, coalesce(v_goal, 10), v_terms, now(), true);

  insert into public.streaks (user_id) values (new.id);
  insert into public.user_stats (user_id) values (new.id);
  return new;
end;
$$;
comment on function public.handle_new_user() is
  'Trigger AFTER INSERT em auth.users: exige terms_version + adult_confirmed (TERMS_NOT_ACCEPTED); cria profiles (role student; nome validado ou "Aluno NNNN"), streaks e user_stats.';

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

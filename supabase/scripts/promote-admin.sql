-- Promove a primeira conta de administrador (SR-DA-20). Rode como `postgres` (SQL Editor do Supabase ou psql com a
-- connection string do banco), DEPOIS de se cadastrar no app com o seu e-mail. A secret key não tem DML (modelo.md §7.4).
--
--   psql "$DATABASE_URL" -v email='voce@exemplo.com' -f supabase/scripts/promote-admin.sql
--
-- No SQL Editor, troque :'email' pelo e-mail entre aspas simples.
-- No primeiro acesso a Configurações › Admin o app pede o cadastro do app autenticador (TOTP, D-A3).
begin;

with target as (
  select u.id
  from auth.users u
  where lower(u.email) = lower(:'email')
)
update public.profiles p
set role = 'admin'
from target
where p.id = target.id
returning p.id, p.display_name, p.role;

insert into public.audit_log (actor_id, action, target_type, target_id, details)
select null, 'user.set_role', 'user', u.id::text, jsonb_build_object('from', 'student', 'to', 'admin', 'via', 'promote-admin.sql')
from auth.users u
where lower(u.email) = lower(:'email');

commit;

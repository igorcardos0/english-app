-- =====================================================================================
-- BitEnglish · supabase/seed.sql — SOMENTE DESENVOLVIMENTO LOCAL (supabase db reset)
-- Idempotente (pode rodar 2×). Sem dados pessoais reais.
--   • Turma "Turma Raio" (emblema lightning/full, código RAIO-7K2)
--   • Usuários locais (e-mail confirmado):
--       admin@bitenglish.test  (admin; sem fator TOTP: no 1º acesso à área Admin cadastra o app
--                               autenticador e só então is_admin() = true — D-A3, docs/dados/modelo.md §15.4)
--       aluno@bitenglish.test  (aluno da Turma Raio)
--     Senha de teste local: BitEnglish-local-2026   (vale só para o Supabase local)
--     Metadata do cadastro como o app envia: display_name, terms_version, adult_confirmed = true
--     (sem terms_version/adult_confirmed o trigger handle_new_user recusa: TERMS_NOT_ACCEPTED).
-- Sala geral, settings, game_types, achievements e profanity_terms vêm das migrations.
-- O conteúdo (níveis, etapas, palavras, frases, cruzadas) vem de supabase/seed/content.sql, gerado por
-- content/import.ts e carregado ANTES deste arquivo ([db.seed] sql_paths no config.toml; conteudo.md §2, P2).
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Usuários (auth.users + auth.identities compatíveis com o GoTrue local)
-- -------------------------------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
)
select
  '00000000-0000-0000-0000-000000000000'::uuid, u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('BitEnglish-local-2026', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('display_name', u.display_name, 'terms_version', '2026-10', 'adult_confirmed', true),
  now(), now(), '', '', '', '', '', '', '', ''
from (values
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'admin@bitenglish.test', 'Prof Bit'),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'aluno@bitenglish.test', 'Aluno Local')
) as u(id, email, display_name)
on conflict (id) do nothing;

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true, 'phone_verified', false),
       'email', now(), now(), now()
from (values
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'admin@bitenglish.test'),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'aluno@bitenglish.test')
) as u(id, email)
on conflict (provider_id, provider) do nothing;

-- O trigger handle_new_user criou profiles/streaks/user_stats; promove o admin.
update public.profiles set role = 'admin'
 where id = 'a0000000-0000-4000-8000-000000000001' and role <> 'admin';

-- -------------------------------------------------------------------------------------
-- Turma de exemplo (o trigger cria a sala de chat da turma)
-- -------------------------------------------------------------------------------------
insert into public.classes (name, emblem_symbol, emblem_color, invite_code, created_by)
values ('Turma Raio', 'lightning', 'full', 'RAIO-7K2', 'a0000000-0000-4000-8000-000000000001')
on conflict (invite_code) do nothing;

insert into public.class_members (user_id, class_id)
select 'a0000000-0000-4000-8000-000000000002'::uuid, c.id
from public.classes c where c.invite_code = 'RAIO-7K2'
on conflict (user_id) do nothing;

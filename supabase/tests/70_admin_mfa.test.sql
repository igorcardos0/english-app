-- 70 · D-A3 / SR-DA-16: is_admin() exige papel admin + aal2 (MFA TOTP) + sessão viva em auth.sessions + sem ban.
-- Como o admin passa pelo MFA nos testes: tests.authenticate_as() emite, para quem tem role = admin, os claims que o
-- GoTrue emite depois do TOTP verificado (aal = aal2, session_id de uma linha aal2 em auth.sessions). Os casos
-- negativos abaixo passam aal/session_id explícitos. Fluxo real no GoTrue local: docs/dados/modelo.md §15.4.
begin;
\ir _helpers/helpers.psql
select * from no_plan();

do $$
begin
  perform tests.create_user('ADM');
  perform tests.create_user('ADM2');
  perform tests.create_user('A');
  perform tests.only_admins('ADM', 'ADM2');
  perform tests.set('sess_aal1_adm', tests.create_session(tests.uid('ADM'), 'aal1')::text);
  perform tests.set('sess_old_adm', tests.create_session(tests.uid('ADM'), 'aal2', now() - interval '1 minute')::text);
  perform tests.set('sess_future_adm', tests.create_session(tests.uid('ADM'), 'aal2', now() + interval '1 hour')::text);
  perform tests.set('sess_adm2', tests.create_session(tests.uid('ADM2'), 'aal2')::text);
  perform tests.set('sess_a', tests.create_session(tests.uid('A'), 'aal2')::text);
end $$;

-- ================================================================ caminho feliz (TOTP verificado)
select tests.authenticate_as('ADM');
select is(auth.jwt() ->> 'aal', 'aal2', 'helper: admin entra com aal2 por padrão (TOTP verificado)');
select ok(public.is_admin(), 'D-A3 admin + aal2 + sessão aal2 viva → is_admin() true');
select lives_ok($$select * from public.admin_list_users(null, 10, 0)$$, 'D-A3 admin aal2 executa RPC admin');
select tests.clear_auth();

-- ================================================================ sem MFA (aal1)
select tests.authenticate_as('ADM', '{"aal":"aal1"}');
select ok(not public.is_admin(), 'SR-DA-16 admin com aal1 (sem TOTP) → is_admin() false');
select throws_ok($$select * from public.admin_list_users(null, 10, 0)$$, 'P0001', 'FORBIDDEN', 'SR-DA-16 admin aal1 → RPC admin FORBIDDEN');
select is((select count(*) from public.profiles), 1::bigint, 'SR-DA-16 admin aal1 lê só o próprio perfil (RLS como aluno)');
select is((select count(*) from public.audit_log), 0::bigint, 'SR-DA-16 admin aal1 não lê audit_log');
select throws_ok($$insert into public.profanity_terms (term) values ('termoteste')$$, '42501', null,
                 'SR-DA-16 admin aal1 não escreve em lista admin (RLS)');
select tests.clear_auth();

-- claim aal2 com sessão que continua aal1 no GoTrue → false (o claim e a sessão precisam concordar)
select tests.authenticate_as('ADM', jsonb_build_object('aal', 'aal2', 'session_id', tests.get('sess_aal1_adm')));
select ok(not public.is_admin(), 'D-A3 JWT aal2 com sessão aal1 em auth.sessions → false');
select tests.clear_auth();

-- ================================================================ sessão encerrada / revogada / expirada
select tests.authenticate_as('ADM', jsonb_build_object('aal', 'aal2', 'session_id', gen_random_uuid()));
select ok(not public.is_admin(), 'SR-DA-16 aal2 com session_id inexistente (logout) → false');
select tests.clear_auth();
select tests.authenticate_as('ADM', '{"aal":"aal2","session_id":"nao-e-uuid"}');
select ok(not public.is_admin(), 'SR-DA-16 session_id malformado → false (sem exceção)');
select tests.clear_auth();
select tests.authenticate_as('ADM', '{"aal":"aal2","session_id":null}');
select ok(not public.is_admin(), 'SR-DA-16 sem session_id → false');
select tests.clear_auth();
select tests.authenticate_as('ADM', jsonb_build_object('aal', 'aal2', 'session_id', tests.get('sess_old_adm')));
select ok(not public.is_admin(), 'D-A3 sessão com not_after vencido → false');
select tests.clear_auth();
select tests.authenticate_as('ADM', jsonb_build_object('aal', 'aal2', 'session_id', tests.get('sess_future_adm')));
select ok(public.is_admin(), 'D-A3 sessão com not_after no futuro → true');
select tests.clear_auth();
select tests.authenticate_as('ADM', jsonb_build_object('aal', 'aal2', 'session_id', tests.get('sess_adm2')));
select ok(not public.is_admin(), 'D-A3 session_id de outro usuário → false');
select tests.clear_auth();

-- logout no meio do caminho: o JWT continua válido, mas a sessão some → acesso admin cai na hora
select tests.authenticate_as('ADM');
select ok(public.is_admin(), 'fixture: admin aal2 antes do logout');
select tests.sys_exec(format('delete from auth.sessions where id = %L', auth.jwt() ->> 'session_id'));
select ok(not public.is_admin(), 'SR-DA-16 logout (sessão apagada) com o mesmo JWT → false');
select throws_ok($$select public.admin_list_classes()$$, 'P0001', 'FORBIDDEN', 'SR-DA-16 logout → RPC admin FORBIDDEN');
select tests.clear_auth();

-- ================================================================ aluno com aal2 / admin banido / sem usuário
select tests.authenticate_as('A', jsonb_build_object('aal', 'aal2', 'session_id', tests.get('sess_a')));
select ok(not public.is_admin(), 'SR-DA-16 aluno com aal2 e sessão viva → false');
select tests.clear_auth();

select tests.ban('ADM2');
select tests.authenticate_as('ADM2');
select ok(not public.is_admin(), 'SR-DA-16 admin banido (aal2, sessão viva) → false');
select tests.clear_auth();

select ok(not public.is_admin(), 'is_admin() sem claims (postgres, sem auth.uid()) → false');
select tests.authenticate_anon();
select throws_ok($$select public.is_admin()$$, '42501', null, 'SR-DA-02 anon não executa is_admin()');
select tests.clear_auth();

-- ================================================================ contrato da função
select is((select p.prosecdef from pg_proc p where p.oid = 'public.is_admin()'::regprocedure), true, 'is_admin() é SECURITY DEFINER');
select ok((select p.proconfig @> array['search_path=""'] from pg_proc p where p.oid = 'public.is_admin()'::regprocedure),
          'is_admin() fixa search_path vazio');

select * from finish();
rollback;

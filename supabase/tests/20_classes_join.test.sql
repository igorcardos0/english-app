-- 20 · Turmas: join_class_by_code, leave_class, uma turma por aluno, gerador de código
-- (erros.md §2.4, §3.2; SR-DA-40, 42; modelo.md §5.2–§5.4)
begin;
\ir _helpers/helpers.psql
select * from no_plan();

do $$
declare k text;
begin
  perform tests.sys_exec('delete from public.classes');
  foreach k in array array['J1','J2','J3','JR','JD','BAN'] loop
    perform tests.create_user(k);
  end loop;
  perform tests.create_class('Turma Raio', 'RAIO-7K2');
  perform tests.create_class('Turma Onda', 'ONDA-3W4');
  perform tests.ban('BAN');
end $$;

-- ================================================================ entrar
select tests.authenticate_as('J1');
select is(public.join_class_by_code('raio7k2'),
          jsonb_build_object('status', 'joined', 'class', jsonb_build_object('id', tests.class_id('Turma Raio'), 'name', 'Turma Raio',
                             'emblem_symbol', 'lightning', 'emblem_color', 'full', 'members', 1)),
          'SR-DA-40 "raio7k2" normaliza para RAIO-7K2 e entra (status joined)');
select is(public.my_class_id(), tests.class_id('Turma Raio'), '§3.2 aluno passa a ser membro');
select is(public.join_class_by_code('RAIO-7K2'),
          jsonb_build_object('status', 'already_member', 'same_class', true,
                             'class', jsonb_build_object('id', tests.class_id('Turma Raio'), 'name', 'Turma Raio', 'emblem_symbol', 'lightning', 'emblem_color', 'full')),
          'erros §3.2 mesmo código → already_member, same_class true');
select is(public.join_class_by_code('ONDA-3W4') ->> 'same_class', 'false', 'SR-DA-40 código de outra turma → already_member, same_class false (uma turma por aluno)');
select is(public.my_class_id(), tests.class_id('Turma Raio'), 'SR-DA-40 continua na turma original');
select tests.clear_auth();
select is(tests.sys_count(format('select count(*) from public.class_join_attempts where user_id = %L', tests.uid('J1'))), 3::bigint,
          '§3.2 toda tentativa é gravada (sucesso e falha)');
select is(tests.sys_count(format('select count(*) from public.class_join_attempts where user_id = %L and success', tests.uid('J1'))), 1::bigint,
          '§5.4 a tentativa bem-sucedida fica com success = true');
select throws_ok(format($$insert into public.class_members (user_id, class_id) values (%L, %L)$$, tests.uid('J1'), tests.class_id('Turma Onda')), '23505', null,
                 '§5.3 PK user_id garante uma turma por aluno');

select tests.authenticate_as('J2');
select is(public.join_class_by_code(' raio-7k2 ') ->> 'status', 'joined', 'SR-DA-40 " raio-7k2 " (espaços, minúsculas) normaliza e entra');
select is(public.join_class_by_code('RAIO-7K2') #>> '{class,name}', 'Turma Raio', 'erros §3.2 already_member devolve a turma atual');
select tests.clear_auth();

-- ================================================================ código inválido (resposta idêntica)
select tests.authenticate_as('J3');
select is(public.join_class_by_code('XX'), '{"status":"invalid_code"}'::jsonb, 'SR-DA-40 formato inválido "XX" → invalid_code');
select is(public.join_class_by_code('ZZZZ-9Z9'), '{"status":"invalid_code"}'::jsonb, 'SR-DA-40 código inexistente → mesmo invalid_code');
select is(public.join_class_by_code(null), '{"status":"invalid_code"}'::jsonb, '§3.2 código nulo → invalid_code');
select is(public.my_class_id(), null::uuid, '§3.2 invalid_code não muda a turma');
-- leave_class
select throws_ok($$select public.leave_class()$$, 'P0001', 'CLASS_NOT_MEMBER', 'erros §2.4 leave_class sem turma → CLASS_NOT_MEMBER');
select tests.clear_auth();
select tests.authenticate_as('J1');
select lives_ok($$select public.leave_class()$$, '§8 leave_class sai da turma');
select is(public.my_class_id(), null::uuid, '§8 depois de sair, sem turma');
select throws_ok($$select public.leave_class()$$, 'P0001', 'CLASS_NOT_MEMBER', 'erros §2.4 sair de novo → CLASS_NOT_MEMBER');
select is(public.join_class_by_code('ONDA-3W4') ->> 'status', 'joined', '§8 depois de sair pode entrar em outra turma');
select tests.clear_auth();

-- ================================================================ rate limit (10/hora e 20/24 h, persistido)
select tests.authenticate_as('JR');
select is((select count(*) from generate_series(1, 10) n where public.join_class_by_code('ERRO-2E' || (n % 8 + 2)::text) ->> 'status' = 'invalid_code'),
          10::bigint, 'SR-DA-40 10 tentativas inválidas na hora → invalid_code');
select tests.set('rl', public.join_class_by_code('RAIO-7K2')::text);
select is(tests.get('rl')::jsonb ->> 'status', 'rate_limited', 'SR-DA-40 11ª tentativa na hora → rate_limited mesmo com código válido');
select ok((tests.get('rl')::jsonb ->> 'retry_after_seconds')::int between 1 and 3600, 'erros §3.2 rate_limited traz retry_after_seconds (1..3600)');
select is(public.my_class_id(), null::uuid, 'SR-DA-40 rate_limited não entra na turma');
select tests.clear_auth();
select is(tests.sys_count(format('select count(*) from public.class_join_attempts where user_id = %L', tests.uid('JR'))), 11::bigint,
          'SR-DA-40 tentativas persistidas, inclusive a limitada (sem raise)');
select tests.sys_exec(format($$update public.class_join_attempts set attempted_at = now() - interval '2 hours' where user_id = %L$$, tests.uid('JR')));
select tests.authenticate_as('JR');
select is(public.join_class_by_code('RAIO-7K2') ->> 'status', 'joined', 'SR-DA-40 tentativas com mais de 1 h liberam a janela horária');
select tests.clear_auth();

select tests.sys_exec(format($$insert into public.class_join_attempts (user_id, attempted_at) select %L, now() - interval '3 hours' from generate_series(1, 20)$$, tests.uid('JD')));
select tests.authenticate_as('JD');
select is(public.join_class_by_code('RAIO-7K2') ->> 'status', 'rate_limited', 'SR-DA-40 21ª tentativa em 24 h → rate_limited');
select tests.clear_auth();
select tests.sys_exec(format($$update public.class_join_attempts set attempted_at = now() - interval '25 hours' where user_id = %L$$, tests.uid('JD')));
select tests.authenticate_as('JD');
select is(public.join_class_by_code('RAIO-7K2') ->> 'status', 'joined', 'SR-DA-40 tentativas com mais de 24 h não contam');
select tests.clear_auth();

-- ================================================================ banido / anon / sem usuário
select tests.authenticate_as('BAN');
select throws_ok($$select public.join_class_by_code('RAIO-7K2')$$, 'P0001', 'ACCOUNT_BANNED', 'SR-DA-21 banido → ACCOUNT_BANNED');
select tests.clear_auth();
select tests.authenticate_anon();
select throws_ok($$select public.join_class_by_code('RAIO-7K2')$$, '42501', null, 'SR-DA-02 anon não executa join_class_by_code');
select tests.clear_auth();
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.join_class_by_code('RAIO-7K2')$$, 'P0001', 'AUTH_REQUIRED', 'erros §2.1 join sem sub → AUTH_REQUIRED');
select throws_ok($$select public.leave_class()$$, 'P0001', 'AUTH_REQUIRED', 'erros §2.1 leave_class sem sub → AUTH_REQUIRED');
select tests.clear_auth();

-- ================================================================ gerador de código (SR-DA-42), como postgres
create temp table tmp_codes as select public.generate_invite_code() as code from generate_series(1, 1000);
select is((select count(*) from tmp_codes where code !~ '^[A-HJ-NP-Z]{4}-[2-9][A-HJ-NP-Z][2-9]$'), 0::bigint,
          'SR-DA-42 1.000 códigos no formato XXXX-9X9 sem I/O e dígitos 2–9');
select is((select count(distinct code) from tmp_codes), 1000::bigint, 'SR-DA-42 1.000 códigos sem duplicata');
select is((select count(*) from tmp_codes c join public.profanity_terms t on char_length(t.term) >= 3 and t.term !~ ' '
            and strpos(lower(replace(c.code, '-', '')), t.term) > 0), 0::bigint, 'SR-DA-42 nenhum código contém termo ofensivo');
select doesnt_match(pg_get_functiondef('public.generate_invite_code()'::regprocedure), '[^_]random\s*\(','SR-DA-42 gerador não usa random()');
select matches(pg_get_functiondef('public.generate_invite_code()'::regprocedure), 'gen_random_bytes', 'SR-DA-42 gerador usa CSPRNG (gen_random_bytes)');

select * from finish();
rollback;

-- 01 · RLS de profiles, classes, class_members, class_join_attempts × anon/dono/outro/colega/admin/banido
-- (modelo.md §6; SR-DA-09, 11, 12, 20, 33, 41, 59)
begin;
\ir _helpers/helpers.psql
select * from no_plan();

do $$
begin
  perform tests.sys_exec('delete from public.classes');
  perform tests.create_user('A', 'Aluno A');
  perform tests.create_user('B', 'Aluno B');
  perform tests.create_user('C', 'Aluno C');
  perform tests.create_user('NOC', 'Sem Turma');
  perform tests.create_user('ADM', 'Prof Teste');
  perform tests.create_user('BAN', 'Banido Teste');
  perform tests.make_admin('ADM');
  perform tests.ban('BAN');
  perform tests.create_class('Turma X', 'XRAY-2B3');
  perform tests.create_class('Turma Y', 'YANK-4C5');
  perform tests.add_member('A', 'Turma X');
  perform tests.add_member('C', 'Turma X');
  perform tests.add_member('BAN', 'Turma X');
  perform tests.add_member('B', 'Turma Y');
end $$;

-- ================================================================ anon
select tests.authenticate_anon();
select throws_ok($$select count(*) from public.profiles$$, '42501', null, 'SR-DA-02 anon: SELECT profiles → 42501');
select throws_ok($$select id, name from public.classes$$, '42501', null, '§6 anon: SELECT classes → 42501');
select throws_ok($$select count(*) from public.class_members$$, '42501', null, '§6 anon: SELECT class_members → 42501');
select throws_ok($$select count(*) from public.class_join_attempts$$, '42501', null, '§6 anon: SELECT class_join_attempts → 42501');
select throws_ok($$update public.profiles set display_name = 'Hacker'$$, '42501', null, '§6 anon: UPDATE profiles → 42501');
select tests.clear_auth();

-- ================================================================ profiles
select tests.authenticate_as('A');
select is((select count(*) from public.profiles), 1::bigint, '§6 dono: vê só o próprio perfil');
select is((select id from public.profiles), tests.uid('A'), '§6 dono: a linha visível é a própria');
select is((select count(*) from public.profiles where id = tests.uid('B')), 0::bigint, '§6 outro aluno: perfil de B invisível para A');
select is((select count(*) from public.profiles where id = tests.uid('C')), 0::bigint, '§6 colega de turma: perfil de C invisível para A (só via get_public_profiles)');
select results_eq($$select id, display_name, avatar_key from public.get_public_profiles(array[tests.uid('B')])$$,
                  $$select tests.uid('B'), 'Aluno B'::text, 'avatar-01'::text$$, 'SR-DA-12 get_public_profiles devolve só id, nome e avatar de B');
select is((select count(*) from public.get_public_profiles(array[gen_random_uuid()])), 0::bigint, '§8 get_public_profiles omite id inexistente');
select throws_ok($$select * from public.get_public_profiles(null)$$, 'P0001', 'INVALID_ARGUMENT', '§8 get_public_profiles(null) → INVALID_ARGUMENT');
select throws_ok($$select * from public.get_public_profiles((select array_agg(gen_random_uuid()) from generate_series(1, 101)))$$,
                 'P0001', 'INVALID_ARGUMENT', '§8 get_public_profiles com 101 ids → INVALID_ARGUMENT');

-- UPDATE permitido
select lives_ok($$update public.profiles set display_name = 'Ana_B', avatar_key = 'avatar-05', daily_goal_minutes = 15, onboarded_at = now() where id = auth.uid()$$,
                'SR-DA-11 dono altera display_name, avatar_key, daily_goal_minutes, onboarded_at');
select results_eq($$select display_name, avatar_key, daily_goal_minutes::int from public.profiles where id = auth.uid()$$,
                  $$values ('Ana_B'::text, 'avatar-05'::text, 15)$$, 'SR-DA-11 valores gravados');
select lives_ok($$update public.profiles set display_name = '  Zé ' || chr(8203) || '-Maria   ' where id = auth.uid()$$, 'SR-DA-30 nome com espaços/zero-width é saneado');
select is((select display_name from public.profiles where id = auth.uid()), 'Zé -Maria', 'SR-DA-30 nome gravado aparado, sem zero-width e com espaços colapsados');
select lives_ok($$update public.profiles set display_name = 'João' where id = auth.uid()$$, 'SR-DA-33 "João" aceito');

-- UPDATE proibido por coluna (42501) e valores inalterados
select throws_ok($$update public.profiles set role = 'admin' where id = auth.uid()$$, '42501', null, 'SR-DA-11 dono não altera role');
select throws_ok($$update public.profiles set suspended_until = null where id = auth.uid()$$, '42501', null, 'SR-DA-11 dono não altera suspended_until');
select throws_ok($$update public.profiles set timezone = 'Asia/Tokyo' where id = auth.uid()$$, '42501', null, 'SR-DA-11 dono não altera timezone (item A)');
select throws_ok($$update public.profiles set terms_version = 'x' where id = auth.uid()$$, '42501', null, 'SR-DA-59 dono não altera terms_version');
select throws_ok($$update public.profiles set terms_accepted_at = now() where id = auth.uid()$$, '42501', null, 'SR-DA-59 dono não altera terms_accepted_at');
select throws_ok($$update public.profiles set adult_confirmed = true where id = auth.uid()$$, '42501', null, 'SR-DA-59 dono não altera adult_confirmed');
select throws_ok($$update public.profiles set id = gen_random_uuid() where id = auth.uid()$$, '42501', null, '§5.1 dono não altera id');
select throws_ok($$insert into public.profiles (id, display_name, terms_version, terms_accepted_at, adult_confirmed) values (gen_random_uuid(), 'Novo', '1', now(), true)$$,
                 '42501', null, '§6 aluno não insere perfil');
select throws_ok($$delete from public.profiles where id = auth.uid()$$, '42501', null, '§6 aluno não apaga perfil');
select is(tests.rowcount($$update public.profiles set display_name = 'Invasor' where id = tests.uid('B')$$), 0, '§6 A não altera o perfil de B (0 linhas)');
select is(tests.sys_value(format('select role::text || timezone || display_name from public.profiles where id = %L', tests.uid('A'))),
          'studentAmerica/Sao_PauloJoão', 'SR-DA-11 role/timezone inalterados após tentativas');
select is(tests.sys_value(format('select display_name from public.profiles where id = %L', tests.uid('B'))), 'Aluno B', '§6 perfil de B inalterado');

-- CHECKs e regras de nome (erros.md §1 23514; §2.2)
select throws_ok($$update public.profiles set avatar_key = 'avatar-13' where id = auth.uid()$$, '23514', null, 'erros §1 avatar_key fora de avatar-01..12 → 23514');
select throws_ok($$update public.profiles set daily_goal_minutes = 7 where id = auth.uid()$$, '23514', null, 'erros §1 daily_goal_minutes ≠ 5/10/15 → 23514');
select throws_ok($$update public.profiles set display_name = 'Admin' where id = auth.uid()$$, 'P0001', 'DISPLAY_NAME_RESERVED', 'SR-DA-33 "Admin" → DISPLAY_NAME_RESERVED');
select throws_ok($$update public.profiles set display_name = 'ADM1N' where id = auth.uid()$$, 'P0001', 'DISPLAY_NAME_RESERVED', 'SR-DA-33 "ADM1N" → DISPLAY_NAME_RESERVED');
select throws_ok($$update public.profiles set display_name = 'Suporte BitEnglish' where id = auth.uid()$$, 'P0001', 'DISPLAY_NAME_RESERVED', 'SR-DA-33 "Suporte BitEnglish" → DISPLAY_NAME_RESERVED');
select throws_ok($$update public.profiles set display_name = 'mod' || chr(8203) || 'erador' where id = auth.uid()$$, 'P0001', 'DISPLAY_NAME_RESERVED', 'SR-DA-33 "mod"+U+200B+"erador" → DISPLAY_NAME_RESERVED');
select throws_ok($$update public.profiles set display_name = 'A' where id = auth.uid()$$, 'P0001', 'DISPLAY_NAME_INVALID', 'SR-DA-33 1 caractere → DISPLAY_NAME_INVALID');
select throws_ok($$update public.profiles set display_name = repeat('b', 21) where id = auth.uid()$$, 'P0001', 'DISPLAY_NAME_INVALID', 'SR-DA-33 21 caracteres → DISPLAY_NAME_INVALID');
select throws_ok($$update public.profiles set display_name = 'Ana ' || chr(128512) where id = auth.uid()$$, 'P0001', 'DISPLAY_NAME_INVALID', 'SR-DA-33 emoji → DISPLAY_NAME_INVALID');
select throws_ok($$update public.profiles set display_name = 'Puta Velha' where id = auth.uid()$$, 'P0001', 'DISPLAY_NAME_PROFANITY', 'SR-DA-33 palavrão → DISPLAY_NAME_PROFANITY');
select tests.clear_auth();

-- outros papéis em profiles
select tests.authenticate_as('B');
select is((select count(*) from public.profiles), 1::bigint, '§6 outro aluno (B): vê só o próprio perfil');
select is_empty($$select role, timezone, suspended_until, daily_goal_minutes from public.profiles where id = tests.uid('A')$$,
                'SR-DA-12 B não lê role/timezone/suspended_until/meta de A');
select tests.clear_auth();
select tests.authenticate_as('ADM');
select is((select count(*) from public.profiles), tests.sys_count('select count(*) from public.profiles'), '§6 admin: lê todos os perfis');
select throws_ok($$update public.profiles set role = 'admin' where id = tests.uid('A')$$, '42501', null, '§6 admin: papel só via RPC (UPDATE direto → 42501)');
select is(tests.rowcount($$update public.profiles set display_name = 'Mudado' where id = tests.uid('A')$$), 0, '§6 admin: não altera perfil alheio direto (0 linhas)');
select tests.clear_auth();
select tests.authenticate_as('BAN');
select is((select count(*) from public.profiles), 1::bigint, '§6 banido: = aluno (só o próprio)');
select tests.clear_auth();

-- ================================================================ classes
select tests.authenticate_as('A');
select results_eq($$select name from public.classes$$, $$values ('Turma X'::text)$$, '§6 dono: vê só a própria turma');
select throws_ok($$select * from public.classes$$, '42501', null, 'SR-DA-41 select * em classes → 42501 (invite_code sem privilégio)');
select throws_ok($$select invite_code from public.classes$$, '42501', null, 'SR-DA-41 aluno não lê invite_code');
select throws_ok($$insert into public.classes (name, emblem_symbol, emblem_color, invite_code) values ('Nova', 'lightning', 'full', 'ABCD-2E3')$$, '42501', null, 'SR-DA-13 aluno não insere turma');
select throws_ok($$update public.classes set name = 'Hack'$$, '42501', null, 'SR-DA-13 aluno não altera turma');
select throws_ok($$delete from public.classes$$, '42501', null, 'SR-DA-13 aluno não apaga turma');
select tests.clear_auth();
select tests.authenticate_as('B');
select results_eq($$select name from public.classes$$, $$values ('Turma Y'::text)$$, '§6 outro aluno: turma de A invisível, vê só a sua');
select tests.clear_auth();
select tests.authenticate_as('NOC');
select is((select count(*) from public.classes), 0::bigint, '§6 aluno sem turma não vê turma nenhuma');
select tests.clear_auth();
select tests.authenticate_as('ADM');
select is((select count(*) from public.classes), tests.sys_count('select count(*) from public.classes'), '§6 admin: vê todas as turmas');
select throws_ok($$select invite_code from public.classes$$, '42501', null, 'SR-DA-41 admin também não lê invite_code direto (só por admin_list_classes)');
select throws_ok($$update public.classes set name = 'Hack'$$, '42501', null, '§6 admin: escrita em classes só via RPC');
select tests.clear_auth();
select tests.authenticate_as('BAN');
select results_eq($$select name from public.classes$$, $$values ('Turma X'::text)$$, '§6 banido: = aluno (vê a própria turma)');
select tests.clear_auth();

-- ================================================================ class_members
select tests.authenticate_as('A');
select set_eq($$select user_id from public.class_members$$, array[tests.uid('A'), tests.uid('C'), tests.uid('BAN')],
              '§6 dono: vê a própria linha + colegas da turma');
select throws_ok($$insert into public.class_members (user_id, class_id) values (auth.uid(), tests.class_id('Turma Y'))$$, '42501', null, 'SR-DA-13 aluno não insere em class_members');
select throws_ok($$delete from public.class_members where user_id = auth.uid()$$, '42501', null, 'SR-DA-13 aluno não apaga de class_members');
select throws_ok($$update public.class_members set class_id = tests.class_id('Turma Y')$$, '42501', null, 'SR-DA-13 aluno não altera class_members');
select tests.clear_auth();
select tests.authenticate_as('C');
select set_eq($$select user_id from public.class_members$$, array[tests.uid('A'), tests.uid('C'), tests.uid('BAN')], '§6 colega de turma (C): vê os mesmos membros');
select tests.clear_auth();
select tests.authenticate_as('B');
select set_eq($$select user_id from public.class_members$$, array[tests.uid('B')], '§6 outro aluno: só os da própria turma (membros de X invisíveis)');
select tests.clear_auth();
select tests.authenticate_as('NOC');
select is((select count(*) from public.class_members), 0::bigint, '§6 aluno sem turma: 0 membros');
select tests.clear_auth();
select tests.authenticate_as('ADM');
select is((select count(*) from public.class_members), tests.sys_count('select count(*) from public.class_members'), '§6 admin: vê todos os membros');
select throws_ok($$delete from public.class_members$$, '42501', null, '§6 admin: escrita em class_members só via RPC');
select tests.clear_auth();
select tests.authenticate_as('BAN');
select is((select count(*) from public.class_members), 3::bigint, '§6 banido: = aluno (colegas da turma)');
select tests.clear_auth();

-- ================================================================ class_join_attempts (interna)
select tests.authenticate_as('A');
select throws_ok($$select count(*) from public.class_join_attempts$$, '42501', null, 'SR-DA-06 dono: SELECT class_join_attempts → 42501');
select throws_ok($$insert into public.class_join_attempts (user_id) values (auth.uid())$$, '42501', null, 'SR-DA-06 dono: INSERT class_join_attempts → 42501');
select tests.clear_auth();
select tests.authenticate_as('B');
select throws_ok($$select count(*) from public.class_join_attempts$$, '42501', null, '§6 outro aluno: class_join_attempts → 42501');
select tests.clear_auth();
select tests.authenticate_as('ADM');
select throws_ok($$select count(*) from public.class_join_attempts$$, '42501', null, '§6 admin: class_join_attempts → 42501');
select tests.clear_auth();
select tests.authenticate_as('BAN');
select throws_ok($$select count(*) from public.class_join_attempts$$, '42501', null, '§6 banido: class_join_attempts → 42501');
select tests.clear_auth();

-- ================================================================ helpers de policy
select tests.authenticate_as('A');
select is(public.my_class_id(), tests.class_id('Turma X'), '§6 my_class_id devolve a turma do chamador');
select ok(not public.is_admin(), '§6 is_admin() falso para aluno');
select tests.clear_auth();
select tests.authenticate_as('ADM');
select ok(public.is_admin(), '§6 is_admin() verdadeiro para admin');
select tests.clear_auth();

-- ================================================================ Cadastro (handle_new_user; SR-DA-09, 59; §15)
select throws_ok($$select tests.create_user('T1', null, '{"display_name":"Sem Termos"}'::jsonb)$$, 'P0001', 'TERMS_NOT_ACCEPTED',
                 'SR-DA-59 cadastro sem terms_version/adult_confirmed → TERMS_NOT_ACCEPTED');
select throws_ok($$select tests.create_user('T2', null, '{"terms_version":"2026-10","adult_confirmed":"true"}'::jsonb)$$, 'P0001', 'TERMS_NOT_ACCEPTED',
                 '§15 adult_confirmed como string "true" → TERMS_NOT_ACCEPTED');
select throws_ok($$select tests.create_user('T3', null, '{"terms_version":"2026-10","adult_confirmed":false}'::jsonb)$$, 'P0001', 'TERMS_NOT_ACCEPTED',
                 '§15 adult_confirmed false → TERMS_NOT_ACCEPTED');
select throws_ok($$select tests.create_user('T4', null, '{"terms_version":"versao invalida!","adult_confirmed":true}'::jsonb)$$, 'P0001', 'TERMS_NOT_ACCEPTED',
                 '§15 terms_version fora do formato → TERMS_NOT_ACCEPTED');
do $$ begin
  perform tests.create_user('T5', null, '{"display_name":"Ana","role":"admin","terms_version":"2026-10","adult_confirmed":true}'::jsonb);
  perform tests.create_user('T6', null, '{"display_name":"Admin Supremo","terms_version":"2026-10","adult_confirmed":true}'::jsonb);
end $$;
select results_eq(format('select role::text, display_name, terms_version, adult_confirmed, terms_accepted_at = now() from public.profiles where id = %L', tests.uid('T5')),
                  $$values ('student'::text, 'Ana'::text, '2026-10'::text, true, true)$$,
                  'SR-DA-09/59 cadastro com termos cria student (ignora "role":"admin") com versão e data do aceite');
select matches(tests.sys_value(format('select display_name from public.profiles where id = %L', tests.uid('T6'))), '^Aluno [0-9]{4}$',
               'SR-DA-33 nome reservado no cadastro vira "Aluno NNNN" (cadastro não falha)');
select is(tests.sys_count(format('select count(*) from public.streaks s join public.user_stats u using (user_id) where user_id = %L', tests.uid('T5'))),
          1::bigint, '§5.10 cadastro cria streaks e user_stats');

select * from finish();
rollback;

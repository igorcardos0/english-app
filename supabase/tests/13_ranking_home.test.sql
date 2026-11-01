-- 13 · get_ranking e get_home_summary (gamificacao.md §6, §7, §11; casos R-01..R-05; SR-DA-56)
-- Datas sintéticas relativas a app_today(); os esperados são recalculados com fórmulas independentes
-- (segunda-feira por isodow, 1º do mês por make_date), logo o teste vale em qualquer dia/hora.
begin;
\ir _helpers/helpers.psql
select * from no_plan();

do $$
declare
  k text;
  d date := public.app_today();
  ws date := public.app_today() - (extract(isodow from public.app_today())::int - 1);
  ms date := make_date(extract(year from public.app_today())::int, extract(month from public.app_today())::int, 1);
begin
  perform tests.seed_content();
  perform tests.sys_exec('delete from public.daily_stats');
  perform tests.sys_exec('delete from public.classes');
  perform tests.sys_exec('delete from public.bans');
  perform tests.sys_exec(format('update public.settings set season_start = %L, season_end = %L', d - 20, d + 20));
  foreach k in array array['P1','P2','P3','P4','P5','P6','P7','BANP','ME','MEX','H1','H2','H3'] loop
    perform tests.create_user(k);
  end loop;
  perform tests.set('d', d::text);
  perform tests.set('ws', ws::text);
  perform tests.set('ms', ms::text);
  perform tests.sys_exec(format($q$insert into public.daily_stats (user_id, day, xp) values
      (%L, %L, 100), (%L, %L, 50), (%L, %L, 70), (%L, %L, 100), (%L, %L, 400), (%L, %L, 300), (%L, %L, 1000), (%L, %L, 10), (%L, %L, 25)$q$,
      tests.uid('P1'), d, tests.uid('P2'), ws - 1, tests.uid('P3'), least(ms, ws) - 1, tests.uid('P4'), d, tests.uid('P5'), d,
      tests.uid('P6'), d, tests.uid('BANP'), d, tests.uid('MEX'), d, tests.uid('P1'), d - 40));
  perform tests.ban('BANP');
  perform tests.create_class('Turma A', 'AAAA-2A2');
  perform tests.create_class('Turma B', 'BBBB-3B3');
  perform tests.add_member('P1', 'Turma A');
  perform tests.add_member('P4', 'Turma A');
  perform tests.add_member('P5', 'Turma A');
  perform tests.add_member('P6', 'Turma B');
  perform tests.add_member('P7', 'Turma B');
  perform tests.add_member('BANP', 'Turma B');
end $$;

-- esperado independente: XP por pessoa no período, sem banidos, XP > 0
create function tests.expected_people(p_from date, p_to date)
returns table (entity_id uuid, xp bigint) language sql stable security definer set search_path = '' as $$
  select ds.user_id, sum(ds.xp)::bigint from public.daily_stats ds
   where ds.day between p_from and p_to
     and not exists (select 1 from public.bans b where b.user_id = ds.user_id and b.kind = 'ban' and b.revoked_at is null)
   group by ds.user_id having sum(ds.xp) > 0;
$$;
grant execute on function tests.expected_people(date, date) to authenticated;

select tests.authenticate_as('ME');
-- ================================================================ períodos (pessoas, soma)
select set_eq($$select entity_id, xp from public.get_ranking('people', 'week', 'sum', 100, false) where rank is not null$$,
              $$select * from tests.expected_people(tests.get('ws')::date, tests.get('ws')::date + 6)$$,
              '§2/§11 semana = segunda..domingo (domingo anterior fica de fora)');
select ok(not exists (select 1 from public.get_ranking('people', 'week', 'sum', 100, false) where entity_id = tests.uid('P2') and rank is not null),
          '§2 XP do domingo anterior não entra na semana (fronteira na segunda)');
select set_eq($$select entity_id, xp from public.get_ranking('people', 'month', 'sum', 100, false) where rank is not null$$,
              $$select * from tests.expected_people(tests.get('ms')::date, (tests.get('ms')::date + interval '1 month')::date - 1)$$,
              '§11 mês corrente (dia anterior ao 1º do mês fora)');
select set_eq($$select entity_id, xp from public.get_ranking('people', 'season', 'sum', 100, false) where rank is not null$$,
              $$select * from tests.expected_people(tests.get('d')::date - 20, tests.get('d')::date + 20)$$,
              '§11 temporada = settings.season_start..season_end (XP de 40 dias atrás fora)');
-- ordem, empate e exclusão
select results_eq($$select rank, xp from public.get_ranking('people', 'week', 'sum', 100, false) where rank is not null order by xp desc, rank$$,
                  $$values (1, 400::bigint), (2, 300::bigint), (3, 100::bigint), (3, 100::bigint), (5, 10::bigint)$$,
                  '§11 rank() — empate compartilha posição (100/100 → 3, 3; próximo 5)');
select ok(not exists (select 1 from public.get_ranking('people', 'week', 'sum', 100, false) where entity_id = tests.uid('BANP')),
          'R-02 aluno banido com XP ausente do ranking');
select results_eq($$select rank, xp, is_me, name from public.get_ranking('people', 'week', 'sum', 100, false) where is_me$$,
                  $$values (null::integer, 0::bigint, true, 'Teste ME'::text)$$, 'R-04 chamador sem XP no período → linha is_me com rank null, xp 0');
select tests.clear_auth();

select tests.authenticate_as('MEX');
select results_eq($$select rank, xp, is_me from public.get_ranking('people', 'week', 'sum', 2, false) order by rank nulls last$$,
                  $$values (1, 400::bigint, false), (2, 300::bigint, false), (5, 10::bigint, true)$$,
                  'R-03 chamador fora do top aparece como linha extra com is_me = true');
select tests.clear_auth();

-- turma: p_my_class_only e escopo classes
select tests.authenticate_as('P1');
select set_eq($$select entity_id from public.get_ranking('people', 'week', 'sum', 100, true)$$, array[tests.uid('P1'), tests.uid('P4'), tests.uid('P5')],
              '§11 p_my_class_only filtra pessoas da própria turma');
select results_eq($$select name, xp, members, rank, is_me from public.get_ranking('classes', 'week', 'sum', 100, false) order by rank$$,
                  $$values ('Turma A'::text, 600::bigint, 3, 1, true), ('Turma B'::text, 300::bigint, 2, 2, false)$$,
                  '§11 classes/soma: XP dos membros atuais sem banido; membros sem banido');
select results_eq($$select name, xp, members from public.get_ranking('classes', 'week', 'avg', 100, false) where name = 'Turma A'$$,
                  $$values ('Turma A'::text, 200::bigint, 3)$$, 'R-05 classes/avg: turma com 600 XP e 3 membros → xp 200');
select results_eq($$select name, xp from public.get_ranking('classes', 'week', 'avg', 100, false) where name = 'Turma B'$$,
                  $$values ('Turma B'::text, 150::bigint)$$, 'R-05 classes/avg: 300 ÷ 2 membros sem ban = 150');
select is((select count(*) from public.get_ranking('classes', 'week', 'sum', 100, true)), 2::bigint, '§11 p_my_class_only ignorado em classes');
select is((select count(*) from public.get_ranking('classes', 'week', 'sum', 100, false) where avatar_key is not null), 0::bigint,
          'SR-DA-56 ranking de turmas sem avatar/dados pessoais');
-- parâmetros inválidos
select throws_ok($$select * from public.get_ranking('people', 'week', 'avg', 50, false)$$, 'P0001', 'INVALID_ARGUMENT', 'R-01 people/week/avg → INVALID_ARGUMENT');
select throws_ok($$select * from public.get_ranking('teams', 'week', 'sum', 50, false)$$, 'P0001', 'INVALID_ARGUMENT', '§11 escopo inválido → INVALID_ARGUMENT');
select throws_ok($$select * from public.get_ranking('people', 'year', 'sum', 50, false)$$, 'P0001', 'INVALID_ARGUMENT', '§11 período inválido → INVALID_ARGUMENT');
select throws_ok($$select * from public.get_ranking('people', 'week', 'max', 50, false)$$, 'P0001', 'INVALID_ARGUMENT', '§11 modo inválido → INVALID_ARGUMENT');
select throws_ok($$select * from public.get_ranking('people', 'week', 'sum', 0, false)$$, 'P0001', 'INVALID_ARGUMENT', 'SR-DA-52 p_limit 0 → INVALID_ARGUMENT');
select throws_ok($$select * from public.get_ranking('people', 'week', 'sum', 101, false)$$, 'P0001', 'INVALID_ARGUMENT', 'SR-DA-52 p_limit 101 → INVALID_ARGUMENT');
select throws_ok($$select * from public.get_ranking('people', 'week', 'sum', 50, null)$$, 'P0001', 'INVALID_ARGUMENT', '§11 p_my_class_only nulo → INVALID_ARGUMENT');
select tests.clear_auth();

-- colunas devolvidas (SR-DA-41/56)
select is((select array_to_string(proargnames, ',') from pg_proc where proname = 'get_ranking' and pronamespace = 'public'::regnamespace),
          'p_scope,p_period,p_mode,p_limit,p_my_class_only,rank,entity_id,name,avatar_key,emblem_symbol,emblem_color,xp,members,is_me',
          'SR-DA-41/56 get_ranking devolve só campos públicos (sem invite_code)');

-- turma sem XP do chamador → linha is_me com rank null
select tests.sys_exec($$delete from public.daily_stats where xp = 300$$);
select tests.authenticate_as('P7');
select results_eq($$select name, rank, xp, members, is_me from public.get_ranking('classes', 'week', 'sum', 100, false) where is_me$$,
                  $$values ('Turma B'::text, null::integer, 0::bigint, 2, true)$$, '§11 turma do chamador sem XP → is_me com rank null, xp 0');
select tests.clear_auth();

-- AUTH / anon
select tests.authenticate_anon();
select throws_ok($$select * from public.get_ranking('people', 'week', 'sum', 50, false)$$, '42501', null, 'SR-DA-02 anon não executa get_ranking');
select tests.clear_auth();
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select * from public.get_ranking('people', 'week', 'sum', 50, false)$$, 'P0001', 'AUTH_REQUIRED', '§11 get_ranking sem sub → AUTH_REQUIRED');
select throws_ok($$select public.get_home_summary()$$, 'P0001', 'AUTH_REQUIRED', '§8 get_home_summary sem sub → AUTH_REQUIRED');
select tests.clear_auth();
select set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok($$select public.get_home_summary()$$, 'P0001', 'AUTH_REQUIRED', 'erros §2.1 get_home_summary sem perfil (conta excluída) → AUTH_REQUIRED (assert_active_user, como as demais RPCs)');
select tests.clear_auth();

-- ================================================================ get_home_summary
select tests.sys_exec(format($$update public.streaks set current = 5, longest = 8, last_active_date = public.app_today() - 1, freezes = 0 where user_id = %L$$, tests.uid('H1')));
select tests.sys_exec(format($$update public.streaks set current = 5, longest = 8, last_active_date = public.app_today() - 3, freezes = 0 where user_id = %L$$, tests.uid('H2')));
select tests.sys_exec(format($$update public.streaks set current = 5, longest = 8, last_active_date = public.app_today() - 2, freezes = 1 where user_id = %L$$, tests.uid('H3')));
select tests.sys_exec(format($$insert into public.daily_stats (user_id, day, xp, active_seconds) values (%L, public.app_today(), 42, 330)$$, tests.uid('H1')));
select tests.sys_exec(format($$update public.user_stats set xp_total = 350 where user_id = %L$$, tests.uid('H1')));
select tests.sys_exec(format($$update public.profiles set daily_goal_minutes = 5 where id = %L$$, tests.uid('H1')));
select tests.sys_exec(format($$insert into public.word_progress (user_id, word_id, box, next_review_date) values (%L, %L, 1, public.app_today()), (%L, %L, 1, public.app_today() + 1)$$,
                             tests.uid('H1'), tests.word('tw01'), tests.uid('H1'), tests.word('tw02')));

select tests.authenticate_as('H1');
select tests.set('h1', public.get_home_summary()::text);
select is(tests.get('h1')::jsonb -> 'streak', '{"current":5,"longest":8,"freezes":0,"played_today":false,"at_risk":true}'::jsonb,
          '§6 home: jogou ontem → sequência 5 em risco (at_risk true)');
select is((tests.get('h1')::jsonb -> 'today') - 'daily_cap', '{"xp":42,"minutes":5,"goal_minutes":5,"goal_reached":true}'::jsonb, '§7 home: hoje (xp, minutos, meta atingida)');
select is(tests.get('h1')::jsonb -> 'xp', '{"total":350,"level":3,"level_xp_start":300,"next_level_xp":600,"xp_to_next":250}'::jsonb, '§5 home: XP/nível');
select is((tests.get('h1')::jsonb ->> 'reviews_due')::int, 1, '§8 home: revisões vencidas');
select is(tests.get('h1')::jsonb #>> '{continue,stage_key}', 'l1-s01', '§8 home: continuar na 1ª etapa desbloqueada e não concluída');
select is(tests.get('h1')::jsonb -> 'class', 'null'::jsonb, '§8 home: sem turma → class null');
select is(tests.get('h1')::jsonb -> 'moderation', '{"suspended_until":null}'::jsonb, '§8 home: moderação (só a suspensão de chat; banido recebe ACCOUNT_BANNED, D-A5)');
select ok(position(tests.email('H1') in tests.get('h1')) = 0 and tests.get('h1') !~ 'invite_code', 'SR-DA-56 home sem e-mail e sem invite_code');
select tests.clear_auth();
select tests.authenticate_as('H2');
select is(public.get_home_summary() -> 'streak', '{"current":0,"longest":8,"freezes":0,"played_today":false,"at_risk":false}'::jsonb,
          'S-12 / §6 home: lacuna não coberta → sequência zerada, sem risco');
select tests.clear_auth();
select tests.authenticate_as('H3');
select is(public.get_home_summary() #>> '{streak,current}', '5', 'S-13 / §6 home: lacuna coberta por protetor → mantém 5');
select tests.clear_auth();
select tests.authenticate_as('P1');
select results_eq($$select public.get_home_summary() #>> '{class,name}', (public.get_home_summary() #>> '{class,week_rank}')::int,
                          (public.get_home_summary() #>> '{class,week_xp}')::int, (public.get_home_summary() #>> '{class,members}')::int$$,
                  $$values ('Turma A'::text, 1, 600, 3)$$, '§8 home: turma com posição e XP da semana');
select tests.clear_auth();
-- Correção do lead (O6): membros da turma na home excluem banidos, igual ao ranking (Turma B: P6, P7 + BANP banido)
select tests.authenticate_as('P6');
select is((public.get_home_summary() #>> '{class,members}')::int,
          (select members from public.get_ranking('classes', 'week', 'sum', 100, false) where is_me),
          'O6 home: class.members exclui banidos (= members do ranking)');
select is((public.get_home_summary() #>> '{class,members}')::int, 2, 'O6 home: Turma B com 2 membros ativos (BANP banido não conta)');
select tests.clear_auth();
select tests.suspend('H2', now() + interval '2 days');
select tests.authenticate_as('H2');
select ok((public.get_home_summary() #>> '{moderation,suspended_until}') is not null, 'erros §2.5 home expõe suspended_until para a mensagem de suspensão');
select tests.clear_auth();

select * from finish();
rollback;

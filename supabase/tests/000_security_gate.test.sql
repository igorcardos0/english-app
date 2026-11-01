-- =====================================================================================
-- BitEnglish · gate de segurança do banco (threat model §9.5, SR-DA-54 / SR-IN-43)
-- Roda antes de toda a suíte (prefixo 000_). Falha = migration nova que expõe dados pela
-- chave publicável: tabela sem RLS, view sem security_invoker, SECURITY DEFINER sem
-- search_path fixo, função executável por anon fora da allowlist, ou pg_graphql ligado.
-- As 4 primeiras consultas são as de §9.5 (validadas pelo lead-seguranca em Postgres 17).
-- Allowlist de funções para anon: VAZIA (nenhuma RPC é pública; o app exige login).
-- =====================================================================================
begin;
create extension if not exists pgtap with schema extensions;   -- autocontido (psql direto ou supabase test db)
select plan(7);

select is_empty($$
  select format('%I.%I', n.nspname, c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r','p') and not c.relrowsecurity
     and not exists (select 1 from pg_depend d where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e')
$$, 'SR-DA-01 toda tabela de public tem RLS habilitada');

select is_empty($$
  select format('%I.%I', n.nspname, c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'v'
     and not coalesce(c.reloptions && array['security_invoker=true','security_invoker=on','security_invoker=1'], false)
     and not exists (select 1 from pg_depend d where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e')
$$, 'SR-DA-05 toda view de public usa security_invoker');

select is_empty($$
  select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosecdef
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%')
     and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
$$, 'SR-DA-07 toda função SECURITY DEFINER fixa search_path');

select is_empty($$
  select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE')
     and p.proname <> all (array[]::text[])  -- allowlist explícita de funções para anon (vazia por padrão)
     and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
$$, 'SR-DA-02/04 anon só executa funções da allowlist (vazia)');

-- Complementos do lead-dados
select is_empty($$select 1 from pg_extension where extname = 'pg_graphql'$$,
                'SR-DA-53 pg_graphql não instalado (graphql_public fora de [api] schemas no config.toml)');

select is_empty($$
  select format('%I.%I', n.nspname, c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r','p','v','m')
     and (has_table_privilege('anon', c.oid, 'SELECT') or has_table_privilege('anon', c.oid, 'INSERT')
          or has_table_privilege('anon', c.oid, 'UPDATE') or has_table_privilege('anon', c.oid, 'DELETE'))
$$, 'SR-DA-02 anon sem nenhum privilégio em tabela/view de public');

-- Default privileges: função criada por uma migration futura nasce sem EXECUTE para anon/authenticated/PUBLIC
create function public.gate_probe_new_fn() returns integer language sql security definer set search_path = '' as 'select 1';
select ok(not has_function_privilege('anon', 'public.gate_probe_new_fn()', 'EXECUTE')
          and not has_function_privilege('authenticated', 'public.gate_probe_new_fn()', 'EXECUTE')
          and not has_function_privilege('public', 'public.gate_probe_new_fn()', 'EXECUTE'),
          'SR-DA-03/04 função nova de public nasce fechada (default privileges globais sem PUBLIC)');

select * from finish();
rollback;

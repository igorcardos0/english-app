-- =====================================================================================
-- BitEnglish · 20261029120000_foundation.sql
-- Extensões, enums, helpers de tempo, trigger genérico de updated_at e helpers puros
-- de gamificação/moderação (testáveis isoladamente pela suíte pgTAP).
--
-- Rollback (banco descartável/local): `supabase db reset` para a versão anterior.
-- Rollback manual: drop function dos helpers abaixo; drop type dos enums (após remover
-- as tabelas dependentes); as extensões podem permanecer.
-- Convenção de erros (docs/dados/erros.md): raise exception using errcode = 'P0001',
-- message = '<CODIGO>' — o PostgREST devolve code='P0001' e message=<CODIGO>.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Extensões (sempre no schema `extensions`, nunca em `public`)
-- -------------------------------------------------------------------------------------
create extension if not exists pgcrypto with schema extensions;   -- gen_random_bytes (códigos de convite), crypt (seed)
create extension if not exists unaccent with schema extensions;   -- normalização do texto do chat (filtro de palavrões)

-- -------------------------------------------------------------------------------------
-- Enums (domínios pequenos e estáveis → viram unions no TypeScript gerado)
-- -------------------------------------------------------------------------------------
create type public.app_role as enum ('student', 'admin');
create type public.session_mode as enum ('stage', 'review', 'free');
create type public.session_status as enum ('started', 'completed', 'failed', 'rejected', 'expired');
create type public.room_kind as enum ('general', 'class', 'direct');
create type public.report_status as enum ('open', 'resolved', 'dismissed');
create type public.report_reason as enum ('harassment', 'spam', 'scam', 'hate', 'sexual', 'other');
create type public.content_report_reason as enum ('wrong_translation', 'typo', 'bad_example', 'bad_image', 'offensive', 'other');
create type public.ban_kind as enum ('suspension', 'ban');
create type public.part_of_speech as enum (
  'noun', 'verb', 'adjective', 'adverb', 'pronoun', 'preposition',
  'conjunction', 'interjection', 'determiner', 'numeral', 'phrase'
);

-- -------------------------------------------------------------------------------------
-- Tempo: todo "dia" do produto é o dia civil de Brasília (America/Sao_Paulo).
-- -------------------------------------------------------------------------------------
create or replace function public.app_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Sao_Paulo')::date;
$$;
comment on function public.app_today() is
  'Dia corrente no fuso America/Sao_Paulo. Base de streak, daily_stats, meta, ranking e limites diários.';

-- Trigger genérico: mantém updated_at.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
comment on function public.set_updated_at() is 'Trigger BEFORE UPDATE genérico que grava updated_at = now().';

-- -------------------------------------------------------------------------------------
-- Helpers puros de gamificação (sem now(): recebem o estado/instante por parâmetro)
-- -------------------------------------------------------------------------------------

-- XP total necessário para ALCANÇAR o nível L: 50 × (L−1) × L  (L1=0, L2=100, L3=300, L4=600, L5=1000…)
create or replace function public.xp_for_level(p_level integer)
returns integer
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case when p_level is null then null
              when p_level <= 1 then 0
              else 50 * (p_level - 1) * p_level end;
$$;
comment on function public.xp_for_level(integer) is 'XP total para alcançar o nível L = 50 × (L−1) × L.';

-- Nível correspondente a um XP total (inverso de xp_for_level, com ajuste inteiro nas fronteiras).
create or replace function public.level_for_xp(p_xp integer)
returns integer
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
declare
  v_xp integer := greatest(coalesce(p_xp, 0), 0);
  v_level integer;
begin
  v_level := greatest(1, floor((1 + sqrt(1 + 0.08 * v_xp::double precision)) / 2)::integer);
  while public.xp_for_level(v_level + 1) <= v_xp loop
    v_level := v_level + 1;
  end loop;
  while v_level > 1 and public.xp_for_level(v_level) > v_xp loop
    v_level := v_level - 1;
  end loop;
  return v_level;
end;
$$;
comment on function public.level_for_xp(integer) is 'Nível para um XP total (0→1, 100→2, 300→3, 600→4, 1000→5…).';

-- XP de uma partida (antes do teto diário).
-- Falha (p_wrong >= 5) → 0. Senão: least(base + per_correct × correct, cap) + (perfeita ? bonus : 0).
create or replace function public.calc_game_xp(
  p_correct integer,
  p_items integer,
  p_wrong integer,
  p_base integer,
  p_per_correct integer,
  p_cap integer,
  p_perfect_bonus integer
)
returns integer
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case
    when p_wrong >= 5 then 0
    else least(p_base + p_per_correct * greatest(p_correct, 0), p_cap)
         + case when p_wrong = 0 and p_correct = p_items then p_perfect_bonus else 0 end
  end;
$$;
comment on function public.calc_game_xp(integer, integer, integer, integer, integer, integer, integer) is
  'XP da partida antes do teto diário: 0 se wrong>=5; senão least(base+per_correct*correct, cap) + bônus se perfeita (wrong=0 e correct=items).';

-- Intervalo Leitner (dias) da caixa: 1→1, 2→2, 3→4, 4→7, 5→15.
create or replace function public.leitner_interval_days(p_box integer)
returns integer
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case p_box when 1 then 1 when 2 then 2 when 3 then 4 when 4 then 7 when 5 then 15 end;
$$;
comment on function public.leitner_interval_days(integer) is 'Intervalo em dias da caixa Leitner (1,2,4,7,15). Caixa fora de 1..5 → null.';

-- Próximo estado da sequência ao concluir um jogo no dia p_today.
--  last = today            → nada muda (extended=false)
--  last = today-1          → current+1
--  lacuna de g dias e freezes >= g → consome g protetores, current+1
--  senão (ou last nulo)    → current = 1 (protetores são mantidos)
--  current múltiplo de 7 após contar o dia → freezes = least(freezes+1, 2)
--  longest = greatest(longest, current)
create or replace function public.streak_next(
  p_current integer,
  p_longest integer,
  p_last_active_date date,
  p_freezes integer,
  p_today date,
  out current integer,
  out longest integer,
  out freezes integer,
  out extended boolean,
  out freezes_used integer
)
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
declare
  v_gap integer;
begin
  current := greatest(coalesce(p_current, 0), 0);
  longest := greatest(coalesce(p_longest, 0), 0);
  freezes := least(greatest(coalesce(p_freezes, 0), 0), 2);
  extended := false;
  freezes_used := 0;

  if p_today is null then
    return;
  end if;

  if p_last_active_date is not null and p_last_active_date >= p_today then
    -- já contou hoje (ou relógio inconsistente): nada muda
    longest := greatest(longest, current);
    return;
  end if;

  extended := true;
  if p_last_active_date is null or current = 0 then
    current := 1;
  else
    v_gap := (p_today - p_last_active_date) - 1;   -- dias perdidos
    if v_gap = 0 then
      current := current + 1;
    elsif freezes >= v_gap then
      freezes := freezes - v_gap;
      freezes_used := v_gap;
      current := current + 1;
    else
      current := 1;
    end if;
  end if;

  if current % 7 = 0 then
    freezes := least(freezes + 1, 2);
  end if;
  longest := greatest(longest, current);
end;
$$;
comment on function public.streak_next(integer, integer, date, integer, date) is
  'Transição pura da sequência ao concluir um jogo em p_today (regras em docs/dados/gamificacao.md).';

-- Sequência exibida na home (sem jogar hoje): mantém o valor se a lacuna até ontem é coberta pelos protetores.
create or replace function public.streak_display(
  p_current integer,
  p_last_active_date date,
  p_freezes integer,
  p_today date
)
returns integer
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case
    when p_last_active_date is null or coalesce(p_current, 0) <= 0 then 0
    when p_last_active_date >= p_today - 1 then p_current
    when coalesce(p_freezes, 0) >= (p_today - p_last_active_date) - 1 then p_current
    else 0
  end;
$$;
comment on function public.streak_display(integer, date, integer, date) is
  'Sequência exibida: 0 se não jogou hoje e a lacuna até ontem não é coberta pelos protetores.';

-- Conquista de horário (Brasília): early-bird 05:00–07:59; night-owl-mode 22:00–01:59.
create or replace function public.time_window_achievement(p_ts timestamptz)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case
    when p_ts is null then null
    when (p_ts at time zone 'America/Sao_Paulo')::time >= time '05:00'
     and (p_ts at time zone 'America/Sao_Paulo')::time <  time '08:00' then 'early-bird'
    when (p_ts at time zone 'America/Sao_Paulo')::time >= time '22:00'
      or (p_ts at time zone 'America/Sao_Paulo')::time <  time '02:00' then 'night-owl-mode'
    else null
  end;
$$;
comment on function public.time_window_achievement(timestamptz) is
  'early-bird (05:00–07:59) ou night-owl-mode (22:00–01:59) no horário de Brasília; senão null.';

-- Limpeza de texto livre do usuário (mensagens, nomes): Unicode NFKC (ex.: "ｆｕｃｋ" → "fuck"),
-- remove caracteres de controle (exceto \n quando p_allow_newline), bidi (U+202A–U+202E,
-- U+2066–U+2069) e zero-width (U+200B–U+200D, U+2060, U+FEFF), e apara as pontas.
create or replace function public.clean_user_text(p_text text, p_allow_newline boolean default false)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select btrim(regexp_replace(
    normalize(coalesce(p_text, ''), NFKC),
    case when p_allow_newline
         then '[\x01-\x09\x0B-\x1F\x7F​-‍⁠﻿‪-‮⁦-⁩]'
         else '[\x01-\x1F\x7F​-‍⁠﻿‪-‮⁦-⁩]' end,
    '', 'g'), E' \n');
$$;
comment on function public.clean_user_text(text, boolean) is
  'NFKC + remove controle/bidi/zero-width + trim (threat model SR-DA-30).';

-- Normalização do texto do chat para o filtro de palavrões:
-- clean_user_text (NFKC) → unaccent → lower → leetspeak (0→o 1→i 3→e 4→a 5→s 7→t @→a $→s) → não alfanumérico vira espaço
-- → repetição de 3+ letras iguais colapsa para 1 → espaços colapsados.
create or replace function public.normalize_chat_text(p_text text)
returns text
language plpgsql
stable
parallel safe
set search_path = ''
as $$
declare
  v text := public.clean_user_text(p_text, false);
begin
  -- forma de 2 argumentos: não depende do search_path para achar o dicionário
  v := extensions.unaccent('extensions.unaccent'::regdictionary, v);
  v := lower(v);
  v := translate(v, '013457@$', 'oieastas');
  v := regexp_replace(v, '[^a-z0-9]+', ' ', 'g');
  v := regexp_replace(v, '([a-z0-9])\1{2,}', '\1', 'g');
  v := regexp_replace(btrim(v), '\s+', ' ', 'g');
  return v;
end;
$$;
comment on function public.normalize_chat_text(text) is
  'Normaliza texto para o filtro de palavrões (unaccent, lower, leetspeak, pontuação→espaço, colapsa repetição ≥3).';

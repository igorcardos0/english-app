-- =====================================================================================
-- supabase/seed/content.sql — GERADO por content/import.ts. NÃO EDITAR À MÃO.
-- package_sha256=2c1372450fa3498bbfe0714cd8439d01a269312c5cf000d81375c9a63a233193 schema_version=1.1.0 mode=final
-- crossword_generator=1.0.0
-- Contrato: docs/dados/conteudo.md §6. Uma transação; upsert por chave natural com IS DISTINCT FROM;
-- stage_words e stage_crossword_entries recalculados por etapa do pacote; quem saiu do pacote é despublicado
-- (nada é apagado de levels/stages/words/sentences). Idempotente: a 2ª execução não muda nada.
-- Produção (só com autorização): psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f <versão --dry-run> antes do real.
-- =====================================================================================
begin;
set local lock_timeout = '5s';
set local statement_timeout = '120s';
select pg_advisory_xact_lock(hashtext('bitenglish.content_import'));

create temp table _pkg on commit drop as
select $bitenglish_pkg${
 "crossword": [
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l1-s01",
   "start_col": 0,
   "start_row": 0,
   "word_key": "bread"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l1-s01",
   "start_col": 1,
   "start_row": 0,
   "word_key": "rice"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l1-s01",
   "start_col": 5,
   "start_row": 2,
   "word_key": "water"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l1-s01",
   "start_col": 0,
   "start_row": 3,
   "word_key": "meat"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l1-s01",
   "start_col": 0,
   "start_row": 3,
   "word_key": "milk"
  },
  {
   "direction": "down",
   "number": 5,
   "stage_key": "l1-s01",
   "start_col": 3,
   "start_row": 3,
   "word_key": "tea"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l1-s01",
   "start_col": 2,
   "start_row": 5,
   "word_key": "cake"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l1-s02",
   "start_col": 0,
   "start_row": 0,
   "word_key": "peach"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l1-s02",
   "start_col": 0,
   "start_row": 0,
   "word_key": "pear"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l1-s02",
   "start_col": 6,
   "start_row": 0,
   "word_key": "carrot"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l1-s02",
   "start_col": 0,
   "start_row": 2,
   "word_key": "apple"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l1-s02",
   "start_col": 3,
   "start_row": 2,
   "word_key": "lemon"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l1-s02",
   "start_col": 1,
   "start_row": 4,
   "word_key": "tomato"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l1-s02",
   "start_col": 0,
   "start_row": 6,
   "word_key": "orange"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l1-s03",
   "start_col": 0,
   "start_row": 0,
   "word_key": "horse"
  },
  {
   "direction": "across",
   "number": 2,
   "stage_key": "l1-s03",
   "start_col": 3,
   "start_row": 0,
   "word_key": "duck"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l1-s03",
   "start_col": 5,
   "start_row": 0,
   "word_key": "cat"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l1-s03",
   "start_col": 0,
   "start_row": 2,
   "word_key": "rabbit"
  },
  {
   "direction": "down",
   "number": 5,
   "stage_key": "l1-s03",
   "start_col": 2,
   "start_row": 2,
   "word_key": "bird"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l1-s03",
   "start_col": 2,
   "start_row": 5,
   "word_key": "dog"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l1-s04",
   "start_col": 2,
   "start_row": 0,
   "word_key": "son"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l1-s04",
   "start_col": 4,
   "start_row": 0,
   "word_key": "child"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l1-s04",
   "start_col": 1,
   "start_row": 1,
   "word_key": "mother"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l1-s04",
   "start_col": 6,
   "start_row": 3,
   "word_key": "baby"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l1-s04",
   "start_col": 0,
   "start_row": 4,
   "word_key": "grandma"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l1-s04",
   "start_col": 1,
   "start_row": 6,
   "word_key": "family"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l1-s05",
   "start_col": 0,
   "start_row": 0,
   "word_key": "gray"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l1-s05",
   "start_col": 5,
   "start_row": 0,
   "word_key": "brown"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l1-s05",
   "start_col": 0,
   "start_row": 1,
   "word_key": "red"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l1-s05",
   "start_col": 3,
   "start_row": 2,
   "word_key": "blue"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l1-s05",
   "start_col": 0,
   "start_row": 3,
   "word_key": "yellow"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l1-s05",
   "start_col": 0,
   "start_row": 5,
   "word_key": "green"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l1-s06",
   "start_col": 0,
   "start_row": 0,
   "word_key": "leg"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l1-s06",
   "start_col": 1,
   "start_row": 0,
   "word_key": "eye"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l1-s06",
   "start_col": 0,
   "start_row": 2,
   "word_key": "head"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l1-s06",
   "start_col": 0,
   "start_row": 2,
   "word_key": "hand"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l1-s06",
   "start_col": 0,
   "start_row": 4,
   "word_key": "nose"
  },
  {
   "direction": "down",
   "number": 5,
   "stage_key": "l1-s06",
   "start_col": 3,
   "start_row": 4,
   "word_key": "ear"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l1-s06",
   "start_col": 2,
   "start_row": 6,
   "word_key": "arm"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l1-s07",
   "start_col": 1,
   "start_row": 0,
   "word_key": "toilet"
  },
  {
   "direction": "across",
   "number": 2,
   "stage_key": "l1-s07",
   "start_col": 4,
   "start_row": 0,
   "word_key": "bed"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l1-s07",
   "start_col": 4,
   "start_row": 0,
   "word_key": "bedroom"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l1-s07",
   "start_col": 6,
   "start_row": 0,
   "word_key": "door"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l1-s07",
   "start_col": 0,
   "start_row": 1,
   "word_key": "house"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l1-s07",
   "start_col": 0,
   "start_row": 4,
   "word_key": "key"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l1-s07",
   "start_col": 3,
   "start_row": 5,
   "word_key": "sofa"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l1-s08",
   "start_col": 1,
   "start_row": 0,
   "word_key": "sock"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l1-s08",
   "start_col": 1,
   "start_row": 0,
   "word_key": "scarf"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l1-s08",
   "start_col": 6,
   "start_row": 0,
   "word_key": "coat"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l1-s08",
   "start_col": 0,
   "start_row": 2,
   "word_key": "pants"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l1-s08",
   "start_col": 4,
   "start_row": 2,
   "word_key": "shoe"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l1-s08",
   "start_col": 4,
   "start_row": 3,
   "word_key": "hat"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l1-s08",
   "start_col": 2,
   "start_row": 5,
   "word_key": "dress"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l1-s09",
   "start_col": 1,
   "start_row": 0,
   "word_key": "pen"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l1-s09",
   "start_col": 3,
   "start_row": 0,
   "word_key": "school"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l1-s09",
   "start_col": 0,
   "start_row": 1,
   "word_key": "pencil"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l1-s09",
   "start_col": 2,
   "start_row": 3,
   "word_key": "book"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l1-s09",
   "start_col": 1,
   "start_row": 5,
   "word_key": "ruler"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l1-s10",
   "start_col": 0,
   "start_row": 0,
   "word_key": "sea"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l1-s10",
   "start_col": 0,
   "start_row": 0,
   "word_key": "star"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l1-s10",
   "start_col": 5,
   "start_row": 0,
   "word_key": "wind"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l1-s10",
   "start_col": 3,
   "start_row": 2,
   "word_key": "sun"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l1-s10",
   "start_col": 3,
   "start_row": 2,
   "word_key": "snow"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l1-s10",
   "start_col": 0,
   "start_row": 3,
   "word_key": "rain"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l1-s10",
   "start_col": 0,
   "start_row": 5,
   "word_key": "flower"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l1-s11",
   "start_col": 0,
   "start_row": 0,
   "word_key": "run"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l1-s11",
   "start_col": 0,
   "start_row": 0,
   "word_key": "read"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l1-s11",
   "start_col": 4,
   "start_row": 0,
   "word_key": "walk"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l1-s11",
   "start_col": 3,
   "start_row": 1,
   "word_key": "eat"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l1-s11",
   "start_col": 2,
   "start_row": 2,
   "word_key": "sit"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l1-s11",
   "start_col": 0,
   "start_row": 3,
   "word_key": "drink"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l1-s12",
   "start_col": 0,
   "start_row": 0,
   "word_key": "thanks"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l1-s12",
   "start_col": 2,
   "start_row": 0,
   "word_key": "please"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l1-s12",
   "start_col": 4,
   "start_row": 0,
   "word_key": "bye"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l1-s12",
   "start_col": 4,
   "start_row": 0,
   "word_key": "boy"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l1-s12",
   "start_col": 0,
   "start_row": 1,
   "word_key": "hello"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l1-s12",
   "start_col": 2,
   "start_row": 4,
   "word_key": "smile"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l2-s01",
   "start_col": 0,
   "start_row": 0,
   "word_key": "shower"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l2-s01",
   "start_col": 3,
   "start_row": 0,
   "word_key": "work"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l2-s01",
   "start_col": 0,
   "start_row": 2,
   "word_key": "alarm"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l2-s01",
   "start_col": 1,
   "start_row": 2,
   "word_key": "lunch"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l2-s01",
   "start_col": 1,
   "start_row": 5,
   "word_key": "comb"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l2-s02",
   "start_col": 0,
   "start_row": 0,
   "word_key": "glass"
  },
  {
   "direction": "across",
   "number": 2,
   "stage_key": "l2-s02",
   "start_col": 4,
   "start_row": 1,
   "word_key": "cup"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l2-s02",
   "start_col": 6,
   "start_row": 1,
   "word_key": "plate"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l2-s02",
   "start_col": 2,
   "start_row": 2,
   "word_key": "fork"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l2-s02",
   "start_col": 0,
   "start_row": 3,
   "word_key": "spoon"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l2-s02",
   "start_col": 2,
   "start_row": 5,
   "word_key": "knife"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l2-s03",
   "start_col": 2,
   "start_row": 0,
   "word_key": "library"
  },
  {
   "direction": "across",
   "number": 2,
   "stage_key": "l2-s03",
   "start_col": 1,
   "start_row": 1,
   "word_key": "city"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l2-s03",
   "start_col": 5,
   "start_row": 2,
   "word_key": "store"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l2-s03",
   "start_col": 0,
   "start_row": 3,
   "word_key": "street"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l2-s03",
   "start_col": 0,
   "start_row": 5,
   "word_key": "park"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l2-s04",
   "start_col": 0,
   "start_row": 0,
   "word_key": "bus"
  },
  {
   "direction": "across",
   "number": 2,
   "stage_key": "l2-s04",
   "start_col": 2,
   "start_row": 0,
   "word_key": "car"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l2-s04",
   "start_col": 4,
   "start_row": 0,
   "word_key": "road"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l2-s04",
   "start_col": 0,
   "start_row": 2,
   "word_key": "subway"
  },
  {
   "direction": "down",
   "number": 5,
   "stage_key": "l2-s04",
   "start_col": 2,
   "start_row": 2,
   "word_key": "boat"
  },
  {
   "direction": "down",
   "number": 6,
   "stage_key": "l2-s04",
   "start_col": 6,
   "start_row": 3,
   "word_key": "bike"
  },
  {
   "direction": "across",
   "number": 7,
   "stage_key": "l2-s04",
   "start_col": 2,
   "start_row": 5,
   "word_key": "truck"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l2-s05",
   "start_col": 2,
   "start_row": 0,
   "word_key": "month"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l2-s05",
   "start_col": 6,
   "start_row": 0,
   "word_key": "week"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l2-s05",
   "start_col": 4,
   "start_row": 1,
   "word_key": "minute"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l2-s05",
   "start_col": 0,
   "start_row": 2,
   "word_key": "sunrise"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l2-s05",
   "start_col": 2,
   "start_row": 4,
   "word_key": "hour"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l2-s05",
   "start_col": 3,
   "start_row": 6,
   "word_key": "year"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l2-s06",
   "start_col": 4,
   "start_row": 0,
   "word_key": "win"
  },
  {
   "direction": "across",
   "number": 2,
   "stage_key": "l2-s06",
   "start_col": 0,
   "start_row": 1,
   "word_key": "tennis"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l2-s06",
   "start_col": 0,
   "start_row": 1,
   "word_key": "team"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l2-s06",
   "start_col": 3,
   "start_row": 3,
   "word_key": "ball"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l2-s06",
   "start_col": 0,
   "start_row": 4,
   "word_key": "medal"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l2-s06",
   "start_col": 1,
   "start_row": 6,
   "word_key": "golf"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l2-s07",
   "start_col": 1,
   "start_row": 0,
   "word_key": "pilot"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l2-s07",
   "start_col": 3,
   "start_row": 0,
   "word_key": "dentist"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l2-s07",
   "start_col": 5,
   "start_row": 1,
   "word_key": "farmer"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l2-s07",
   "start_col": 0,
   "start_row": 3,
   "word_key": "doctor"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l2-s07",
   "start_col": 0,
   "start_row": 6,
   "word_key": "waiter"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l2-s08",
   "start_col": 2,
   "start_row": 0,
   "word_key": "price"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l2-s08",
   "start_col": 5,
   "start_row": 0,
   "word_key": "cart"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l2-s08",
   "start_col": 3,
   "start_row": 2,
   "word_key": "card"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l2-s08",
   "start_col": 3,
   "start_row": 2,
   "word_key": "cheap"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l2-s08",
   "start_col": 1,
   "start_row": 3,
   "word_key": "coin"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l2-s08",
   "start_col": 0,
   "start_row": 4,
   "word_key": "money"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l2-s08",
   "start_col": 3,
   "start_row": 6,
   "word_key": "pay"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l2-s09",
   "start_col": 1,
   "start_row": 0,
   "word_key": "happy"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l2-s09",
   "start_col": 2,
   "start_row": 0,
   "word_key": "angry"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l2-s09",
   "start_col": 6,
   "start_row": 1,
   "word_key": "sad"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l2-s09",
   "start_col": 4,
   "start_row": 2,
   "word_key": "tired"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l2-s09",
   "start_col": 0,
   "start_row": 3,
   "word_key": "worried"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l2-s09",
   "start_col": 0,
   "start_row": 6,
   "word_key": "bored"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l2-s10",
   "start_col": 1,
   "start_row": 0,
   "word_key": "small"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l2-s10",
   "start_col": 5,
   "start_row": 0,
   "word_key": "cold"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l2-s10",
   "start_col": 4,
   "start_row": 1,
   "word_key": "hot"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l2-s10",
   "start_col": 3,
   "start_row": 2,
   "word_key": "down"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l2-s10",
   "start_col": 3,
   "start_row": 3,
   "word_key": "old"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l2-s10",
   "start_col": 0,
   "start_row": 4,
   "word_key": "slow"
  },
  {
   "direction": "across",
   "number": 7,
   "stage_key": "l2-s10",
   "start_col": 3,
   "start_row": 5,
   "word_key": "new"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l2-s11",
   "start_col": 0,
   "start_row": 0,
   "word_key": "drum"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l2-s11",
   "start_col": 4,
   "start_row": 0,
   "word_key": "dance"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l2-s11",
   "start_col": 6,
   "start_row": 0,
   "word_key": "toy"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l2-s11",
   "start_col": 2,
   "start_row": 1,
   "word_key": "piano"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l2-s11",
   "start_col": 0,
   "start_row": 3,
   "word_key": "music"
  },
  {
   "direction": "down",
   "number": 6,
   "stage_key": "l2-s11",
   "start_col": 2,
   "start_row": 3,
   "word_key": "sing"
  },
  {
   "direction": "across",
   "number": 7,
   "stage_key": "l2-s11",
   "start_col": 0,
   "start_row": 5,
   "word_key": "band"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l2-s12",
   "start_col": 0,
   "start_row": 0,
   "word_key": "camera"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l2-s12",
   "start_col": 2,
   "start_row": 0,
   "word_key": "mirror"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l2-s12",
   "start_col": 6,
   "start_row": 1,
   "word_key": "box"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l2-s12",
   "start_col": 2,
   "start_row": 2,
   "word_key": "radio"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l2-s12",
   "start_col": 0,
   "start_row": 4,
   "word_key": "phone"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l3-s01",
   "start_col": 0,
   "start_row": 0,
   "word_key": "travel"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l3-s01",
   "start_col": 0,
   "start_row": 0,
   "word_key": "tent"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l3-s01",
   "start_col": 6,
   "start_row": 1,
   "word_key": "hotel"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l3-s01",
   "start_col": 3,
   "start_row": 2,
   "word_key": "trip"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l3-s01",
   "start_col": 0,
   "start_row": 3,
   "word_key": "tourist"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l3-s01",
   "start_col": 1,
   "start_row": 5,
   "word_key": "map"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l3-s02",
   "start_col": 3,
   "start_row": 0,
   "word_key": "sick"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l3-s02",
   "start_col": 5,
   "start_row": 0,
   "word_key": "cough"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l3-s02",
   "start_col": 3,
   "start_row": 2,
   "word_key": "flu"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l3-s02",
   "start_col": 2,
   "start_row": 3,
   "word_key": "pain"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l3-s02",
   "start_col": 0,
   "start_row": 4,
   "word_key": "healthy"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l3-s02",
   "start_col": 0,
   "start_row": 6,
   "word_key": "bandage"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l3-s03",
   "start_col": 1,
   "start_row": 0,
   "word_key": "folder"
  },
  {
   "direction": "across",
   "number": 2,
   "stage_key": "l3-s03",
   "start_col": 4,
   "start_row": 0,
   "word_key": "job"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l3-s03",
   "start_col": 5,
   "start_row": 0,
   "word_key": "office"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l3-s03",
   "start_col": 0,
   "start_row": 1,
   "word_key": "boss"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l3-s03",
   "start_col": 0,
   "start_row": 5,
   "word_key": "printer"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l3-s04",
   "start_col": 1,
   "start_row": 0,
   "word_key": "screen"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l3-s04",
   "start_col": 3,
   "start_row": 0,
   "word_key": "robot"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l3-s04",
   "start_col": 5,
   "start_row": 2,
   "word_key": "type"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l3-s04",
   "start_col": 0,
   "start_row": 4,
   "word_key": "laptop"
  },
  {
   "direction": "down",
   "number": 5,
   "stage_key": "l3-s04",
   "start_col": 1,
   "start_row": 4,
   "word_key": "app"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l3-s04",
   "start_col": 1,
   "start_row": 6,
   "word_key": "plug"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l3-s05",
   "start_col": 4,
   "start_row": 0,
   "word_key": "dessert"
  },
  {
   "direction": "across",
   "number": 2,
   "stage_key": "l3-s05",
   "start_col": 3,
   "start_row": 1,
   "word_key": "menu"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l3-s05",
   "start_col": 2,
   "start_row": 2,
   "word_key": "bill"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l3-s05",
   "start_col": 0,
   "start_row": 3,
   "word_key": "fries"
  },
  {
   "direction": "down",
   "number": 5,
   "stage_key": "l3-s05",
   "start_col": 6,
   "start_row": 3,
   "word_key": "soup"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l3-s05",
   "start_col": 4,
   "start_row": 6,
   "word_key": "tip"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l3-s06",
   "start_col": 0,
   "start_row": 0,
   "word_key": "left"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l3-s06",
   "start_col": 2,
   "start_row": 0,
   "word_key": "far"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l3-s06",
   "start_col": 4,
   "start_row": 1,
   "word_key": "near"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l3-s06",
   "start_col": 0,
   "start_row": 2,
   "word_key": "corner"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l3-s06",
   "start_col": 0,
   "start_row": 2,
   "word_key": "cross"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l3-s06",
   "start_col": 2,
   "start_row": 4,
   "word_key": "turn"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l3-s06",
   "start_col": 0,
   "start_row": 6,
   "word_key": "stop"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l3-s07",
   "start_col": 3,
   "start_row": 0,
   "word_key": "fishing"
  },
  {
   "direction": "across",
   "number": 2,
   "stage_key": "l3-s07",
   "start_col": 1,
   "start_row": 1,
   "word_key": "knit"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l3-s07",
   "start_col": 6,
   "start_row": 1,
   "word_key": "chess"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l3-s07",
   "start_col": 1,
   "start_row": 3,
   "word_key": "draw"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l3-s07",
   "start_col": 3,
   "start_row": 3,
   "word_key": "hike"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l3-s07",
   "start_col": 0,
   "start_row": 5,
   "word_key": "paint"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l3-s08",
   "start_col": 4,
   "start_row": 0,
   "word_key": "honest"
  },
  {
   "direction": "across",
   "number": 2,
   "stage_key": "l3-s08",
   "start_col": 3,
   "start_row": 1,
   "word_key": "cool"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l3-s08",
   "start_col": 6,
   "start_row": 1,
   "word_key": "lazy"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l3-s08",
   "start_col": 0,
   "start_row": 3,
   "word_key": "brave"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l3-s08",
   "start_col": 4,
   "start_row": 4,
   "word_key": "shy"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l3-s08",
   "start_col": 0,
   "start_row": 5,
   "word_key": "smart"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l3-s09",
   "start_col": 0,
   "start_row": 0,
   "word_key": "party"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l3-s09",
   "start_col": 3,
   "start_row": 0,
   "word_key": "toast"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l3-s09",
   "start_col": 6,
   "start_row": 2,
   "word_key": "guest"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l3-s09",
   "start_col": 0,
   "start_row": 4,
   "word_key": "costume"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l3-s09",
   "start_col": 3,
   "start_row": 6,
   "word_key": "gift"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l3-s10",
   "start_col": 2,
   "start_row": 0,
   "word_key": "broom"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l3-s10",
   "start_col": 2,
   "start_row": 0,
   "word_key": "basket"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l3-s10",
   "start_col": 0,
   "start_row": 1,
   "word_key": "sweep"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l3-s10",
   "start_col": 0,
   "start_row": 2,
   "word_key": "wash"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l3-s10",
   "start_col": 5,
   "start_row": 3,
   "word_key": "dust"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l3-s10",
   "start_col": 2,
   "start_row": 5,
   "word_key": "trash"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l3-s11",
   "start_col": 0,
   "start_row": 0,
   "word_key": "river"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l3-s11",
   "start_col": 1,
   "start_row": 0,
   "word_key": "island"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l3-s11",
   "start_col": 6,
   "start_row": 0,
   "word_key": "forest"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l3-s11",
   "start_col": 4,
   "start_row": 2,
   "word_key": "cave"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l3-s11",
   "start_col": 3,
   "start_row": 3,
   "word_key": "lake"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l3-s11",
   "start_col": 1,
   "start_row": 5,
   "word_key": "desert"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l3-s12",
   "start_col": 1,
   "start_row": 0,
   "word_key": "jump"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l3-s12",
   "start_col": 4,
   "start_row": 0,
   "word_key": "push"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l3-s12",
   "start_col": 6,
   "start_row": 0,
   "word_key": "climb"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l3-s12",
   "start_col": 0,
   "start_row": 1,
   "word_key": "kick"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l3-s12",
   "start_col": 4,
   "start_row": 2,
   "word_key": "ski"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l3-s12",
   "start_col": 0,
   "start_row": 3,
   "word_key": "catch"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l4-s01",
   "start_col": 1,
   "start_row": 0,
   "word_key": "flight"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l4-s01",
   "start_col": 2,
   "start_row": 0,
   "word_key": "luggage"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l4-s01",
   "start_col": 4,
   "start_row": 0,
   "word_key": "gate"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l4-s01",
   "start_col": 6,
   "start_row": 0,
   "word_key": "ticket"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l4-s01",
   "start_col": 0,
   "start_row": 4,
   "word_key": "seat"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l4-s01",
   "start_col": 1,
   "start_row": 6,
   "word_key": "delay"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l4-s02",
   "start_col": 0,
   "start_row": 0,
   "word_key": "dollar"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l4-s02",
   "start_col": 2,
   "start_row": 0,
   "word_key": "loan"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l4-s02",
   "start_col": 5,
   "start_row": 0,
   "word_key": "receipt"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l4-s02",
   "start_col": 0,
   "start_row": 3,
   "word_key": "bank"
  },
  {
   "direction": "down",
   "number": 5,
   "stage_key": "l4-s02",
   "start_col": 1,
   "start_row": 3,
   "word_key": "atm"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l4-s02",
   "start_col": 2,
   "start_row": 6,
   "word_key": "debt"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l4-s03",
   "start_col": 0,
   "start_row": 0,
   "word_key": "learn"
  },
  {
   "direction": "across",
   "number": 2,
   "stage_key": "l4-s03",
   "start_col": 0,
   "start_row": 1,
   "word_key": "exam"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l4-s03",
   "start_col": 2,
   "start_row": 1,
   "word_key": "answer"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l4-s03",
   "start_col": 5,
   "start_row": 2,
   "word_key": "idea"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l4-s03",
   "start_col": 2,
   "start_row": 3,
   "word_key": "study"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l4-s03",
   "start_col": 2,
   "start_row": 5,
   "word_key": "essay"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l4-s04",
   "start_col": 0,
   "start_row": 0,
   "word_key": "muscle"
  },
  {
   "direction": "across",
   "number": 2,
   "stage_key": "l4-s04",
   "start_col": 2,
   "start_row": 0,
   "word_key": "hair"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l4-s04",
   "start_col": 2,
   "start_row": 0,
   "word_key": "heart"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l4-s04",
   "start_col": 0,
   "start_row": 2,
   "word_key": "shave"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l4-s04",
   "start_col": 5,
   "start_row": 3,
   "word_key": "knee"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l4-s04",
   "start_col": 0,
   "start_row": 4,
   "word_key": "lotion"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l4-s04",
   "start_col": 2,
   "start_row": 6,
   "word_key": "bone"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l4-s05",
   "start_col": 1,
   "start_row": 0,
   "word_key": "reply"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l4-s05",
   "start_col": 4,
   "start_row": 0,
   "word_key": "message"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l4-s05",
   "start_col": 0,
   "start_row": 1,
   "word_key": "letter"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l4-s05",
   "start_col": 6,
   "start_row": 2,
   "word_key": "talk"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l4-s05",
   "start_col": 3,
   "start_row": 4,
   "word_key": "call"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l4-s05",
   "start_col": 0,
   "start_row": 6,
   "word_key": "voice"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l4-s06",
   "start_col": 5,
   "start_row": 0,
   "word_key": "series"
  },
  {
   "direction": "across",
   "number": 2,
   "stage_key": "l4-s06",
   "start_col": 0,
   "start_row": 1,
   "word_key": "channel"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l4-s06",
   "start_col": 0,
   "start_row": 1,
   "word_key": "cinema"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l4-s06",
   "start_col": 2,
   "start_row": 3,
   "word_key": "movie"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l4-s06",
   "start_col": 0,
   "start_row": 6,
   "word_key": "actor"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l4-s07",
   "start_col": 1,
   "start_row": 0,
   "word_key": "butter"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l4-s07",
   "start_col": 6,
   "start_row": 0,
   "word_key": "salt"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l4-s07",
   "start_col": 0,
   "start_row": 1,
   "word_key": "cut"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l4-s07",
   "start_col": 4,
   "start_row": 1,
   "word_key": "honey"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l4-s07",
   "start_col": 3,
   "start_row": 2,
   "word_key": "boil"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l4-s07",
   "start_col": 0,
   "start_row": 4,
   "word_key": "pepper"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l4-s08",
   "start_col": 3,
   "start_row": 0,
   "word_key": "giraffe"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l4-s08",
   "start_col": 5,
   "start_row": 0,
   "word_key": "snake"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l4-s08",
   "start_col": 2,
   "start_row": 1,
   "word_key": "lion"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l4-s08",
   "start_col": 1,
   "start_row": 3,
   "word_key": "fox"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l4-s08",
   "start_col": 0,
   "start_row": 4,
   "word_key": "wolf"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l4-s08",
   "start_col": 2,
   "start_row": 6,
   "word_key": "bear"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l4-s09",
   "start_col": 0,
   "start_row": 0,
   "word_key": "storm"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l4-s09",
   "start_col": 0,
   "start_row": 0,
   "word_key": "season"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l4-s09",
   "start_col": 5,
   "start_row": 1,
   "word_key": "fog"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l4-s09",
   "start_col": 0,
   "start_row": 3,
   "word_key": "spring"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l4-s09",
   "start_col": 3,
   "start_row": 3,
   "word_key": "ice"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l4-s09",
   "start_col": 2,
   "start_row": 5,
   "word_key": "leaf"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l4-s10",
   "start_col": 4,
   "start_row": 0,
   "word_key": "forgive"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l4-s10",
   "start_col": 1,
   "start_row": 2,
   "word_key": "argue"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l4-s10",
   "start_col": 6,
   "start_row": 2,
   "word_key": "trust"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l4-s10",
   "start_col": 1,
   "start_row": 3,
   "word_key": "ring"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l4-s10",
   "start_col": 0,
   "start_row": 5,
   "word_key": "hug"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l4-s10",
   "start_col": 3,
   "start_row": 6,
   "word_key": "meet"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l4-s11",
   "start_col": 0,
   "start_row": 0,
   "word_key": "hurt"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l4-s11",
   "start_col": 3,
   "start_row": 0,
   "word_key": "thief"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l4-s11",
   "start_col": 3,
   "start_row": 1,
   "word_key": "help"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l4-s11",
   "start_col": 6,
   "start_row": 1,
   "word_key": "police"
  },
  {
   "direction": "down",
   "number": 5,
   "stage_key": "l4-s11",
   "start_col": 1,
   "start_row": 2,
   "word_key": "siren"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l4-s11",
   "start_col": 0,
   "start_row": 3,
   "word_key": "fire"
  },
  {
   "direction": "across",
   "number": 7,
   "stage_key": "l4-s11",
   "start_col": 3,
   "start_row": 6,
   "word_key": "safe"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l4-s12",
   "start_col": 0,
   "start_row": 0,
   "word_key": "gym"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l4-s12",
   "start_col": 1,
   "start_row": 0,
   "word_key": "yoga"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l4-s12",
   "start_col": 6,
   "start_row": 0,
   "word_key": "stretch"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l4-s12",
   "start_col": 1,
   "start_row": 2,
   "word_key": "goal"
  },
  {
   "direction": "down",
   "number": 5,
   "stage_key": "l4-s12",
   "start_col": 4,
   "start_row": 2,
   "word_key": "lift"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l4-s12",
   "start_col": 4,
   "start_row": 4,
   "word_key": "fit"
  },
  {
   "direction": "across",
   "number": 7,
   "stage_key": "l4-s12",
   "start_col": 0,
   "start_row": 5,
   "word_key": "sweat"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l5-s01",
   "start_col": 0,
   "start_row": 0,
   "word_key": "skill"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l5-s01",
   "start_col": 3,
   "start_row": 0,
   "word_key": "leader"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l5-s01",
   "start_col": 1,
   "start_row": 2,
   "word_key": "quit"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l5-s01",
   "start_col": 5,
   "start_row": 2,
   "word_key": "earn"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l5-s01",
   "start_col": 3,
   "start_row": 3,
   "word_key": "deal"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l5-s01",
   "start_col": 0,
   "start_row": 4,
   "word_key": "hire"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l5-s02",
   "start_col": 0,
   "start_row": 0,
   "word_key": "protect"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l5-s02",
   "start_col": 5,
   "start_row": 0,
   "word_key": "planet"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l5-s02",
   "start_col": 0,
   "start_row": 1,
   "word_key": "recycle"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l5-s02",
   "start_col": 2,
   "start_row": 3,
   "word_key": "plant"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l5-s02",
   "start_col": 0,
   "start_row": 5,
   "word_key": "climate"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l5-s03",
   "start_col": 0,
   "start_row": 0,
   "word_key": "upset"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l5-s03",
   "start_col": 4,
   "start_row": 0,
   "word_key": "think"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l5-s03",
   "start_col": 6,
   "start_row": 0,
   "word_key": "lonely"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l5-s03",
   "start_col": 0,
   "start_row": 2,
   "word_key": "opinion"
  },
  {
   "direction": "down",
   "number": 5,
   "stage_key": "l5-s03",
   "start_col": 1,
   "start_row": 2,
   "word_key": "proud"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l5-s04",
   "start_col": 2,
   "start_row": 0,
   "word_key": "news"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l5-s04",
   "start_col": 4,
   "start_row": 0,
   "word_key": "world"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l5-s04",
   "start_col": 0,
   "start_row": 2,
   "word_key": "report"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l5-s04",
   "start_col": 0,
   "start_row": 2,
   "word_key": "rumor"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l5-s04",
   "start_col": 2,
   "start_row": 2,
   "word_key": "press"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l5-s05",
   "start_col": 1,
   "start_row": 0,
   "word_key": "massage"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l5-s05",
   "start_col": 4,
   "start_row": 0,
   "word_key": "habit"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l5-s05",
   "start_col": 0,
   "start_row": 1,
   "word_key": "sauna"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l5-s05",
   "start_col": 6,
   "start_row": 1,
   "word_key": "bath"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l5-s05",
   "start_col": 3,
   "start_row": 3,
   "word_key": "diet"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l5-s05",
   "start_col": 0,
   "start_row": 4,
   "word_key": "nap"
  },
  {
   "direction": "across",
   "number": 7,
   "stage_key": "l5-s05",
   "start_col": 0,
   "start_row": 6,
   "word_key": "health"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l5-s06",
   "start_col": 4,
   "start_row": 0,
   "word_key": "custom"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l5-s06",
   "start_col": 6,
   "start_row": 0,
   "word_key": "legend"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l5-s06",
   "start_col": 0,
   "start_row": 1,
   "word_key": "culture"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l5-s06",
   "start_col": 0,
   "start_row": 1,
   "word_key": "castle"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l5-s06",
   "start_col": 2,
   "start_row": 4,
   "word_key": "crown"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l5-s07",
   "start_col": 1,
   "start_row": 0,
   "word_key": "search"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l5-s07",
   "start_col": 1,
   "start_row": 0,
   "word_key": "share"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l5-s07",
   "start_col": 6,
   "start_row": 2,
   "word_key": "user"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l5-s07",
   "start_col": 4,
   "start_row": 3,
   "word_key": "link"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l5-s07",
   "start_col": 0,
   "start_row": 4,
   "word_key": "website"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l5-s07",
   "start_col": 2,
   "start_row": 6,
   "word_key": "like"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l5-s08",
   "start_col": 1,
   "start_row": 0,
   "word_key": "sale"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l5-s08",
   "start_col": 3,
   "start_row": 0,
   "word_key": "refund"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l5-s08",
   "start_col": 6,
   "start_row": 0,
   "word_key": "wallet"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l5-s08",
   "start_col": 0,
   "start_row": 1,
   "word_key": "label"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l5-s08",
   "start_col": 0,
   "start_row": 5,
   "word_key": "product"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l5-s09",
   "start_col": 1,
   "start_row": 0,
   "word_key": "group"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l5-s09",
   "start_col": 2,
   "start_row": 0,
   "word_key": "rights"
  },
  {
   "direction": "down",
   "number": 3,
   "stage_key": "l5-s09",
   "start_col": 5,
   "start_row": 0,
   "word_key": "peace"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l5-s09",
   "start_col": 4,
   "start_row": 2,
   "word_key": "law"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l5-s09",
   "start_col": 0,
   "start_row": 4,
   "word_key": "citizen"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l5-s10",
   "start_col": 2,
   "start_row": 0,
   "word_key": "prove"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l5-s10",
   "start_col": 6,
   "start_row": 0,
   "word_key": "data"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l5-s10",
   "start_col": 1,
   "start_row": 2,
   "word_key": "rocket"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l5-s10",
   "start_col": 0,
   "start_row": 3,
   "word_key": "atom"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l5-s10",
   "start_col": 0,
   "start_row": 4,
   "word_key": "theory"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l5-s10",
   "start_col": 0,
   "start_row": 6,
   "word_key": "magnet"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l5-s11",
   "start_col": 0,
   "start_row": 0,
   "word_key": "art"
  },
  {
   "direction": "down",
   "number": 1,
   "stage_key": "l5-s11",
   "start_col": 0,
   "start_row": 0,
   "word_key": "artist"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l5-s11",
   "start_col": 4,
   "start_row": 1,
   "word_key": "novel"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l5-s11",
   "start_col": 3,
   "start_row": 2,
   "word_key": "poem"
  },
  {
   "direction": "across",
   "number": 4,
   "stage_key": "l5-s11",
   "start_col": 0,
   "start_row": 4,
   "word_key": "style"
  },
  {
   "direction": "across",
   "number": 1,
   "stage_key": "l5-s12",
   "start_col": 0,
   "start_row": 0,
   "word_key": "wish"
  },
  {
   "direction": "down",
   "number": 2,
   "stage_key": "l5-s12",
   "start_col": 1,
   "start_row": 0,
   "word_key": "improve"
  },
  {
   "direction": "across",
   "number": 3,
   "stage_key": "l5-s12",
   "start_col": 1,
   "start_row": 2,
   "word_key": "plan"
  },
  {
   "direction": "down",
   "number": 4,
   "stage_key": "l5-s12",
   "start_col": 5,
   "start_row": 3,
   "word_key": "hope"
  },
  {
   "direction": "across",
   "number": 5,
   "stage_key": "l5-s12",
   "start_col": 0,
   "start_row": 4,
   "word_key": "soon"
  },
  {
   "direction": "across",
   "number": 6,
   "stage_key": "l5-s12",
   "start_col": 0,
   "start_row": 6,
   "word_key": "decide"
  }
 ],
 "levels": [
  {
   "level": {
    "cefr": "A1",
    "code": "L1",
    "description": "Palavras do dia a dia para começar do zero.",
    "position": 1,
    "title": "Primeiros passos"
   },
   "schema_version": "1.1.0",
   "stages": [
    {
     "key": "l1-s01",
     "position": 1,
     "sentences": [
      {
       "en": "The cake is very sweet.",
       "key": "l1-s01-x1",
       "position": 1,
       "pt": "O bolo é muito doce.",
       "target_word_key": "cake"
      },
      {
       "en": "I want a glass of milk.",
       "key": "l1-s01-x2",
       "position": 2,
       "pt": "Eu quero um copo de leite.",
       "target_word_key": "milk"
      },
      {
       "en": "She cooks the rice.",
       "key": "l1-s01-x3",
       "position": 3,
       "pt": "Ela cozinha o arroz.",
       "target_word_key": "rice"
      },
      {
       "en": "My tea is too hot.",
       "key": "l1-s01-x4",
       "position": 4,
       "pt": "Meu chá está quente demais.",
       "target_word_key": "tea"
      },
      {
       "en": "This egg is not fresh.",
       "key": "l1-s01-x5",
       "position": 5,
       "pt": "Este ovo não está fresco.",
       "target_word_key": "egg"
      }
     ],
     "title": "Comida e bebida",
     "words": [
      {
       "crossword_clue": "Baked food you use to make a sandwich",
       "distractors_en": [
        "cake",
        "cookie",
        "pasta"
       ],
       "distractors_pt": [
        "bolo",
        "biscoito",
        "macarrão"
       ],
       "emoji": "1f35e",
       "en": "bread",
       "example_en": "I eat bread with butter.",
       "example_pt": "Eu como pão com manteiga.",
       "key": "bread",
       "part_of_speech": "noun",
       "pt": "pão"
      },
      {
       "crossword_clue": "A clear drink with no color or taste",
       "distractors_en": [
        "juice",
        "milk",
        "soda"
       ],
       "distractors_pt": [
        "suco",
        "leite",
        "refrigerante"
       ],
       "emoji": "1f4a7",
       "en": "water",
       "example_en": "I drink a glass of water.",
       "example_pt": "Eu bebo um copo de água.",
       "key": "water",
       "part_of_speech": "noun",
       "pt": "água"
      },
      {
       "crossword_clue": "A white drink that comes from cows",
       "distractors_en": [
        "cream",
        "honey",
        "juice"
       ],
       "distractors_pt": [
        "creme",
        "mel",
        "suco"
       ],
       "emoji": "1f95b",
       "en": "milk",
       "example_en": "Cats like warm milk.",
       "example_pt": "Gatos gostam de leite morno.",
       "key": "milk",
       "part_of_speech": "noun",
       "pt": "leite"
      },
      {
       "crossword_clue": "A hen lays this",
       "distractors_en": [
        "meat",
        "bean",
        "nut"
       ],
       "distractors_pt": [
        "carne",
        "feijão",
        "noz"
       ],
       "emoji": "1f95a",
       "en": "egg",
       "example_en": "She eats an egg for lunch.",
       "example_pt": "Ela come um ovo no almoço.",
       "key": "egg",
       "part_of_speech": "noun",
       "pt": "ovo"
      },
      {
       "crossword_clue": "Yellow food made from milk",
       "distractors_en": [
        "ham",
        "butter",
        "cream"
       ],
       "distractors_pt": [
        "presunto",
        "manteiga",
        "creme"
       ],
       "emoji": "1f9c0",
       "en": "cheese",
       "example_en": "I like cheese on my bread.",
       "example_pt": "Eu gosto de queijo no meu pão.",
       "key": "cheese",
       "part_of_speech": "noun",
       "pt": "queijo"
      },
      {
       "crossword_clue": "Small white grains cooked in water",
       "distractors_en": [
        "bean",
        "corn",
        "pasta"
       ],
       "distractors_pt": [
        "feijão",
        "milho",
        "macarrão"
       ],
       "emoji": "1f35a",
       "en": "rice",
       "example_en": "We eat rice and beans.",
       "example_pt": "Nós comemos arroz e feijão.",
       "key": "rice",
       "part_of_speech": "noun",
       "pt": "arroz"
      },
      {
       "crossword_clue": "Food from animals like cows and pigs",
       "distractors_en": [
        "fish",
        "soup",
        "cake"
       ],
       "distractors_pt": [
        "peixe",
        "sopa",
        "bolo"
       ],
       "emoji": "1f356",
       "en": "meat",
       "example_en": "The meat is on the grill.",
       "example_pt": "A carne está na grelha.",
       "key": "meat",
       "part_of_speech": "noun",
       "pt": "carne"
      },
      {
       "crossword_clue": "A dark hot drink for the morning",
       "distractors_en": [
        "juice",
        "wine",
        "cocoa"
       ],
       "distractors_pt": [
        "suco",
        "vinho",
        "cacau"
       ],
       "emoji": "2615",
       "en": "coffee",
       "example_en": "My dad drinks coffee at work.",
       "example_pt": "Meu pai bebe café no trabalho.",
       "key": "coffee",
       "part_of_speech": "noun",
       "pt": "café"
      },
      {
       "crossword_clue": "A hot drink made with leaves",
       "distractors_en": [
        "juice",
        "soda",
        "wine"
       ],
       "distractors_pt": [
        "suco",
        "refrigerante",
        "vinho"
       ],
       "emoji": "1f375",
       "en": "tea",
       "example_en": "Do you want some tea?",
       "example_pt": "Você quer um pouco de chá?",
       "key": "tea",
       "part_of_speech": "noun",
       "pt": "chá"
      },
      {
       "crossword_clue": "Sweet food for a birthday party",
       "distractors_en": [
        "pie",
        "bread",
        "candy"
       ],
       "distractors_pt": [
        "torta",
        "pão",
        "doce"
       ],
       "emoji": "1f370",
       "en": "cake",
       "example_en": "My mom makes a chocolate cake.",
       "example_pt": "Minha mãe faz um bolo de chocolate.",
       "key": "cake",
       "part_of_speech": "noun",
       "pt": "bolo"
      }
     ]
    },
    {
     "key": "l1-s02",
     "position": 2,
     "sentences": [
      {
       "en": "The apple is very red.",
       "key": "l1-s02-x1",
       "position": 1,
       "pt": "A maçã é muito vermelha.",
       "target_word_key": "apple"
      },
      {
       "en": "My mom cuts the onion.",
       "key": "l1-s02-x2",
       "position": 2,
       "pt": "Minha mãe corta a cebola.",
       "target_word_key": "onion"
      },
      {
       "en": "This orange is sweet.",
       "key": "l1-s02-x3",
       "position": 3,
       "pt": "Esta laranja é doce.",
       "target_word_key": "orange"
      },
      {
       "en": "Where is the potato?",
       "key": "l1-s02-x4",
       "position": 4,
       "pt": "Onde está a batata?",
       "target_word_key": "potato"
      },
      {
       "en": "I need one more tomato.",
       "key": "l1-s02-x5",
       "position": 5,
       "pt": "Eu preciso de mais um tomate.",
       "target_word_key": "tomato"
      }
     ],
     "title": "Frutas e legumes",
     "words": [
      {
       "crossword_clue": "A round red or green fruit",
       "distractors_en": [
        "plum",
        "cherry",
        "mango"
       ],
       "distractors_pt": [
        "ameixa",
        "cereja",
        "manga"
       ],
       "emoji": "1f34e",
       "en": "apple",
       "example_en": "I eat an apple after lunch.",
       "example_pt": "Eu como uma maçã depois do almoço.",
       "key": "apple",
       "part_of_speech": "noun",
       "pt": "maçã"
      },
      {
       "crossword_clue": "A soft fruit with fuzzy skin and a big seed",
       "distractors_en": [
        "plum",
        "mango",
        "cherry"
       ],
       "distractors_pt": [
        "ameixa",
        "manga",
        "cereja"
       ],
       "emoji": "1f351",
       "en": "peach",
       "example_en": "This peach is soft and sweet.",
       "example_pt": "Este pêssego é macio e doce.",
       "key": "peach",
       "part_of_speech": "noun",
       "pt": "pêssego"
      },
      {
       "crossword_clue": "A small round fruit used to make wine",
       "distractors_en": [
        "plum",
        "cherry",
        "lime"
       ],
       "distractors_pt": [
        "ameixa",
        "cereja",
        "lima"
       ],
       "emoji": "1f347",
       "en": "grape",
       "example_en": "This grape has no seeds.",
       "example_pt": "Esta uva não tem sementes.",
       "key": "grape",
       "part_of_speech": "noun",
       "pt": "uva"
      },
      {
       "crossword_clue": "A sour yellow fruit",
       "distractors_en": [
        "melon",
        "mango",
        "kiwi"
       ],
       "distractors_pt": [
        "melão",
        "manga",
        "kiwi"
       ],
       "emoji": "1f34b",
       "en": "lemon",
       "example_en": "I put lemon in my tea.",
       "example_pt": "Eu coloco limão no meu chá.",
       "key": "lemon",
       "part_of_speech": "noun",
       "pt": "limão"
      },
      {
       "crossword_clue": "A round fruit with the same name as a color",
       "distractors_en": [
        "mango",
        "melon",
        "papaya"
       ],
       "distractors_pt": [
        "manga",
        "melão",
        "mamão"
       ],
       "emoji": "1f34a",
       "en": "orange",
       "example_en": "She drinks orange juice.",
       "example_pt": "Ela bebe suco de laranja.",
       "key": "orange",
       "part_of_speech": "noun",
       "pt": "laranja"
      },
      {
       "crossword_clue": "A green fruit that is wide at the bottom",
       "distractors_en": [
        "plum",
        "fig",
        "kiwi"
       ],
       "distractors_pt": [
        "ameixa",
        "figo",
        "kiwi"
       ],
       "emoji": "1f350",
       "en": "pear",
       "example_en": "The pear is green and soft.",
       "example_pt": "A pera é verde e macia.",
       "key": "pear",
       "part_of_speech": "noun",
       "pt": "pera"
      },
      {
       "crossword_clue": "A long orange vegetable that rabbits like",
       "distractors_en": [
        "beet",
        "radish",
        "pepper"
       ],
       "distractors_pt": [
        "beterraba",
        "rabanete",
        "pimentão"
       ],
       "emoji": "1f955",
       "en": "carrot",
       "example_en": "I cut a carrot for the soup.",
       "example_pt": "Eu corto uma cenoura para a sopa.",
       "key": "carrot",
       "part_of_speech": "noun",
       "pt": "cenoura"
      },
      {
       "crossword_clue": "A vegetable used to make fries",
       "distractors_en": [
        "cabbage",
        "pumpkin",
        "radish"
       ],
       "distractors_pt": [
        "repolho",
        "abóbora",
        "rabanete"
       ],
       "emoji": "1f954",
       "en": "potato",
       "example_en": "I want a baked potato.",
       "example_pt": "Eu quero uma batata assada.",
       "key": "potato",
       "part_of_speech": "noun",
       "pt": "batata"
      },
      {
       "crossword_clue": "Red and round, it is used in ketchup",
       "distractors_en": [
        "pepper",
        "cucumber",
        "pumpkin"
       ],
       "distractors_pt": [
        "pimentão",
        "pepino",
        "abóbora"
       ],
       "emoji": "1f345",
       "en": "tomato",
       "example_en": "There is a tomato in the salad.",
       "example_pt": "Tem um tomate na salada.",
       "key": "tomato",
       "part_of_speech": "noun",
       "pt": "tomate"
      },
      {
       "crossword_clue": "It can make you cry when you cut it",
       "distractors_en": [
        "garlic",
        "leek",
        "cabbage"
       ],
       "distractors_pt": [
        "alho",
        "alho-poró",
        "repolho"
       ],
       "emoji": "1f9c5",
       "en": "onion",
       "example_en": "This onion makes me cry.",
       "example_pt": "Esta cebola me faz chorar.",
       "key": "onion",
       "part_of_speech": "noun",
       "pt": "cebola"
      }
     ]
    },
    {
     "key": "l1-s03",
     "position": 3,
     "sentences": [
      {
       "en": "The dog is in the garden.",
       "key": "l1-s03-x1",
       "position": 1,
       "pt": "O cachorro está no jardim.",
       "target_word_key": "dog"
      },
      {
       "en": "I have a black cat.",
       "key": "l1-s03-x2",
       "position": 2,
       "pt": "Eu tenho um gato preto.",
       "target_word_key": "cat"
      },
      {
       "en": "The horse is very big.",
       "key": "l1-s03-x3",
       "position": 3,
       "pt": "O cavalo é muito grande.",
       "target_word_key": "horse"
      },
      {
       "en": "Look at that duck!",
       "key": "l1-s03-x4",
       "position": 4,
       "pt": "Olhe aquele pato!",
       "target_word_key": "duck"
      },
      {
       "en": "The pig eats a lot.",
       "key": "l1-s03-x5",
       "position": 5,
       "pt": "O porco come muito.",
       "target_word_key": "pig"
      }
     ],
     "title": "Animais",
     "words": [
      {
       "crossword_clue": "A pet that barks",
       "distractors_en": [
        "wolf",
        "fox",
        "bear"
       ],
       "distractors_pt": [
        "lobo",
        "raposa",
        "urso"
       ],
       "emoji": "1f415",
       "en": "dog",
       "example_en": "My dog likes to play.",
       "example_pt": "Meu cachorro gosta de brincar.",
       "key": "dog",
       "part_of_speech": "noun",
       "pt": "cachorro"
      },
      {
       "crossword_clue": "A pet that says meow",
       "distractors_en": [
        "lion",
        "tiger",
        "owl"
       ],
       "distractors_pt": [
        "leão",
        "tigre",
        "coruja"
       ],
       "emoji": "1f408",
       "en": "cat",
       "example_en": "The cat sleeps on the sofa.",
       "example_pt": "O gato dorme no sofá.",
       "key": "cat",
       "part_of_speech": "noun",
       "pt": "gato"
      },
      {
       "crossword_clue": "It has wings and feathers",
       "distractors_en": [
        "bat",
        "bee",
        "fly"
       ],
       "distractors_pt": [
        "morcego",
        "abelha",
        "mosca"
       ],
       "emoji": "1f426",
       "en": "bird",
       "example_en": "A small bird sings at my window.",
       "example_pt": "Um pássaro pequeno canta na minha janela.",
       "key": "bird",
       "part_of_speech": "noun",
       "pt": "pássaro"
      },
      {
       "crossword_clue": "It swims and lives in water",
       "distractors_en": [
        "frog",
        "crab",
        "snake"
       ],
       "distractors_pt": [
        "sapo",
        "caranguejo",
        "cobra"
       ],
       "emoji": "1f41f",
       "en": "fish",
       "example_en": "The fish lives in the river.",
       "example_pt": "O peixe vive no rio.",
       "key": "fish",
       "part_of_speech": "noun",
       "pt": "peixe"
      },
      {
       "crossword_clue": "A big animal that people ride",
       "distractors_en": [
        "camel",
        "goat",
        "zebra"
       ],
       "distractors_pt": [
        "camelo",
        "cabra",
        "zebra"
       ],
       "emoji": "1f40e",
       "en": "horse",
       "example_en": "He rides a horse on the farm.",
       "example_pt": "Ele anda a cavalo na fazenda.",
       "key": "horse",
       "part_of_speech": "noun",
       "pt": "cavalo"
      },
      {
       "crossword_clue": "A farm animal that says moo",
       "distractors_en": [
        "goat",
        "sheep",
        "llama"
       ],
       "distractors_pt": [
        "cabra",
        "ovelha",
        "lhama"
       ],
       "emoji": "1f404",
       "en": "cow",
       "example_en": "The cow gives us milk.",
       "example_pt": "A vaca nos dá leite.",
       "key": "cow",
       "part_of_speech": "noun",
       "pt": "vaca"
      },
      {
       "crossword_clue": "A pink farm animal that says oink",
       "distractors_en": [
        "goat",
        "lamb",
        "hen"
       ],
       "distractors_pt": [
        "cabra",
        "cordeiro",
        "galinha"
       ],
       "emoji": "1f416",
       "en": "pig",
       "example_en": "The pig likes mud.",
       "example_pt": "O porco gosta de lama.",
       "key": "pig",
       "part_of_speech": "noun",
       "pt": "porco"
      },
      {
       "crossword_clue": "A bird that says quack",
       "distractors_en": [
        "goose",
        "swan",
        "hen"
       ],
       "distractors_pt": [
        "ganso",
        "cisne",
        "galinha"
       ],
       "emoji": "1f986",
       "en": "duck",
       "example_en": "A duck swims in the lake.",
       "example_pt": "Um pato nada no lago.",
       "key": "duck",
       "part_of_speech": "noun",
       "pt": "pato"
      },
      {
       "crossword_clue": "A small gray animal that likes cheese",
       "distractors_en": [
        "frog",
        "snail",
        "bee"
       ],
       "distractors_pt": [
        "sapo",
        "caracol",
        "abelha"
       ],
       "emoji": "1f401",
       "en": "mouse",
       "example_en": "The cat runs after a mouse.",
       "example_pt": "O gato corre atrás de um rato.",
       "key": "mouse",
       "part_of_speech": "noun",
       "pt": "rato"
      },
      {
       "crossword_clue": "An animal with long ears that hops",
       "distractors_en": [
        "turtle",
        "hamster",
        "squirrel"
       ],
       "distractors_pt": [
        "tartaruga",
        "hamster",
        "esquilo"
       ],
       "emoji": "1f407",
       "en": "rabbit",
       "example_en": "The rabbit has long ears.",
       "example_pt": "O coelho tem orelhas longas.",
       "key": "rabbit",
       "part_of_speech": "noun",
       "pt": "coelho"
      }
     ]
    },
    {
     "key": "l1-s04",
     "position": 4,
     "sentences": [
      {
       "en": "This is my mother.",
       "key": "l1-s04-x1",
       "position": 1,
       "pt": "Esta é minha mãe.",
       "target_word_key": "mother"
      },
      {
       "en": "My father cooks dinner.",
       "key": "l1-s04-x2",
       "position": 2,
       "pt": "Meu pai faz o jantar.",
       "target_word_key": "father"
      },
      {
       "en": "I love my little brother.",
       "key": "l1-s04-x3",
       "position": 3,
       "pt": "Eu amo meu irmão mais novo.",
       "target_word_key": "brother"
      },
      {
       "en": "Her son goes to school.",
       "key": "l1-s04-x4",
       "position": 4,
       "pt": "O filho dela vai à escola.",
       "target_word_key": "son"
      },
      {
       "en": "The baby has blue eyes.",
       "key": "l1-s04-x5",
       "position": 5,
       "pt": "O bebê tem olhos azuis.",
       "target_word_key": "baby"
      }
     ],
     "title": "Família",
     "words": [
      {
       "crossword_clue": "Your female parent",
       "distractors_en": [
        "aunt",
        "wife",
        "niece"
       ],
       "distractors_pt": [
        "tia",
        "esposa",
        "sobrinha"
       ],
       "emoji": null,
       "en": "mother",
       "example_en": "My mother is a teacher.",
       "example_pt": "Minha mãe é professora.",
       "key": "mother",
       "part_of_speech": "noun",
       "pt": "mãe"
      },
      {
       "crossword_clue": "Your male parent",
       "distractors_en": [
        "uncle",
        "husband",
        "nephew"
       ],
       "distractors_pt": [
        "tio",
        "marido",
        "sobrinho"
       ],
       "emoji": null,
       "en": "father",
       "example_en": "His father works in a bank.",
       "example_pt": "O pai dele trabalha em um banco.",
       "key": "father",
       "part_of_speech": "noun",
       "pt": "pai"
      },
      {
       "crossword_clue": "A girl with the same parents as you",
       "distractors_en": [
        "cousin",
        "aunt",
        "niece"
       ],
       "distractors_pt": [
        "prima",
        "tia",
        "sobrinha"
       ],
       "emoji": null,
       "en": "sister",
       "example_en": "My sister is ten years old.",
       "example_pt": "Minha irmã tem dez anos.",
       "key": "sister",
       "part_of_speech": "noun",
       "pt": "irmã"
      },
      {
       "crossword_clue": "A boy with the same parents as you",
       "distractors_en": [
        "cousin",
        "uncle",
        "nephew"
       ],
       "distractors_pt": [
        "primo",
        "tio",
        "sobrinho"
       ],
       "emoji": null,
       "en": "brother",
       "example_en": "I play soccer with my brother.",
       "example_pt": "Eu jogo futebol com meu irmão.",
       "key": "brother",
       "part_of_speech": "noun",
       "pt": "irmão"
      },
      {
       "crossword_clue": "A boy is this to his mom and dad",
       "distractors_en": [
        "nephew",
        "cousin",
        "uncle"
       ],
       "distractors_pt": [
        "sobrinho",
        "primo",
        "tio"
       ],
       "emoji": null,
       "en": "son",
       "example_en": "Their son is very tall.",
       "example_pt": "O filho deles é muito alto.",
       "key": "son",
       "part_of_speech": "noun",
       "pt": "filho"
      },
      {
       "crossword_clue": "A girl is this to her mom and dad",
       "distractors_en": [
        "niece",
        "cousin",
        "aunt"
       ],
       "distractors_pt": [
        "sobrinha",
        "prima",
        "tia"
       ],
       "emoji": null,
       "en": "daughter",
       "example_en": "Our daughter loves to read.",
       "example_pt": "Nossa filha adora ler.",
       "key": "daughter",
       "part_of_speech": "noun",
       "pt": "filha"
      },
      {
       "crossword_clue": "A very young child",
       "distractors_en": [
        "teen",
        "adult",
        "twin"
       ],
       "distractors_pt": [
        "adolescente",
        "adulto",
        "gêmeo"
       ],
       "emoji": "1f476",
       "en": "baby",
       "example_en": "The baby cries at night.",
       "example_pt": "O bebê chora à noite.",
       "key": "baby",
       "part_of_speech": "noun",
       "pt": "bebê"
      },
      {
       "crossword_clue": "The mother of your mom or dad",
       "distractors_en": [
        "aunt",
        "niece",
        "cousin"
       ],
       "distractors_pt": [
        "tia",
        "sobrinha",
        "prima"
       ],
       "emoji": "1f475",
       "en": "grandma",
       "example_en": "My grandma makes great cakes.",
       "example_pt": "Minha avó faz bolos ótimos.",
       "key": "grandma",
       "part_of_speech": "noun",
       "pt": "avó"
      },
      {
       "crossword_clue": "A young boy or girl",
       "distractors_en": [
        "adult",
        "teen",
        "twin"
       ],
       "distractors_pt": [
        "adulto",
        "adolescente",
        "gêmeo"
       ],
       "emoji": "1f9d2",
       "en": "child",
       "example_en": "Every child likes to play.",
       "example_pt": "Toda criança gosta de brincar.",
       "key": "child",
       "part_of_speech": "noun",
       "pt": "criança"
      },
      {
       "crossword_clue": "Your parents, brothers and sisters",
       "distractors_en": [
        "class",
        "team",
        "crowd"
       ],
       "distractors_pt": [
        "turma",
        "equipe",
        "multidão"
       ],
       "emoji": "1f46a",
       "en": "family",
       "example_en": "My family is very big.",
       "example_pt": "Minha família é muito grande.",
       "key": "family",
       "part_of_speech": "noun",
       "pt": "família"
      }
     ]
    },
    {
     "key": "l1-s05",
     "position": 5,
     "sentences": [
      {
       "en": "The car is red.",
       "key": "l1-s05-x1",
       "position": 1,
       "pt": "O carro é vermelho.",
       "target_word_key": "red"
      },
      {
       "en": "I like the blue dress.",
       "key": "l1-s05-x2",
       "position": 2,
       "pt": "Eu gosto do vestido azul.",
       "target_word_key": "blue"
      },
      {
       "en": "Her eyes are green.",
       "key": "l1-s05-x3",
       "position": 3,
       "pt": "Os olhos dela são verdes.",
       "target_word_key": "green"
      },
      {
       "en": "The house has a yellow door.",
       "key": "l1-s05-x4",
       "position": 4,
       "pt": "A casa tem uma porta amarela.",
       "target_word_key": "yellow"
      },
      {
       "en": "My new shoes are black.",
       "key": "l1-s05-x5",
       "position": 5,
       "pt": "Meus sapatos novos são pretos.",
       "target_word_key": "black"
      }
     ],
     "title": "Cores",
     "words": [
      {
       "crossword_clue": "The color of blood",
       "distractors_en": [
        "pink",
        "gold",
        "silver"
       ],
       "distractors_pt": [
        "rosa",
        "dourado",
        "prateado"
       ],
       "emoji": "1f534",
       "en": "red",
       "example_en": "She has a red bag.",
       "example_pt": "Ela tem uma bolsa vermelha.",
       "key": "red",
       "part_of_speech": "adjective",
       "pt": "vermelho"
      },
      {
       "crossword_clue": "The color of the sky on a clear day",
       "distractors_en": [
        "green",
        "gray",
        "purple"
       ],
       "distractors_pt": [
        "verde",
        "cinza",
        "roxo"
       ],
       "emoji": "1f535",
       "en": "blue",
       "example_en": "The sky is blue today.",
       "example_pt": "O céu está azul hoje.",
       "key": "blue",
       "part_of_speech": "adjective",
       "pt": "azul"
      },
      {
       "crossword_clue": "The color of grass and leaves",
       "distractors_en": [
        "yellow",
        "blue",
        "brown"
       ],
       "distractors_pt": [
        "amarelo",
        "azul",
        "marrom"
       ],
       "emoji": "1f7e2",
       "en": "green",
       "example_en": "Grass is green.",
       "example_pt": "A grama é verde.",
       "key": "green",
       "part_of_speech": "adjective",
       "pt": "verde"
      },
      {
       "crossword_clue": "The color of a banana",
       "distractors_en": [
        "red",
        "green",
        "white"
       ],
       "distractors_pt": [
        "vermelho",
        "verde",
        "branco"
       ],
       "emoji": "1f7e1",
       "en": "yellow",
       "example_en": "I have a yellow shirt.",
       "example_pt": "Eu tenho uma camisa amarela.",
       "key": "yellow",
       "part_of_speech": "adjective",
       "pt": "amarelo"
      },
      {
       "crossword_clue": "The color of the night sky",
       "distractors_en": [
        "white",
        "gray",
        "brown"
       ],
       "distractors_pt": [
        "branco",
        "cinza",
        "marrom"
       ],
       "emoji": "26ab",
       "en": "black",
       "example_en": "My cat is black.",
       "example_pt": "Meu gato é preto.",
       "key": "black",
       "part_of_speech": "adjective",
       "pt": "preto"
      },
      {
       "crossword_clue": "The color of milk and snow",
       "distractors_en": [
        "black",
        "gray",
        "pink"
       ],
       "distractors_pt": [
        "preto",
        "cinza",
        "rosa"
       ],
       "emoji": "26aa",
       "en": "white",
       "example_en": "Snow is white and cold.",
       "example_pt": "A neve é branca e fria.",
       "key": "white",
       "part_of_speech": "adjective",
       "pt": "branco"
      },
      {
       "crossword_clue": "A light red color, like a flamingo",
       "distractors_en": [
        "red",
        "purple",
        "brown"
       ],
       "distractors_pt": [
        "vermelho",
        "roxo",
        "marrom"
       ],
       "emoji": null,
       "en": "pink",
       "example_en": "She paints her room pink.",
       "example_pt": "Ela pinta o quarto de rosa.",
       "key": "pink",
       "part_of_speech": "adjective",
       "pt": "rosa"
      },
      {
       "crossword_clue": "The color of chocolate",
       "distractors_en": [
        "black",
        "gray",
        "green"
       ],
       "distractors_pt": [
        "preto",
        "cinza",
        "verde"
       ],
       "emoji": "1f7e4",
       "en": "brown",
       "example_en": "The table is brown.",
       "example_pt": "A mesa é marrom.",
       "key": "brown",
       "part_of_speech": "adjective",
       "pt": "marrom"
      },
      {
       "crossword_clue": "The color of an elephant",
       "distractors_en": [
        "white",
        "black",
        "blue"
       ],
       "distractors_pt": [
        "branco",
        "preto",
        "azul"
       ],
       "emoji": null,
       "en": "gray",
       "example_en": "The sky is gray before rain.",
       "example_pt": "O céu fica cinza antes da chuva.",
       "key": "gray",
       "part_of_speech": "adjective",
       "pt": "cinza"
      },
      {
       "crossword_clue": "A mix of red and blue",
       "distractors_en": [
        "pink",
        "blue",
        "red"
       ],
       "distractors_pt": [
        "rosa",
        "azul",
        "vermelho"
       ],
       "emoji": "1f7e3",
       "en": "purple",
       "example_en": "Grapes can be purple.",
       "example_pt": "As uvas podem ser roxas.",
       "key": "purple",
       "part_of_speech": "adjective",
       "pt": "roxo"
      }
     ]
    },
    {
     "key": "l1-s06",
     "position": 6,
     "sentences": [
      {
       "en": "Give me your hand.",
       "key": "l1-s06-x1",
       "position": 1,
       "pt": "Me dê sua mão.",
       "target_word_key": "hand"
      },
      {
       "en": "My nose is cold.",
       "key": "l1-s06-x2",
       "position": 2,
       "pt": "Meu nariz está frio.",
       "target_word_key": "nose"
      },
      {
       "en": "Close your left eye.",
       "key": "l1-s06-x3",
       "position": 3,
       "pt": "Feche o olho esquerdo.",
       "target_word_key": "eye"
      },
      {
       "en": "The dog has a big head.",
       "key": "l1-s06-x4",
       "position": 4,
       "pt": "O cachorro tem uma cabeça grande.",
       "target_word_key": "head"
      },
      {
       "en": "Her mouth is very small.",
       "key": "l1-s06-x5",
       "position": 5,
       "pt": "A boca dela é muito pequena.",
       "target_word_key": "mouth"
      }
     ],
     "title": "Corpo",
     "words": [
      {
       "crossword_clue": "The top part of your body",
       "distractors_en": [
        "neck",
        "chest",
        "back"
       ],
       "distractors_pt": [
        "pescoço",
        "peito",
        "costas"
       ],
       "emoji": null,
       "en": "head",
       "example_en": "My head hurts.",
       "example_pt": "Minha cabeça dói.",
       "key": "head",
       "part_of_speech": "noun",
       "pt": "cabeça"
      },
      {
       "crossword_clue": "You see with it",
       "distractors_en": [
        "lip",
        "cheek",
        "chin"
       ],
       "distractors_pt": [
        "lábio",
        "bochecha",
        "queixo"
       ],
       "emoji": "1f441",
       "en": "eye",
       "example_en": "I have something in my eye.",
       "example_pt": "Tenho algo no meu olho.",
       "key": "eye",
       "part_of_speech": "noun",
       "pt": "olho"
      },
      {
       "crossword_clue": "You hear with it",
       "distractors_en": [
        "lip",
        "chin",
        "cheek"
       ],
       "distractors_pt": [
        "lábio",
        "queixo",
        "bochecha"
       ],
       "emoji": "1f442",
       "en": "ear",
       "example_en": "He has a pen behind his ear.",
       "example_pt": "Ele tem uma caneta atrás da orelha.",
       "key": "ear",
       "part_of_speech": "noun",
       "pt": "orelha"
      },
      {
       "crossword_clue": "You smell with it",
       "distractors_en": [
        "chin",
        "cheek",
        "lip"
       ],
       "distractors_pt": [
        "queixo",
        "bochecha",
        "lábio"
       ],
       "emoji": "1f443",
       "en": "nose",
       "example_en": "The clown has a red nose.",
       "example_pt": "O palhaço tem um nariz vermelho.",
       "key": "nose",
       "part_of_speech": "noun",
       "pt": "nariz"
      },
      {
       "crossword_clue": "You eat and talk with it",
       "distractors_en": [
        "throat",
        "chin",
        "cheek"
       ],
       "distractors_pt": [
        "garganta",
        "queixo",
        "bochecha"
       ],
       "emoji": "1f444",
       "en": "mouth",
       "example_en": "Open your mouth, please.",
       "example_pt": "Abra a boca, por favor.",
       "key": "mouth",
       "part_of_speech": "noun",
       "pt": "boca"
      },
      {
       "crossword_clue": "It has five fingers",
       "distractors_en": [
        "wrist",
        "elbow",
        "thumb"
       ],
       "distractors_pt": [
        "pulso",
        "cotovelo",
        "polegar"
       ],
       "emoji": "270b",
       "en": "hand",
       "example_en": "Raise your hand to ask.",
       "example_pt": "Levante a mão para perguntar.",
       "key": "hand",
       "part_of_speech": "noun",
       "pt": "mão"
      },
      {
       "crossword_clue": "You stand and walk on it",
       "distractors_en": [
        "toe",
        "heel",
        "ankle"
       ],
       "distractors_pt": [
        "dedo do pé",
        "calcanhar",
        "tornozelo"
       ],
       "emoji": "1f9b6",
       "en": "foot",
       "example_en": "My left foot is cold.",
       "example_pt": "Meu pé esquerdo está frio.",
       "key": "foot",
       "part_of_speech": "noun",
       "pt": "pé"
      },
      {
       "crossword_clue": "It goes from your shoulder to your hand",
       "distractors_en": [
        "elbow",
        "wrist",
        "chest"
       ],
       "distractors_pt": [
        "cotovelo",
        "pulso",
        "peito"
       ],
       "emoji": null,
       "en": "arm",
       "example_en": "Her arm is very strong.",
       "example_pt": "O braço dela é muito forte.",
       "key": "arm",
       "part_of_speech": "noun",
       "pt": "braço"
      },
      {
       "crossword_clue": "The body part between the hip and the foot",
       "distractors_en": [
        "hip",
        "ankle",
        "thigh"
       ],
       "distractors_pt": [
        "quadril",
        "tornozelo",
        "coxa"
       ],
       "emoji": "1f9b5",
       "en": "leg",
       "example_en": "My leg hurts after the game.",
       "example_pt": "Minha perna dói depois do jogo.",
       "key": "leg",
       "part_of_speech": "noun",
       "pt": "perna"
      },
      {
       "crossword_clue": "Small and white, you bite with it",
       "distractors_en": [
        "tongue",
        "lip",
        "gum"
       ],
       "distractors_pt": [
        "língua",
        "lábio",
        "gengiva"
       ],
       "emoji": "1f9b7",
       "en": "tooth",
       "example_en": "The baby has one tooth.",
       "example_pt": "O bebê tem um dente.",
       "key": "tooth",
       "part_of_speech": "noun",
       "pt": "dente"
      }
     ]
    },
    {
     "key": "l1-s07",
     "position": 7,
     "sentences": [
      {
       "en": "The door is open.",
       "key": "l1-s07-x1",
       "position": 1,
       "pt": "A porta está aberta.",
       "target_word_key": "door"
      },
      {
       "en": "My house has two floors.",
       "key": "l1-s07-x2",
       "position": 2,
       "pt": "Minha casa tem dois andares.",
       "target_word_key": "house"
      },
      {
       "en": "The window is very big.",
       "key": "l1-s07-x3",
       "position": 3,
       "pt": "A janela é muito grande.",
       "target_word_key": "window"
      },
      {
       "en": "Where is my key?",
       "key": "l1-s07-x4",
       "position": 4,
       "pt": "Onde está minha chave?",
       "target_word_key": "key"
      },
      {
       "en": "The cat sleeps on my bed.",
       "key": "l1-s07-x5",
       "position": 5,
       "pt": "O gato dorme na minha cama.",
       "target_word_key": "bed"
      }
     ],
     "title": "Casa",
     "words": [
      {
       "crossword_clue": "A building where a family lives",
       "distractors_en": [
        "barn",
        "tent",
        "hut"
       ],
       "distractors_pt": [
        "celeiro",
        "barraca",
        "cabana"
       ],
       "emoji": "1f3e0",
       "en": "house",
       "example_en": "Their house is near the park.",
       "example_pt": "A casa deles fica perto do parque.",
       "key": "house",
       "part_of_speech": "noun",
       "pt": "casa"
      },
      {
       "crossword_clue": "You open it to go into a room",
       "distractors_en": [
        "gate",
        "wall",
        "roof"
       ],
       "distractors_pt": [
        "portão",
        "parede",
        "telhado"
       ],
       "emoji": "1f6aa",
       "en": "door",
       "example_en": "Please close the door.",
       "example_pt": "Por favor, feche a porta.",
       "key": "door",
       "part_of_speech": "noun",
       "pt": "porta"
      },
      {
       "crossword_clue": "Glass in a wall that lets light in",
       "distractors_en": [
        "wall",
        "roof",
        "floor"
       ],
       "distractors_pt": [
        "parede",
        "telhado",
        "chão"
       ],
       "emoji": "1fa9f",
       "en": "window",
       "example_en": "The cat looks out the window.",
       "example_pt": "O gato olha pela janela.",
       "key": "window",
       "part_of_speech": "noun",
       "pt": "janela"
      },
      {
       "crossword_clue": "You sleep on it at night",
       "distractors_en": [
        "bench",
        "rug",
        "desk"
       ],
       "distractors_pt": [
        "banco",
        "tapete",
        "escrivaninha"
       ],
       "emoji": "1f6cf",
       "en": "bed",
       "example_en": "My bed is soft.",
       "example_pt": "Minha cama é macia.",
       "key": "bed",
       "part_of_speech": "noun",
       "pt": "cama"
      },
      {
       "crossword_clue": "A seat with a back for one person",
       "distractors_en": [
        "stool",
        "bench",
        "desk"
       ],
       "distractors_pt": [
        "banquinho",
        "banco",
        "escrivaninha"
       ],
       "emoji": "1fa91",
       "en": "chair",
       "example_en": "Sit on this chair.",
       "example_pt": "Sente nesta cadeira.",
       "key": "chair",
       "part_of_speech": "noun",
       "pt": "cadeira"
      },
      {
       "crossword_clue": "Furniture with four legs where you eat",
       "distractors_en": [
        "shelf",
        "stool",
        "bench"
       ],
       "distractors_pt": [
        "prateleira",
        "banquinho",
        "banco"
       ],
       "emoji": null,
       "en": "table",
       "example_en": "Dinner is on the table.",
       "example_pt": "O jantar está na mesa.",
       "key": "table",
       "part_of_speech": "noun",
       "pt": "mesa"
      },
      {
       "crossword_clue": "A long soft seat for two or more people",
       "distractors_en": [
        "bench",
        "stool",
        "shelf"
       ],
       "distractors_pt": [
        "banco",
        "banquinho",
        "prateleira"
       ],
       "emoji": "1f6cb",
       "en": "sofa",
       "example_en": "We watch TV on the sofa.",
       "example_pt": "Nós assistimos TV no sofá.",
       "key": "sofa",
       "part_of_speech": "noun",
       "pt": "sofá"
      },
      {
       "crossword_clue": "You use it to open a lock",
       "distractors_en": [
        "lock",
        "coin",
        "ring"
       ],
       "distractors_pt": [
        "cadeado",
        "moeda",
        "anel"
       ],
       "emoji": "1f511",
       "en": "key",
       "example_en": "I can't find my key.",
       "example_pt": "Não consigo achar minha chave.",
       "key": "key",
       "part_of_speech": "noun",
       "pt": "chave"
      },
      {
       "crossword_clue": "You flush it in the bathroom",
       "distractors_en": [
        "sink",
        "bathtub",
        "mirror"
       ],
       "distractors_pt": [
        "pia",
        "banheira",
        "espelho"
       ],
       "emoji": "1f6bd",
       "en": "toilet",
       "example_en": "The toilet is next to the shower.",
       "example_pt": "A privada fica ao lado do chuveiro.",
       "key": "toilet",
       "part_of_speech": "noun",
       "pt": "privada"
      },
      {
       "crossword_clue": "The room where you sleep",
       "distractors_en": [
        "kitchen",
        "garage",
        "hall"
       ],
       "distractors_pt": [
        "cozinha",
        "garagem",
        "corredor"
       ],
       "emoji": null,
       "en": "bedroom",
       "example_en": "My bedroom is small.",
       "example_pt": "Meu quarto é pequeno.",
       "key": "bedroom",
       "part_of_speech": "noun",
       "pt": "quarto"
      }
     ]
    },
    {
     "key": "l1-s08",
     "position": 8,
     "sentences": [
      {
       "en": "I like your new hat.",
       "key": "l1-s08-x1",
       "position": 1,
       "pt": "Eu gosto do seu chapéu novo.",
       "target_word_key": "hat"
      },
      {
       "en": "This dress is too big.",
       "key": "l1-s08-x2",
       "position": 2,
       "pt": "Este vestido é grande demais.",
       "target_word_key": "dress"
      },
      {
       "en": "Where is my other shoe?",
       "key": "l1-s08-x3",
       "position": 3,
       "pt": "Onde está meu outro sapato?",
       "target_word_key": "shoe"
      },
      {
       "en": "His shirt is very clean.",
       "key": "l1-s08-x4",
       "position": 4,
       "pt": "A camisa dele está muito limpa.",
       "target_word_key": "shirt"
      },
      {
       "en": "Your coat is on the chair.",
       "key": "l1-s08-x5",
       "position": 5,
       "pt": "Seu casaco está na cadeira.",
       "target_word_key": "coat"
      }
     ],
     "title": "Roupas",
     "words": [
      {
       "crossword_clue": "You wear it on the top part of your body",
       "distractors_en": [
        "jacket",
        "vest",
        "sweater"
       ],
       "distractors_pt": [
        "jaqueta",
        "colete",
        "suéter"
       ],
       "emoji": "1f455",
       "en": "shirt",
       "example_en": "He wears a white shirt.",
       "example_pt": "Ele usa uma camisa branca.",
       "key": "shirt",
       "part_of_speech": "noun",
       "pt": "camisa"
      },
      {
       "crossword_clue": "You wear them on your legs",
       "distractors_en": [
        "shorts",
        "boots",
        "tights"
       ],
       "distractors_pt": [
        "bermuda",
        "botas",
        "meia-calça"
       ],
       "emoji": "1f456",
       "en": "pants",
       "example_en": "These pants are too long.",
       "example_pt": "Esta calça é comprida demais.",
       "key": "pants",
       "part_of_speech": "noun",
       "pt": "calça"
      },
      {
       "crossword_clue": "Top and skirt in one piece of clothing",
       "distractors_en": [
        "blouse",
        "jacket",
        "robe"
       ],
       "distractors_pt": [
        "blusa",
        "jaqueta",
        "roupão"
       ],
       "emoji": "1f457",
       "en": "dress",
       "example_en": "She has a beautiful dress.",
       "example_pt": "Ela tem um vestido lindo.",
       "key": "dress",
       "part_of_speech": "noun",
       "pt": "vestido"
      },
      {
       "crossword_clue": "You wear it on your foot",
       "distractors_en": [
        "boot",
        "slipper",
        "sandal"
       ],
       "distractors_pt": [
        "bota",
        "chinelo",
        "sandália"
       ],
       "emoji": "1f45e",
       "en": "shoe",
       "example_en": "My shoe is wet.",
       "example_pt": "Meu sapato está molhado.",
       "key": "shoe",
       "part_of_speech": "noun",
       "pt": "sapato"
      },
      {
       "crossword_clue": "You wear it on your head",
       "distractors_en": [
        "helmet",
        "hood",
        "crown"
       ],
       "distractors_pt": [
        "capacete",
        "capuz",
        "coroa"
       ],
       "emoji": "1f452",
       "en": "hat",
       "example_en": "Wear a hat in the sun.",
       "example_pt": "Use um chapéu no sol.",
       "key": "hat",
       "part_of_speech": "noun",
       "pt": "chapéu"
      },
      {
       "crossword_clue": "You wear it under your shoe",
       "distractors_en": [
        "boot",
        "slipper",
        "belt"
       ],
       "distractors_pt": [
        "bota",
        "chinelo",
        "cinto"
       ],
       "emoji": "1f9e6",
       "en": "sock",
       "example_en": "I can't find my other sock.",
       "example_pt": "Não acho minha outra meia.",
       "key": "sock",
       "part_of_speech": "noun",
       "pt": "meia"
      },
      {
       "crossword_clue": "Warm clothes you wear over others in winter",
       "distractors_en": [
        "vest",
        "belt",
        "robe"
       ],
       "distractors_pt": [
        "colete",
        "cinto",
        "roupão"
       ],
       "emoji": "1f9e5",
       "en": "coat",
       "example_en": "Take your coat, it is cold.",
       "example_pt": "Leve seu casaco, está frio.",
       "key": "coat",
       "part_of_speech": "noun",
       "pt": "casaco"
      },
      {
       "crossword_clue": "You wear it around your neck in winter",
       "distractors_en": [
        "belt",
        "tie",
        "hood"
       ],
       "distractors_pt": [
        "cinto",
        "gravata",
        "capuz"
       ],
       "emoji": "1f9e3",
       "en": "scarf",
       "example_en": "Her scarf is long and red.",
       "example_pt": "O cachecol dela é longo e vermelho.",
       "key": "scarf",
       "part_of_speech": "noun",
       "pt": "cachecol"
      },
      {
       "crossword_clue": "You wear it on your hand",
       "distractors_en": [
        "ring",
        "sock",
        "sleeve"
       ],
       "distractors_pt": [
        "anel",
        "meia",
        "manga"
       ],
       "emoji": "1f9e4",
       "en": "glove",
       "example_en": "Put a glove on each hand.",
       "example_pt": "Coloque uma luva em cada mão.",
       "key": "glove",
       "part_of_speech": "noun",
       "pt": "luva"
      },
      {
       "crossword_clue": "Clothes from the waist down, with no legs",
       "distractors_en": [
        "blouse",
        "shorts",
        "apron"
       ],
       "distractors_pt": [
        "blusa",
        "bermuda",
        "avental"
       ],
       "emoji": null,
       "en": "skirt",
       "example_en": "She wears a short skirt.",
       "example_pt": "Ela usa uma saia curta.",
       "key": "skirt",
       "part_of_speech": "noun",
       "pt": "saia"
      }
     ]
    },
    {
     "key": "l1-s09",
     "position": 9,
     "sentences": [
      {
       "en": "Open your book.",
       "key": "l1-s09-x1",
       "position": 1,
       "pt": "Abra seu livro.",
       "target_word_key": "book"
      },
      {
       "en": "The teacher has a red pen.",
       "key": "l1-s09-x2",
       "position": 2,
       "pt": "O professor tem uma caneta vermelha.",
       "target_word_key": "pen"
      },
      {
       "en": "My school is near my house.",
       "key": "l1-s09-x3",
       "position": 3,
       "pt": "Minha escola fica perto da minha casa.",
       "target_word_key": "school"
      },
      {
       "en": "This pencil is not mine.",
       "key": "l1-s09-x4",
       "position": 4,
       "pt": "Este lápis não é meu.",
       "target_word_key": "pencil"
      },
      {
       "en": "The class is very good.",
       "key": "l1-s09-x5",
       "position": 5,
       "pt": "A aula é muito boa.",
       "target_word_key": "class"
      }
     ],
     "title": "Escola",
     "words": [
      {
       "crossword_clue": "It has many pages for you to read",
       "distractors_en": [
        "magazine",
        "notebook",
        "map"
       ],
       "distractors_pt": [
        "revista",
        "caderno",
        "mapa"
       ],
       "emoji": "1f4d6",
       "en": "book",
       "example_en": "I read a book every week.",
       "example_pt": "Eu leio um livro toda semana.",
       "key": "book",
       "part_of_speech": "noun",
       "pt": "livro"
      },
      {
       "crossword_clue": "You write with it in ink",
       "distractors_en": [
        "marker",
        "chalk",
        "brush"
       ],
       "distractors_pt": [
        "marcador",
        "giz",
        "pincel"
       ],
       "emoji": "1f58a",
       "en": "pen",
       "example_en": "Can I use your pen?",
       "example_pt": "Posso usar sua caneta?",
       "key": "pen",
       "part_of_speech": "noun",
       "pt": "caneta"
      },
      {
       "crossword_clue": "You write with it and can erase it",
       "distractors_en": [
        "crayon",
        "chalk",
        "marker"
       ],
       "distractors_pt": [
        "giz de cera",
        "giz",
        "marcador"
       ],
       "emoji": "270f",
       "en": "pencil",
       "example_en": "Write your name with a pencil.",
       "example_pt": "Escreva seu nome a lápis.",
       "key": "pencil",
       "part_of_speech": "noun",
       "pt": "lápis"
      },
      {
       "crossword_clue": "Children go there to learn",
       "distractors_en": [
        "office",
        "store",
        "museum"
       ],
       "distractors_pt": [
        "escritório",
        "loja",
        "museu"
       ],
       "emoji": "1f3eb",
       "en": "school",
       "example_en": "Our school has a big library.",
       "example_pt": "Nossa escola tem uma biblioteca grande.",
       "key": "school",
       "part_of_speech": "noun",
       "pt": "escola"
      },
      {
       "crossword_clue": "The person who gives the class",
       "distractors_en": [
        "nurse",
        "pilot",
        "cook"
       ],
       "distractors_pt": [
        "enfermeiro",
        "piloto",
        "cozinheiro"
       ],
       "emoji": "1f9d1-200d-1f3eb",
       "en": "teacher",
       "example_en": "Our teacher is very kind.",
       "example_pt": "Nossa professora é muito gentil.",
       "key": "teacher",
       "part_of_speech": "noun",
       "pt": "professor"
      },
      {
       "crossword_clue": "A person who learns at school",
       "distractors_en": [
        "doctor",
        "driver",
        "farmer"
       ],
       "distractors_pt": [
        "médico",
        "motorista",
        "fazendeiro"
       ],
       "emoji": "1f9d1-200d-1f393",
       "en": "student",
       "example_en": "Each student has a desk.",
       "example_pt": "Cada aluno tem uma carteira.",
       "key": "student",
       "part_of_speech": "noun",
       "pt": "aluno"
      },
      {
       "crossword_clue": "School work that you do at home",
       "distractors_en": [
        "recess",
        "exam",
        "uniform"
       ],
       "distractors_pt": [
        "recreio",
        "prova",
        "uniforme"
       ],
       "emoji": null,
       "en": "homework",
       "example_en": "I do my homework after lunch.",
       "example_pt": "Eu faço a lição de casa depois do almoço.",
       "key": "homework",
       "part_of_speech": "noun",
       "pt": "lição de casa"
      },
      {
       "crossword_clue": "You use it to draw straight lines",
       "distractors_en": [
        "eraser",
        "stapler",
        "glue"
       ],
       "distractors_pt": [
        "borracha",
        "grampeador",
        "cola"
       ],
       "emoji": "1f4cf",
       "en": "ruler",
       "example_en": "Draw a line with a ruler.",
       "example_pt": "Desenhe uma linha com uma régua.",
       "key": "ruler",
       "part_of_speech": "noun",
       "pt": "régua"
      },
      {
       "crossword_clue": "A bag you carry on your back",
       "distractors_en": [
        "purse",
        "basket",
        "wallet"
       ],
       "distractors_pt": [
        "bolsa",
        "cesta",
        "carteira"
       ],
       "emoji": "1f392",
       "en": "backpack",
       "example_en": "My backpack is very heavy.",
       "example_pt": "Minha mochila está muito pesada.",
       "key": "backpack",
       "part_of_speech": "noun",
       "pt": "mochila"
      },
      {
       "crossword_clue": "A lesson at school",
       "distractors_en": [
        "break",
        "test",
        "trip"
       ],
       "distractors_pt": [
        "intervalo",
        "teste",
        "passeio"
       ],
       "emoji": null,
       "en": "class",
       "example_en": "Our English class starts at nine.",
       "example_pt": "Nossa aula de inglês começa às nove.",
       "key": "class",
       "part_of_speech": "noun",
       "pt": "aula"
      }
     ]
    },
    {
     "key": "l1-s10",
     "position": 10,
     "sentences": [
      {
       "en": "The sun is very hot.",
       "key": "l1-s10-x1",
       "position": 1,
       "pt": "O sol está muito quente.",
       "target_word_key": "sun"
      },
      {
       "en": "Look at the moon!",
       "key": "l1-s10-x2",
       "position": 2,
       "pt": "Olhe a lua!",
       "target_word_key": "moon"
      },
      {
       "en": "The flower is yellow.",
       "key": "l1-s10-x3",
       "position": 3,
       "pt": "A flor é amarela.",
       "target_word_key": "flower"
      },
      {
       "en": "That tree is very old.",
       "key": "l1-s10-x4",
       "position": 4,
       "pt": "Aquela árvore é muito velha.",
       "target_word_key": "tree"
      },
      {
       "en": "I like the snow.",
       "key": "l1-s10-x5",
       "position": 5,
       "pt": "Eu gosto da neve.",
       "target_word_key": "snow"
      }
     ],
     "title": "Natureza e clima",
     "words": [
      {
       "crossword_clue": "The big star we see during the day",
       "distractors_en": [
        "moon",
        "star",
        "sky"
       ],
       "distractors_pt": [
        "lua",
        "estrela",
        "céu"
       ],
       "emoji": "2600",
       "en": "sun",
       "example_en": "The sun is hot today.",
       "example_pt": "O sol está quente hoje.",
       "key": "sun",
       "part_of_speech": "noun",
       "pt": "sol"
      },
      {
       "crossword_clue": "It shines in the sky at night",
       "distractors_en": [
        "sun",
        "star",
        "planet"
       ],
       "distractors_pt": [
        "sol",
        "estrela",
        "planeta"
       ],
       "emoji": "1f319",
       "en": "moon",
       "example_en": "The moon is full tonight.",
       "example_pt": "A lua está cheia hoje à noite.",
       "key": "moon",
       "part_of_speech": "noun",
       "pt": "lua"
      },
      {
       "crossword_clue": "A small light in the night sky",
       "distractors_en": [
        "moon",
        "cloud",
        "comet"
       ],
       "distractors_pt": [
        "lua",
        "nuvem",
        "cometa"
       ],
       "emoji": "2b50",
       "en": "star",
       "example_en": "I can see a bright star.",
       "example_pt": "Eu consigo ver uma estrela brilhante.",
       "key": "star",
       "part_of_speech": "noun",
       "pt": "estrela"
      },
      {
       "crossword_clue": "Water that falls from clouds",
       "distractors_en": [
        "snow",
        "wind",
        "fog"
       ],
       "distractors_pt": [
        "neve",
        "vento",
        "neblina"
       ],
       "emoji": "1f327",
       "en": "rain",
       "example_en": "I love the sound of rain.",
       "example_pt": "Eu adoro o som da chuva.",
       "key": "rain",
       "part_of_speech": "noun",
       "pt": "chuva"
      },
      {
       "crossword_clue": "A white or gray shape in the sky",
       "distractors_en": [
        "fog",
        "smoke",
        "storm"
       ],
       "distractors_pt": [
        "neblina",
        "fumaça",
        "tempestade"
       ],
       "emoji": "2601",
       "en": "cloud",
       "example_en": "That cloud looks like a dog.",
       "example_pt": "Aquela nuvem parece um cachorro.",
       "key": "cloud",
       "part_of_speech": "noun",
       "pt": "nuvem"
      },
      {
       "crossword_clue": "Cold white flakes that fall in winter",
       "distractors_en": [
        "rain",
        "ice",
        "hail"
       ],
       "distractors_pt": [
        "chuva",
        "gelo",
        "granizo"
       ],
       "emoji": "1f328",
       "en": "snow",
       "example_en": "Kids play in the snow.",
       "example_pt": "As crianças brincam na neve.",
       "key": "snow",
       "part_of_speech": "noun",
       "pt": "neve"
      },
      {
       "crossword_clue": "A tall plant with a trunk and leaves",
       "distractors_en": [
        "bush",
        "grass",
        "plant"
       ],
       "distractors_pt": [
        "arbusto",
        "grama",
        "planta"
       ],
       "emoji": "1f333",
       "en": "tree",
       "example_en": "A bird lives in that tree.",
       "example_pt": "Um pássaro mora naquela árvore.",
       "key": "tree",
       "part_of_speech": "noun",
       "pt": "árvore"
      },
      {
       "crossword_clue": "The colorful part of a plant",
       "distractors_en": [
        "leaf",
        "seed",
        "grass"
       ],
       "distractors_pt": [
        "folha",
        "semente",
        "grama"
       ],
       "emoji": "1f337",
       "en": "flower",
       "example_en": "She gives me a flower.",
       "example_pt": "Ela me dá uma flor.",
       "key": "flower",
       "part_of_speech": "noun",
       "pt": "flor"
      },
      {
       "crossword_clue": "A big area of salt water",
       "distractors_en": [
        "lake",
        "river",
        "pool"
       ],
       "distractors_pt": [
        "lago",
        "rio",
        "piscina"
       ],
       "emoji": null,
       "en": "sea",
       "example_en": "The sea is blue and calm.",
       "example_pt": "O mar está azul e calmo.",
       "key": "sea",
       "part_of_speech": "noun",
       "pt": "mar"
      },
      {
       "crossword_clue": "Moving air that you can feel",
       "distractors_en": [
        "rain",
        "fog",
        "heat"
       ],
       "distractors_pt": [
        "chuva",
        "neblina",
        "calor"
       ],
       "emoji": "1f32c",
       "en": "wind",
       "example_en": "The wind is very strong.",
       "example_pt": "O vento está muito forte.",
       "key": "wind",
       "part_of_speech": "noun",
       "pt": "vento"
      }
     ]
    },
    {
     "key": "l1-s11",
     "position": 11,
     "sentences": [
      {
       "en": "I eat a lot of fruit.",
       "key": "l1-s11-x1",
       "position": 1,
       "pt": "Eu como muita fruta.",
       "target_word_key": "eat"
      },
      {
       "en": "Cats sleep all day.",
       "key": "l1-s11-x2",
       "position": 2,
       "pt": "Gatos dormem o dia todo.",
       "target_word_key": "sleep"
      },
      {
       "en": "Can you swim?",
       "key": "l1-s11-x3",
       "position": 3,
       "pt": "Você sabe nadar?",
       "target_word_key": "swim"
      },
      {
       "en": "They read a lot of books.",
       "key": "l1-s11-x4",
       "position": 4,
       "pt": "Eles leem muitos livros.",
       "target_word_key": "read"
      },
      {
       "en": "Let's cook pasta.",
       "key": "l1-s11-x5",
       "position": 5,
       "pt": "Vamos cozinhar macarrão.",
       "target_word_key": "cook"
      }
     ],
     "title": "Ações do dia a dia",
     "words": [
      {
       "crossword_clue": "Put food in your mouth",
       "distractors_en": [
        "drink",
        "cook",
        "sell"
       ],
       "distractors_pt": [
        "beber",
        "cozinhar",
        "vender"
       ],
       "emoji": null,
       "en": "eat",
       "example_en": "We eat dinner at eight.",
       "example_pt": "Nós comemos o jantar às oito.",
       "key": "eat",
       "part_of_speech": "verb",
       "pt": "comer"
      },
      {
       "crossword_clue": "What you do with juice or water",
       "distractors_en": [
        "eat",
        "pour",
        "taste"
       ],
       "distractors_pt": [
        "comer",
        "servir",
        "provar"
       ],
       "emoji": null,
       "en": "drink",
       "example_en": "Drink a lot of water.",
       "example_pt": "Beba bastante água.",
       "key": "drink",
       "part_of_speech": "verb",
       "pt": "beber"
      },
      {
       "crossword_clue": "What you do in bed at night",
       "distractors_en": [
        "dream",
        "sit",
        "wait"
       ],
       "distractors_pt": [
        "sonhar",
        "sentar",
        "esperar"
       ],
       "emoji": "1f634",
       "en": "sleep",
       "example_en": "Babies sleep a lot.",
       "example_pt": "Bebês dormem muito.",
       "key": "sleep",
       "part_of_speech": "verb",
       "pt": "dormir"
      },
      {
       "crossword_clue": "Move very fast on your feet",
       "distractors_en": [
        "jump",
        "swim",
        "walk"
       ],
       "distractors_pt": [
        "pular",
        "nadar",
        "andar"
       ],
       "emoji": "1f3c3",
       "en": "run",
       "example_en": "I run in the park.",
       "example_pt": "Eu corro no parque.",
       "key": "run",
       "part_of_speech": "verb",
       "pt": "correr"
      },
      {
       "crossword_clue": "Move on foot, but not fast",
       "distractors_en": [
        "run",
        "jump",
        "crawl"
       ],
       "distractors_pt": [
        "correr",
        "pular",
        "engatinhar"
       ],
       "emoji": "1f6b6",
       "en": "walk",
       "example_en": "I walk to school.",
       "example_pt": "Eu ando até a escola.",
       "key": "walk",
       "part_of_speech": "verb",
       "pt": "andar"
      },
      {
       "crossword_clue": "Move in water with your arms and legs",
       "distractors_en": [
        "dive",
        "float",
        "sail"
       ],
       "distractors_pt": [
        "mergulhar",
        "boiar",
        "velejar"
       ],
       "emoji": "1f3ca",
       "en": "swim",
       "example_en": "Fish swim in the sea.",
       "example_pt": "Os peixes nadam no mar.",
       "key": "swim",
       "part_of_speech": "verb",
       "pt": "nadar"
      },
      {
       "crossword_clue": "What you do with a book",
       "distractors_en": [
        "write",
        "draw",
        "sing"
       ],
       "distractors_pt": [
        "escrever",
        "desenhar",
        "cantar"
       ],
       "emoji": null,
       "en": "read",
       "example_en": "I read before bed.",
       "example_pt": "Eu leio antes de dormir.",
       "key": "read",
       "part_of_speech": "verb",
       "pt": "ler"
      },
      {
       "crossword_clue": "Put words on paper with a pen",
       "distractors_en": [
        "read",
        "draw",
        "paint"
       ],
       "distractors_pt": [
        "ler",
        "desenhar",
        "pintar"
       ],
       "emoji": "270d",
       "en": "write",
       "example_en": "Write your name here.",
       "example_pt": "Escreva seu nome aqui.",
       "key": "write",
       "part_of_speech": "verb",
       "pt": "escrever"
      },
      {
       "crossword_clue": "Make food hot and ready to eat",
       "distractors_en": [
        "clean",
        "serve",
        "shop"
       ],
       "distractors_pt": [
        "limpar",
        "servir",
        "fazer compras"
       ],
       "emoji": "1f373",
       "en": "cook",
       "example_en": "My dad likes to cook.",
       "example_pt": "Meu pai gosta de cozinhar.",
       "key": "cook",
       "part_of_speech": "verb",
       "pt": "cozinhar"
      },
      {
       "crossword_clue": "Rest on a chair",
       "distractors_en": [
        "stand",
        "lie",
        "kneel"
       ],
       "distractors_pt": [
        "ficar de pé",
        "deitar",
        "ajoelhar"
       ],
       "emoji": null,
       "en": "sit",
       "example_en": "Please sit here.",
       "example_pt": "Por favor, sente aqui.",
       "key": "sit",
       "part_of_speech": "verb",
       "pt": "sentar"
      }
     ]
    },
    {
     "key": "l1-s12",
     "position": 12,
     "sentences": [
      {
       "en": "Hello, my name is Ana.",
       "key": "l1-s12-x1",
       "position": 1,
       "pt": "Olá, meu nome é Ana.",
       "target_word_key": "hello"
      },
      {
       "en": "That man is very tall.",
       "key": "l1-s12-x2",
       "position": 2,
       "pt": "Aquele homem é muito alto.",
       "target_word_key": "man"
      },
      {
       "en": "The girl has a blue bag.",
       "key": "l1-s12-x3",
       "position": 3,
       "pt": "A menina tem uma bolsa azul.",
       "target_word_key": "girl"
      },
      {
       "en": "Thanks for the help!",
       "key": "l1-s12-x4",
       "position": 4,
       "pt": "Obrigado pela ajuda!",
       "target_word_key": "thanks"
      },
      {
       "en": "He is a good friend.",
       "key": "l1-s12-x5",
       "position": 5,
       "pt": "Ele é um bom amigo.",
       "target_word_key": "friend"
      }
     ],
     "title": "Pessoas e cumprimentos",
     "words": [
      {
       "crossword_clue": "A word you say when you meet someone",
       "distractors_en": [
        "goodbye",
        "sorry",
        "wow"
       ],
       "distractors_pt": [
        "adeus",
        "desculpa",
        "nossa"
       ],
       "emoji": null,
       "en": "hello",
       "example_en": "Hello, how are you?",
       "example_pt": "Olá, como vai você?",
       "key": "hello",
       "part_of_speech": "interjection",
       "pt": "olá"
      },
      {
       "crossword_clue": "A word you say when you leave",
       "distractors_en": [
        "hi",
        "welcome",
        "sorry"
       ],
       "distractors_pt": [
        "oi",
        "bem-vindo",
        "desculpa"
       ],
       "emoji": null,
       "en": "bye",
       "example_en": "Bye, see you tomorrow!",
       "example_pt": "Tchau, até amanhã!",
       "key": "bye",
       "part_of_speech": "interjection",
       "pt": "tchau"
      },
      {
       "crossword_clue": "A polite word to ask for something",
       "distractors_en": [
        "maybe",
        "again",
        "soon"
       ],
       "distractors_pt": [
        "talvez",
        "de novo",
        "logo"
       ],
       "emoji": null,
       "en": "please",
       "example_en": "Close the window, please.",
       "example_pt": "Feche a janela, por favor.",
       "key": "please",
       "part_of_speech": "adverb",
       "pt": "por favor"
      },
      {
       "crossword_clue": "What you say when someone helps you",
       "distractors_en": [
        "sorry",
        "hello",
        "oops"
       ],
       "distractors_pt": [
        "desculpa",
        "olá",
        "ops"
       ],
       "emoji": null,
       "en": "thanks",
       "example_en": "Thanks for the gift.",
       "example_pt": "Obrigado pelo presente.",
       "key": "thanks",
       "part_of_speech": "interjection",
       "pt": "obrigado"
      },
      {
       "crossword_clue": "An adult male person",
       "distractors_en": [
        "lady",
        "aunt",
        "kid"
       ],
       "distractors_pt": [
        "senhora",
        "tia",
        "criança"
       ],
       "emoji": "1f468",
       "en": "man",
       "example_en": "That man is my uncle.",
       "example_pt": "Aquele homem é meu tio.",
       "key": "man",
       "part_of_speech": "noun",
       "pt": "homem"
      },
      {
       "crossword_clue": "An adult female person",
       "distractors_en": [
        "man",
        "boy",
        "uncle"
       ],
       "distractors_pt": [
        "homem",
        "menino",
        "tio"
       ],
       "emoji": "1f469",
       "en": "woman",
       "example_en": "The woman at the door is my aunt.",
       "example_pt": "A mulher na porta é minha tia.",
       "key": "woman",
       "part_of_speech": "noun",
       "pt": "mulher"
      },
      {
       "crossword_clue": "A young male child",
       "distractors_en": [
        "girl",
        "man",
        "baby"
       ],
       "distractors_pt": [
        "menina",
        "homem",
        "bebê"
       ],
       "emoji": "1f466",
       "en": "boy",
       "example_en": "The boy has a red ball.",
       "example_pt": "O menino tem uma bola vermelha.",
       "key": "boy",
       "part_of_speech": "noun",
       "pt": "menino"
      },
      {
       "crossword_clue": "A young female child",
       "distractors_en": [
        "boy",
        "lady",
        "baby"
       ],
       "distractors_pt": [
        "menino",
        "senhora",
        "bebê"
       ],
       "emoji": "1f467",
       "en": "girl",
       "example_en": "That girl is my friend.",
       "example_pt": "Aquela menina é minha amiga.",
       "key": "girl",
       "part_of_speech": "noun",
       "pt": "menina"
      },
      {
       "crossword_clue": "A person you like and trust",
       "distractors_en": [
        "enemy",
        "stranger",
        "cousin"
       ],
       "distractors_pt": [
        "inimigo",
        "estranho",
        "primo"
       ],
       "emoji": null,
       "en": "friend",
       "example_en": "Tom is my best friend.",
       "example_pt": "Tom é meu melhor amigo.",
       "key": "friend",
       "part_of_speech": "noun",
       "pt": "amigo"
      },
      {
       "crossword_clue": "Show you are happy with your lips",
       "distractors_en": [
        "cry",
        "shout",
        "yawn"
       ],
       "distractors_pt": [
        "chorar",
        "gritar",
        "bocejar"
       ],
       "emoji": "1f60a",
       "en": "smile",
       "example_en": "Smile for the photo!",
       "example_pt": "Sorria para a foto!",
       "key": "smile",
       "part_of_speech": "verb",
       "pt": "sorrir"
      }
     ]
    }
   ]
  },
  {
   "level": {
    "cefr": "A1",
    "code": "L2",
    "description": "Rotina, cidade, compras e sentimentos.",
    "position": 2,
    "title": "Dia a dia"
   },
   "schema_version": "1.1.0",
   "stages": [
    {
     "key": "l2-s01",
     "position": 1,
     "sentences": [
      {
       "en": "I wake up very early.",
       "key": "l2-s01-x1",
       "position": 1,
       "pt": "Eu acordo muito cedo.",
       "target_word_key": "wake-up"
      },
      {
       "en": "The soap smells good.",
       "key": "l2-s01-x2",
       "position": 2,
       "pt": "O sabonete tem um cheiro bom.",
       "target_word_key": "soap"
      },
      {
       "en": "Where is my comb?",
       "key": "l2-s01-x3",
       "position": 3,
       "pt": "Onde está meu pente?",
       "target_word_key": "comb"
      },
      {
       "en": "Is lunch ready?",
       "key": "l2-s01-x4",
       "position": 4,
       "pt": "O almoço está pronto?",
       "target_word_key": "lunch"
      },
      {
       "en": "I work from home.",
       "key": "l2-s01-x5",
       "position": 5,
       "pt": "Eu trabalho de casa.",
       "target_word_key": "work"
      }
     ],
     "title": "Rotina",
     "words": [
      {
       "crossword_clue": "Stop sleeping and open your eyes",
       "distractors_en": [
        "sit down",
        "lie down",
        "go out"
       ],
       "distractors_pt": [
        "sentar",
        "deitar",
        "sair"
       ],
       "emoji": null,
       "en": "wake up",
       "example_en": "I wake up at six.",
       "example_pt": "Eu acordo às seis.",
       "key": "wake-up",
       "part_of_speech": "phrase",
       "pt": "acordar"
      },
      {
       "crossword_clue": "Water falls from it to wash your body",
       "distractors_en": [
        "sink",
        "bathtub",
        "tap"
       ],
       "distractors_pt": [
        "pia",
        "banheira",
        "torneira"
       ],
       "emoji": "1f6bf",
       "en": "shower",
       "example_en": "The shower is too cold.",
       "example_pt": "O chuveiro está frio demais.",
       "key": "shower",
       "part_of_speech": "noun",
       "pt": "chuveiro"
      },
      {
       "crossword_clue": "You use it with water to get clean",
       "distractors_en": [
        "towel",
        "sponge",
        "lotion"
       ],
       "distractors_pt": [
        "toalha",
        "esponja",
        "loção"
       ],
       "emoji": "1f9fc",
       "en": "soap",
       "example_en": "Wash your hands with soap.",
       "example_pt": "Lave as mãos com sabonete.",
       "key": "soap",
       "part_of_speech": "noun",
       "pt": "sabonete"
      },
      {
       "crossword_clue": "You clean your teeth with it",
       "distractors_en": [
        "hairbrush",
        "razor",
        "towel"
       ],
       "distractors_pt": [
        "escova de cabelo",
        "lâmina",
        "toalha"
       ],
       "emoji": "1faa5",
       "en": "toothbrush",
       "example_en": "My toothbrush is blue.",
       "example_pt": "Minha escova de dente é azul.",
       "key": "toothbrush",
       "part_of_speech": "noun",
       "pt": "escova de dente"
      },
      {
       "crossword_clue": "You use it to make your hair neat",
       "distractors_en": [
        "mirror",
        "razor",
        "towel"
       ],
       "distractors_pt": [
        "espelho",
        "lâmina",
        "toalha"
       ],
       "emoji": "1faae",
       "en": "comb",
       "example_en": "I use a comb after my shower.",
       "example_pt": "Eu uso um pente depois do banho.",
       "key": "comb",
       "part_of_speech": "noun",
       "pt": "pente"
      },
      {
       "crossword_clue": "The first meal of the day",
       "distractors_en": [
        "lunch",
        "dinner",
        "snack"
       ],
       "distractors_pt": [
        "almoço",
        "jantar",
        "lanche"
       ],
       "emoji": null,
       "en": "breakfast",
       "example_en": "I have breakfast at seven.",
       "example_pt": "Eu tomo café da manhã às sete.",
       "key": "breakfast",
       "part_of_speech": "noun",
       "pt": "café da manhã"
      },
      {
       "crossword_clue": "The meal in the middle of the day",
       "distractors_en": [
        "breakfast",
        "dinner",
        "snack"
       ],
       "distractors_pt": [
        "café da manhã",
        "jantar",
        "lanche"
       ],
       "emoji": null,
       "en": "lunch",
       "example_en": "We have lunch at noon.",
       "example_pt": "Nós almoçamos ao meio-dia.",
       "key": "lunch",
       "part_of_speech": "noun",
       "pt": "almoço"
      },
      {
       "crossword_clue": "The meal you eat in the evening",
       "distractors_en": [
        "lunch",
        "breakfast",
        "snack"
       ],
       "distractors_pt": [
        "almoço",
        "café da manhã",
        "lanche"
       ],
       "emoji": null,
       "en": "dinner",
       "example_en": "Dinner is ready!",
       "example_pt": "O jantar está pronto!",
       "key": "dinner",
       "part_of_speech": "noun",
       "pt": "jantar"
      },
      {
       "crossword_clue": "Do your job",
       "distractors_en": [
        "rest",
        "play",
        "travel"
       ],
       "distractors_pt": [
        "descansar",
        "brincar",
        "viajar"
       ],
       "emoji": null,
       "en": "work",
       "example_en": "My parents work in an office.",
       "example_pt": "Meus pais trabalham em um escritório.",
       "key": "work",
       "part_of_speech": "verb",
       "pt": "trabalhar"
      },
      {
       "crossword_clue": "A clock that wakes you up",
       "distractors_en": [
        "radio",
        "bell",
        "timer"
       ],
       "distractors_pt": [
        "rádio",
        "sino",
        "cronômetro"
       ],
       "emoji": "23f0",
       "en": "alarm",
       "example_en": "My alarm rings at six.",
       "example_pt": "Meu despertador toca às seis.",
       "key": "alarm",
       "part_of_speech": "noun",
       "pt": "despertador"
      }
     ]
    },
    {
     "key": "l2-s02",
     "position": 2,
     "sentences": [
      {
       "en": "The knife is very sharp.",
       "key": "l2-s02-x1",
       "position": 1,
       "pt": "A faca está muito afiada.",
       "target_word_key": "knife"
      },
      {
       "en": "I need a clean fork.",
       "key": "l2-s02-x2",
       "position": 2,
       "pt": "Eu preciso de um garfo limpo.",
       "target_word_key": "fork"
      },
      {
       "en": "Her plate is empty.",
       "key": "l2-s02-x3",
       "position": 3,
       "pt": "O prato dela está vazio.",
       "target_word_key": "plate"
      },
      {
       "en": "Fill the glass with water.",
       "key": "l2-s02-x4",
       "position": 4,
       "pt": "Encha o copo com água.",
       "target_word_key": "glass"
      },
      {
       "en": "The bowl is on the table.",
       "key": "l2-s02-x5",
       "position": 5,
       "pt": "A tigela está na mesa.",
       "target_word_key": "bowl"
      }
     ],
     "title": "Cozinha",
     "words": [
      {
       "crossword_clue": "You cut food with it",
       "distractors_en": [
        "fork",
        "spoon",
        "saw"
       ],
       "distractors_pt": [
        "garfo",
        "colher",
        "serrote"
       ],
       "emoji": "1f52a",
       "en": "knife",
       "example_en": "Cut the bread with a knife.",
       "example_pt": "Corte o pão com uma faca.",
       "key": "knife",
       "part_of_speech": "noun",
       "pt": "faca"
      },
      {
       "crossword_clue": "It has three or four points for eating",
       "distractors_en": [
        "knife",
        "spoon",
        "straw"
       ],
       "distractors_pt": [
        "faca",
        "colher",
        "canudo"
       ],
       "emoji": null,
       "en": "fork",
       "example_en": "I eat pasta with a fork.",
       "example_pt": "Eu como macarrão com um garfo.",
       "key": "fork",
       "part_of_speech": "noun",
       "pt": "garfo"
      },
      {
       "crossword_clue": "You eat soup with it",
       "distractors_en": [
        "fork",
        "knife",
        "cup"
       ],
       "distractors_pt": [
        "garfo",
        "faca",
        "xícara"
       ],
       "emoji": "1f944",
       "en": "spoon",
       "example_en": "I need a spoon for my soup.",
       "example_pt": "Eu preciso de uma colher para a sopa.",
       "key": "spoon",
       "part_of_speech": "noun",
       "pt": "colher"
      },
      {
       "crossword_clue": "A flat round dish for food",
       "distractors_en": [
        "bowl",
        "tray",
        "cup"
       ],
       "distractors_pt": [
        "tigela",
        "bandeja",
        "xícara"
       ],
       "emoji": null,
       "en": "plate",
       "example_en": "Put the rice on the plate.",
       "example_pt": "Coloque o arroz no prato.",
       "key": "plate",
       "part_of_speech": "noun",
       "pt": "prato"
      },
      {
       "crossword_clue": "You drink hot coffee from it",
       "distractors_en": [
        "bowl",
        "plate",
        "jar"
       ],
       "distractors_pt": [
        "tigela",
        "prato",
        "pote"
       ],
       "emoji": null,
       "en": "cup",
       "example_en": "Would you like a cup of tea?",
       "example_pt": "Você gostaria de uma xícara de chá?",
       "key": "cup",
       "part_of_speech": "noun",
       "pt": "xícara"
      },
      {
       "crossword_clue": "You drink cold water from it",
       "distractors_en": [
        "jar",
        "bowl",
        "bottle"
       ],
       "distractors_pt": [
        "pote",
        "tigela",
        "garrafa"
       ],
       "emoji": null,
       "en": "glass",
       "example_en": "This glass is full of juice.",
       "example_pt": "Este copo está cheio de suco.",
       "key": "glass",
       "part_of_speech": "noun",
       "pt": "copo"
      },
      {
       "crossword_clue": "A deep round dish for soup or cereal",
       "distractors_en": [
        "plate",
        "cup",
        "pan"
       ],
       "distractors_pt": [
        "prato",
        "xícara",
        "panela"
       ],
       "emoji": "1f963",
       "en": "bowl",
       "example_en": "I eat cereal in a bowl.",
       "example_pt": "Eu como cereal numa tigela.",
       "key": "bowl",
       "part_of_speech": "noun",
       "pt": "tigela"
      },
      {
       "crossword_clue": "A glass container with a lid",
       "distractors_en": [
        "box",
        "can",
        "bag"
       ],
       "distractors_pt": [
        "caixa",
        "lata",
        "saco"
       ],
       "emoji": "1fad9",
       "en": "jar",
       "example_en": "The cookies are in the jar.",
       "example_pt": "Os biscoitos estão no pote.",
       "key": "jar",
       "part_of_speech": "noun",
       "pt": "pote"
      },
      {
       "crossword_clue": "It keeps food cold",
       "distractors_en": [
        "oven",
        "stove",
        "sink"
       ],
       "distractors_pt": [
        "forno",
        "fogão",
        "pia"
       ],
       "emoji": null,
       "en": "fridge",
       "example_en": "Put the juice in the fridge.",
       "example_pt": "Coloque o suco na geladeira.",
       "key": "fridge",
       "part_of_speech": "noun",
       "pt": "geladeira"
      },
      {
       "crossword_clue": "You make and pour tea with it",
       "distractors_en": [
        "jug",
        "vase",
        "bottle"
       ],
       "distractors_pt": [
        "jarra",
        "vaso",
        "garrafa"
       ],
       "emoji": "1fad6",
       "en": "teapot",
       "example_en": "The teapot is very hot.",
       "example_pt": "O bule está muito quente.",
       "key": "teapot",
       "part_of_speech": "noun",
       "pt": "bule"
      }
     ]
    },
    {
     "key": "l2-s03",
     "position": 3,
     "sentences": [
      {
       "en": "This city is very old.",
       "key": "l2-s03-x1",
       "position": 1,
       "pt": "Esta cidade é muito antiga.",
       "target_word_key": "city"
      },
      {
       "en": "The park has many trees.",
       "key": "l2-s03-x2",
       "position": 2,
       "pt": "O parque tem muitas árvores.",
       "target_word_key": "park"
      },
      {
       "en": "Is the store open?",
       "key": "l2-s03-x3",
       "position": 3,
       "pt": "A loja está aberta?",
       "target_word_key": "store"
      },
      {
       "en": "That building is very tall.",
       "key": "l2-s03-x4",
       "position": 4,
       "pt": "Aquele prédio é muito alto.",
       "target_word_key": "building"
      },
      {
       "en": "The market sells fresh fish.",
       "key": "l2-s03-x5",
       "position": 5,
       "pt": "O mercado vende peixe fresco.",
       "target_word_key": "market"
      }
     ],
     "title": "Cidade",
     "words": [
      {
       "crossword_clue": "A big town with many people",
       "distractors_en": [
        "village",
        "farm",
        "island"
       ],
       "distractors_pt": [
        "vila",
        "fazenda",
        "ilha"
       ],
       "emoji": "1f3d9",
       "en": "city",
       "example_en": "I live in a big city.",
       "example_pt": "Eu moro numa cidade grande.",
       "key": "city",
       "part_of_speech": "noun",
       "pt": "cidade"
      },
      {
       "crossword_clue": "A road with houses on both sides",
       "distractors_en": [
        "river",
        "field",
        "wall"
       ],
       "distractors_pt": [
        "rio",
        "campo",
        "muro"
       ],
       "emoji": null,
       "en": "street",
       "example_en": "My street is very quiet.",
       "example_pt": "Minha rua é muito tranquila.",
       "key": "street",
       "part_of_speech": "noun",
       "pt": "rua"
      },
      {
       "crossword_clue": "A green place in a city with trees",
       "distractors_en": [
        "mall",
        "bank",
        "zoo"
       ],
       "distractors_pt": [
        "shopping",
        "banco",
        "zoológico"
       ],
       "emoji": null,
       "en": "park",
       "example_en": "Kids play in the park.",
       "example_pt": "As crianças brincam no parque.",
       "key": "park",
       "part_of_speech": "noun",
       "pt": "parque"
      },
      {
       "crossword_clue": "A place where you buy things",
       "distractors_en": [
        "farm",
        "garden",
        "office"
       ],
       "distractors_pt": [
        "fazenda",
        "jardim",
        "escritório"
       ],
       "emoji": "1f3ea",
       "en": "store",
       "example_en": "The store opens at nine.",
       "example_pt": "A loja abre às nove.",
       "key": "store",
       "part_of_speech": "noun",
       "pt": "loja"
      },
      {
       "crossword_clue": "A big structure with walls, floors and a roof",
       "distractors_en": [
        "garden",
        "tunnel",
        "square"
       ],
       "distractors_pt": [
        "jardim",
        "túnel",
        "praça"
       ],
       "emoji": "1f3e2",
       "en": "building",
       "example_en": "My office is in that building.",
       "example_pt": "Meu escritório fica naquele prédio.",
       "key": "building",
       "part_of_speech": "noun",
       "pt": "prédio"
      },
      {
       "crossword_clue": "You use it to go over a river",
       "distractors_en": [
        "tunnel",
        "road",
        "tower"
       ],
       "distractors_pt": [
        "túnel",
        "estrada",
        "torre"
       ],
       "emoji": "1f309",
       "en": "bridge",
       "example_en": "We cross the bridge by car.",
       "example_pt": "Nós atravessamos a ponte de carro.",
       "key": "bridge",
       "part_of_speech": "noun",
       "pt": "ponte"
      },
      {
       "crossword_clue": "Sick people go there to get better",
       "distractors_en": [
        "hotel",
        "school",
        "bank"
       ],
       "distractors_pt": [
        "hotel",
        "escola",
        "banco"
       ],
       "emoji": "1f3e5",
       "en": "hospital",
       "example_en": "The hospital is open all night.",
       "example_pt": "O hospital fica aberto a noite toda.",
       "key": "hospital",
       "part_of_speech": "noun",
       "pt": "hospital"
      },
      {
       "crossword_clue": "A place where you borrow books",
       "distractors_en": [
        "bookstore",
        "museum",
        "cafe"
       ],
       "distractors_pt": [
        "livraria",
        "museu",
        "café"
       ],
       "emoji": null,
       "en": "library",
       "example_en": "I study at the library.",
       "example_pt": "Eu estudo na biblioteca.",
       "key": "library",
       "part_of_speech": "noun",
       "pt": "biblioteca"
      },
      {
       "crossword_clue": "A place to buy food and other things",
       "distractors_en": [
        "bakery",
        "garage",
        "stadium"
       ],
       "distractors_pt": [
        "padaria",
        "garagem",
        "estádio"
       ],
       "emoji": null,
       "en": "market",
       "example_en": "I buy fruit at the market.",
       "example_pt": "Eu compro fruta no mercado.",
       "key": "market",
       "part_of_speech": "noun",
       "pt": "mercado"
      },
      {
       "crossword_clue": "Water goes up and falls down in it",
       "distractors_en": [
        "statue",
        "bench",
        "tower"
       ],
       "distractors_pt": [
        "estátua",
        "banco",
        "torre"
       ],
       "emoji": "26f2",
       "en": "fountain",
       "example_en": "There is a fountain in the square.",
       "example_pt": "Tem uma fonte na praça.",
       "key": "fountain",
       "part_of_speech": "noun",
       "pt": "fonte"
      }
     ]
    },
    {
     "key": "l2-s04",
     "position": 4,
     "sentences": [
      {
       "en": "The bus is full.",
       "key": "l2-s04-x1",
       "position": 1,
       "pt": "O ônibus está cheio.",
       "target_word_key": "bus"
      },
      {
       "en": "I like your new car.",
       "key": "l2-s04-x2",
       "position": 2,
       "pt": "Eu gosto do seu carro novo.",
       "target_word_key": "car"
      },
      {
       "en": "Where is the train station?",
       "key": "l2-s04-x3",
       "position": 3,
       "pt": "Onde fica a estação de trem?",
       "target_word_key": "train"
      },
      {
       "en": "The plane is very big.",
       "key": "l2-s04-x4",
       "position": 4,
       "pt": "O avião é muito grande.",
       "target_word_key": "plane"
      },
      {
       "en": "My bike is red.",
       "key": "l2-s04-x5",
       "position": 5,
       "pt": "Minha bicicleta é vermelha.",
       "target_word_key": "bike"
      }
     ],
     "title": "Transporte",
     "words": [
      {
       "crossword_clue": "It has four wheels and you drive it",
       "distractors_en": [
        "van",
        "tram",
        "cart"
       ],
       "distractors_pt": [
        "van",
        "bonde",
        "carroça"
       ],
       "emoji": "1f697",
       "en": "car",
       "example_en": "My car is in the garage.",
       "example_pt": "Meu carro está na garagem.",
       "key": "car",
       "part_of_speech": "noun",
       "pt": "carro"
      },
      {
       "crossword_clue": "A big vehicle that carries many people",
       "distractors_en": [
        "van",
        "tram",
        "truck"
       ],
       "distractors_pt": [
        "van",
        "bonde",
        "caminhão"
       ],
       "emoji": "1f68c",
       "en": "bus",
       "example_en": "I take the bus to work.",
       "example_pt": "Eu pego o ônibus para o trabalho.",
       "key": "bus",
       "part_of_speech": "noun",
       "pt": "ônibus"
      },
      {
       "crossword_clue": "It runs on rails and has many cars",
       "distractors_en": [
        "tram",
        "bus",
        "ship"
       ],
       "distractors_pt": [
        "bonde",
        "ônibus",
        "navio"
       ],
       "emoji": "1f686",
       "en": "train",
       "example_en": "The train is late again.",
       "example_pt": "O trem está atrasado de novo.",
       "key": "train",
       "part_of_speech": "noun",
       "pt": "trem"
      },
      {
       "crossword_clue": "It has two wheels and pedals",
       "distractors_en": [
        "scooter",
        "skateboard",
        "car"
       ],
       "distractors_pt": [
        "patinete",
        "skate",
        "carro"
       ],
       "emoji": "1f6b2",
       "en": "bike",
       "example_en": "She rides her bike to school.",
       "example_pt": "Ela vai de bicicleta para a escola.",
       "key": "bike",
       "part_of_speech": "noun",
       "pt": "bicicleta"
      },
      {
       "crossword_clue": "It moves on water",
       "distractors_en": [
        "raft",
        "canoe",
        "plane"
       ],
       "distractors_pt": [
        "jangada",
        "canoa",
        "avião"
       ],
       "emoji": "26f5",
       "en": "boat",
       "example_en": "We go to the island by boat.",
       "example_pt": "Nós vamos para a ilha de barco.",
       "key": "boat",
       "part_of_speech": "noun",
       "pt": "barco"
      },
      {
       "crossword_clue": "It flies people from city to city",
       "distractors_en": [
        "rocket",
        "kite",
        "helicopter"
       ],
       "distractors_pt": [
        "foguete",
        "pipa",
        "helicóptero"
       ],
       "emoji": "2708",
       "en": "plane",
       "example_en": "The plane lands at ten.",
       "example_pt": "O avião pousa às dez.",
       "key": "plane",
       "part_of_speech": "noun",
       "pt": "avião"
      },
      {
       "crossword_clue": "A car you pay to drive you somewhere",
       "distractors_en": [
        "bus",
        "van",
        "tram"
       ],
       "distractors_pt": [
        "ônibus",
        "van",
        "bonde"
       ],
       "emoji": "1f695",
       "en": "taxi",
       "example_en": "Let's take a taxi home.",
       "example_pt": "Vamos pegar um táxi para casa.",
       "key": "taxi",
       "part_of_speech": "noun",
       "pt": "táxi"
      },
      {
       "crossword_clue": "A big vehicle that carries things",
       "distractors_en": [
        "van",
        "tractor",
        "bus"
       ],
       "distractors_pt": [
        "van",
        "trator",
        "ônibus"
       ],
       "emoji": "1f69a",
       "en": "truck",
       "example_en": "The truck carries big boxes.",
       "example_pt": "O caminhão leva caixas grandes.",
       "key": "truck",
       "part_of_speech": "noun",
       "pt": "caminhão"
      },
      {
       "crossword_clue": "A train that runs under the city",
       "distractors_en": [
        "tram",
        "ferry",
        "bus"
       ],
       "distractors_pt": [
        "bonde",
        "balsa",
        "ônibus"
       ],
       "emoji": "1f687",
       "en": "subway",
       "example_en": "The subway is fast and cheap.",
       "example_pt": "O metrô é rápido e barato.",
       "key": "subway",
       "part_of_speech": "noun",
       "pt": "metrô"
      },
      {
       "crossword_clue": "Cars drive on it from town to town",
       "distractors_en": [
        "river",
        "bridge",
        "tunnel"
       ],
       "distractors_pt": [
        "rio",
        "ponte",
        "túnel"
       ],
       "emoji": null,
       "en": "road",
       "example_en": "This road goes to the beach.",
       "example_pt": "Esta estrada vai até a praia.",
       "key": "road",
       "part_of_speech": "noun",
       "pt": "estrada"
      }
     ]
    },
    {
     "key": "l2-s05",
     "position": 5,
     "sentences": [
      {
       "en": "The clock is on the wall.",
       "key": "l2-s05-x1",
       "position": 1,
       "pt": "O relógio está na parede.",
       "target_word_key": "clock"
      },
      {
       "en": "My day is very busy.",
       "key": "l2-s05-x2",
       "position": 2,
       "pt": "Meu dia está muito cheio.",
       "target_word_key": "day"
      },
      {
       "en": "See you next week!",
       "key": "l2-s05-x3",
       "position": 3,
       "pt": "Até a semana que vem!",
       "target_word_key": "week"
      },
      {
       "en": "This year is very good.",
       "key": "l2-s05-x4",
       "position": 4,
       "pt": "Este ano está muito bom.",
       "target_word_key": "year"
      },
      {
       "en": "The night is very dark.",
       "key": "l2-s05-x5",
       "position": 5,
       "pt": "A noite está muito escura.",
       "target_word_key": "night"
      }
     ],
     "title": "Tempo e horas",
     "words": [
      {
       "crossword_clue": "Sixty minutes",
       "distractors_en": [
        "minute",
        "second",
        "month"
       ],
       "distractors_pt": [
        "minuto",
        "segundo",
        "mês"
       ],
       "emoji": null,
       "en": "hour",
       "example_en": "The class is one hour long.",
       "example_pt": "A aula dura uma hora.",
       "key": "hour",
       "part_of_speech": "noun",
       "pt": "hora"
      },
      {
       "crossword_clue": "Sixty seconds",
       "distractors_en": [
        "hour",
        "second",
        "day"
       ],
       "distractors_pt": [
        "hora",
        "segundo",
        "dia"
       ],
       "emoji": null,
       "en": "minute",
       "example_en": "Wait a minute, please.",
       "example_pt": "Espere um minuto, por favor.",
       "key": "minute",
       "part_of_speech": "noun",
       "pt": "minuto"
      },
      {
       "crossword_clue": "It has twenty-four hours",
       "distractors_en": [
        "night",
        "week",
        "year"
       ],
       "distractors_pt": [
        "noite",
        "semana",
        "ano"
       ],
       "emoji": null,
       "en": "day",
       "example_en": "Have a nice day!",
       "example_pt": "Tenha um bom dia!",
       "key": "day",
       "part_of_speech": "noun",
       "pt": "dia"
      },
      {
       "crossword_clue": "Seven days in a row",
       "distractors_en": [
        "month",
        "year",
        "day"
       ],
       "distractors_pt": [
        "mês",
        "ano",
        "dia"
       ],
       "emoji": null,
       "en": "week",
       "example_en": "I go to the gym once a week.",
       "example_pt": "Eu vou à academia uma vez por semana.",
       "key": "week",
       "part_of_speech": "noun",
       "pt": "semana"
      },
      {
       "crossword_clue": "May or June, for example",
       "distractors_en": [
        "week",
        "year",
        "day"
       ],
       "distractors_pt": [
        "semana",
        "ano",
        "dia"
       ],
       "emoji": null,
       "en": "month",
       "example_en": "My birthday is next month.",
       "example_pt": "Meu aniversário é no mês que vem.",
       "key": "month",
       "part_of_speech": "noun",
       "pt": "mês"
      },
      {
       "crossword_clue": "It has twelve months",
       "distractors_en": [
        "month",
        "week",
        "day"
       ],
       "distractors_pt": [
        "mês",
        "semana",
        "dia"
       ],
       "emoji": null,
       "en": "year",
       "example_en": "A year has twelve months.",
       "example_pt": "Um ano tem doze meses.",
       "key": "year",
       "part_of_speech": "noun",
       "pt": "ano"
      },
      {
       "crossword_clue": "The dark time when people sleep",
       "distractors_en": [
        "morning",
        "day",
        "noon"
       ],
       "distractors_pt": [
        "manhã",
        "dia",
        "meio-dia"
       ],
       "emoji": "1f303",
       "en": "night",
       "example_en": "I study at night.",
       "example_pt": "Eu estudo à noite.",
       "key": "night",
       "part_of_speech": "noun",
       "pt": "noite"
      },
      {
       "crossword_clue": "It shows the time on a wall",
       "distractors_en": [
        "calendar",
        "bell",
        "mirror"
       ],
       "distractors_pt": [
        "calendário",
        "sino",
        "espelho"
       ],
       "emoji": "1f570",
       "en": "clock",
       "example_en": "The clock on the wall is slow.",
       "example_pt": "O relógio da parede está atrasado.",
       "key": "clock",
       "part_of_speech": "noun",
       "pt": "relógio"
      },
      {
       "crossword_clue": "When the sun comes up in the morning",
       "distractors_en": [
        "sunset",
        "midnight",
        "noon"
       ],
       "distractors_pt": [
        "pôr do sol",
        "meia-noite",
        "meio-dia"
       ],
       "emoji": "1f305",
       "en": "sunrise",
       "example_en": "We watch the sunrise at the beach.",
       "example_pt": "Nós vemos o nascer do sol na praia.",
       "key": "sunrise",
       "part_of_speech": "noun",
       "pt": "nascer do sol"
      },
      {
       "crossword_clue": "It shows all the days of the year",
       "distractors_en": [
        "clock",
        "diary",
        "map"
       ],
       "distractors_pt": [
        "relógio",
        "diário",
        "mapa"
       ],
       "emoji": "1f4c5",
       "en": "calendar",
       "example_en": "Look at the calendar on the wall.",
       "example_pt": "Olhe o calendário na parede.",
       "key": "calendar",
       "part_of_speech": "noun",
       "pt": "calendário"
      }
     ]
    },
    {
     "key": "l2-s06",
     "position": 6,
     "sentences": [
      {
       "en": "We watch soccer on TV.",
       "key": "l2-s06-x1",
       "position": 1,
       "pt": "Nós assistimos futebol na TV.",
       "target_word_key": "soccer"
      },
      {
       "en": "Our team is very good.",
       "key": "l2-s06-x2",
       "position": 2,
       "pt": "Nossa equipe é muito boa.",
       "target_word_key": "team"
      },
      {
       "en": "Who is that player?",
       "key": "l2-s06-x3",
       "position": 3,
       "pt": "Quem é aquele jogador?",
       "target_word_key": "player"
      },
      {
       "en": "The ball is under the car.",
       "key": "l2-s06-x4",
       "position": 4,
       "pt": "A bola está embaixo do carro.",
       "target_word_key": "ball"
      },
      {
       "en": "Do you play tennis?",
       "key": "l2-s06-x5",
       "position": 5,
       "pt": "Você joga tênis?",
       "target_word_key": "tennis"
      }
     ],
     "title": "Esportes",
     "words": [
      {
       "crossword_clue": "A game where you kick a ball into a goal",
       "distractors_en": [
        "tennis",
        "golf",
        "rugby"
       ],
       "distractors_pt": [
        "tênis",
        "golfe",
        "rúgbi"
       ],
       "emoji": "26bd",
       "en": "soccer",
       "example_en": "We play soccer on Sundays.",
       "example_pt": "Nós jogamos futebol aos domingos.",
       "key": "soccer",
       "part_of_speech": "noun",
       "pt": "futebol"
      },
      {
       "crossword_clue": "A game with rackets and a net",
       "distractors_en": [
        "golf",
        "squash",
        "hockey"
       ],
       "distractors_pt": [
        "golfe",
        "squash",
        "hóquei"
       ],
       "emoji": "1f3be",
       "en": "tennis",
       "example_en": "She plays tennis with her dad.",
       "example_pt": "Ela joga tênis com o pai.",
       "key": "tennis",
       "part_of_speech": "noun",
       "pt": "tênis"
      },
      {
       "crossword_clue": "You hit a small ball into a hole",
       "distractors_en": [
        "polo",
        "tennis",
        "darts"
       ],
       "distractors_pt": [
        "polo",
        "tênis",
        "dardos"
       ],
       "emoji": "26f3",
       "en": "golf",
       "example_en": "My uncle plays golf.",
       "example_pt": "Meu tio joga golfe.",
       "key": "golf",
       "part_of_speech": "noun",
       "pt": "golfe"
      },
      {
       "crossword_clue": "A sport where two people fight with gloves",
       "distractors_en": [
        "judo",
        "karate",
        "wrestling"
       ],
       "distractors_pt": [
        "judô",
        "caratê",
        "luta livre"
       ],
       "emoji": "1f94a",
       "en": "boxing",
       "example_en": "He watches boxing on TV.",
       "example_pt": "Ele assiste boxe na TV.",
       "key": "boxing",
       "part_of_speech": "noun",
       "pt": "boxe"
      },
      {
       "crossword_clue": "A round prize you wear around your neck",
       "distractors_en": [
        "cup",
        "ribbon",
        "crown"
       ],
       "distractors_pt": [
        "taça",
        "fita",
        "coroa"
       ],
       "emoji": "1f3c5",
       "en": "medal",
       "example_en": "She wins a gold medal.",
       "example_pt": "Ela ganha uma medalha de ouro.",
       "key": "medal",
       "part_of_speech": "noun",
       "pt": "medalha"
      },
      {
       "crossword_clue": "A group of players",
       "distractors_en": [
        "fan",
        "coach",
        "crowd"
       ],
       "distractors_pt": [
        "torcedor",
        "técnico",
        "torcida"
       ],
       "emoji": null,
       "en": "team",
       "example_en": "Our team plays on Saturday.",
       "example_pt": "Nossa equipe joga no sábado.",
       "key": "team",
       "part_of_speech": "noun",
       "pt": "equipe"
      },
      {
       "crossword_clue": "A person who plays a sport or a game",
       "distractors_en": [
        "coach",
        "fan",
        "referee"
       ],
       "distractors_pt": [
        "técnico",
        "torcedor",
        "árbitro"
       ],
       "emoji": null,
       "en": "player",
       "example_en": "He is the best player.",
       "example_pt": "Ele é o melhor jogador.",
       "key": "player",
       "part_of_speech": "noun",
       "pt": "jogador"
      },
      {
       "crossword_clue": "A big cup you get when you win",
       "distractors_en": [
        "medal",
        "ribbon",
        "badge"
       ],
       "distractors_pt": [
        "medalha",
        "fita",
        "distintivo"
       ],
       "emoji": "1f3c6",
       "en": "trophy",
       "example_en": "The trophy is made of gold.",
       "example_pt": "O troféu é feito de ouro.",
       "key": "trophy",
       "part_of_speech": "noun",
       "pt": "troféu"
      },
      {
       "crossword_clue": "Be the best at the end of a game",
       "distractors_en": [
        "lose",
        "tie",
        "quit"
       ],
       "distractors_pt": [
        "perder",
        "empatar",
        "desistir"
       ],
       "emoji": null,
       "en": "win",
       "example_en": "I want to win the game.",
       "example_pt": "Eu quero ganhar o jogo.",
       "key": "win",
       "part_of_speech": "verb",
       "pt": "ganhar"
      },
      {
       "crossword_clue": "A round thing you kick or throw",
       "distractors_en": [
        "net",
        "bat",
        "racket"
       ],
       "distractors_pt": [
        "rede",
        "taco",
        "raquete"
       ],
       "emoji": null,
       "en": "ball",
       "example_en": "Kick the ball to me.",
       "example_pt": "Chute a bola para mim.",
       "key": "ball",
       "part_of_speech": "noun",
       "pt": "bola"
      }
     ]
    },
    {
     "key": "l2-s07",
     "position": 7,
     "sentences": [
      {
       "en": "She works as a nurse.",
       "key": "l2-s07-x1",
       "position": 1,
       "pt": "Ela trabalha como enfermeira.",
       "target_word_key": "nurse"
      },
      {
       "en": "The doctor is in his office.",
       "key": "l2-s07-x2",
       "position": 2,
       "pt": "O médico está no consultório.",
       "target_word_key": "doctor"
      },
      {
       "en": "He wants to be a pilot.",
       "key": "l2-s07-x3",
       "position": 3,
       "pt": "Ele quer ser piloto.",
       "target_word_key": "pilot"
      },
      {
       "en": "The waiter is very fast.",
       "key": "l2-s07-x4",
       "position": 4,
       "pt": "O garçom é muito rápido.",
       "target_word_key": "waiter"
      },
      {
       "en": "Is your father a farmer?",
       "key": "l2-s07-x5",
       "position": 5,
       "pt": "Seu pai é fazendeiro?",
       "target_word_key": "farmer"
      }
     ],
     "title": "Profissões",
     "words": [
      {
       "crossword_clue": "A person who finds out why you are sick",
       "distractors_en": [
        "lawyer",
        "judge",
        "baker"
       ],
       "distractors_pt": [
        "advogado",
        "juiz",
        "padeiro"
       ],
       "emoji": "1f9d1-200d-2695-fe0f",
       "en": "doctor",
       "example_en": "I need to see a doctor.",
       "example_pt": "Eu preciso ver um médico.",
       "key": "doctor",
       "part_of_speech": "noun",
       "pt": "médico"
      },
      {
       "crossword_clue": "A person who cares for sick people",
       "distractors_en": [
        "lawyer",
        "baker",
        "guard"
       ],
       "distractors_pt": [
        "advogado",
        "padeiro",
        "guarda"
       ],
       "emoji": null,
       "en": "nurse",
       "example_en": "The nurse gives me medicine.",
       "example_pt": "O enfermeiro me dá remédio.",
       "key": "nurse",
       "part_of_speech": "noun",
       "pt": "enfermeiro"
      },
      {
       "crossword_clue": "A person who cooks in a restaurant",
       "distractors_en": [
        "baker",
        "butcher",
        "cashier"
       ],
       "distractors_pt": [
        "padeiro",
        "açougueiro",
        "caixa"
       ],
       "emoji": "1f9d1-200d-1f373",
       "en": "chef",
       "example_en": "The chef makes great pasta.",
       "example_pt": "O cozinheiro faz um macarrão ótimo.",
       "key": "chef",
       "part_of_speech": "noun",
       "pt": "cozinheiro"
      },
      {
       "crossword_clue": "A person who works on a farm",
       "distractors_en": [
        "baker",
        "miner",
        "fisher"
       ],
       "distractors_pt": [
        "padeiro",
        "mineiro",
        "pescador"
       ],
       "emoji": "1f9d1-200d-1f33e",
       "en": "farmer",
       "example_en": "The farmer grows corn.",
       "example_pt": "O fazendeiro planta milho.",
       "key": "farmer",
       "part_of_speech": "noun",
       "pt": "fazendeiro"
      },
      {
       "crossword_clue": "A person who flies a plane",
       "distractors_en": [
        "sailor",
        "guide",
        "guard"
       ],
       "distractors_pt": [
        "marinheiro",
        "guia",
        "guarda"
       ],
       "emoji": "1f9d1-200d-2708-fe0f",
       "en": "pilot",
       "example_en": "The pilot flies the plane.",
       "example_pt": "O piloto pilota o avião.",
       "key": "pilot",
       "part_of_speech": "noun",
       "pt": "piloto"
      },
      {
       "crossword_clue": "A person who sings songs",
       "distractors_en": [
        "dancer",
        "actor",
        "writer"
       ],
       "distractors_pt": [
        "dançarino",
        "ator",
        "escritor"
       ],
       "emoji": "1f9d1-200d-1f3a4",
       "en": "singer",
       "example_en": "My sister is a singer.",
       "example_pt": "Minha irmã é cantora.",
       "key": "singer",
       "part_of_speech": "noun",
       "pt": "cantor"
      },
      {
       "crossword_clue": "A person whose job is to drive",
       "distractors_en": [
        "sailor",
        "cashier",
        "guard"
       ],
       "distractors_pt": [
        "marinheiro",
        "caixa",
        "guarda"
       ],
       "emoji": null,
       "en": "driver",
       "example_en": "The bus driver is nice.",
       "example_pt": "O motorista do ônibus é legal.",
       "key": "driver",
       "part_of_speech": "noun",
       "pt": "motorista"
      },
      {
       "crossword_clue": "A person who serves food in a restaurant",
       "distractors_en": [
        "cashier",
        "cook",
        "guard"
       ],
       "distractors_pt": [
        "caixa",
        "cozinheiro",
        "guarda"
       ],
       "emoji": null,
       "en": "waiter",
       "example_en": "The waiter brings our food.",
       "example_pt": "O garçom traz nossa comida.",
       "key": "waiter",
       "part_of_speech": "noun",
       "pt": "garçom"
      },
      {
       "crossword_clue": "A doctor for your teeth",
       "distractors_en": [
        "lawyer",
        "baker",
        "judge"
       ],
       "distractors_pt": [
        "advogado",
        "padeiro",
        "juiz"
       ],
       "emoji": null,
       "en": "dentist",
       "example_en": "I go to the dentist twice a year.",
       "example_pt": "Eu vou ao dentista duas vezes por ano.",
       "key": "dentist",
       "part_of_speech": "noun",
       "pt": "dentista"
      },
      {
       "crossword_clue": "A person who puts out fires",
       "distractors_en": [
        "soldier",
        "guard",
        "lifeguard"
       ],
       "distractors_pt": [
        "soldado",
        "guarda",
        "salva-vidas"
       ],
       "emoji": "1f9d1-200d-1f692",
       "en": "firefighter",
       "example_en": "The firefighter saves the cat.",
       "example_pt": "O bombeiro salva o gato.",
       "key": "firefighter",
       "part_of_speech": "noun",
       "pt": "bombeiro"
      }
     ]
    },
    {
     "key": "l2-s08",
     "position": 8,
     "sentences": [
      {
       "en": "I have no money.",
       "key": "l2-s08-x1",
       "position": 1,
       "pt": "Eu não tenho dinheiro.",
       "target_word_key": "money"
      },
      {
       "en": "The price is very good.",
       "key": "l2-s08-x2",
       "position": 2,
       "pt": "O preço está muito bom.",
       "target_word_key": "price"
      },
      {
       "en": "How much do I pay?",
       "key": "l2-s08-x3",
       "position": 3,
       "pt": "Quanto eu pago?",
       "target_word_key": "pay"
      },
      {
       "en": "This bag is very heavy.",
       "key": "l2-s08-x4",
       "position": 4,
       "pt": "Esta sacola está muito pesada.",
       "target_word_key": "bag"
      },
      {
       "en": "I buy bread at the market.",
       "key": "l2-s08-x5",
       "position": 5,
       "pt": "Eu compro pão no mercado.",
       "target_word_key": "buy"
      }
     ],
     "title": "Compras e dinheiro",
     "words": [
      {
       "crossword_clue": "You use it to buy things",
       "distractors_en": [
        "gold",
        "time",
        "paper"
       ],
       "distractors_pt": [
        "ouro",
        "tempo",
        "papel"
       ],
       "emoji": "1f4b0",
       "en": "money",
       "example_en": "I don't have much money.",
       "example_pt": "Eu não tenho muito dinheiro.",
       "key": "money",
       "part_of_speech": "noun",
       "pt": "dinheiro"
      },
      {
       "crossword_clue": "Small round metal money",
       "distractors_en": [
        "button",
        "ring",
        "stamp"
       ],
       "distractors_pt": [
        "botão",
        "anel",
        "selo"
       ],
       "emoji": "1fa99",
       "en": "coin",
       "example_en": "I find a coin on the floor.",
       "example_pt": "Eu acho uma moeda no chão.",
       "key": "coin",
       "part_of_speech": "noun",
       "pt": "moeda"
      },
      {
       "crossword_clue": "A small plastic thing you use to pay",
       "distractors_en": [
        "coin",
        "ticket",
        "stamp"
       ],
       "distractors_pt": [
        "moeda",
        "ingresso",
        "selo"
       ],
       "emoji": "1f4b3",
       "en": "card",
       "example_en": "Can I pay by card?",
       "example_pt": "Posso pagar com cartão?",
       "key": "card",
       "part_of_speech": "noun",
       "pt": "cartão"
      },
      {
       "crossword_clue": "You push it in a supermarket",
       "distractors_en": [
        "basket",
        "box",
        "tray"
       ],
       "distractors_pt": [
        "cesta",
        "caixa",
        "bandeja"
       ],
       "emoji": "1f6d2",
       "en": "cart",
       "example_en": "The cart is full of food.",
       "example_pt": "O carrinho está cheio de comida.",
       "key": "cart",
       "part_of_speech": "noun",
       "pt": "carrinho"
      },
      {
       "crossword_clue": "You carry the things you buy in it",
       "distractors_en": [
        "box",
        "basket",
        "can"
       ],
       "distractors_pt": [
        "caixa",
        "cesta",
        "lata"
       ],
       "emoji": "1f6cd",
       "en": "bag",
       "example_en": "Put the fruit in this bag.",
       "example_pt": "Coloque a fruta nesta sacola.",
       "key": "bag",
       "part_of_speech": "noun",
       "pt": "sacola"
      },
      {
       "crossword_clue": "How much money something costs",
       "distractors_en": [
        "size",
        "color",
        "brand"
       ],
       "distractors_pt": [
        "tamanho",
        "cor",
        "marca"
       ],
       "emoji": null,
       "en": "price",
       "example_en": "What is the price of this shirt?",
       "example_pt": "Qual é o preço desta camisa?",
       "key": "price",
       "part_of_speech": "noun",
       "pt": "preço"
      },
      {
       "crossword_clue": "Get something by paying money",
       "distractors_en": [
        "sell",
        "rent",
        "borrow"
       ],
       "distractors_pt": [
        "vender",
        "alugar",
        "pegar emprestado"
       ],
       "emoji": null,
       "en": "buy",
       "example_en": "I want to buy a new phone.",
       "example_pt": "Eu quero comprar um celular novo.",
       "key": "buy",
       "part_of_speech": "verb",
       "pt": "comprar"
      },
      {
       "crossword_clue": "Give money for something",
       "distractors_en": [
        "sell",
        "lend",
        "owe"
       ],
       "distractors_pt": [
        "vender",
        "emprestar",
        "dever"
       ],
       "emoji": null,
       "en": "pay",
       "example_en": "I pay the rent every month.",
       "example_pt": "Eu pago o aluguel todo mês.",
       "key": "pay",
       "part_of_speech": "verb",
       "pt": "pagar"
      },
      {
       "crossword_clue": "It does not cost much money",
       "distractors_en": [
        "expensive",
        "new",
        "rich"
       ],
       "distractors_pt": [
        "caro",
        "novo",
        "rico"
       ],
       "emoji": null,
       "en": "cheap",
       "example_en": "These shoes are cheap.",
       "example_pt": "Estes sapatos são baratos.",
       "key": "cheap",
       "part_of_speech": "adjective",
       "pt": "barato"
      },
      {
       "crossword_clue": "It costs a lot of money",
       "distractors_en": [
        "cheap",
        "old",
        "free"
       ],
       "distractors_pt": [
        "barato",
        "velho",
        "grátis"
       ],
       "emoji": null,
       "en": "expensive",
       "example_en": "That car is too expensive.",
       "example_pt": "Aquele carro é caro demais.",
       "key": "expensive",
       "part_of_speech": "adjective",
       "pt": "caro"
      }
     ]
    },
    {
     "key": "l2-s09",
     "position": 9,
     "sentences": [
      {
       "en": "The kids look very happy.",
       "key": "l2-s09-x1",
       "position": 1,
       "pt": "As crianças parecem muito felizes.",
       "target_word_key": "happy"
      },
      {
       "en": "The movie is sad.",
       "key": "l2-s09-x2",
       "position": 2,
       "pt": "O filme é triste.",
       "target_word_key": "sad"
      },
      {
       "en": "Are you angry with me?",
       "key": "l2-s09-x3",
       "position": 3,
       "pt": "Você está bravo comigo?",
       "target_word_key": "angry"
      },
      {
       "en": "My legs are tired.",
       "key": "l2-s09-x4",
       "position": 4,
       "pt": "Minhas pernas estão cansadas.",
       "target_word_key": "tired"
      },
      {
       "en": "The dog is very calm.",
       "key": "l2-s09-x5",
       "position": 5,
       "pt": "O cachorro está muito calmo.",
       "target_word_key": "calm"
      }
     ],
     "title": "Sentimentos",
     "words": [
      {
       "crossword_clue": "How you feel on a very good day",
       "distractors_en": [
        "sad",
        "angry",
        "bored"
       ],
       "distractors_pt": [
        "triste",
        "bravo",
        "entediado"
       ],
       "emoji": "1f600",
       "en": "happy",
       "example_en": "I am happy to see you.",
       "example_pt": "Estou feliz em ver você.",
       "key": "happy",
       "part_of_speech": "adjective",
       "pt": "feliz"
      },
      {
       "crossword_clue": "How you feel when you want to cry",
       "distractors_en": [
        "happy",
        "calm",
        "proud"
       ],
       "distractors_pt": [
        "feliz",
        "calmo",
        "orgulhoso"
       ],
       "emoji": "2639",
       "en": "sad",
       "example_en": "Why are you sad?",
       "example_pt": "Por que você está triste?",
       "key": "sad",
       "part_of_speech": "adjective",
       "pt": "triste"
      },
      {
       "crossword_clue": "How you feel when someone is unfair",
       "distractors_en": [
        "happy",
        "calm",
        "shy"
       ],
       "distractors_pt": [
        "feliz",
        "calmo",
        "tímido"
       ],
       "emoji": "1f620",
       "en": "angry",
       "example_en": "My dad is angry with me.",
       "example_pt": "Meu pai está bravo comigo.",
       "key": "angry",
       "part_of_speech": "adjective",
       "pt": "bravo"
      },
      {
       "crossword_clue": "How you feel when you need to sleep",
       "distractors_en": [
        "hungry",
        "happy",
        "busy"
       ],
       "distractors_pt": [
        "com fome",
        "feliz",
        "ocupado"
       ],
       "emoji": "1f62b",
       "en": "tired",
       "example_en": "I am tired after work.",
       "example_pt": "Estou cansado depois do trabalho.",
       "key": "tired",
       "part_of_speech": "adjective",
       "pt": "cansado"
      },
      {
       "crossword_clue": "How you feel in a horror movie",
       "distractors_en": [
        "brave",
        "happy",
        "bored"
       ],
       "distractors_pt": [
        "corajoso",
        "feliz",
        "entediado"
       ],
       "emoji": "1f628",
       "en": "scared",
       "example_en": "The child is scared of the dark.",
       "example_pt": "A criança tem medo do escuro.",
       "key": "scared",
       "part_of_speech": "adjective",
       "pt": "com medo"
      },
      {
       "crossword_clue": "How you feel when nothing is fun",
       "distractors_en": [
        "busy",
        "happy",
        "scared"
       ],
       "distractors_pt": [
        "ocupado",
        "feliz",
        "com medo"
       ],
       "emoji": null,
       "en": "bored",
       "example_en": "I am bored at home.",
       "example_pt": "Estou entediado em casa.",
       "key": "bored",
       "part_of_speech": "adjective",
       "pt": "entediado"
      },
      {
       "crossword_clue": "How you feel when you do not expect something",
       "distractors_en": [
        "bored",
        "tired",
        "calm"
       ],
       "distractors_pt": [
        "entediado",
        "cansado",
        "calmo"
       ],
       "emoji": "1f632",
       "en": "surprised",
       "example_en": "She is surprised by the gift.",
       "example_pt": "Ela está surpresa com o presente.",
       "key": "surprised",
       "part_of_speech": "adjective",
       "pt": "surpreso"
      },
      {
       "crossword_clue": "How you feel when something bad may happen",
       "distractors_en": [
        "relaxed",
        "happy",
        "bored"
       ],
       "distractors_pt": [
        "relaxado",
        "feliz",
        "entediado"
       ],
       "emoji": "1f61f",
       "en": "worried",
       "example_en": "Mom is worried about the test.",
       "example_pt": "A mãe está preocupada com a prova.",
       "key": "worried",
       "part_of_speech": "adjective",
       "pt": "preocupado"
      },
      {
       "crossword_clue": "A very strong feeling for someone",
       "distractors_en": [
        "hate",
        "fear",
        "anger"
       ],
       "distractors_pt": [
        "ódio",
        "medo",
        "raiva"
       ],
       "emoji": "2764",
       "en": "love",
       "example_en": "Their love is very strong.",
       "example_pt": "O amor deles é muito forte.",
       "key": "love",
       "part_of_speech": "noun",
       "pt": "amor"
      },
      {
       "crossword_clue": "Not worried, angry or excited",
       "distractors_en": [
        "nervous",
        "angry",
        "excited"
       ],
       "distractors_pt": [
        "nervoso",
        "bravo",
        "animado"
       ],
       "emoji": null,
       "en": "calm",
       "example_en": "Stay calm and breathe.",
       "example_pt": "Fique calmo e respire.",
       "key": "calm",
       "part_of_speech": "adjective",
       "pt": "calmo"
      }
     ]
    },
    {
     "key": "l2-s10",
     "position": 10,
     "sentences": [
      {
       "en": "The coffee is hot.",
       "key": "l2-s10-x1",
       "position": 1,
       "pt": "O café está quente.",
       "target_word_key": "hot"
      },
      {
       "en": "My hands are cold.",
       "key": "l2-s10-x2",
       "position": 2,
       "pt": "Minhas mãos estão frias.",
       "target_word_key": "cold"
      },
      {
       "en": "This is a big house.",
       "key": "l2-s10-x3",
       "position": 3,
       "pt": "Esta é uma casa grande.",
       "target_word_key": "big"
      },
      {
       "en": "Our car is very old.",
       "key": "l2-s10-x4",
       "position": 4,
       "pt": "Nosso carro é muito velho.",
       "target_word_key": "old"
      },
      {
       "en": "The bus is very fast.",
       "key": "l2-s10-x5",
       "position": 5,
       "pt": "O ônibus é muito rápido.",
       "target_word_key": "fast"
      }
     ],
     "title": "Opostos",
     "words": [
      {
       "crossword_clue": "Like fire or the summer sun",
       "distractors_en": [
        "cold",
        "wet",
        "dry"
       ],
       "distractors_pt": [
        "frio",
        "molhado",
        "seco"
       ],
       "emoji": "1f975",
       "en": "hot",
       "example_en": "The soup is too hot.",
       "example_pt": "A sopa está quente demais.",
       "key": "hot",
       "part_of_speech": "adjective",
       "pt": "quente"
      },
      {
       "crossword_clue": "Like ice or snow",
       "distractors_en": [
        "hot",
        "warm",
        "dry"
       ],
       "distractors_pt": [
        "quente",
        "morno",
        "seco"
       ],
       "emoji": "1f976",
       "en": "cold",
       "example_en": "The water in the pool is cold.",
       "example_pt": "A água da piscina está fria.",
       "key": "cold",
       "part_of_speech": "adjective",
       "pt": "frio"
      },
      {
       "crossword_clue": "Toward the sky",
       "distractors_en": [
        "down",
        "back",
        "away"
       ],
       "distractors_pt": [
        "para baixo",
        "para trás",
        "para longe"
       ],
       "emoji": "2b06",
       "en": "up",
       "example_en": "Look up at the sky.",
       "example_pt": "Olhe para cima, para o céu.",
       "key": "up",
       "part_of_speech": "adverb",
       "pt": "para cima"
      },
      {
       "crossword_clue": "Toward the floor",
       "distractors_en": [
        "up",
        "out",
        "away"
       ],
       "distractors_pt": [
        "para cima",
        "para fora",
        "para longe"
       ],
       "emoji": "2b07",
       "en": "down",
       "example_en": "Look down at your feet.",
       "example_pt": "Olhe para baixo, para os seus pés.",
       "key": "down",
       "part_of_speech": "adverb",
       "pt": "para baixo"
      },
      {
       "crossword_clue": "Large in size, like an elephant",
       "distractors_en": [
        "small",
        "short",
        "thin"
       ],
       "distractors_pt": [
        "pequeno",
        "baixo",
        "magro"
       ],
       "emoji": null,
       "en": "big",
       "example_en": "They have a big dog.",
       "example_pt": "Eles têm um cachorro grande.",
       "key": "big",
       "part_of_speech": "adjective",
       "pt": "grande"
      },
      {
       "crossword_clue": "Little in size, like a mouse",
       "distractors_en": [
        "big",
        "tall",
        "wide"
       ],
       "distractors_pt": [
        "grande",
        "alto",
        "largo"
       ],
       "emoji": null,
       "en": "small",
       "example_en": "I live in a small town.",
       "example_pt": "Eu moro numa cidade pequena.",
       "key": "small",
       "part_of_speech": "adjective",
       "pt": "pequeno"
      },
      {
       "crossword_clue": "Just made or just bought",
       "distractors_en": [
        "old",
        "used",
        "broken"
       ],
       "distractors_pt": [
        "velho",
        "usado",
        "quebrado"
       ],
       "emoji": null,
       "en": "new",
       "example_en": "I have a new phone.",
       "example_pt": "Eu tenho um celular novo.",
       "key": "new",
       "part_of_speech": "adjective",
       "pt": "novo"
      },
      {
       "crossword_clue": "It has been around for many years",
       "distractors_en": [
        "young",
        "new",
        "modern"
       ],
       "distractors_pt": [
        "jovem",
        "novo",
        "moderno"
       ],
       "emoji": null,
       "en": "old",
       "example_en": "My grandma has an old car.",
       "example_pt": "Minha avó tem um carro velho.",
       "key": "old",
       "part_of_speech": "adjective",
       "pt": "velho"
      },
      {
       "crossword_clue": "Moving at a high speed",
       "distractors_en": [
        "slow",
        "lazy",
        "late"
       ],
       "distractors_pt": [
        "lento",
        "preguiçoso",
        "atrasado"
       ],
       "emoji": null,
       "en": "fast",
       "example_en": "A cheetah is very fast.",
       "example_pt": "Um guepardo é muito rápido.",
       "key": "fast",
       "part_of_speech": "adjective",
       "pt": "rápido"
      },
      {
       "crossword_clue": "Not quick, like a snail",
       "distractors_en": [
        "fast",
        "early",
        "strong"
       ],
       "distractors_pt": [
        "rápido",
        "cedo",
        "forte"
       ],
       "emoji": null,
       "en": "slow",
       "example_en": "The turtle is slow.",
       "example_pt": "A tartaruga é lenta.",
       "key": "slow",
       "part_of_speech": "adjective",
       "pt": "lento"
      }
     ]
    },
    {
     "key": "l2-s11",
     "position": 11,
     "sentences": [
      {
       "en": "The toy is under the bed.",
       "key": "l2-s11-x1",
       "position": 1,
       "pt": "O brinquedo está embaixo da cama.",
       "target_word_key": "toy"
      },
      {
       "en": "Can you play the guitar?",
       "key": "l2-s11-x2",
       "position": 2,
       "pt": "Você sabe tocar violão?",
       "target_word_key": "guitar"
      },
      {
       "en": "Let's dance together!",
       "key": "l2-s11-x3",
       "position": 3,
       "pt": "Vamos dançar juntos!",
       "target_word_key": "dance"
      },
      {
       "en": "The music is too loud.",
       "key": "l2-s11-x4",
       "position": 4,
       "pt": "A música está alta demais.",
       "target_word_key": "music"
      },
      {
       "en": "She likes to sing.",
       "key": "l2-s11-x5",
       "position": 5,
       "pt": "Ela gosta de cantar.",
       "target_word_key": "sing"
      }
     ],
     "title": "Música e diversão",
     "words": [
      {
       "crossword_clue": "Sounds that people play and sing",
       "distractors_en": [
        "noise",
        "news",
        "art"
       ],
       "distractors_pt": [
        "barulho",
        "notícia",
        "arte"
       ],
       "emoji": "1f3b5",
       "en": "music",
       "example_en": "I listen to music in the car.",
       "example_pt": "Eu ouço música no carro.",
       "key": "music",
       "part_of_speech": "noun",
       "pt": "música"
      },
      {
       "crossword_clue": "Something that children play with",
       "distractors_en": [
        "ball",
        "game",
        "gift"
       ],
       "distractors_pt": [
        "bola",
        "jogo",
        "presente"
       ],
       "emoji": "1f9f8",
       "en": "toy",
       "example_en": "The baby plays with a toy.",
       "example_pt": "O bebê brinca com um brinquedo.",
       "key": "toy",
       "part_of_speech": "noun",
       "pt": "brinquedo"
      },
      {
       "crossword_clue": "It has six strings and you play it",
       "distractors_en": [
        "violin",
        "flute",
        "harp"
       ],
       "distractors_pt": [
        "violino",
        "flauta",
        "harpa"
       ],
       "emoji": "1f3b8",
       "en": "guitar",
       "example_en": "He plays the guitar at parties.",
       "example_pt": "Ele toca violão nas festas.",
       "key": "guitar",
       "part_of_speech": "noun",
       "pt": "violão"
      },
      {
       "crossword_clue": "A big instrument with black and white keys",
       "distractors_en": [
        "organ",
        "flute",
        "violin"
       ],
       "distractors_pt": [
        "órgão",
        "flauta",
        "violino"
       ],
       "emoji": "1f3b9",
       "en": "piano",
       "example_en": "My sister plays the piano.",
       "example_pt": "Minha irmã toca piano.",
       "key": "piano",
       "part_of_speech": "noun",
       "pt": "piano"
      },
      {
       "crossword_clue": "You hit it with sticks to make a beat",
       "distractors_en": [
        "bell",
        "flute",
        "horn"
       ],
       "distractors_pt": [
        "sino",
        "flauta",
        "corneta"
       ],
       "emoji": "1f941",
       "en": "drum",
       "example_en": "The boy hits the drum.",
       "example_pt": "O menino bate no tambor.",
       "key": "drum",
       "part_of_speech": "noun",
       "pt": "tambor"
      },
      {
       "crossword_clue": "Move your body to music",
       "distractors_en": [
        "sing",
        "jump",
        "clap"
       ],
       "distractors_pt": [
        "cantar",
        "pular",
        "bater palmas"
       ],
       "emoji": "1f483",
       "en": "dance",
       "example_en": "Do you want to dance?",
       "example_pt": "Você quer dançar?",
       "key": "dance",
       "part_of_speech": "verb",
       "pt": "dançar"
      },
      {
       "crossword_clue": "Make music with your voice",
       "distractors_en": [
        "dance",
        "shout",
        "whistle"
       ],
       "distractors_pt": [
        "dançar",
        "gritar",
        "assobiar"
       ],
       "emoji": null,
       "en": "sing",
       "example_en": "Birds sing in the morning.",
       "example_pt": "Os pássaros cantam de manhã.",
       "key": "sing",
       "part_of_speech": "verb",
       "pt": "cantar"
      },
      {
       "crossword_clue": "A toy that flies on a long string",
       "distractors_en": [
        "balloon",
        "ball",
        "bubble"
       ],
       "distractors_pt": [
        "balão",
        "bola",
        "bolha"
       ],
       "emoji": "1fa81",
       "en": "kite",
       "example_en": "The kite flies high in the sky.",
       "example_pt": "A pipa voa alto no céu.",
       "key": "kite",
       "part_of_speech": "noun",
       "pt": "pipa"
      },
      {
       "crossword_clue": "A group of people who play music together",
       "distractors_en": [
        "team",
        "crowd",
        "class"
       ],
       "distractors_pt": [
        "equipe",
        "multidão",
        "turma"
       ],
       "emoji": null,
       "en": "band",
       "example_en": "My brother plays in a band.",
       "example_pt": "Meu irmão toca numa banda.",
       "key": "band",
       "part_of_speech": "noun",
       "pt": "banda"
      },
      {
       "crossword_clue": "A good time when you enjoy yourself",
       "distractors_en": [
        "work",
        "pain",
        "noise"
       ],
       "distractors_pt": [
        "trabalho",
        "dor",
        "barulho"
       ],
       "emoji": null,
       "en": "fun",
       "example_en": "We have fun at the beach.",
       "example_pt": "Nós nos divertimos na praia.",
       "key": "fun",
       "part_of_speech": "noun",
       "pt": "diversão"
      }
     ]
    },
    {
     "key": "l2-s12",
     "position": 12,
     "sentences": [
      {
       "en": "Where is my phone?",
       "key": "l2-s12-x1",
       "position": 1,
       "pt": "Onde está meu celular?",
       "target_word_key": "phone"
      },
      {
       "en": "This box is very heavy.",
       "key": "l2-s12-x2",
       "position": 2,
       "pt": "Esta caixa é muito pesada.",
       "target_word_key": "box"
      },
      {
       "en": "I like your new glasses.",
       "key": "l2-s12-x3",
       "position": 3,
       "pt": "Eu gosto dos seus óculos novos.",
       "target_word_key": "glasses"
      },
      {
       "en": "The mirror is on the wall.",
       "key": "l2-s12-x4",
       "position": 4,
       "pt": "O espelho está na parede.",
       "target_word_key": "mirror"
      },
      {
       "en": "My camera is very old.",
       "key": "l2-s12-x5",
       "position": 5,
       "pt": "Minha câmera é muito velha.",
       "target_word_key": "camera"
      }
     ],
     "title": "Objetos e aparelhos",
     "words": [
      {
       "crossword_clue": "You use it to call and send messages",
       "distractors_en": [
        "tablet",
        "radio",
        "remote"
       ],
       "distractors_pt": [
        "tablet",
        "rádio",
        "controle"
       ],
       "emoji": "1f4f1",
       "en": "phone",
       "example_en": "My phone has no battery.",
       "example_pt": "Meu celular está sem bateria.",
       "key": "phone",
       "part_of_speech": "noun",
       "pt": "celular"
      },
      {
       "crossword_clue": "You take photos with it",
       "distractors_en": [
        "radio",
        "mirror",
        "lamp"
       ],
       "distractors_pt": [
        "rádio",
        "espelho",
        "luminária"
       ],
       "emoji": "1f4f7",
       "en": "camera",
       "example_en": "Take a photo with my camera.",
       "example_pt": "Tire uma foto com a minha câmera.",
       "key": "camera",
       "part_of_speech": "noun",
       "pt": "câmera"
      },
      {
       "crossword_clue": "You listen to music and news on it",
       "distractors_en": [
        "phone",
        "clock",
        "camera"
       ],
       "distractors_pt": [
        "celular",
        "relógio",
        "câmera"
       ],
       "emoji": "1f4fb",
       "en": "radio",
       "example_en": "Dad listens to the radio in the car.",
       "example_pt": "O pai ouve rádio no carro.",
       "key": "radio",
       "part_of_speech": "noun",
       "pt": "rádio"
      },
      {
       "crossword_clue": "It keeps you dry in the rain",
       "distractors_en": [
        "raincoat",
        "hat",
        "fan"
       ],
       "distractors_pt": [
        "capa de chuva",
        "chapéu",
        "leque"
       ],
       "emoji": "2602",
       "en": "umbrella",
       "example_en": "Take an umbrella, it may rain.",
       "example_pt": "Leve um guarda-chuva, pode chover.",
       "key": "umbrella",
       "part_of_speech": "noun",
       "pt": "guarda-chuva"
      },
      {
       "crossword_clue": "It gives power to a toy or a phone",
       "distractors_en": [
        "cable",
        "bulb",
        "switch"
       ],
       "distractors_pt": [
        "cabo",
        "lâmpada",
        "interruptor"
       ],
       "emoji": "1f50b",
       "en": "battery",
       "example_en": "The battery is low.",
       "example_pt": "A bateria está fraca.",
       "key": "battery",
       "part_of_speech": "noun",
       "pt": "bateria"
      },
      {
       "crossword_clue": "A tool with two blades for cutting paper",
       "distractors_en": [
        "tape",
        "glue",
        "needle"
       ],
       "distractors_pt": [
        "fita",
        "cola",
        "agulha"
       ],
       "emoji": "2702",
       "en": "scissors",
       "example_en": "Cut the paper with scissors.",
       "example_pt": "Corte o papel com a tesoura.",
       "key": "scissors",
       "part_of_speech": "noun",
       "pt": "tesoura"
      },
      {
       "crossword_clue": "A square container made of paper or wood",
       "distractors_en": [
        "bag",
        "can",
        "basket"
       ],
       "distractors_pt": [
        "sacola",
        "lata",
        "cesta"
       ],
       "emoji": "1f4e6",
       "en": "box",
       "example_en": "The shoes are in a box.",
       "example_pt": "Os sapatos estão numa caixa.",
       "key": "box",
       "part_of_speech": "noun",
       "pt": "caixa"
      },
      {
       "crossword_clue": "You wear them on your nose to see better",
       "distractors_en": [
        "gloves",
        "earrings",
        "keys"
       ],
       "distractors_pt": [
        "luvas",
        "brincos",
        "chaves"
       ],
       "emoji": "1f453",
       "en": "glasses",
       "example_en": "I need my glasses to read.",
       "example_pt": "Eu preciso dos meus óculos para ler.",
       "key": "glasses",
       "part_of_speech": "noun",
       "pt": "óculos"
      },
      {
       "crossword_clue": "You see yourself in it",
       "distractors_en": [
        "window",
        "picture",
        "screen"
       ],
       "distractors_pt": [
        "janela",
        "quadro",
        "tela"
       ],
       "emoji": "1fa9e",
       "en": "mirror",
       "example_en": "She looks in the mirror.",
       "example_pt": "Ela se olha no espelho.",
       "key": "mirror",
       "part_of_speech": "noun",
       "pt": "espelho"
      },
      {
       "crossword_clue": "It gives light when you burn it",
       "distractors_en": [
        "lamp",
        "match",
        "torch"
       ],
       "distractors_pt": [
        "luminária",
        "fósforo",
        "lanterna"
       ],
       "emoji": "1f56f",
       "en": "candle",
       "example_en": "Light the candle, please.",
       "example_pt": "Acenda a vela, por favor.",
       "key": "candle",
       "part_of_speech": "noun",
       "pt": "vela"
      }
     ]
    }
   ]
  },
  {
   "level": {
    "cefr": "A2",
    "code": "L3",
    "description": "Viagem, saúde, trabalho e tecnologia.",
    "position": 3,
    "title": "Ganhando confiança"
   },
   "schema_version": "1.1.0",
   "stages": [
    {
     "key": "l3-s01",
     "position": 1,
     "sentences": [
      {
       "en": "I lost my suitcase.",
       "key": "l3-s01-x1",
       "position": 1,
       "pt": "Eu perdi minha mala.",
       "target_word_key": "suitcase"
      },
      {
       "en": "The hotel has a big pool.",
       "key": "l3-s01-x2",
       "position": 2,
       "pt": "O hotel tem uma piscina grande.",
       "target_word_key": "hotel"
      },
      {
       "en": "Is the beach far from here?",
       "key": "l3-s01-x3",
       "position": 3,
       "pt": "A praia fica longe daqui?",
       "target_word_key": "beach"
      },
      {
       "en": "We bought a new map.",
       "key": "l3-s01-x4",
       "position": 4,
       "pt": "Nós compramos um mapa novo.",
       "target_word_key": "map"
      },
      {
       "en": "How was your trip?",
       "key": "l3-s01-x5",
       "position": 5,
       "pt": "Como foi sua viagem?",
       "target_word_key": "trip"
      }
     ],
     "title": "Viagem",
     "words": [
      {
       "crossword_clue": "Go from one place to another, often far",
       "distractors_en": [
        "stay",
        "rest",
        "wait"
       ],
       "distractors_pt": [
        "ficar",
        "descansar",
        "esperar"
       ],
       "emoji": null,
       "en": "travel",
       "example_en": "We travel by train every summer.",
       "example_pt": "Nós viajamos de trem todo verão.",
       "key": "travel",
       "part_of_speech": "verb",
       "pt": "viajar"
      },
      {
       "crossword_clue": "A journey you take for fun or for work",
       "distractors_en": [
        "meeting",
        "party",
        "class"
       ],
       "distractors_pt": [
        "reunião",
        "festa",
        "aula"
       ],
       "emoji": null,
       "en": "trip",
       "example_en": "Our trip to the beach was great.",
       "example_pt": "Nossa viagem para a praia foi ótima.",
       "key": "trip",
       "part_of_speech": "noun",
       "pt": "viagem"
      },
      {
       "crossword_clue": "A bag with a handle for your clothes",
       "distractors_en": [
        "backpack",
        "wallet",
        "basket"
       ],
       "distractors_pt": [
        "mochila",
        "carteira",
        "cesta"
       ],
       "emoji": "1f9f3",
       "en": "suitcase",
       "example_en": "My suitcase is too heavy.",
       "example_pt": "Minha mala está pesada demais.",
       "key": "suitcase",
       "part_of_speech": "noun",
       "pt": "mala"
      },
      {
       "crossword_clue": "A drawing that shows streets and places",
       "distractors_en": [
        "guide",
        "sign",
        "list"
       ],
       "distractors_pt": [
        "guia",
        "placa",
        "lista"
       ],
       "emoji": "1f5fa",
       "en": "map",
       "example_en": "Can you show me on the map?",
       "example_pt": "Você pode me mostrar no mapa?",
       "key": "map",
       "part_of_speech": "noun",
       "pt": "mapa"
      },
      {
       "crossword_clue": "A place where you pay to sleep on a trip",
       "distractors_en": [
        "hostel",
        "camp",
        "airport"
       ],
       "distractors_pt": [
        "albergue",
        "acampamento",
        "aeroporto"
       ],
       "emoji": "1f3e8",
       "en": "hotel",
       "example_en": "Our hotel is near the beach.",
       "example_pt": "Nosso hotel fica perto da praia.",
       "key": "hotel",
       "part_of_speech": "noun",
       "pt": "hotel"
      },
      {
       "crossword_clue": "Sand next to the sea",
       "distractors_en": [
        "pool",
        "park",
        "lake"
       ],
       "distractors_pt": [
        "piscina",
        "parque",
        "lago"
       ],
       "emoji": "1f3d6",
       "en": "beach",
       "example_en": "We walked on the beach at night.",
       "example_pt": "Nós caminhamos na praia à noite.",
       "key": "beach",
       "part_of_speech": "noun",
       "pt": "praia"
      },
      {
       "crossword_clue": "A small house made of cloth for camping",
       "distractors_en": [
        "cabin",
        "van",
        "boat"
       ],
       "distractors_pt": [
        "cabana",
        "van",
        "barco"
       ],
       "emoji": "26fa",
       "en": "tent",
       "example_en": "We slept in a tent.",
       "example_pt": "Nós dormimos numa barraca.",
       "key": "tent",
       "part_of_speech": "noun",
       "pt": "barraca"
      },
      {
       "crossword_clue": "A person who visits a place on vacation",
       "distractors_en": [
        "guide",
        "pilot",
        "guard"
       ],
       "distractors_pt": [
        "guia",
        "piloto",
        "guarda"
       ],
       "emoji": null,
       "en": "tourist",
       "example_en": "Every tourist needs a good map.",
       "example_pt": "Todo turista precisa de um bom mapa.",
       "key": "tourist",
       "part_of_speech": "noun",
       "pt": "turista"
      },
      {
       "crossword_clue": "Time off from work or school",
       "distractors_en": [
        "meeting",
        "exam",
        "job"
       ],
       "distractors_pt": [
        "reunião",
        "prova",
        "emprego"
       ],
       "emoji": null,
       "en": "vacation",
       "example_en": "We need a vacation.",
       "example_pt": "Nós precisamos de férias.",
       "key": "vacation",
       "part_of_speech": "noun",
       "pt": "férias"
      },
      {
       "crossword_clue": "It always points north",
       "distractors_en": [
        "clock",
        "map",
        "ruler"
       ],
       "distractors_pt": [
        "relógio",
        "mapa",
        "régua"
       ],
       "emoji": "1f9ed",
       "en": "compass",
       "example_en": "Use the compass to find north.",
       "example_pt": "Use a bússola para achar o norte.",
       "key": "compass",
       "part_of_speech": "noun",
       "pt": "bússola"
      }
     ]
    },
    {
     "key": "l3-s02",
     "position": 2,
     "sentences": [
      {
       "en": "My son is sick.",
       "key": "l3-s02-x1",
       "position": 1,
       "pt": "Meu filho está doente.",
       "target_word_key": "sick"
      },
      {
       "en": "Where is the medicine?",
       "key": "l3-s02-x2",
       "position": 2,
       "pt": "Onde está o remédio?",
       "target_word_key": "medicine"
      },
      {
       "en": "She has a bad fever.",
       "key": "l3-s02-x3",
       "position": 3,
       "pt": "Ela está com uma febre forte.",
       "target_word_key": "fever"
      },
      {
       "en": "The pain is very strong.",
       "key": "l3-s02-x4",
       "position": 4,
       "pt": "A dor está muito forte.",
       "target_word_key": "pain"
      },
      {
       "en": "I want to be healthy.",
       "key": "l3-s02-x5",
       "position": 5,
       "pt": "Eu quero ser saudável.",
       "target_word_key": "healthy"
      }
     ],
     "title": "Saúde",
     "words": [
      {
       "crossword_clue": "Not well, with a cold or the flu",
       "distractors_en": [
        "healthy",
        "hungry",
        "busy"
       ],
       "distractors_pt": [
        "saudável",
        "com fome",
        "ocupado"
       ],
       "emoji": "1f912",
       "en": "sick",
       "example_en": "I feel sick today.",
       "example_pt": "Eu me sinto doente hoje.",
       "key": "sick",
       "part_of_speech": "adjective",
       "pt": "doente"
      },
      {
       "crossword_clue": "You take it to feel better when you are ill",
       "distractors_en": [
        "vitamin",
        "candy",
        "water"
       ],
       "distractors_pt": [
        "vitamina",
        "bala",
        "água"
       ],
       "emoji": "1f48a",
       "en": "medicine",
       "example_en": "Take this medicine after lunch.",
       "example_pt": "Tome este remédio depois do almoço.",
       "key": "medicine",
       "part_of_speech": "noun",
       "pt": "remédio"
      },
      {
       "crossword_clue": "What you feel when you get hurt",
       "distractors_en": [
        "itch",
        "cut",
        "bruise"
       ],
       "distractors_pt": [
        "coceira",
        "corte",
        "hematoma"
       ],
       "emoji": null,
       "en": "pain",
       "example_en": "I have a pain in my back.",
       "example_pt": "Eu tenho uma dor nas costas.",
       "key": "pain",
       "part_of_speech": "noun",
       "pt": "dor"
      },
      {
       "crossword_clue": "Air that comes out of your throat with a noise",
       "distractors_en": [
        "sneeze",
        "fever",
        "yawn"
       ],
       "distractors_pt": [
        "espirro",
        "febre",
        "bocejo"
       ],
       "emoji": null,
       "en": "cough",
       "example_en": "He has a bad cough.",
       "example_pt": "Ele está com uma tosse forte.",
       "key": "cough",
       "part_of_speech": "noun",
       "pt": "tosse"
      },
      {
       "crossword_clue": "An illness with fever and a sore throat",
       "distractors_en": [
        "cut",
        "burn",
        "bruise"
       ],
       "distractors_pt": [
        "corte",
        "queimadura",
        "hematoma"
       ],
       "emoji": null,
       "en": "flu",
       "example_en": "Many people get the flu in winter.",
       "example_pt": "Muitas pessoas pegam gripe no inverno.",
       "key": "flu",
       "part_of_speech": "noun",
       "pt": "gripe"
      },
      {
       "crossword_clue": "When your body is too hot because you are ill",
       "distractors_en": [
        "cough",
        "sneeze",
        "itch"
       ],
       "distractors_pt": [
        "tosse",
        "espirro",
        "coceira"
       ],
       "emoji": null,
       "en": "fever",
       "example_en": "The baby has a high fever.",
       "example_pt": "O bebê está com febre alta.",
       "key": "fever",
       "part_of_speech": "noun",
       "pt": "febre"
      },
      {
       "crossword_clue": "You wear it on your face to stop germs",
       "distractors_en": [
        "glove",
        "scarf",
        "hat"
       ],
       "distractors_pt": [
        "luva",
        "cachecol",
        "chapéu"
       ],
       "emoji": "1f637",
       "en": "mask",
       "example_en": "Wear a mask when you are sick.",
       "example_pt": "Use máscara quando estiver doente.",
       "key": "mask",
       "part_of_speech": "noun",
       "pt": "máscara"
      },
      {
       "crossword_clue": "The red liquid in your body",
       "distractors_en": [
        "sweat",
        "tears",
        "water"
       ],
       "distractors_pt": [
        "suor",
        "lágrimas",
        "água"
       ],
       "emoji": "1fa78",
       "en": "blood",
       "example_en": "The nurse takes some blood.",
       "example_pt": "O enfermeiro tira um pouco de sangue.",
       "key": "blood",
       "part_of_speech": "noun",
       "pt": "sangue"
      },
      {
       "crossword_clue": "You put it on a cut to cover it",
       "distractors_en": [
        "cream",
        "pill",
        "tape"
       ],
       "distractors_pt": [
        "pomada",
        "comprimido",
        "fita"
       ],
       "emoji": "1fa79",
       "en": "bandage",
       "example_en": "Put a bandage on the cut.",
       "example_pt": "Coloque um curativo no corte.",
       "key": "bandage",
       "part_of_speech": "noun",
       "pt": "curativo"
      },
      {
       "crossword_clue": "Well and strong, not ill",
       "distractors_en": [
        "sick",
        "weak",
        "tired"
       ],
       "distractors_pt": [
        "doente",
        "fraco",
        "cansado"
       ],
       "emoji": null,
       "en": "healthy",
       "example_en": "Fruit is good for a healthy body.",
       "example_pt": "Fruta é boa para um corpo saudável.",
       "key": "healthy",
       "part_of_speech": "adjective",
       "pt": "saudável"
      }
     ]
    },
    {
     "key": "l3-s03",
     "position": 3,
     "sentences": [
      {
       "en": "I love my job.",
       "key": "l3-s03-x1",
       "position": 1,
       "pt": "Eu amo meu emprego.",
       "target_word_key": "job"
      },
      {
       "en": "The meeting is very long.",
       "key": "l3-s03-x2",
       "position": 2,
       "pt": "A reunião está muito longa.",
       "target_word_key": "meeting"
      },
      {
       "en": "Her boss works a lot.",
       "key": "l3-s03-x3",
       "position": 3,
       "pt": "O chefe dela trabalha muito.",
       "target_word_key": "boss"
      },
      {
       "en": "The printer is not working.",
       "key": "l3-s03-x4",
       "position": 4,
       "pt": "A impressora não está funcionando.",
       "target_word_key": "printer"
      },
      {
       "en": "Your folder is on my desk.",
       "key": "l3-s03-x5",
       "position": 5,
       "pt": "Sua pasta está na minha escrivaninha.",
       "target_word_key": "folder"
      }
     ],
     "title": "Trabalho",
     "words": [
      {
       "crossword_clue": "The work you do to earn money",
       "distractors_en": [
        "hobby",
        "school",
        "home"
       ],
       "distractors_pt": [
        "passatempo",
        "escola",
        "lar"
       ],
       "emoji": null,
       "en": "job",
       "example_en": "She has a new job.",
       "example_pt": "Ela tem um emprego novo.",
       "key": "job",
       "part_of_speech": "noun",
       "pt": "emprego"
      },
      {
       "crossword_clue": "A room where people work at desks",
       "distractors_en": [
        "kitchen",
        "garage",
        "factory"
       ],
       "distractors_pt": [
        "cozinha",
        "garagem",
        "fábrica"
       ],
       "emoji": null,
       "en": "office",
       "example_en": "Our office is on the fifth floor.",
       "example_pt": "Nosso escritório fica no quinto andar.",
       "key": "office",
       "part_of_speech": "noun",
       "pt": "escritório"
      },
      {
       "crossword_clue": "The person who tells you what to do at work",
       "distractors_en": [
        "client",
        "worker",
        "guest"
       ],
       "distractors_pt": [
        "cliente",
        "operário",
        "convidado"
       ],
       "emoji": null,
       "en": "boss",
       "example_en": "My boss is very nice.",
       "example_pt": "Meu chefe é muito legal.",
       "key": "boss",
       "part_of_speech": "noun",
       "pt": "chefe"
      },
      {
       "crossword_clue": "When people get together to talk about work",
       "distractors_en": [
        "party",
        "lesson",
        "trip"
       ],
       "distractors_pt": [
        "festa",
        "lição",
        "viagem"
       ],
       "emoji": null,
       "en": "meeting",
       "example_en": "The meeting starts at ten.",
       "example_pt": "A reunião começa às dez.",
       "key": "meeting",
       "part_of_speech": "noun",
       "pt": "reunião"
      },
      {
       "crossword_clue": "Money you get for your work",
       "distractors_en": [
        "bill",
        "rent",
        "tax"
       ],
       "distractors_pt": [
        "conta",
        "aluguel",
        "imposto"
       ],
       "emoji": null,
       "en": "salary",
       "example_en": "He gets his salary every month.",
       "example_pt": "Ele recebe o salário todo mês.",
       "key": "salary",
       "part_of_speech": "noun",
       "pt": "salário"
      },
      {
       "crossword_clue": "You keep papers inside it",
       "distractors_en": [
        "envelope",
        "drawer",
        "box"
       ],
       "distractors_pt": [
        "envelope",
        "gaveta",
        "caixa"
       ],
       "emoji": "1f4c1",
       "en": "folder",
       "example_en": "Put the papers in this folder.",
       "example_pt": "Coloque os papéis nesta pasta.",
       "key": "folder",
       "part_of_speech": "noun",
       "pt": "pasta"
      },
      {
       "crossword_clue": "A machine that puts words on paper",
       "distractors_en": [
        "scanner",
        "screen",
        "phone"
       ],
       "distractors_pt": [
        "scanner",
        "tela",
        "celular"
       ],
       "emoji": "1f5a8",
       "en": "printer",
       "example_en": "The printer is out of paper.",
       "example_pt": "A impressora está sem papel.",
       "key": "printer",
       "part_of_speech": "noun",
       "pt": "impressora"
      },
      {
       "crossword_clue": "A small bent wire that holds papers",
       "distractors_en": [
        "stapler",
        "pin",
        "tape"
       ],
       "distractors_pt": [
        "grampeador",
        "alfinete",
        "fita"
       ],
       "emoji": "1f4ce",
       "en": "paperclip",
       "example_en": "I need a paperclip for these pages.",
       "example_pt": "Eu preciso de um clipe para estas páginas.",
       "key": "paperclip",
       "part_of_speech": "noun",
       "pt": "clipe"
      },
      {
       "crossword_clue": "You use it to call people from your desk",
       "distractors_en": [
        "radio",
        "fax",
        "speaker"
       ],
       "distractors_pt": [
        "rádio",
        "fax",
        "alto-falante"
       ],
       "emoji": "260e",
       "en": "telephone",
       "example_en": "The telephone on my desk is ringing.",
       "example_pt": "O telefone na minha mesa está tocando.",
       "key": "telephone",
       "part_of_speech": "noun",
       "pt": "telefone"
      },
      {
       "crossword_clue": "A table where you work or study",
       "distractors_en": [
        "shelf",
        "chair",
        "sofa"
       ],
       "distractors_pt": [
        "prateleira",
        "cadeira",
        "sofá"
       ],
       "emoji": null,
       "en": "desk",
       "example_en": "My desk is next to the window.",
       "example_pt": "Minha escrivaninha fica ao lado da janela.",
       "key": "desk",
       "part_of_speech": "noun",
       "pt": "escrivaninha"
      }
     ]
    },
    {
     "key": "l3-s04",
     "position": 4,
     "sentences": [
      {
       "en": "The laptop is on the bed.",
       "key": "l3-s04-x1",
       "position": 1,
       "pt": "O notebook está na cama.",
       "target_word_key": "laptop"
      },
      {
       "en": "I need a new keyboard.",
       "key": "l3-s04-x2",
       "position": 2,
       "pt": "Eu preciso de um teclado novo.",
       "target_word_key": "keyboard"
      },
      {
       "en": "My phone screen is broken.",
       "key": "l3-s04-x3",
       "position": 3,
       "pt": "A tela do meu celular está quebrada.",
       "target_word_key": "screen"
      },
      {
       "en": "This app is very useful.",
       "key": "l3-s04-x4",
       "position": 4,
       "pt": "Este aplicativo é muito útil.",
       "target_word_key": "app"
      },
      {
       "en": "What is the password?",
       "key": "l3-s04-x5",
       "position": 5,
       "pt": "Qual é a senha?",
       "target_word_key": "password"
      }
     ],
     "title": "Tecnologia",
     "words": [
      {
       "crossword_clue": "A machine with a screen that runs programs",
       "distractors_en": [
        "printer",
        "radio",
        "tablet"
       ],
       "distractors_pt": [
        "impressora",
        "rádio",
        "tablet"
       ],
       "emoji": "1f5a5",
       "en": "computer",
       "example_en": "My computer is very slow.",
       "example_pt": "Meu computador está muito lento.",
       "key": "computer",
       "part_of_speech": "noun",
       "pt": "computador"
      },
      {
       "crossword_clue": "A small computer you can carry",
       "distractors_en": [
        "tablet",
        "printer",
        "phone"
       ],
       "distractors_pt": [
        "tablet",
        "impressora",
        "celular"
       ],
       "emoji": "1f4bb",
       "en": "laptop",
       "example_en": "I take my laptop to work.",
       "example_pt": "Eu levo meu notebook para o trabalho.",
       "key": "laptop",
       "part_of_speech": "noun",
       "pt": "notebook"
      },
      {
       "crossword_clue": "You press its keys to type",
       "distractors_en": [
        "speaker",
        "cable",
        "monitor"
       ],
       "distractors_pt": [
        "caixa de som",
        "cabo",
        "monitor"
       ],
       "emoji": "2328",
       "en": "keyboard",
       "example_en": "This keyboard has big keys.",
       "example_pt": "Este teclado tem teclas grandes.",
       "key": "keyboard",
       "part_of_speech": "noun",
       "pt": "teclado"
      },
      {
       "crossword_clue": "The part of a phone or TV where you see pictures",
       "distractors_en": [
        "button",
        "cable",
        "speaker"
       ],
       "distractors_pt": [
        "botão",
        "cabo",
        "caixa de som"
       ],
       "emoji": null,
       "en": "screen",
       "example_en": "The screen is too bright.",
       "example_pt": "A tela está clara demais.",
       "key": "screen",
       "part_of_speech": "noun",
       "pt": "tela"
      },
      {
       "crossword_clue": "A machine that can move and work like a person",
       "distractors_en": [
        "drone",
        "toy",
        "alien"
       ],
       "distractors_pt": [
        "drone",
        "brinquedo",
        "alienígena"
       ],
       "emoji": "1f916",
       "en": "robot",
       "example_en": "The robot cleans the floor.",
       "example_pt": "O robô limpa o chão.",
       "key": "robot",
       "part_of_speech": "noun",
       "pt": "robô"
      },
      {
       "crossword_clue": "A small program on your phone",
       "distractors_en": [
        "game",
        "website",
        "song"
       ],
       "distractors_pt": [
        "jogo",
        "site",
        "música"
       ],
       "emoji": null,
       "en": "app",
       "example_en": "Download this app for free.",
       "example_pt": "Baixe este aplicativo de graça.",
       "key": "app",
       "part_of_speech": "noun",
       "pt": "aplicativo"
      },
      {
       "crossword_clue": "You push it into the wall to get power",
       "distractors_en": [
        "cable",
        "switch",
        "bulb"
       ],
       "distractors_pt": [
        "cabo",
        "interruptor",
        "lâmpada"
       ],
       "emoji": "1f50c",
       "en": "plug",
       "example_en": "Pull the plug out of the wall.",
       "example_pt": "Tire o plugue da tomada.",
       "key": "plug",
       "part_of_speech": "noun",
       "pt": "plugue"
      },
      {
       "crossword_clue": "A secret word that lets you log in",
       "distractors_en": [
        "username",
        "address",
        "number"
       ],
       "distractors_pt": [
        "nome de usuário",
        "endereço",
        "número"
       ],
       "emoji": null,
       "en": "password",
       "example_en": "Do not share your password.",
       "example_pt": "Não compartilhe sua senha.",
       "key": "password",
       "part_of_speech": "noun",
       "pt": "senha"
      },
      {
       "crossword_clue": "A document you save on a computer",
       "distractors_en": [
        "folder",
        "page",
        "photo"
       ],
       "distractors_pt": [
        "pasta",
        "página",
        "foto"
       ],
       "emoji": null,
       "en": "file",
       "example_en": "Save the file before you close it.",
       "example_pt": "Salve o arquivo antes de fechá-lo.",
       "key": "file",
       "part_of_speech": "noun",
       "pt": "arquivo"
      },
      {
       "crossword_clue": "Write with a keyboard",
       "distractors_en": [
        "print",
        "click",
        "draw"
       ],
       "distractors_pt": [
        "imprimir",
        "clicar",
        "desenhar"
       ],
       "emoji": null,
       "en": "type",
       "example_en": "I type very fast.",
       "example_pt": "Eu digito muito rápido.",
       "key": "type",
       "part_of_speech": "verb",
       "pt": "digitar"
      }
     ]
    },
    {
     "key": "l3-s05",
     "position": 5,
     "sentences": [
      {
       "en": "The menu is in English.",
       "key": "l3-s05-x1",
       "position": 1,
       "pt": "O cardápio está em inglês.",
       "target_word_key": "menu"
      },
      {
       "en": "I will pay the bill.",
       "key": "l3-s05-x2",
       "position": 2,
       "pt": "Eu vou pagar a conta.",
       "target_word_key": "bill"
      },
      {
       "en": "This salad is very fresh.",
       "key": "l3-s05-x3",
       "position": 3,
       "pt": "Esta salada está muito fresca.",
       "target_word_key": "salad"
      },
      {
       "en": "What would you like to order?",
       "key": "l3-s05-x4",
       "position": 4,
       "pt": "O que você gostaria de pedir?",
       "target_word_key": "order"
      },
      {
       "en": "The soup is cold.",
       "key": "l3-s05-x5",
       "position": 5,
       "pt": "A sopa está fria.",
       "target_word_key": "soup"
      }
     ],
     "title": "Restaurante",
     "words": [
      {
       "crossword_clue": "A list of the food you can ask for",
       "distractors_en": [
        "list",
        "sign",
        "book"
       ],
       "distractors_pt": [
        "lista",
        "placa",
        "livro"
       ],
       "emoji": null,
       "en": "menu",
       "example_en": "Can I see the menu, please?",
       "example_pt": "Posso ver o cardápio, por favor?",
       "key": "menu",
       "part_of_speech": "noun",
       "pt": "cardápio"
      },
      {
       "crossword_clue": "The paper that says how much you must pay",
       "distractors_en": [
        "tip",
        "menu",
        "seat"
       ],
       "distractors_pt": [
        "gorjeta",
        "cardápio",
        "assento"
       ],
       "emoji": null,
       "en": "bill",
       "example_en": "Can we have the bill, please?",
       "example_pt": "Pode trazer a conta, por favor?",
       "key": "bill",
       "part_of_speech": "noun",
       "pt": "conta"
      },
      {
       "crossword_clue": "Extra money you give for good service",
       "distractors_en": [
        "bill",
        "tax",
        "fee"
       ],
       "distractors_pt": [
        "conta",
        "imposto",
        "taxa"
       ],
       "emoji": null,
       "en": "tip",
       "example_en": "We left a tip for the waiter.",
       "example_pt": "Nós deixamos uma gorjeta para o garçom.",
       "key": "tip",
       "part_of_speech": "noun",
       "pt": "gorjeta"
      },
      {
       "crossword_clue": "Ask for food in a restaurant",
       "distractors_en": [
        "cook",
        "serve",
        "pay"
       ],
       "distractors_pt": [
        "cozinhar",
        "servir",
        "pagar"
       ],
       "emoji": null,
       "en": "order",
       "example_en": "Are you ready to order?",
       "example_pt": "Vocês estão prontos para pedir?",
       "key": "order",
       "part_of_speech": "verb",
       "pt": "pedir"
      },
      {
       "crossword_clue": "Something sweet you eat after a meal",
       "distractors_en": [
        "snack",
        "drink",
        "starter"
       ],
       "distractors_pt": [
        "lanche",
        "bebida",
        "entrada"
       ],
       "emoji": null,
       "en": "dessert",
       "example_en": "Ice cream is my favorite dessert.",
       "example_pt": "Sorvete é a minha sobremesa favorita.",
       "key": "dessert",
       "part_of_speech": "noun",
       "pt": "sobremesa"
      },
      {
       "crossword_clue": "A hot liquid food you eat with a spoon",
       "distractors_en": [
        "salad",
        "pie",
        "juice"
       ],
       "distractors_pt": [
        "salada",
        "torta",
        "suco"
       ],
       "emoji": "1f372",
       "en": "soup",
       "example_en": "This soup is too salty.",
       "example_pt": "Esta sopa está salgada demais.",
       "key": "soup",
       "part_of_speech": "noun",
       "pt": "sopa"
      },
      {
       "crossword_clue": "A cold dish of fresh vegetables",
       "distractors_en": [
        "soup",
        "pasta",
        "pie"
       ],
       "distractors_pt": [
        "sopa",
        "macarrão",
        "torta"
       ],
       "emoji": "1f957",
       "en": "salad",
       "example_en": "I want a green salad.",
       "example_pt": "Eu quero uma salada verde.",
       "key": "salad",
       "part_of_speech": "noun",
       "pt": "salada"
      },
      {
       "crossword_clue": "Two pieces of bread with food between them",
       "distractors_en": [
        "salad",
        "pizza",
        "burger"
       ],
       "distractors_pt": [
        "salada",
        "pizza",
        "hambúrguer"
       ],
       "emoji": "1f96a",
       "en": "sandwich",
       "example_en": "He eats a sandwich at work.",
       "example_pt": "Ele come um sanduíche no trabalho.",
       "key": "sandwich",
       "part_of_speech": "noun",
       "pt": "sanduíche"
      },
      {
       "crossword_clue": "Long thin pieces of fried potato",
       "distractors_en": [
        "rice",
        "beans",
        "salad"
       ],
       "distractors_pt": [
        "arroz",
        "feijão",
        "salada"
       ],
       "emoji": "1f35f",
       "en": "fries",
       "example_en": "Do you want fries with that?",
       "example_pt": "Você quer batata frita com isso?",
       "key": "fries",
       "part_of_speech": "noun",
       "pt": "batata frita"
      },
      {
       "crossword_clue": "A thick slice of beef",
       "distractors_en": [
        "chicken",
        "fish",
        "ham"
       ],
       "distractors_pt": [
        "frango",
        "peixe",
        "presunto"
       ],
       "emoji": "1f969",
       "en": "steak",
       "example_en": "I like my steak well done.",
       "example_pt": "Eu gosto do meu bife bem passado.",
       "key": "steak",
       "part_of_speech": "noun",
       "pt": "bife"
      }
     ]
    },
    {
     "key": "l3-s06",
     "position": 6,
     "sentences": [
      {
       "en": "Turn left at the corner.",
       "key": "l3-s06-x1",
       "position": 1,
       "pt": "Vire à esquerda na esquina.",
       "target_word_key": "left"
      },
      {
       "en": "The bank is on the right.",
       "key": "l3-s06-x2",
       "position": 2,
       "pt": "O banco fica à direita.",
       "target_word_key": "right"
      },
      {
       "en": "Is the museum far?",
       "key": "l3-s06-x3",
       "position": 3,
       "pt": "O museu é longe?",
       "target_word_key": "far"
      },
      {
       "en": "Cross at the traffic light.",
       "key": "l3-s06-x4",
       "position": 4,
       "pt": "Atravesse no semáforo.",
       "target_word_key": "traffic-light"
      },
      {
       "en": "My house is behind the school.",
       "key": "l3-s06-x5",
       "position": 5,
       "pt": "Minha casa fica atrás da escola.",
       "target_word_key": "behind"
      }
     ],
     "title": "Direções",
     "words": [
      {
       "crossword_clue": "The opposite of right",
       "distractors_en": [
        "right",
        "back",
        "ahead"
       ],
       "distractors_pt": [
        "à direita",
        "para trás",
        "em frente"
       ],
       "emoji": "2b05",
       "en": "left",
       "example_en": "Turn left at the bank.",
       "example_pt": "Vire à esquerda no banco.",
       "key": "left",
       "part_of_speech": "adverb",
       "pt": "à esquerda"
      },
      {
       "crossword_clue": "The opposite of left",
       "distractors_en": [
        "left",
        "down",
        "ahead"
       ],
       "distractors_pt": [
        "à esquerda",
        "para baixo",
        "em frente"
       ],
       "emoji": "27a1",
       "en": "right",
       "example_en": "Turn right at the next street.",
       "example_pt": "Vire à direita na próxima rua.",
       "key": "right",
       "part_of_speech": "adverb",
       "pt": "à direita"
      },
      {
       "crossword_clue": "Where two streets meet",
       "distractors_en": [
        "square",
        "block",
        "street"
       ],
       "distractors_pt": [
        "praça",
        "quarteirão",
        "rua"
       ],
       "emoji": null,
       "en": "corner",
       "example_en": "The bakery is on the corner.",
       "example_pt": "A padaria fica na esquina.",
       "key": "corner",
       "part_of_speech": "noun",
       "pt": "esquina"
      },
      {
       "crossword_clue": "Not a long way away",
       "distractors_en": [
        "far",
        "away",
        "outside"
       ],
       "distractors_pt": [
        "longe",
        "para longe",
        "lá fora"
       ],
       "emoji": null,
       "en": "near",
       "example_en": "The bus stop is very near.",
       "example_pt": "O ponto de ônibus é bem perto.",
       "key": "near",
       "part_of_speech": "adverb",
       "pt": "perto"
      },
      {
       "crossword_clue": "A long way away",
       "distractors_en": [
        "near",
        "inside",
        "here"
       ],
       "distractors_pt": [
        "perto",
        "dentro",
        "aqui"
       ],
       "emoji": null,
       "en": "far",
       "example_en": "My school is not far.",
       "example_pt": "Minha escola não é longe.",
       "key": "far",
       "part_of_speech": "adverb",
       "pt": "longe"
      },
      {
       "crossword_clue": "Change direction to go left or right",
       "distractors_en": [
        "park",
        "walk",
        "wait"
       ],
       "distractors_pt": [
        "estacionar",
        "andar",
        "esperar"
       ],
       "emoji": null,
       "en": "turn",
       "example_en": "You need to turn at the light.",
       "example_pt": "Você precisa virar no semáforo.",
       "key": "turn",
       "part_of_speech": "verb",
       "pt": "virar"
      },
      {
       "crossword_clue": "Go from one side to the other side",
       "distractors_en": [
        "follow",
        "enter",
        "leave"
       ],
       "distractors_pt": [
        "seguir",
        "entrar",
        "sair"
       ],
       "emoji": null,
       "en": "cross",
       "example_en": "Look both ways and cross the street.",
       "example_pt": "Olhe para os dois lados e atravesse a rua.",
       "key": "cross",
       "part_of_speech": "verb",
       "pt": "atravessar"
      },
      {
       "crossword_clue": "At the back of something",
       "distractors_en": [
        "under",
        "inside",
        "above"
       ],
       "distractors_pt": [
        "embaixo de",
        "dentro de",
        "acima de"
       ],
       "emoji": null,
       "en": "behind",
       "example_en": "The garden is behind the house.",
       "example_pt": "O jardim fica atrás da casa.",
       "key": "behind",
       "part_of_speech": "preposition",
       "pt": "atrás de"
      },
      {
       "crossword_clue": "Red, yellow and green lights that tell cars to go",
       "distractors_en": [
        "street sign",
        "crosswalk",
        "parking lot"
       ],
       "distractors_pt": [
        "placa de rua",
        "faixa de pedestre",
        "estacionamento"
       ],
       "emoji": "1f6a6",
       "en": "traffic light",
       "example_en": "Stop at the red traffic light.",
       "example_pt": "Pare no semáforo vermelho.",
       "key": "traffic-light",
       "part_of_speech": "noun",
       "pt": "semáforo"
      },
      {
       "crossword_clue": "Do not go on any more",
       "distractors_en": [
        "start",
        "go",
        "drive"
       ],
       "distractors_pt": [
        "começar",
        "ir",
        "dirigir"
       ],
       "emoji": "1f6d1",
       "en": "stop",
       "example_en": "Please stop the car here.",
       "example_pt": "Por favor, pare o carro aqui.",
       "key": "stop",
       "part_of_speech": "verb",
       "pt": "parar"
      }
     ]
    },
    {
     "key": "l3-s07",
     "position": 7,
     "sentences": [
      {
       "en": "She can draw very well.",
       "key": "l3-s07-x1",
       "position": 1,
       "pt": "Ela desenha muito bem.",
       "target_word_key": "draw"
      },
      {
       "en": "Do you play chess?",
       "key": "l3-s07-x2",
       "position": 2,
       "pt": "Você joga xadrez?",
       "target_word_key": "chess"
      },
      {
       "en": "His hobby makes him happy.",
       "key": "l3-s07-x3",
       "position": 3,
       "pt": "O passatempo dele o deixa feliz.",
       "target_word_key": "hobby"
      },
      {
       "en": "I want to paint my room.",
       "key": "l3-s07-x4",
       "position": 4,
       "pt": "Eu quero pintar meu quarto.",
       "target_word_key": "paint"
      },
      {
       "en": "The puzzle is very hard.",
       "key": "l3-s07-x5",
       "position": 5,
       "pt": "O quebra-cabeça é muito difícil.",
       "target_word_key": "puzzle"
      }
     ],
     "title": "Hobbies",
     "words": [
      {
       "crossword_clue": "Make a picture with brushes and colors",
       "distractors_en": [
        "draw",
        "sew",
        "carve"
       ],
       "distractors_pt": [
        "desenhar",
        "costurar",
        "esculpir"
       ],
       "emoji": "1f3a8",
       "en": "paint",
       "example_en": "I like to paint the sea.",
       "example_pt": "Eu gosto de pintar o mar.",
       "key": "paint",
       "part_of_speech": "verb",
       "pt": "pintar"
      },
      {
       "crossword_clue": "Make a picture with a pencil",
       "distractors_en": [
        "paint",
        "write",
        "count"
       ],
       "distractors_pt": [
        "pintar",
        "escrever",
        "contar"
       ],
       "emoji": null,
       "en": "draw",
       "example_en": "Can you draw a cat?",
       "example_pt": "Você sabe desenhar um gato?",
       "key": "draw",
       "part_of_speech": "verb",
       "pt": "desenhar"
      },
      {
       "crossword_clue": "A board game with kings and queens",
       "distractors_en": [
        "cards",
        "checkers",
        "dice"
       ],
       "distractors_pt": [
        "cartas",
        "damas",
        "dados"
       ],
       "emoji": "265f",
       "en": "chess",
       "example_en": "My grandpa taught me chess.",
       "example_pt": "Meu avô me ensinou xadrez.",
       "key": "chess",
       "part_of_speech": "noun",
       "pt": "xadrez"
      },
      {
       "crossword_clue": "A game where you fit small pieces together",
       "distractors_en": [
        "board",
        "toy",
        "map"
       ],
       "distractors_pt": [
        "tabuleiro",
        "brinquedo",
        "mapa"
       ],
       "emoji": "1f9e9",
       "en": "puzzle",
       "example_en": "This puzzle has a thousand pieces.",
       "example_pt": "Este quebra-cabeça tem mil peças.",
       "key": "puzzle",
       "part_of_speech": "noun",
       "pt": "quebra-cabeça"
      },
      {
       "crossword_clue": "Trying to catch fish with a rod",
       "distractors_en": [
        "hunting",
        "sailing",
        "diving"
       ],
       "distractors_pt": [
        "caça",
        "vela",
        "mergulho"
       ],
       "emoji": "1f3a3",
       "en": "fishing",
       "example_en": "My father loves fishing on the lake.",
       "example_pt": "Meu pai adora pescar no lago.",
       "key": "fishing",
       "part_of_speech": "noun",
       "pt": "pesca"
      },
      {
       "crossword_clue": "Make clothes with yarn and two long needles",
       "distractors_en": [
        "sew",
        "weave",
        "paint"
       ],
       "distractors_pt": [
        "costurar",
        "tecer",
        "pintar"
       ],
       "emoji": "1f9f6",
       "en": "knit",
       "example_en": "Grandma likes to knit scarves.",
       "example_pt": "A vovó gosta de tricotar cachecóis.",
       "key": "knit",
       "part_of_speech": "verb",
       "pt": "tricotar"
      },
      {
       "crossword_clue": "A game where you roll a ball at pins",
       "distractors_en": [
        "golf",
        "darts",
        "skating"
       ],
       "distractors_pt": [
        "golfe",
        "dardos",
        "patinação"
       ],
       "emoji": "1f3b3",
       "en": "bowling",
       "example_en": "We go bowling on Fridays.",
       "example_pt": "Nós jogamos boliche às sextas.",
       "key": "bowling",
       "part_of_speech": "noun",
       "pt": "boliche"
      },
      {
       "crossword_clue": "Something you do for fun in your free time",
       "distractors_en": [
        "job",
        "duty",
        "habit"
       ],
       "distractors_pt": [
        "emprego",
        "dever",
        "hábito"
       ],
       "emoji": null,
       "en": "hobby",
       "example_en": "Reading is my favorite hobby.",
       "example_pt": "Ler é meu passatempo favorito.",
       "key": "hobby",
       "part_of_speech": "noun",
       "pt": "passatempo"
      },
      {
       "crossword_clue": "Keep many things of one kind, like stamps",
       "distractors_en": [
        "sell",
        "lose",
        "spend"
       ],
       "distractors_pt": [
        "vender",
        "perder",
        "gastar"
       ],
       "emoji": null,
       "en": "collect",
       "example_en": "I collect old coins.",
       "example_pt": "Eu coleciono moedas antigas.",
       "key": "collect",
       "part_of_speech": "verb",
       "pt": "colecionar"
      },
      {
       "crossword_clue": "Take a long walk in nature",
       "distractors_en": [
        "swim",
        "ride",
        "camp"
       ],
       "distractors_pt": [
        "nadar",
        "cavalgar",
        "acampar"
       ],
       "emoji": null,
       "en": "hike",
       "example_en": "We hike in the mountains.",
       "example_pt": "Nós fazemos trilha nas montanhas.",
       "key": "hike",
       "part_of_speech": "verb",
       "pt": "fazer trilha"
      }
     ]
    },
    {
     "key": "l3-s08",
     "position": 8,
     "sentences": [
      {
       "en": "Tom is a kind person.",
       "key": "l3-s08-x1",
       "position": 1,
       "pt": "Tom é uma pessoa gentil.",
       "target_word_key": "kind"
      },
      {
       "en": "My brother is very shy.",
       "key": "l3-s08-x2",
       "position": 2,
       "pt": "Meu irmão é muito tímido.",
       "target_word_key": "shy"
      },
      {
       "en": "Lazy dogs sleep all day.",
       "key": "l3-s08-x3",
       "position": 3,
       "pt": "Cachorros preguiçosos dormem o dia todo.",
       "target_word_key": "lazy"
      },
      {
       "en": "You must be quiet in class.",
       "key": "l3-s08-x4",
       "position": 4,
       "pt": "Você deve ficar quieto na aula.",
       "target_word_key": "quiet"
      },
      {
       "en": "Her friends are very funny.",
       "key": "l3-s08-x5",
       "position": 5,
       "pt": "As amigas dela são muito engraçadas.",
       "target_word_key": "funny"
      }
     ],
     "title": "Personalidade",
     "words": [
      {
       "crossword_clue": "Nice and good to other people",
       "distractors_en": [
        "rude",
        "mean",
        "lazy"
       ],
       "distractors_pt": [
        "grosseiro",
        "malvado",
        "preguiçoso"
       ],
       "emoji": null,
       "en": "kind",
       "example_en": "She is kind to everyone.",
       "example_pt": "Ela é gentil com todos.",
       "key": "kind",
       "part_of_speech": "adjective",
       "pt": "gentil"
      },
      {
       "crossword_clue": "Someone who makes you laugh",
       "distractors_en": [
        "serious",
        "boring",
        "shy"
       ],
       "distractors_pt": [
        "sério",
        "chato",
        "tímido"
       ],
       "emoji": "1f602",
       "en": "funny",
       "example_en": "My uncle is very funny.",
       "example_pt": "Meu tio é muito engraçado.",
       "key": "funny",
       "part_of_speech": "adjective",
       "pt": "engraçado"
      },
      {
       "crossword_clue": "Afraid to talk to new people",
       "distractors_en": [
        "brave",
        "loud",
        "rude"
       ],
       "distractors_pt": [
        "corajoso",
        "barulhento",
        "grosseiro"
       ],
       "emoji": null,
       "en": "shy",
       "example_en": "The new student is shy.",
       "example_pt": "O aluno novo é tímido.",
       "key": "shy",
       "part_of_speech": "adjective",
       "pt": "tímido"
      },
      {
       "crossword_clue": "Someone who does not want to work",
       "distractors_en": [
        "busy",
        "active",
        "smart"
       ],
       "distractors_pt": [
        "ocupado",
        "ativo",
        "esperto"
       ],
       "emoji": null,
       "en": "lazy",
       "example_en": "My cat is lazy.",
       "example_pt": "Meu gato é preguiçoso.",
       "key": "lazy",
       "part_of_speech": "adjective",
       "pt": "preguiçoso"
      },
      {
       "crossword_clue": "Quick to learn and understand",
       "distractors_en": [
        "silly",
        "lazy",
        "slow"
       ],
       "distractors_pt": [
        "bobo",
        "preguiçoso",
        "lento"
       ],
       "emoji": null,
       "en": "smart",
       "example_en": "He is a smart boy.",
       "example_pt": "Ele é um menino inteligente.",
       "key": "smart",
       "part_of_speech": "adjective",
       "pt": "inteligente"
      },
      {
       "crossword_clue": "Someone who always tells the truth",
       "distractors_en": [
        "rude",
        "lazy",
        "proud"
       ],
       "distractors_pt": [
        "grosseiro",
        "preguiçoso",
        "orgulhoso"
       ],
       "emoji": null,
       "en": "honest",
       "example_en": "Be honest with me.",
       "example_pt": "Seja honesto comigo.",
       "key": "honest",
       "part_of_speech": "adjective",
       "pt": "honesto"
      },
      {
       "crossword_clue": "Not afraid of danger",
       "distractors_en": [
        "shy",
        "weak",
        "scared"
       ],
       "distractors_pt": [
        "tímido",
        "fraco",
        "com medo"
       ],
       "emoji": null,
       "en": "brave",
       "example_en": "The brave dog saves the boy.",
       "example_pt": "O cachorro corajoso salva o menino.",
       "key": "brave",
       "part_of_speech": "adjective",
       "pt": "corajoso"
      },
      {
       "crossword_clue": "Someone who does not talk much",
       "distractors_en": [
        "loud",
        "angry",
        "funny"
       ],
       "distractors_pt": [
        "barulhento",
        "bravo",
        "engraçado"
       ],
       "emoji": "1f92b",
       "en": "quiet",
       "example_en": "The baby is quiet now.",
       "example_pt": "O bebê está quieto agora.",
       "key": "quiet",
       "part_of_speech": "adjective",
       "pt": "quieto"
      },
      {
       "crossword_clue": "Very good, in a relaxed way",
       "distractors_en": [
        "boring",
        "ugly",
        "bad"
       ],
       "distractors_pt": [
        "chato",
        "feio",
        "ruim"
       ],
       "emoji": "1f60e",
       "en": "cool",
       "example_en": "Your new bike is cool.",
       "example_pt": "Sua bicicleta nova é legal.",
       "key": "cool",
       "part_of_speech": "adjective",
       "pt": "legal"
      },
      {
       "crossword_clue": "Very silly or wild",
       "distractors_en": [
        "calm",
        "normal",
        "serious"
       ],
       "distractors_pt": [
        "calmo",
        "normal",
        "sério"
       ],
       "emoji": "1f92a",
       "en": "crazy",
       "example_en": "That is a crazy idea!",
       "example_pt": "Essa é uma ideia maluca!",
       "key": "crazy",
       "part_of_speech": "adjective",
       "pt": "maluco"
      }
     ]
    },
    {
     "key": "l3-s09",
     "position": 9,
     "sentences": [
      {
       "en": "The party starts at eight.",
       "key": "l3-s09-x1",
       "position": 1,
       "pt": "A festa começa às oito.",
       "target_word_key": "party"
      },
      {
       "en": "I opened the gift.",
       "key": "l3-s09-x2",
       "position": 2,
       "pt": "Eu abri o presente.",
       "target_word_key": "gift"
      },
      {
       "en": "Our guest is very late.",
       "key": "l3-s09-x3",
       "position": 3,
       "pt": "Nosso convidado está muito atrasado.",
       "target_word_key": "guest"
      },
      {
       "en": "Her wedding dress is white.",
       "key": "l3-s09-x4",
       "position": 4,
       "pt": "O vestido de noiva dela é branco.",
       "target_word_key": "wedding"
      },
      {
       "en": "Did you invite Leo?",
       "key": "l3-s09-x5",
       "position": 5,
       "pt": "Você convidou o Leo?",
       "target_word_key": "invite"
      }
     ],
     "title": "Festas",
     "words": [
      {
       "crossword_clue": "When people meet to have fun, eat and dance",
       "distractors_en": [
        "meeting",
        "class",
        "trip"
       ],
       "distractors_pt": [
        "reunião",
        "aula",
        "viagem"
       ],
       "emoji": "1f389",
       "en": "party",
       "example_en": "We have a party on Saturday.",
       "example_pt": "Nós temos uma festa no sábado.",
       "key": "party",
       "part_of_speech": "noun",
       "pt": "festa"
      },
      {
       "crossword_clue": "The day you were born, every year",
       "distractors_en": [
        "holiday",
        "weekend",
        "vacation"
       ],
       "distractors_pt": [
        "feriado",
        "fim de semana",
        "férias"
       ],
       "emoji": "1f382",
       "en": "birthday",
       "example_en": "Today is my birthday!",
       "example_pt": "Hoje é meu aniversário!",
       "key": "birthday",
       "part_of_speech": "noun",
       "pt": "aniversário"
      },
      {
       "crossword_clue": "Something you give to a person on a special day",
       "distractors_en": [
        "card",
        "letter",
        "box"
       ],
       "distractors_pt": [
        "cartão",
        "carta",
        "caixa"
       ],
       "emoji": "1f381",
       "en": "gift",
       "example_en": "This gift is for you.",
       "example_pt": "Este presente é para você.",
       "key": "gift",
       "part_of_speech": "noun",
       "pt": "presente"
      },
      {
       "crossword_clue": "You fill it with air and it can float",
       "distractors_en": [
        "kite",
        "ball",
        "bubble"
       ],
       "distractors_pt": [
        "pipa",
        "bola",
        "bolha"
       ],
       "emoji": "1f388",
       "en": "balloon",
       "example_en": "The red balloon flew away.",
       "example_pt": "O balão vermelho voou para longe.",
       "key": "balloon",
       "part_of_speech": "noun",
       "pt": "balão"
      },
      {
       "crossword_clue": "A person you ask to come to your party",
       "distractors_en": [
        "host",
        "waiter",
        "neighbor"
       ],
       "distractors_pt": [
        "anfitrião",
        "garçom",
        "vizinho"
       ],
       "emoji": null,
       "en": "guest",
       "example_en": "Every guest gets a piece of cake.",
       "example_pt": "Cada convidado ganha um pedaço de bolo.",
       "key": "guest",
       "part_of_speech": "noun",
       "pt": "convidado"
      },
      {
       "crossword_clue": "Ask someone to come to your party",
       "distractors_en": [
        "visit",
        "call",
        "meet"
       ],
       "distractors_pt": [
        "visitar",
        "ligar",
        "conhecer"
       ],
       "emoji": null,
       "en": "invite",
       "example_en": "I want to invite all my friends.",
       "example_pt": "Eu quero convidar todos os meus amigos.",
       "key": "invite",
       "part_of_speech": "verb",
       "pt": "convidar"
      },
      {
       "crossword_clue": "Do something fun on a special day",
       "distractors_en": [
        "forget",
        "cancel",
        "miss"
       ],
       "distractors_pt": [
        "esquecer",
        "cancelar",
        "perder"
       ],
       "emoji": "1f973",
       "en": "celebrate",
       "example_en": "We celebrate the new year together.",
       "example_pt": "Nós comemoramos o ano-novo juntos.",
       "key": "celebrate",
       "part_of_speech": "verb",
       "pt": "comemorar"
      },
      {
       "crossword_clue": "The day two people get married",
       "distractors_en": [
        "birthday",
        "concert",
        "dinner"
       ],
       "distractors_pt": [
        "aniversário",
        "show",
        "jantar"
       ],
       "emoji": "1f492",
       "en": "wedding",
       "example_en": "The wedding is in June.",
       "example_pt": "O casamento é em junho.",
       "key": "wedding",
       "part_of_speech": "noun",
       "pt": "casamento"
      },
      {
       "crossword_clue": "You lift your glass to wish someone well",
       "distractors_en": [
        "speech",
        "song",
        "dance"
       ],
       "distractors_pt": [
        "discurso",
        "canção",
        "dança"
       ],
       "emoji": "1f942",
       "en": "toast",
       "example_en": "Let's make a toast to the bride.",
       "example_pt": "Vamos fazer um brinde à noiva.",
       "key": "toast",
       "part_of_speech": "noun",
       "pt": "brinde"
      },
      {
       "crossword_clue": "Special clothes to look like someone else",
       "distractors_en": [
        "uniform",
        "dress",
        "mask"
       ],
       "distractors_pt": [
        "uniforme",
        "vestido",
        "máscara"
       ],
       "emoji": null,
       "en": "costume",
       "example_en": "My costume is a red dragon.",
       "example_pt": "Minha fantasia é um dragão vermelho.",
       "key": "costume",
       "part_of_speech": "noun",
       "pt": "fantasia"
      }
     ]
    },
    {
     "key": "l3-s10",
     "position": 10,
     "sentences": [
      {
       "en": "Who will clean the bathroom?",
       "key": "l3-s10-x1",
       "position": 1,
       "pt": "Quem vai limpar o banheiro?",
       "target_word_key": "clean"
      },
      {
       "en": "Can you wash the cups?",
       "key": "l3-s10-x2",
       "position": 2,
       "pt": "Você pode lavar as xícaras?",
       "target_word_key": "wash"
      },
      {
       "en": "The bucket is full.",
       "key": "l3-s10-x3",
       "position": 3,
       "pt": "O balde está cheio.",
       "target_word_key": "bucket"
      },
      {
       "en": "Where is the broom?",
       "key": "l3-s10-x4",
       "position": 4,
       "pt": "Onde está a vassoura?",
       "target_word_key": "broom"
      },
      {
       "en": "This basket is too small.",
       "key": "l3-s10-x5",
       "position": 5,
       "pt": "Este cesto é pequeno demais.",
       "target_word_key": "basket"
      }
     ],
     "title": "Tarefas de casa",
     "words": [
      {
       "crossword_clue": "Make something free of dirt",
       "distractors_en": [
        "break",
        "paint",
        "build"
       ],
       "distractors_pt": [
        "quebrar",
        "pintar",
        "construir"
       ],
       "emoji": null,
       "en": "clean",
       "example_en": "I clean my room on Saturday.",
       "example_pt": "Eu limpo meu quarto no sábado.",
       "key": "clean",
       "part_of_speech": "verb",
       "pt": "limpar"
      },
      {
       "crossword_clue": "Clean something with water and soap",
       "distractors_en": [
        "dry",
        "cook",
        "break"
       ],
       "distractors_pt": [
        "secar",
        "cozinhar",
        "quebrar"
       ],
       "emoji": null,
       "en": "wash",
       "example_en": "Please wash the dishes.",
       "example_pt": "Por favor, lave a louça.",
       "key": "wash",
       "part_of_speech": "verb",
       "pt": "lavar"
      },
      {
       "crossword_clue": "Clean the floor with a broom",
       "distractors_en": [
        "mop",
        "polish",
        "fold"
       ],
       "distractors_pt": [
        "passar pano",
        "polir",
        "dobrar"
       ],
       "emoji": null,
       "en": "sweep",
       "example_en": "Can you sweep the kitchen floor?",
       "example_pt": "Você pode varrer o chão da cozinha?",
       "key": "sweep",
       "part_of_speech": "verb",
       "pt": "varrer"
      },
      {
       "crossword_clue": "A brush with a long handle for the floor",
       "distractors_en": [
        "mop",
        "brush",
        "rake"
       ],
       "distractors_pt": [
        "esfregão",
        "escova",
        "ancinho"
       ],
       "emoji": "1f9f9",
       "en": "broom",
       "example_en": "The broom is behind the door.",
       "example_pt": "A vassoura está atrás da porta.",
       "key": "broom",
       "part_of_speech": "noun",
       "pt": "vassoura"
      },
      {
       "crossword_clue": "A soft thing with holes that holds water",
       "distractors_en": [
        "towel",
        "cloth",
        "brush"
       ],
       "distractors_pt": [
        "toalha",
        "pano",
        "escova"
       ],
       "emoji": "1f9fd",
       "en": "sponge",
       "example_en": "Use a sponge to wash the plates.",
       "example_pt": "Use uma esponja para lavar os pratos.",
       "key": "sponge",
       "part_of_speech": "noun",
       "pt": "esponja"
      },
      {
       "crossword_clue": "An open container with a handle for water",
       "distractors_en": [
        "bottle",
        "basket",
        "pot"
       ],
       "distractors_pt": [
        "garrafa",
        "cesto",
        "panela"
       ],
       "emoji": "1faa3",
       "en": "bucket",
       "example_en": "Fill the bucket with water.",
       "example_pt": "Encha o balde de água.",
       "key": "bucket",
       "part_of_speech": "noun",
       "pt": "balde"
      },
      {
       "crossword_clue": "You carry clothes or fruit in it",
       "distractors_en": [
        "drawer",
        "bag",
        "shelf"
       ],
       "distractors_pt": [
        "gaveta",
        "sacola",
        "prateleira"
       ],
       "emoji": "1f9fa",
       "en": "basket",
       "example_en": "Put the dirty clothes in the basket.",
       "example_pt": "Coloque a roupa suja no cesto.",
       "key": "basket",
       "part_of_speech": "noun",
       "pt": "cesto"
      },
      {
       "crossword_clue": "Things you throw away",
       "distractors_en": [
        "food",
        "paper",
        "mud"
       ],
       "distractors_pt": [
        "comida",
        "papel",
        "lama"
       ],
       "emoji": "1f5d1",
       "en": "trash",
       "example_en": "Take out the trash, please.",
       "example_pt": "Leve o lixo para fora, por favor.",
       "key": "trash",
       "part_of_speech": "noun",
       "pt": "lixo"
      },
      {
       "crossword_clue": "Clean the dirt off furniture with a cloth",
       "distractors_en": [
        "mop",
        "iron",
        "cook"
       ],
       "distractors_pt": [
        "passar pano",
        "passar roupa",
        "cozinhar"
       ],
       "emoji": null,
       "en": "dust",
       "example_en": "I dust the shelves every week.",
       "example_pt": "Eu tiro o pó das prateleiras toda semana.",
       "key": "dust",
       "part_of_speech": "verb",
       "pt": "tirar o pó"
      },
      {
       "crossword_clue": "Bend clothes into neat squares",
       "distractors_en": [
        "iron",
        "tear",
        "hang"
       ],
       "distractors_pt": [
        "passar roupa",
        "rasgar",
        "pendurar"
       ],
       "emoji": null,
       "en": "fold",
       "example_en": "Help me fold the towels.",
       "example_pt": "Me ajude a dobrar as toalhas.",
       "key": "fold",
       "part_of_speech": "verb",
       "pt": "dobrar"
      }
     ]
    },
    {
     "key": "l3-s11",
     "position": 11,
     "sentences": [
      {
       "en": "The mountain is very high.",
       "key": "l3-s11-x1",
       "position": 1,
       "pt": "A montanha é muito alta.",
       "target_word_key": "mountain"
      },
      {
       "en": "Fish live in this river.",
       "key": "l3-s11-x2",
       "position": 2,
       "pt": "Peixes vivem neste rio.",
       "target_word_key": "river"
      },
      {
       "en": "The lake is very cold.",
       "key": "l3-s11-x3",
       "position": 3,
       "pt": "O lago está muito frio.",
       "target_word_key": "lake"
      },
      {
       "en": "We got lost in the forest.",
       "key": "l3-s11-x4",
       "position": 4,
       "pt": "Nós nos perdemos na floresta.",
       "target_word_key": "forest"
      },
      {
       "en": "The island has white sand.",
       "key": "l3-s11-x5",
       "position": 5,
       "pt": "A ilha tem areia branca.",
       "target_word_key": "island"
      }
     ],
     "title": "Paisagens",
     "words": [
      {
       "crossword_clue": "A very high hill",
       "distractors_en": [
        "valley",
        "cliff",
        "beach"
       ],
       "distractors_pt": [
        "vale",
        "penhasco",
        "praia"
       ],
       "emoji": "26f0",
       "en": "mountain",
       "example_en": "We climbed the mountain last year.",
       "example_pt": "Nós escalamos a montanha no ano passado.",
       "key": "mountain",
       "part_of_speech": "noun",
       "pt": "montanha"
      },
      {
       "crossword_clue": "Water that flows to the sea",
       "distractors_en": [
        "lake",
        "sea",
        "pond"
       ],
       "distractors_pt": [
        "lago",
        "mar",
        "lagoa"
       ],
       "emoji": null,
       "en": "river",
       "example_en": "The river is wide and deep.",
       "example_pt": "O rio é largo e fundo.",
       "key": "river",
       "part_of_speech": "noun",
       "pt": "rio"
      },
      {
       "crossword_clue": "A large area of water with land all around it",
       "distractors_en": [
        "river",
        "pool",
        "sea"
       ],
       "distractors_pt": [
        "rio",
        "piscina",
        "mar"
       ],
       "emoji": null,
       "en": "lake",
       "example_en": "We swim in the lake in summer.",
       "example_pt": "Nós nadamos no lago no verão.",
       "key": "lake",
       "part_of_speech": "noun",
       "pt": "lago"
      },
      {
       "crossword_clue": "A large area with many trees",
       "distractors_en": [
        "desert",
        "field",
        "garden"
       ],
       "distractors_pt": [
        "deserto",
        "campo",
        "jardim"
       ],
       "emoji": null,
       "en": "forest",
       "example_en": "Many animals live in the forest.",
       "example_pt": "Muitos animais vivem na floresta.",
       "key": "forest",
       "part_of_speech": "noun",
       "pt": "floresta"
      },
      {
       "crossword_clue": "A dry place with sand and little rain",
       "distractors_en": [
        "forest",
        "jungle",
        "swamp"
       ],
       "distractors_pt": [
        "floresta",
        "selva",
        "pântano"
       ],
       "emoji": "1f3dc",
       "en": "desert",
       "example_en": "It is very hot in the desert.",
       "example_pt": "Faz muito calor no deserto.",
       "key": "desert",
       "part_of_speech": "noun",
       "pt": "deserto"
      },
      {
       "crossword_clue": "Land with water all around it",
       "distractors_en": [
        "coast",
        "bay",
        "peninsula"
       ],
       "distractors_pt": [
        "costa",
        "baía",
        "península"
       ],
       "emoji": "1f3dd",
       "en": "island",
       "example_en": "They live on a small island.",
       "example_pt": "Eles moram numa ilha pequena.",
       "key": "island",
       "part_of_speech": "noun",
       "pt": "ilha"
      },
      {
       "crossword_clue": "A mountain that can throw out fire and lava",
       "distractors_en": [
        "geyser",
        "canyon",
        "glacier"
       ],
       "distractors_pt": [
        "gêiser",
        "cânion",
        "geleira"
       ],
       "emoji": "1f30b",
       "en": "volcano",
       "example_en": "The volcano is still active.",
       "example_pt": "O vulcão ainda está ativo.",
       "key": "volcano",
       "part_of_speech": "noun",
       "pt": "vulcão"
      },
      {
       "crossword_clue": "A small mountain",
       "distractors_en": [
        "valley",
        "cave",
        "field"
       ],
       "distractors_pt": [
        "vale",
        "caverna",
        "campo"
       ],
       "emoji": null,
       "en": "hill",
       "example_en": "Our house is on a hill.",
       "example_pt": "Nossa casa fica numa colina.",
       "key": "hill",
       "part_of_speech": "noun",
       "pt": "colina"
      },
      {
       "crossword_clue": "A big hole in a rock or a mountain",
       "distractors_en": [
        "tunnel",
        "hole",
        "nest"
       ],
       "distractors_pt": [
        "túnel",
        "buraco",
        "ninho"
       ],
       "emoji": null,
       "en": "cave",
       "example_en": "Bats sleep in the cave.",
       "example_pt": "Os morcegos dormem na caverna.",
       "key": "cave",
       "part_of_speech": "noun",
       "pt": "caverna"
      },
      {
       "crossword_clue": "Colors in the sky after the rain",
       "distractors_en": [
        "cloud",
        "storm",
        "sunset"
       ],
       "distractors_pt": [
        "nuvem",
        "tempestade",
        "pôr do sol"
       ],
       "emoji": "1f308",
       "en": "rainbow",
       "example_en": "Look, there is a rainbow!",
       "example_pt": "Olhe, tem um arco-íris!",
       "key": "rainbow",
       "part_of_speech": "noun",
       "pt": "arco-íris"
      }
     ]
    },
    {
     "key": "l3-s12",
     "position": 12,
     "sentences": [
      {
       "en": "Do not push me!",
       "key": "l3-s12-x1",
       "position": 1,
       "pt": "Não me empurre!",
       "target_word_key": "push"
      },
      {
       "en": "He can jump over the wall.",
       "key": "l3-s12-x2",
       "position": 2,
       "pt": "Ele consegue pular o muro.",
       "target_word_key": "jump"
      },
      {
       "en": "Pull the chair closer.",
       "key": "l3-s12-x3",
       "position": 3,
       "pt": "Puxe a cadeira para mais perto.",
       "target_word_key": "pull"
      },
      {
       "en": "Try to catch the ball.",
       "key": "l3-s12-x4",
       "position": 4,
       "pt": "Tente pegar a bola.",
       "target_word_key": "catch"
      },
      {
       "en": "Don't throw rocks at the dog.",
       "key": "l3-s12-x5",
       "position": 5,
       "pt": "Não jogue pedras no cachorro.",
       "target_word_key": "throw"
      }
     ],
     "title": "Movimentos",
     "words": [
      {
       "crossword_clue": "Push off the ground with your legs",
       "distractors_en": [
        "fall",
        "crawl",
        "sit"
       ],
       "distractors_pt": [
        "cair",
        "engatinhar",
        "sentar"
       ],
       "emoji": null,
       "en": "jump",
       "example_en": "The cat can jump very high.",
       "example_pt": "O gato consegue pular muito alto.",
       "key": "jump",
       "part_of_speech": "verb",
       "pt": "pular"
      },
      {
       "crossword_clue": "Go up a wall or a tree with hands and feet",
       "distractors_en": [
        "fall",
        "slide",
        "crawl"
       ],
       "distractors_pt": [
        "cair",
        "escorregar",
        "engatinhar"
       ],
       "emoji": "1f9d7",
       "en": "climb",
       "example_en": "Kids love to climb trees.",
       "example_pt": "As crianças adoram subir em árvores.",
       "key": "climb",
       "part_of_speech": "verb",
       "pt": "escalar"
      },
      {
       "crossword_clue": "Move something away from you with your hands",
       "distractors_en": [
        "pull",
        "lift",
        "hold"
       ],
       "distractors_pt": [
        "puxar",
        "levantar",
        "segurar"
       ],
       "emoji": null,
       "en": "push",
       "example_en": "Push the door to open it.",
       "example_pt": "Empurre a porta para abri-la.",
       "key": "push",
       "part_of_speech": "verb",
       "pt": "empurrar"
      },
      {
       "crossword_clue": "Move something toward you",
       "distractors_en": [
        "push",
        "drop",
        "throw"
       ],
       "distractors_pt": [
        "empurrar",
        "soltar",
        "arremessar"
       ],
       "emoji": null,
       "en": "pull",
       "example_en": "Pull the rope hard!",
       "example_pt": "Puxe a corda com força!",
       "key": "pull",
       "part_of_speech": "verb",
       "pt": "puxar"
      },
      {
       "crossword_clue": "Send something through the air with your arm",
       "distractors_en": [
        "catch",
        "kick",
        "hold"
       ],
       "distractors_pt": [
        "pegar",
        "chutar",
        "segurar"
       ],
       "emoji": null,
       "en": "throw",
       "example_en": "Throw the ball to your friend.",
       "example_pt": "Arremesse a bola para o seu amigo.",
       "key": "throw",
       "part_of_speech": "verb",
       "pt": "arremessar"
      },
      {
       "crossword_clue": "Take something that is moving in the air",
       "distractors_en": [
        "throw",
        "drop",
        "kick"
       ],
       "distractors_pt": [
        "arremessar",
        "soltar",
        "chutar"
       ],
       "emoji": null,
       "en": "catch",
       "example_en": "Can you catch the ball?",
       "example_pt": "Você consegue pegar a bola?",
       "key": "catch",
       "part_of_speech": "verb",
       "pt": "pegar"
      },
      {
       "crossword_clue": "Hit something with your foot",
       "distractors_en": [
        "throw",
        "hit",
        "catch"
       ],
       "distractors_pt": [
        "arremessar",
        "bater",
        "pegar"
       ],
       "emoji": null,
       "en": "kick",
       "example_en": "Kick the ball into the goal!",
       "example_pt": "Chute a bola para dentro do gol!",
       "key": "kick",
       "part_of_speech": "verb",
       "pt": "chutar"
      },
      {
       "crossword_clue": "Ride on big waves with a board",
       "distractors_en": [
        "swim",
        "dive",
        "sail"
       ],
       "distractors_pt": [
        "nadar",
        "mergulhar",
        "velejar"
       ],
       "emoji": "1f3c4",
       "en": "surf",
       "example_en": "They surf at the beach every morning.",
       "example_pt": "Eles surfam na praia toda manhã.",
       "key": "surf",
       "part_of_speech": "verb",
       "pt": "surfar"
      },
      {
       "crossword_clue": "Move fast over snow on two long boards",
       "distractors_en": [
        "skate",
        "sled",
        "hike"
       ],
       "distractors_pt": [
        "patinar",
        "andar de trenó",
        "fazer trilha"
       ],
       "emoji": "26f7",
       "en": "ski",
       "example_en": "We ski in the mountains in winter.",
       "example_pt": "Nós esquiamos nas montanhas no inverno.",
       "key": "ski",
       "part_of_speech": "verb",
       "pt": "esquiar"
      },
      {
       "crossword_clue": "Move a boat with oars",
       "distractors_en": [
        "sail",
        "swim",
        "fish"
       ],
       "distractors_pt": [
        "velejar",
        "nadar",
        "pescar"
       ],
       "emoji": "1f6a3",
       "en": "row",
       "example_en": "We row the boat across the lake.",
       "example_pt": "Nós remamos o barco pelo lago.",
       "key": "row",
       "part_of_speech": "verb",
       "pt": "remar"
      }
     ]
    }
   ]
  },
  {
   "level": {
    "cefr": "A2",
    "code": "L4",
    "description": "Situações práticas dentro e fora de casa.",
    "position": 4,
    "title": "Mundo real"
   },
   "schema_version": "1.1.0",
   "stages": [
    {
     "key": "l4-s01",
     "position": 1,
     "sentences": [
      {
       "en": "The flight is full.",
       "key": "l4-s01-x1",
       "position": 1,
       "pt": "O voo está lotado.",
       "target_word_key": "flight"
      },
      {
       "en": "Where is your ticket?",
       "key": "l4-s01-x2",
       "position": 2,
       "pt": "Onde está sua passagem?",
       "target_word_key": "ticket"
      },
      {
       "en": "My seat is next to the window.",
       "key": "l4-s01-x3",
       "position": 3,
       "pt": "Meu assento fica ao lado da janela.",
       "target_word_key": "seat"
      },
      {
       "en": "We are at the wrong gate.",
       "key": "l4-s01-x4",
       "position": 4,
       "pt": "Nós estamos no portão errado.",
       "target_word_key": "gate"
      },
      {
       "en": "Did you lose your passport?",
       "key": "l4-s01-x5",
       "position": 5,
       "pt": "Você perdeu seu passaporte?",
       "target_word_key": "passport"
      }
     ],
     "title": "Aeroporto",
     "words": [
      {
       "crossword_clue": "A trip on a plane",
       "distractors_en": [
        "ride",
        "cruise",
        "tour"
       ],
       "distractors_pt": [
        "carona",
        "cruzeiro",
        "excursão"
       ],
       "emoji": null,
       "en": "flight",
       "example_en": "Our flight leaves at noon.",
       "example_pt": "Nosso voo sai ao meio-dia.",
       "key": "flight",
       "part_of_speech": "noun",
       "pt": "voo"
      },
      {
       "crossword_clue": "You need it to get on a plane or a bus",
       "distractors_en": [
        "receipt",
        "map",
        "badge"
       ],
       "distractors_pt": [
        "recibo",
        "mapa",
        "crachá"
       ],
       "emoji": null,
       "en": "ticket",
       "example_en": "I bought my ticket online.",
       "example_pt": "Eu comprei minha passagem pela internet.",
       "key": "ticket",
       "part_of_speech": "noun",
       "pt": "passagem"
      },
      {
       "crossword_clue": "A small book you show to enter another country",
       "distractors_en": [
        "license",
        "wallet",
        "diary"
       ],
       "distractors_pt": [
        "carteira de motorista",
        "carteira",
        "diário"
       ],
       "emoji": null,
       "en": "passport",
       "example_en": "Don't forget your passport!",
       "example_pt": "Não esqueça seu passaporte!",
       "key": "passport",
       "part_of_speech": "noun",
       "pt": "passaporte"
      },
      {
       "crossword_clue": "The door where you get on the plane",
       "distractors_en": [
        "exit",
        "desk",
        "line"
       ],
       "distractors_pt": [
        "saída",
        "balcão",
        "fila"
       ],
       "emoji": null,
       "en": "gate",
       "example_en": "Our flight leaves from gate ten.",
       "example_pt": "Nosso voo sai do portão dez.",
       "key": "gate",
       "part_of_speech": "noun",
       "pt": "portão"
      },
      {
       "crossword_clue": "All the bags you take on a trip",
       "distractors_en": [
        "cargo",
        "mail",
        "package"
       ],
       "distractors_pt": [
        "carga",
        "correio",
        "pacote"
       ],
       "emoji": "1f6c4",
       "en": "luggage",
       "example_en": "Where can I pick up my luggage?",
       "example_pt": "Onde posso pegar minha bagagem?",
       "key": "luggage",
       "part_of_speech": "noun",
       "pt": "bagagem"
      },
      {
       "crossword_clue": "Where officers check what you bring into a country",
       "distractors_en": [
        "lobby",
        "terminal",
        "runway"
       ],
       "distractors_pt": [
        "saguão",
        "terminal",
        "pista"
       ],
       "emoji": "1f6c3",
       "en": "customs",
       "example_en": "We waited at customs for an hour.",
       "example_pt": "Nós esperamos na alfândega por uma hora.",
       "key": "customs",
       "part_of_speech": "noun",
       "pt": "alfândega"
      },
      {
       "crossword_clue": "When a plane or a train leaves",
       "distractors_en": [
        "arrival",
        "landing",
        "transfer"
       ],
       "distractors_pt": [
        "chegada",
        "pouso",
        "conexão"
       ],
       "emoji": "1f6eb",
       "en": "departure",
       "example_en": "The departure time is six o'clock.",
       "example_pt": "O horário de partida é seis horas.",
       "key": "departure",
       "part_of_speech": "noun",
       "pt": "partida"
      },
      {
       "crossword_clue": "When you get to a place",
       "distractors_en": [
        "departure",
        "takeoff",
        "exit"
       ],
       "distractors_pt": [
        "partida",
        "decolagem",
        "saída"
       ],
       "emoji": "1f6ec",
       "en": "arrival",
       "example_en": "The arrival hall is very busy.",
       "example_pt": "O saguão de chegada está muito cheio.",
       "key": "arrival",
       "part_of_speech": "noun",
       "pt": "chegada"
      },
      {
       "crossword_clue": "A place to sit on a plane or a bus",
       "distractors_en": [
        "aisle",
        "bench",
        "row"
       ],
       "distractors_pt": [
        "corredor",
        "banco",
        "fileira"
       ],
       "emoji": "1f4ba",
       "en": "seat",
       "example_en": "I want a window seat.",
       "example_pt": "Eu quero um assento na janela.",
       "key": "seat",
       "part_of_speech": "noun",
       "pt": "assento"
      },
      {
       "crossword_clue": "When something happens later than planned",
       "distractors_en": [
        "change",
        "stop",
        "rest"
       ],
       "distractors_pt": [
        "mudança",
        "parada",
        "descanso"
       ],
       "emoji": null,
       "en": "delay",
       "example_en": "There is a delay because of the rain.",
       "example_pt": "Há um atraso por causa da chuva.",
       "key": "delay",
       "part_of_speech": "noun",
       "pt": "atraso"
      }
     ]
    },
    {
     "key": "l4-s02",
     "position": 2,
     "sentences": [
      {
       "en": "My bank has a new app.",
       "key": "l4-s02-x1",
       "position": 1,
       "pt": "Meu banco tem um aplicativo novo.",
       "target_word_key": "bank"
      },
      {
       "en": "I want to save more.",
       "key": "l4-s02-x2",
       "position": 2,
       "pt": "Eu quero economizar mais.",
       "target_word_key": "save"
      },
      {
       "en": "Where is the nearest ATM?",
       "key": "l4-s02-x3",
       "position": 3,
       "pt": "Onde fica o caixa eletrônico mais próximo?",
       "target_word_key": "atm"
      },
      {
       "en": "Do you need a receipt?",
       "key": "l4-s02-x4",
       "position": 4,
       "pt": "Você precisa de um recibo?",
       "target_word_key": "receipt"
      },
      {
       "en": "Our debt is too big.",
       "key": "l4-s02-x5",
       "position": 5,
       "pt": "Nossa dívida é grande demais.",
       "target_word_key": "debt"
      }
     ],
     "title": "Banco",
     "words": [
      {
       "crossword_clue": "A place that keeps your money safe",
       "distractors_en": [
        "store",
        "office",
        "school"
       ],
       "distractors_pt": [
        "loja",
        "escritório",
        "escola"
       ],
       "emoji": "1f3e6",
       "en": "bank",
       "example_en": "The bank closes at four.",
       "example_pt": "O banco fecha às quatro.",
       "key": "bank",
       "part_of_speech": "noun",
       "pt": "banco"
      },
      {
       "crossword_clue": "Your money record at a bank",
       "distractors_en": [
        "card",
        "wallet",
        "safe"
       ],
       "distractors_pt": [
        "cartão",
        "carteira",
        "cofre"
       ],
       "emoji": null,
       "en": "account",
       "example_en": "I want to open an account.",
       "example_pt": "Eu quero abrir uma conta.",
       "key": "account",
       "part_of_speech": "noun",
       "pt": "conta bancária"
      },
      {
       "crossword_clue": "The money used in the USA",
       "distractors_en": [
        "euro",
        "peso",
        "pound"
       ],
       "distractors_pt": [
        "euro",
        "peso",
        "libra"
       ],
       "emoji": "1f4b5",
       "en": "dollar",
       "example_en": "One dollar is not much money.",
       "example_pt": "Um dólar não é muito dinheiro.",
       "key": "dollar",
       "part_of_speech": "noun",
       "pt": "dólar"
      },
      {
       "crossword_clue": "Money you borrow and must pay back",
       "distractors_en": [
        "gift",
        "prize",
        "tax"
       ],
       "distractors_pt": [
        "presente",
        "prêmio",
        "imposto"
       ],
       "emoji": null,
       "en": "loan",
       "example_en": "They got a loan to buy a house.",
       "example_pt": "Eles conseguiram um empréstimo para comprar uma casa.",
       "key": "loan",
       "part_of_speech": "noun",
       "pt": "empréstimo"
      },
      {
       "crossword_clue": "Keep money and not use it",
       "distractors_en": [
        "spend",
        "lose",
        "waste"
       ],
       "distractors_pt": [
        "gastar",
        "perder",
        "desperdiçar"
       ],
       "emoji": null,
       "en": "save",
       "example_en": "I save money every month.",
       "example_pt": "Eu economizo dinheiro todo mês.",
       "key": "save",
       "part_of_speech": "verb",
       "pt": "economizar"
      },
      {
       "crossword_clue": "Use money to buy things",
       "distractors_en": [
        "save",
        "earn",
        "keep"
       ],
       "distractors_pt": [
        "economizar",
        "ganhar",
        "guardar"
       ],
       "emoji": null,
       "en": "spend",
       "example_en": "Don't spend all your money.",
       "example_pt": "Não gaste todo o seu dinheiro.",
       "key": "spend",
       "part_of_speech": "verb",
       "pt": "gastar"
      },
      {
       "crossword_clue": "Take money out of the bank",
       "distractors_en": [
        "deposit",
        "borrow",
        "lend"
       ],
       "distractors_pt": [
        "depositar",
        "pedir emprestado",
        "emprestar"
       ],
       "emoji": null,
       "en": "withdraw",
       "example_en": "I need to withdraw some cash.",
       "example_pt": "Eu preciso sacar um pouco de dinheiro.",
       "key": "withdraw",
       "part_of_speech": "verb",
       "pt": "sacar"
      },
      {
       "crossword_clue": "A machine in the street that gives you cash",
       "distractors_en": [
        "kiosk",
        "counter",
        "safe"
       ],
       "distractors_pt": [
        "quiosque",
        "balcão",
        "cofre"
       ],
       "emoji": "1f3e7",
       "en": "ATM",
       "example_en": "Is there an ATM near here?",
       "example_pt": "Tem um caixa eletrônico aqui perto?",
       "key": "atm",
       "part_of_speech": "noun",
       "pt": "caixa eletrônico"
      },
      {
       "crossword_clue": "A paper that shows what you paid",
       "distractors_en": [
        "ticket",
        "menu",
        "letter"
       ],
       "distractors_pt": [
        "passagem",
        "cardápio",
        "carta"
       ],
       "emoji": "1f9fe",
       "en": "receipt",
       "example_en": "Keep the receipt, please.",
       "example_pt": "Guarde o recibo, por favor.",
       "key": "receipt",
       "part_of_speech": "noun",
       "pt": "recibo"
      },
      {
       "crossword_clue": "Money that you owe",
       "distractors_en": [
        "profit",
        "bonus",
        "gift"
       ],
       "distractors_pt": [
        "lucro",
        "bônus",
        "presente"
       ],
       "emoji": null,
       "en": "debt",
       "example_en": "He has a big debt.",
       "example_pt": "Ele tem uma dívida grande.",
       "key": "debt",
       "part_of_speech": "noun",
       "pt": "dívida"
      }
     ]
    },
    {
     "key": "l4-s03",
     "position": 3,
     "sentences": [
      {
       "en": "The exam was very easy.",
       "key": "l4-s03-x1",
       "position": 1,
       "pt": "A prova foi muito fácil.",
       "target_word_key": "exam"
      },
      {
       "en": "Children learn very fast.",
       "key": "l4-s03-x2",
       "position": 2,
       "pt": "Crianças aprendem muito rápido.",
       "target_word_key": "learn"
      },
      {
       "en": "Your answer is correct.",
       "key": "l4-s03-x3",
       "position": 3,
       "pt": "Sua resposta está correta.",
       "target_word_key": "answer"
      },
      {
       "en": "What is your question?",
       "key": "l4-s03-x4",
       "position": 4,
       "pt": "Qual é a sua pergunta?",
       "target_word_key": "question"
      },
      {
       "en": "I need to study more.",
       "key": "l4-s03-x5",
       "position": 5,
       "pt": "Eu preciso estudar mais.",
       "target_word_key": "study"
      }
     ],
     "title": "Estudos",
     "words": [
      {
       "crossword_clue": "A test at school",
       "distractors_en": [
        "class",
        "trip",
        "break"
       ],
       "distractors_pt": [
        "aula",
        "passeio",
        "intervalo"
       ],
       "emoji": null,
       "en": "exam",
       "example_en": "I have an exam tomorrow.",
       "example_pt": "Eu tenho uma prova amanhã.",
       "key": "exam",
       "part_of_speech": "noun",
       "pt": "prova"
      },
      {
       "crossword_clue": "A number or letter that shows how well you did",
       "distractors_en": [
        "prize",
        "class",
        "book"
       ],
       "distractors_pt": [
        "prêmio",
        "aula",
        "livro"
       ],
       "emoji": null,
       "en": "grade",
       "example_en": "She got a good grade in math.",
       "example_pt": "Ela tirou uma nota boa em matemática.",
       "key": "grade",
       "part_of_speech": "noun",
       "pt": "nota"
      },
      {
       "crossword_clue": "Get new knowledge or a new skill",
       "distractors_en": [
        "teach",
        "forget",
        "sell"
       ],
       "distractors_pt": [
        "ensinar",
        "esquecer",
        "vender"
       ],
       "emoji": null,
       "en": "learn",
       "example_en": "I want to learn English.",
       "example_pt": "Eu quero aprender inglês.",
       "key": "learn",
       "part_of_speech": "verb",
       "pt": "aprender"
      },
      {
       "crossword_clue": "Read and practice so you can learn",
       "distractors_en": [
        "rest",
        "play",
        "sleep"
       ],
       "distractors_pt": [
        "descansar",
        "brincar",
        "dormir"
       ],
       "emoji": null,
       "en": "study",
       "example_en": "We study together every night.",
       "example_pt": "Nós estudamos juntos toda noite.",
       "key": "study",
       "part_of_speech": "verb",
       "pt": "estudar"
      },
      {
       "crossword_clue": "A short piece of writing about one topic",
       "distractors_en": [
        "poem",
        "letter",
        "list"
       ],
       "distractors_pt": [
        "poema",
        "carta",
        "lista"
       ],
       "emoji": null,
       "en": "essay",
       "example_en": "Write an essay about your city.",
       "example_pt": "Escreva uma redação sobre sua cidade.",
       "key": "essay",
       "part_of_speech": "noun",
       "pt": "redação"
      },
      {
       "crossword_clue": "A new thought or plan in your mind",
       "distractors_en": [
        "plan",
        "dream",
        "rule"
       ],
       "distractors_pt": [
        "plano",
        "sonho",
        "regra"
       ],
       "emoji": "1f4a1",
       "en": "idea",
       "example_en": "I have an idea for the project.",
       "example_pt": "Eu tenho uma ideia para o projeto.",
       "key": "idea",
       "part_of_speech": "noun",
       "pt": "ideia"
      },
      {
       "crossword_clue": "What you say after someone asks you something",
       "distractors_en": [
        "question",
        "reason",
        "rule"
       ],
       "distractors_pt": [
        "pergunta",
        "motivo",
        "regra"
       ],
       "emoji": null,
       "en": "answer",
       "example_en": "I don't know the answer.",
       "example_pt": "Eu não sei a resposta.",
       "key": "answer",
       "part_of_speech": "noun",
       "pt": "resposta"
      },
      {
       "crossword_clue": "A book with empty pages for your notes",
       "distractors_en": [
        "textbook",
        "folder",
        "diary"
       ],
       "distractors_pt": [
        "livro didático",
        "pasta",
        "diário"
       ],
       "emoji": "1f4d3",
       "en": "notebook",
       "example_en": "Write the words in your notebook.",
       "example_pt": "Escreva as palavras no seu caderno.",
       "key": "notebook",
       "part_of_speech": "noun",
       "pt": "caderno"
      },
      {
       "crossword_clue": "Something you ask when you want to know",
       "distractors_en": [
        "answer",
        "story",
        "rule"
       ],
       "distractors_pt": [
        "resposta",
        "história",
        "regra"
       ],
       "emoji": "2753",
       "en": "question",
       "example_en": "Can I ask a question?",
       "example_pt": "Posso fazer uma pergunta?",
       "key": "question",
       "part_of_speech": "noun",
       "pt": "pergunta"
      },
      {
       "crossword_clue": "The day you finish school or college",
       "distractors_en": [
        "wedding",
        "concert",
        "exam"
       ],
       "distractors_pt": [
        "casamento",
        "show",
        "prova"
       ],
       "emoji": "1f393",
       "en": "graduation",
       "example_en": "My graduation is in December.",
       "example_pt": "Minha formatura é em dezembro.",
       "key": "graduation",
       "part_of_speech": "noun",
       "pt": "formatura"
      }
     ]
    },
    {
     "key": "l4-s04",
     "position": 4,
     "sentences": [
      {
       "en": "My hair is very short.",
       "key": "l4-s04-x1",
       "position": 1,
       "pt": "Meu cabelo é muito curto.",
       "target_word_key": "hair"
      },
      {
       "en": "Her skin is very soft.",
       "key": "l4-s04-x2",
       "position": 2,
       "pt": "A pele dela é muito macia.",
       "target_word_key": "skin"
      },
      {
       "en": "Your heart beats very fast.",
       "key": "l4-s04-x3",
       "position": 3,
       "pt": "Seu coração bate muito rápido.",
       "target_word_key": "heart"
      },
      {
       "en": "I broke a bone.",
       "key": "l4-s04-x4",
       "position": 4,
       "pt": "Eu quebrei um osso.",
       "target_word_key": "bone"
      },
      {
       "en": "My knee hurts a lot.",
       "key": "l4-s04-x5",
       "position": 5,
       "pt": "Meu joelho dói muito.",
       "target_word_key": "knee"
      }
     ],
     "title": "Corpo e cuidados",
     "words": [
      {
       "crossword_clue": "It grows on your head",
       "distractors_en": [
        "skin",
        "nail",
        "beard"
       ],
       "distractors_pt": [
        "pele",
        "unha",
        "barba"
       ],
       "emoji": null,
       "en": "hair",
       "example_en": "She has long black hair.",
       "example_pt": "Ela tem cabelo preto e comprido.",
       "key": "hair",
       "part_of_speech": "noun",
       "pt": "cabelo"
      },
      {
       "crossword_clue": "It covers your whole body",
       "distractors_en": [
        "hair",
        "bone",
        "nail"
       ],
       "distractors_pt": [
        "cabelo",
        "osso",
        "unha"
       ],
       "emoji": null,
       "en": "skin",
       "example_en": "Use sunscreen to protect your skin.",
       "example_pt": "Use protetor solar para proteger sua pele.",
       "key": "skin",
       "part_of_speech": "noun",
       "pt": "pele"
      },
      {
       "crossword_clue": "It holds up your head",
       "distractors_en": [
        "back",
        "chest",
        "wrist"
       ],
       "distractors_pt": [
        "costas",
        "peito",
        "pulso"
       ],
       "emoji": null,
       "en": "neck",
       "example_en": "My neck hurts after work.",
       "example_pt": "Meu pescoço dói depois do trabalho.",
       "key": "neck",
       "part_of_speech": "noun",
       "pt": "pescoço"
      },
      {
       "crossword_clue": "The middle part of your leg that bends",
       "distractors_en": [
        "elbow",
        "ankle",
        "hip"
       ],
       "distractors_pt": [
        "cotovelo",
        "tornozelo",
        "quadril"
       ],
       "emoji": null,
       "en": "knee",
       "example_en": "He hurt his knee playing soccer.",
       "example_pt": "Ele machucou o joelho jogando futebol.",
       "key": "knee",
       "part_of_speech": "noun",
       "pt": "joelho"
      },
      {
       "crossword_clue": "It pumps blood around your body",
       "distractors_en": [
        "lung",
        "liver",
        "stomach"
       ],
       "distractors_pt": [
        "pulmão",
        "fígado",
        "estômago"
       ],
       "emoji": "1fac0",
       "en": "heart",
       "example_en": "Exercise is good for your heart.",
       "example_pt": "Exercício faz bem para o coração.",
       "key": "heart",
       "part_of_speech": "noun",
       "pt": "coração"
      },
      {
       "crossword_clue": "You think with it",
       "distractors_en": [
        "liver",
        "lung",
        "stomach"
       ],
       "distractors_pt": [
        "fígado",
        "pulmão",
        "estômago"
       ],
       "emoji": "1f9e0",
       "en": "brain",
       "example_en": "Your brain needs sleep.",
       "example_pt": "Seu cérebro precisa de sono.",
       "key": "brain",
       "part_of_speech": "noun",
       "pt": "cérebro"
      },
      {
       "crossword_clue": "A hard part inside your body, like in your arm",
       "distractors_en": [
        "muscle",
        "skin",
        "tooth"
       ],
       "distractors_pt": [
        "músculo",
        "pele",
        "dente"
       ],
       "emoji": "1f9b4",
       "en": "bone",
       "example_en": "The dog has a bone.",
       "example_pt": "O cachorro tem um osso.",
       "key": "bone",
       "part_of_speech": "noun",
       "pt": "osso"
      },
      {
       "crossword_clue": "It helps you move and makes you strong",
       "distractors_en": [
        "bone",
        "fat",
        "skin"
       ],
       "distractors_pt": [
        "osso",
        "gordura",
        "pele"
       ],
       "emoji": "1f4aa",
       "en": "muscle",
       "example_en": "Lifting weights builds muscle.",
       "example_pt": "Levantar peso desenvolve os músculos.",
       "key": "muscle",
       "part_of_speech": "noun",
       "pt": "músculo"
      },
      {
       "crossword_clue": "Cut the hair on your face with a razor",
       "distractors_en": [
        "wash",
        "comb",
        "brush"
       ],
       "distractors_pt": [
        "lavar",
        "pentear",
        "escovar"
       ],
       "emoji": null,
       "en": "shave",
       "example_en": "He likes to shave in the morning.",
       "example_pt": "Ele gosta de se barbear de manhã.",
       "key": "shave",
       "part_of_speech": "verb",
       "pt": "barbear"
      },
      {
       "crossword_clue": "A cream you put on your skin",
       "distractors_en": [
        "soap",
        "shampoo",
        "perfume"
       ],
       "distractors_pt": [
        "sabonete",
        "xampu",
        "perfume"
       ],
       "emoji": "1f9f4",
       "en": "lotion",
       "example_en": "Put some lotion on your dry skin.",
       "example_pt": "Passe um pouco de loção na pele seca.",
       "key": "lotion",
       "part_of_speech": "noun",
       "pt": "loção"
      }
     ]
    },
    {
     "key": "l4-s05",
     "position": 5,
     "sentences": [
      {
       "en": "I got a letter from Ana.",
       "key": "l4-s05-x1",
       "position": 1,
       "pt": "Eu recebi uma carta da Ana.",
       "target_word_key": "letter"
      },
      {
       "en": "Can you call me back?",
       "key": "l4-s05-x2",
       "position": 2,
       "pt": "Você pode me ligar de volta?",
       "target_word_key": "call"
      },
      {
       "en": "We need to talk.",
       "key": "l4-s05-x3",
       "position": 3,
       "pt": "Nós precisamos conversar.",
       "target_word_key": "talk"
      },
      {
       "en": "Her voice is very soft.",
       "key": "l4-s05-x4",
       "position": 4,
       "pt": "A voz dela é muito suave.",
       "target_word_key": "voice"
      },
      {
       "en": "What does this word mean?",
       "key": "l4-s05-x5",
       "position": 5,
       "pt": "O que esta palavra significa?",
       "target_word_key": "word"
      }
     ],
     "title": "Comunicação",
     "words": [
      {
       "crossword_clue": "A message on paper that you send by mail",
       "distractors_en": [
        "card",
        "note",
        "book"
       ],
       "distractors_pt": [
        "cartão",
        "bilhete",
        "livro"
       ],
       "emoji": "2709",
       "en": "letter",
       "example_en": "I write a letter to my grandma.",
       "example_pt": "Eu escrevo uma carta para minha avó.",
       "key": "letter",
       "part_of_speech": "noun",
       "pt": "carta"
      },
      {
       "crossword_clue": "Words you send to someone",
       "distractors_en": [
        "photo",
        "song",
        "gift"
       ],
       "distractors_pt": [
        "foto",
        "música",
        "presente"
       ],
       "emoji": "1f4ac",
       "en": "message",
       "example_en": "Send me a message when you arrive.",
       "example_pt": "Me mande uma mensagem quando chegar.",
       "key": "message",
       "part_of_speech": "noun",
       "pt": "mensagem"
      },
      {
       "crossword_clue": "Use the phone to talk to someone",
       "distractors_en": [
        "text",
        "visit",
        "write"
       ],
       "distractors_pt": [
        "mandar mensagem",
        "visitar",
        "escrever"
       ],
       "emoji": "1f4de",
       "en": "call",
       "example_en": "I will call you tonight.",
       "example_pt": "Eu vou ligar para você hoje à noite.",
       "key": "call",
       "part_of_speech": "verb",
       "pt": "ligar"
      },
      {
       "crossword_clue": "Say things to another person",
       "distractors_en": [
        "listen",
        "read",
        "sing"
       ],
       "distractors_pt": [
        "ouvir",
        "ler",
        "cantar"
       ],
       "emoji": "1f5e3",
       "en": "talk",
       "example_en": "We talk on the phone every day.",
       "example_pt": "Nós conversamos no telefone todo dia.",
       "key": "talk",
       "part_of_speech": "verb",
       "pt": "conversar"
      },
      {
       "crossword_clue": "Speak words",
       "distractors_en": [
        "hear",
        "ask",
        "see"
       ],
       "distractors_pt": [
        "ouvir",
        "perguntar",
        "ver"
       ],
       "emoji": null,
       "en": "say",
       "example_en": "What did you say?",
       "example_pt": "O que você disse?",
       "key": "say",
       "part_of_speech": "verb",
       "pt": "dizer"
      },
      {
       "crossword_clue": "Make something clear so people understand",
       "distractors_en": [
        "repeat",
        "forget",
        "copy"
       ],
       "distractors_pt": [
        "repetir",
        "esquecer",
        "copiar"
       ],
       "emoji": null,
       "en": "explain",
       "example_en": "Can you explain this word?",
       "example_pt": "Você pode explicar esta palavra?",
       "key": "explain",
       "part_of_speech": "verb",
       "pt": "explicar"
      },
      {
       "crossword_clue": "English and Portuguese are two of them",
       "distractors_en": [
        "country",
        "accent",
        "culture"
       ],
       "distractors_pt": [
        "país",
        "sotaque",
        "cultura"
       ],
       "emoji": null,
       "en": "language",
       "example_en": "Spanish is a beautiful language.",
       "example_pt": "O espanhol é um idioma bonito.",
       "key": "language",
       "part_of_speech": "noun",
       "pt": "idioma"
      },
      {
       "crossword_clue": "A group of letters with a meaning",
       "distractors_en": [
        "sentence",
        "page",
        "sound"
       ],
       "distractors_pt": [
        "frase",
        "página",
        "som"
       ],
       "emoji": null,
       "en": "word",
       "example_en": "I don't know this word.",
       "example_pt": "Eu não conheço esta palavra.",
       "key": "word",
       "part_of_speech": "noun",
       "pt": "palavra"
      },
      {
       "crossword_clue": "The sound you make when you speak",
       "distractors_en": [
        "face",
        "smile",
        "song"
       ],
       "distractors_pt": [
        "rosto",
        "sorriso",
        "canção"
       ],
       "emoji": null,
       "en": "voice",
       "example_en": "She has a beautiful voice.",
       "example_pt": "Ela tem uma voz linda.",
       "key": "voice",
       "part_of_speech": "noun",
       "pt": "voz"
      },
      {
       "crossword_clue": "Write or say something back",
       "distractors_en": [
        "ignore",
        "delete",
        "forget"
       ],
       "distractors_pt": [
        "ignorar",
        "apagar",
        "esquecer"
       ],
       "emoji": null,
       "en": "reply",
       "example_en": "I always reply to my messages.",
       "example_pt": "Eu sempre respondo às minhas mensagens.",
       "key": "reply",
       "part_of_speech": "verb",
       "pt": "responder"
      }
     ]
    },
    {
     "key": "l4-s06",
     "position": 6,
     "sentences": [
      {
       "en": "The movie starts at nine.",
       "key": "l4-s06-x1",
       "position": 1,
       "pt": "O filme começa às nove.",
       "target_word_key": "movie"
      },
      {
       "en": "Do you want some popcorn?",
       "key": "l4-s06-x2",
       "position": 2,
       "pt": "Você quer pipoca?",
       "target_word_key": "popcorn"
      },
      {
       "en": "That actor is very tall.",
       "key": "l4-s06-x3",
       "position": 3,
       "pt": "Aquele ator é muito alto.",
       "target_word_key": "actor"
      },
      {
       "en": "What channel is the game on?",
       "key": "l4-s06-x4",
       "position": 4,
       "pt": "Em que canal está o jogo?",
       "target_word_key": "channel"
      },
      {
       "en": "This series is very good.",
       "key": "l4-s06-x5",
       "position": 5,
       "pt": "Esta série é muito boa.",
       "target_word_key": "series"
      }
     ],
     "title": "Mídia e lazer",
     "words": [
      {
       "crossword_clue": "A story with moving pictures that you watch",
       "distractors_en": [
        "show",
        "song",
        "book"
       ],
       "distractors_pt": [
        "programa",
        "música",
        "livro"
       ],
       "emoji": "1f3ac",
       "en": "movie",
       "example_en": "We saw a funny movie yesterday.",
       "example_pt": "Nós vimos um filme engraçado ontem.",
       "key": "movie",
       "part_of_speech": "noun",
       "pt": "filme"
      },
      {
       "crossword_clue": "A building where actors perform plays",
       "distractors_en": [
        "museum",
        "stadium",
        "circus"
       ],
       "distractors_pt": [
        "museu",
        "estádio",
        "circo"
       ],
       "emoji": "1f3ad",
       "en": "theater",
       "example_en": "We went to the theater last night.",
       "example_pt": "Nós fomos ao teatro ontem à noite.",
       "key": "theater",
       "part_of_speech": "noun",
       "pt": "teatro"
      },
      {
       "crossword_clue": "A snack that pops when you heat it",
       "distractors_en": [
        "candy",
        "chips",
        "nuts"
       ],
       "distractors_pt": [
        "bala",
        "salgadinho",
        "nozes"
       ],
       "emoji": "1f37f",
       "en": "popcorn",
       "example_en": "I always eat popcorn at the movies.",
       "example_pt": "Eu sempre como pipoca no cinema.",
       "key": "popcorn",
       "part_of_speech": "noun",
       "pt": "pipoca"
      },
      {
       "crossword_clue": "A place where you go to watch films",
       "distractors_en": [
        "museum",
        "library",
        "mall"
       ],
       "distractors_pt": [
        "museu",
        "biblioteca",
        "shopping"
       ],
       "emoji": null,
       "en": "cinema",
       "example_en": "The new cinema has big screens.",
       "example_pt": "O cinema novo tem telas grandes.",
       "key": "cinema",
       "part_of_speech": "noun",
       "pt": "cinema"
      },
      {
       "crossword_clue": "A person who plays a part in a film or play",
       "distractors_en": [
        "singer",
        "writer",
        "dancer"
       ],
       "distractors_pt": [
        "cantor",
        "escritor",
        "dançarino"
       ],
       "emoji": null,
       "en": "actor",
       "example_en": "He is a famous actor.",
       "example_pt": "Ele é um ator famoso.",
       "key": "actor",
       "part_of_speech": "noun",
       "pt": "ator"
      },
      {
       "crossword_clue": "You choose it on your TV to watch a show",
       "distractors_en": [
        "show",
        "screen",
        "remote"
       ],
       "distractors_pt": [
        "programa",
        "tela",
        "controle"
       ],
       "emoji": null,
       "en": "channel",
       "example_en": "Change the channel, please.",
       "example_pt": "Mude de canal, por favor.",
       "key": "channel",
       "part_of_speech": "noun",
       "pt": "canal"
      },
      {
       "crossword_clue": "A TV show with many episodes",
       "distractors_en": [
        "movie",
        "song",
        "game"
       ],
       "distractors_pt": [
        "filme",
        "música",
        "jogo"
       ],
       "emoji": null,
       "en": "series",
       "example_en": "This series has three seasons.",
       "example_pt": "Esta série tem três temporadas.",
       "key": "series",
       "part_of_speech": "noun",
       "pt": "série"
      },
      {
       "crossword_clue": "A funny film or show",
       "distractors_en": [
        "drama",
        "horror",
        "cartoon"
       ],
       "distractors_pt": [
        "drama",
        "terror",
        "desenho animado"
       ],
       "emoji": null,
       "en": "comedy",
       "example_en": "I like to watch a comedy on Friday.",
       "example_pt": "Eu gosto de assistir a uma comédia na sexta.",
       "key": "comedy",
       "part_of_speech": "noun",
       "pt": "comédia"
      },
      {
       "crossword_clue": "A game you play on a screen with a controller",
       "distractors_en": [
        "board game",
        "card game",
        "puzzle"
       ],
       "distractors_pt": [
        "jogo de tabuleiro",
        "jogo de cartas",
        "quebra-cabeça"
       ],
       "emoji": "1f3ae",
       "en": "video game",
       "example_en": "My son plays a video game after school.",
       "example_pt": "Meu filho joga videogame depois da escola.",
       "key": "video-game",
       "part_of_speech": "noun",
       "pt": "videogame"
      },
      {
       "crossword_clue": "A thin book with photos that comes out each month",
       "distractors_en": [
        "newspaper",
        "book",
        "comic"
       ],
       "distractors_pt": [
        "jornal",
        "livro",
        "gibi"
       ],
       "emoji": null,
       "en": "magazine",
       "example_en": "She reads a fashion magazine.",
       "example_pt": "Ela lê uma revista de moda.",
       "key": "magazine",
       "part_of_speech": "noun",
       "pt": "revista"
      }
     ]
    },
    {
     "key": "l4-s07",
     "position": 7,
     "sentences": [
      {
       "en": "Can you bake a cake?",
       "key": "l4-s07-x1",
       "position": 1,
       "pt": "Você sabe assar um bolo?",
       "target_word_key": "bake"
      },
      {
       "en": "I need the recipe.",
       "key": "l4-s07-x2",
       "position": 2,
       "pt": "Eu preciso da receita.",
       "target_word_key": "recipe"
      },
      {
       "en": "Don't cut your finger!",
       "key": "l4-s07-x3",
       "position": 3,
       "pt": "Não corte o dedo!",
       "target_word_key": "cut"
      },
      {
       "en": "The butter is too hard.",
       "key": "l4-s07-x4",
       "position": 4,
       "pt": "A manteiga está dura demais.",
       "target_word_key": "butter"
      },
      {
       "en": "The salt is on the table.",
       "key": "l4-s07-x5",
       "position": 5,
       "pt": "O sal está na mesa.",
       "target_word_key": "salt"
      }
     ],
     "title": "Na cozinha",
     "words": [
      {
       "crossword_clue": "Heat water until it bubbles",
       "distractors_en": [
        "freeze",
        "mix",
        "peel"
       ],
       "distractors_pt": [
        "congelar",
        "misturar",
        "descascar"
       ],
       "emoji": null,
       "en": "boil",
       "example_en": "Boil the water for the pasta.",
       "example_pt": "Ferva a água para o macarrão.",
       "key": "boil",
       "part_of_speech": "verb",
       "pt": "ferver"
      },
      {
       "crossword_clue": "Cook food in hot oil",
       "distractors_en": [
        "boil",
        "bake",
        "steam"
       ],
       "distractors_pt": [
        "ferver",
        "assar",
        "cozinhar no vapor"
       ],
       "emoji": null,
       "en": "fry",
       "example_en": "Fry the eggs in a little oil.",
       "example_pt": "Frite os ovos em um pouco de óleo.",
       "key": "fry",
       "part_of_speech": "verb",
       "pt": "fritar"
      },
      {
       "crossword_clue": "Cook food like cake in an oven",
       "distractors_en": [
        "fry",
        "boil",
        "freeze"
       ],
       "distractors_pt": [
        "fritar",
        "ferver",
        "congelar"
       ],
       "emoji": null,
       "en": "bake",
       "example_en": "We bake bread on Sundays.",
       "example_pt": "Nós assamos pão aos domingos.",
       "key": "bake",
       "part_of_speech": "verb",
       "pt": "assar"
      },
      {
       "crossword_clue": "Make pieces of food with a knife",
       "distractors_en": [
        "mix",
        "peel",
        "wash"
       ],
       "distractors_pt": [
        "misturar",
        "descascar",
        "lavar"
       ],
       "emoji": null,
       "en": "cut",
       "example_en": "Cut the onion into small pieces.",
       "example_pt": "Corte a cebola em pedaços pequenos.",
       "key": "cut",
       "part_of_speech": "verb",
       "pt": "cortar"
      },
      {
       "crossword_clue": "Steps that tell you how to cook a dish",
       "distractors_en": [
        "menu",
        "list",
        "bill"
       ],
       "distractors_pt": [
        "cardápio",
        "lista",
        "conta"
       ],
       "emoji": null,
       "en": "recipe",
       "example_en": "This recipe is easy to follow.",
       "example_pt": "Esta receita é fácil de seguir.",
       "key": "recipe",
       "part_of_speech": "noun",
       "pt": "receita"
      },
      {
       "crossword_clue": "White grains from the sea that add flavor",
       "distractors_en": [
        "sugar",
        "flour",
        "rice"
       ],
       "distractors_pt": [
        "açúcar",
        "farinha",
        "arroz"
       ],
       "emoji": "1f9c2",
       "en": "salt",
       "example_en": "Add a little salt to the soup.",
       "example_pt": "Coloque um pouco de sal na sopa.",
       "key": "salt",
       "part_of_speech": "noun",
       "pt": "sal"
      },
      {
       "crossword_clue": "Soft yellow food made from cream",
       "distractors_en": [
        "cheese",
        "cream",
        "jam"
       ],
       "distractors_pt": [
        "queijo",
        "creme",
        "geleia"
       ],
       "emoji": "1f9c8",
       "en": "butter",
       "example_en": "Spread butter on the toast.",
       "example_pt": "Passe manteiga na torrada.",
       "key": "butter",
       "part_of_speech": "noun",
       "pt": "manteiga"
      },
      {
       "crossword_clue": "A sweet food that bees make",
       "distractors_en": [
        "jam",
        "syrup",
        "sugar"
       ],
       "distractors_pt": [
        "geleia",
        "xarope",
        "açúcar"
       ],
       "emoji": "1f36f",
       "en": "honey",
       "example_en": "This honey is very sweet.",
       "example_pt": "Este mel é muito doce.",
       "key": "honey",
       "part_of_speech": "noun",
       "pt": "mel"
      },
      {
       "crossword_clue": "A small white plant with a strong smell",
       "distractors_en": [
        "onion",
        "ginger",
        "mint"
       ],
       "distractors_pt": [
        "cebola",
        "gengibre",
        "hortelã"
       ],
       "emoji": "1f9c4",
       "en": "garlic",
       "example_en": "The soup has a lot of garlic.",
       "example_pt": "A sopa tem muito alho.",
       "key": "garlic",
       "part_of_speech": "noun",
       "pt": "alho"
      },
      {
       "crossword_clue": "A small red or green vegetable that is very hot",
       "distractors_en": [
        "ginger",
        "mint",
        "cinnamon"
       ],
       "distractors_pt": [
        "gengibre",
        "hortelã",
        "canela"
       ],
       "emoji": "1f336",
       "en": "pepper",
       "example_en": "This pepper is very hot.",
       "example_pt": "Esta pimenta é muito ardida.",
       "key": "pepper",
       "part_of_speech": "noun",
       "pt": "pimenta"
      }
     ]
    },
    {
     "key": "l4-s08",
     "position": 8,
     "sentences": [
      {
       "en": "The lion is sleeping.",
       "key": "l4-s08-x1",
       "position": 1,
       "pt": "O leão está dormindo.",
       "target_word_key": "lion"
      },
      {
       "en": "That monkey is very funny.",
       "key": "l4-s08-x2",
       "position": 2,
       "pt": "Aquele macaco é muito engraçado.",
       "target_word_key": "monkey"
      },
      {
       "en": "The snake is under the rock.",
       "key": "l4-s08-x3",
       "position": 3,
       "pt": "A cobra está embaixo da pedra.",
       "target_word_key": "snake"
      },
      {
       "en": "We saw a big whale.",
       "key": "l4-s08-x4",
       "position": 4,
       "pt": "Nós vimos uma baleia grande.",
       "target_word_key": "whale"
      },
      {
       "en": "The bear is looking for food.",
       "key": "l4-s08-x5",
       "position": 5,
       "pt": "O urso está procurando comida.",
       "target_word_key": "bear"
      }
     ],
     "title": "Animais selvagens",
     "words": [
      {
       "crossword_clue": "A big wild cat with a mane",
       "distractors_en": [
        "leopard",
        "panther",
        "lynx"
       ],
       "distractors_pt": [
        "leopardo",
        "pantera",
        "lince"
       ],
       "emoji": "1f981",
       "en": "lion",
       "example_en": "The lion is the king of the jungle.",
       "example_pt": "O leão é o rei da selva.",
       "key": "lion",
       "part_of_speech": "noun",
       "pt": "leão"
      },
      {
       "crossword_clue": "A big orange cat with black lines",
       "distractors_en": [
        "leopard",
        "panther",
        "lion"
       ],
       "distractors_pt": [
        "leopardo",
        "pantera",
        "leão"
       ],
       "emoji": "1f405",
       "en": "tiger",
       "example_en": "A tiger has black stripes.",
       "example_pt": "Um tigre tem listras pretas.",
       "key": "tiger",
       "part_of_speech": "noun",
       "pt": "tigre"
      },
      {
       "crossword_clue": "An animal that climbs trees and loves bananas",
       "distractors_en": [
        "sloth",
        "parrot",
        "koala"
       ],
       "distractors_pt": [
        "bicho-preguiça",
        "papagaio",
        "coala"
       ],
       "emoji": "1f412",
       "en": "monkey",
       "example_en": "The monkey eats a banana.",
       "example_pt": "O macaco come uma banana.",
       "key": "monkey",
       "part_of_speech": "noun",
       "pt": "macaco"
      },
      {
       "crossword_clue": "A big animal with thick fur that likes honey",
       "distractors_en": [
        "wolf",
        "moose",
        "boar"
       ],
       "distractors_pt": [
        "lobo",
        "alce",
        "javali"
       ],
       "emoji": "1f43b",
       "en": "bear",
       "example_en": "The bear sleeps all winter.",
       "example_pt": "O urso dorme o inverno todo.",
       "key": "bear",
       "part_of_speech": "noun",
       "pt": "urso"
      },
      {
       "crossword_clue": "A long animal with no legs",
       "distractors_en": [
        "lizard",
        "worm",
        "frog"
       ],
       "distractors_pt": [
        "lagarto",
        "minhoca",
        "sapo"
       ],
       "emoji": "1f40d",
       "en": "snake",
       "example_en": "Be careful, there is a snake!",
       "example_pt": "Cuidado, tem uma cobra!",
       "key": "snake",
       "part_of_speech": "noun",
       "pt": "cobra"
      },
      {
       "crossword_clue": "A wild animal like a big dog that howls",
       "distractors_en": [
        "coyote",
        "hyena",
        "jackal"
       ],
       "distractors_pt": [
        "coiote",
        "hiena",
        "chacal"
       ],
       "emoji": "1f43a",
       "en": "wolf",
       "example_en": "The wolf howls at night.",
       "example_pt": "O lobo uiva à noite.",
       "key": "wolf",
       "part_of_speech": "noun",
       "pt": "lobo"
      },
      {
       "crossword_clue": "The tallest animal in the world",
       "distractors_en": [
        "camel",
        "zebra",
        "horse"
       ],
       "distractors_pt": [
        "camelo",
        "zebra",
        "cavalo"
       ],
       "emoji": "1f992",
       "en": "giraffe",
       "example_en": "The giraffe has a very long neck.",
       "example_pt": "A girafa tem um pescoço muito longo.",
       "key": "giraffe",
       "part_of_speech": "noun",
       "pt": "girafa"
      },
      {
       "crossword_clue": "A big fish with sharp teeth",
       "distractors_en": [
        "dolphin",
        "seal",
        "squid"
       ],
       "distractors_pt": [
        "golfinho",
        "foca",
        "lula"
       ],
       "emoji": "1f988",
       "en": "shark",
       "example_en": "A shark has many sharp teeth.",
       "example_pt": "Um tubarão tem muitos dentes afiados.",
       "key": "shark",
       "part_of_speech": "noun",
       "pt": "tubarão"
      },
      {
       "crossword_clue": "A huge sea animal that breathes air",
       "distractors_en": [
        "dolphin",
        "seal",
        "shark"
       ],
       "distractors_pt": [
        "golfinho",
        "foca",
        "tubarão"
       ],
       "emoji": "1f40b",
       "en": "whale",
       "example_en": "The whale is the biggest animal in the sea.",
       "example_pt": "A baleia é o maior animal do mar.",
       "key": "whale",
       "part_of_speech": "noun",
       "pt": "baleia"
      },
      {
       "crossword_clue": "A small wild animal with red fur and a big tail",
       "distractors_en": [
        "wolf",
        "cat",
        "squirrel"
       ],
       "distractors_pt": [
        "lobo",
        "gato",
        "esquilo"
       ],
       "emoji": "1f98a",
       "en": "fox",
       "example_en": "The fox has a red tail.",
       "example_pt": "A raposa tem um rabo vermelho.",
       "key": "fox",
       "part_of_speech": "noun",
       "pt": "raposa"
      }
     ]
    },
    {
     "key": "l4-s09",
     "position": 9,
     "sentences": [
      {
       "en": "I love the summer sun.",
       "key": "l4-s09-x1",
       "position": 1,
       "pt": "Eu amo o sol de verão.",
       "target_word_key": "summer"
      },
      {
       "en": "This winter is very cold.",
       "key": "l4-s09-x2",
       "position": 2,
       "pt": "Este inverno está muito frio.",
       "target_word_key": "winter"
      },
      {
       "en": "The ice is very thin.",
       "key": "l4-s09-x3",
       "position": 3,
       "pt": "O gelo está muito fino.",
       "target_word_key": "ice"
      },
      {
       "en": "A big storm is coming.",
       "key": "l4-s09-x4",
       "position": 4,
       "pt": "Uma grande tempestade está chegando.",
       "target_word_key": "storm"
      },
      {
       "en": "The fog is very thick.",
       "key": "l4-s09-x5",
       "position": 5,
       "pt": "A neblina está muito densa.",
       "target_word_key": "fog"
      }
     ],
     "title": "Estações do ano",
     "words": [
      {
       "crossword_clue": "The season when flowers start to grow",
       "distractors_en": [
        "summer",
        "winter",
        "autumn"
       ],
       "distractors_pt": [
        "verão",
        "inverno",
        "outono"
       ],
       "emoji": null,
       "en": "spring",
       "example_en": "Flowers grow in spring.",
       "example_pt": "As flores crescem na primavera.",
       "key": "spring",
       "part_of_speech": "noun",
       "pt": "primavera"
      },
      {
       "crossword_clue": "The hottest season of the year",
       "distractors_en": [
        "spring",
        "winter",
        "autumn"
       ],
       "distractors_pt": [
        "primavera",
        "inverno",
        "outono"
       ],
       "emoji": null,
       "en": "summer",
       "example_en": "We go to the beach in summer.",
       "example_pt": "Nós vamos à praia no verão.",
       "key": "summer",
       "part_of_speech": "noun",
       "pt": "verão"
      },
      {
       "crossword_clue": "The season between summer and winter",
       "distractors_en": [
        "spring",
        "summer",
        "winter"
       ],
       "distractors_pt": [
        "primavera",
        "verão",
        "inverno"
       ],
       "emoji": null,
       "en": "autumn",
       "example_en": "The leaves fall in autumn.",
       "example_pt": "As folhas caem no outono.",
       "key": "autumn",
       "part_of_speech": "noun",
       "pt": "outono"
      },
      {
       "crossword_clue": "The coldest season of the year",
       "distractors_en": [
        "summer",
        "spring",
        "autumn"
       ],
       "distractors_pt": [
        "verão",
        "primavera",
        "outono"
       ],
       "emoji": null,
       "en": "winter",
       "example_en": "Winter is very cold here.",
       "example_pt": "O inverno é muito frio aqui.",
       "key": "winter",
       "part_of_speech": "noun",
       "pt": "inverno"
      },
      {
       "crossword_clue": "Spring, summer, autumn or winter",
       "distractors_en": [
        "month",
        "week",
        "holiday"
       ],
       "distractors_pt": [
        "mês",
        "semana",
        "feriado"
       ],
       "emoji": null,
       "en": "season",
       "example_en": "Which season do you like best?",
       "example_pt": "De qual estação você gosta mais?",
       "key": "season",
       "part_of_speech": "noun",
       "pt": "estação"
      },
      {
       "crossword_clue": "A flat green part of a tree",
       "distractors_en": [
        "branch",
        "flower",
        "seed"
       ],
       "distractors_pt": [
        "galho",
        "flor",
        "semente"
       ],
       "emoji": "1f341",
       "en": "leaf",
       "example_en": "A red leaf fell on my car.",
       "example_pt": "Uma folha vermelha caiu no meu carro.",
       "key": "leaf",
       "part_of_speech": "noun",
       "pt": "folha"
      },
      {
       "crossword_clue": "Frozen water",
       "distractors_en": [
        "snow",
        "water",
        "steam"
       ],
       "distractors_pt": [
        "neve",
        "água",
        "vapor"
       ],
       "emoji": "1f9ca",
       "en": "ice",
       "example_en": "Put some ice in my juice.",
       "example_pt": "Coloque um pouco de gelo no meu suco.",
       "key": "ice",
       "part_of_speech": "noun",
       "pt": "gelo"
      },
      {
       "crossword_clue": "Bad weather with strong wind and rain",
       "distractors_en": [
        "breeze",
        "cloud",
        "rainbow"
       ],
       "distractors_pt": [
        "brisa",
        "nuvem",
        "arco-íris"
       ],
       "emoji": "26c8",
       "en": "storm",
       "example_en": "The storm broke many trees.",
       "example_pt": "A tempestade quebrou muitas árvores.",
       "key": "storm",
       "part_of_speech": "noun",
       "pt": "tempestade"
      },
      {
       "crossword_clue": "A low cloud that makes it hard to see",
       "distractors_en": [
        "smoke",
        "dust",
        "steam"
       ],
       "distractors_pt": [
        "fumaça",
        "poeira",
        "vapor"
       ],
       "emoji": "1f32b",
       "en": "fog",
       "example_en": "There is thick fog on the road.",
       "example_pt": "Há uma neblina densa na estrada.",
       "key": "fog",
       "part_of_speech": "noun",
       "pt": "neblina"
      },
      {
       "crossword_clue": "A figure that children build out of snow",
       "distractors_en": [
        "scarecrow",
        "statue",
        "robot"
       ],
       "distractors_pt": [
        "espantalho",
        "estátua",
        "robô"
       ],
       "emoji": "26c4",
       "en": "snowman",
       "example_en": "The kids made a snowman.",
       "example_pt": "As crianças fizeram um boneco de neve.",
       "key": "snowman",
       "part_of_speech": "noun",
       "pt": "boneco de neve"
      }
     ]
    },
    {
     "key": "l4-s10",
     "position": 10,
     "sentences": [
      {
       "en": "Where did you meet him?",
       "key": "l4-s10-x1",
       "position": 1,
       "pt": "Onde você o conheceu?",
       "target_word_key": "meet"
      },
      {
       "en": "Can I trust you?",
       "key": "l4-s10-x2",
       "position": 2,
       "pt": "Posso confiar em você?",
       "target_word_key": "trust"
      },
      {
       "en": "I lost my ring.",
       "key": "l4-s10-x3",
       "position": 3,
       "pt": "Eu perdi meu anel.",
       "target_word_key": "ring"
      },
      {
       "en": "Our new neighbor is nice.",
       "key": "l4-s10-x4",
       "position": 4,
       "pt": "Nosso vizinho novo é legal.",
       "target_word_key": "neighbor"
      },
      {
       "en": "They make a nice couple.",
       "key": "l4-s10-x5",
       "position": 5,
       "pt": "Eles formam um belo casal.",
       "target_word_key": "couple"
      }
     ],
     "title": "Relacionamentos",
     "words": [
      {
       "crossword_clue": "Two people who are in love",
       "distractors_en": [
        "group",
        "team",
        "family"
       ],
       "distractors_pt": [
        "grupo",
        "equipe",
        "família"
       ],
       "emoji": "1f491",
       "en": "couple",
       "example_en": "They are a happy couple.",
       "example_pt": "Eles são um casal feliz.",
       "key": "couple",
       "part_of_speech": "noun",
       "pt": "casal"
      },
      {
       "crossword_clue": "Jewelry you wear on your finger",
       "distractors_en": [
        "necklace",
        "bracelet",
        "watch"
       ],
       "distractors_pt": [
        "colar",
        "pulseira",
        "relógio"
       ],
       "emoji": "1f48d",
       "en": "ring",
       "example_en": "He gave her a gold ring.",
       "example_pt": "Ele deu a ela um anel de ouro.",
       "key": "ring",
       "part_of_speech": "noun",
       "pt": "anel"
      },
      {
       "crossword_clue": "You touch someone with your lips to show love",
       "distractors_en": [
        "wink",
        "smile",
        "wave"
       ],
       "distractors_pt": [
        "piscadela",
        "sorriso",
        "aceno"
       ],
       "emoji": "1f48b",
       "en": "kiss",
       "example_en": "She gave the baby a kiss.",
       "example_pt": "Ela deu um beijo no bebê.",
       "key": "kiss",
       "part_of_speech": "noun",
       "pt": "beijo"
      },
      {
       "crossword_clue": "You put your arms around someone",
       "distractors_en": [
        "kiss",
        "wave",
        "wink"
       ],
       "distractors_pt": [
        "beijo",
        "aceno",
        "piscadela"
       ],
       "emoji": "1fac2",
       "en": "hug",
       "example_en": "Give me a big hug!",
       "example_pt": "Me dê um abraço apertado!",
       "key": "hug",
       "part_of_speech": "noun",
       "pt": "abraço"
      },
      {
       "crossword_clue": "A person who lives next to you",
       "distractors_en": [
        "cousin",
        "guest",
        "boss"
       ],
       "distractors_pt": [
        "primo",
        "convidado",
        "chefe"
       ],
       "emoji": null,
       "en": "neighbor",
       "example_en": "My neighbor has a big dog.",
       "example_pt": "Meu vizinho tem um cachorro grande.",
       "key": "neighbor",
       "part_of_speech": "noun",
       "pt": "vizinho"
      },
      {
       "crossword_clue": "A man you love but are not married to",
       "distractors_en": [
        "husband",
        "brother",
        "cousin"
       ],
       "distractors_pt": [
        "marido",
        "irmão",
        "primo"
       ],
       "emoji": null,
       "en": "boyfriend",
       "example_en": "Her boyfriend is very funny.",
       "example_pt": "O namorado dela é muito engraçado.",
       "key": "boyfriend",
       "part_of_speech": "noun",
       "pt": "namorado"
      },
      {
       "crossword_clue": "See and talk to someone for the first time",
       "distractors_en": [
        "leave",
        "forget",
        "lose"
       ],
       "distractors_pt": [
        "deixar",
        "esquecer",
        "perder"
       ],
       "emoji": null,
       "en": "meet",
       "example_en": "Nice to meet you!",
       "example_pt": "Prazer em conhecer você!",
       "key": "meet",
       "part_of_speech": "verb",
       "pt": "conhecer"
      },
      {
       "crossword_clue": "Talk in an angry way with someone",
       "distractors_en": [
        "agree",
        "laugh",
        "share"
       ],
       "distractors_pt": [
        "concordar",
        "rir",
        "compartilhar"
       ],
       "emoji": null,
       "en": "argue",
       "example_en": "My parents never argue.",
       "example_pt": "Meus pais nunca discutem.",
       "key": "argue",
       "part_of_speech": "verb",
       "pt": "discutir"
      },
      {
       "crossword_clue": "Believe that someone is honest and good",
       "distractors_en": [
        "doubt",
        "hate",
        "fear"
       ],
       "distractors_pt": [
        "duvidar",
        "odiar",
        "temer"
       ],
       "emoji": null,
       "en": "trust",
       "example_en": "I trust my best friend.",
       "example_pt": "Eu confio no meu melhor amigo.",
       "key": "trust",
       "part_of_speech": "verb",
       "pt": "confiar"
      },
      {
       "crossword_clue": "Stop being angry with someone for a mistake",
       "distractors_en": [
        "blame",
        "punish",
        "forget"
       ],
       "distractors_pt": [
        "culpar",
        "castigar",
        "esquecer"
       ],
       "emoji": null,
       "en": "forgive",
       "example_en": "Please forgive me.",
       "example_pt": "Por favor, me perdoe.",
       "key": "forgive",
       "part_of_speech": "verb",
       "pt": "perdoar"
      }
     ]
    },
    {
     "key": "l4-s11",
     "position": 11,
     "sentences": [
      {
       "en": "I need help with this.",
       "key": "l4-s11-x1",
       "position": 1,
       "pt": "Eu preciso de ajuda com isso.",
       "target_word_key": "help"
      },
      {
       "en": "The house is on fire!",
       "key": "l4-s11-x2",
       "position": 2,
       "pt": "A casa está pegando fogo!",
       "target_word_key": "fire"
      },
      {
       "en": "Where is the police station?",
       "key": "l4-s11-x3",
       "position": 3,
       "pt": "Onde fica a delegacia?",
       "target_word_key": "police"
      },
      {
       "en": "The accident was very bad.",
       "key": "l4-s11-x4",
       "position": 4,
       "pt": "O acidente foi muito grave.",
       "target_word_key": "accident"
      },
      {
       "en": "This street is not safe.",
       "key": "l4-s11-x5",
       "position": 5,
       "pt": "Esta rua não é segura.",
       "target_word_key": "safe"
      }
     ],
     "title": "Emergências",
     "words": [
      {
       "crossword_clue": "What you need when you cannot do something alone",
       "distractors_en": [
        "advice",
        "money",
        "time"
       ],
       "distractors_pt": [
        "conselho",
        "dinheiro",
        "tempo"
       ],
       "emoji": null,
       "en": "help",
       "example_en": "I need your help.",
       "example_pt": "Eu preciso da sua ajuda.",
       "key": "help",
       "part_of_speech": "noun",
       "pt": "ajuda"
      },
      {
       "crossword_clue": "Flames that burn and give heat",
       "distractors_en": [
        "smoke",
        "flood",
        "storm"
       ],
       "distractors_pt": [
        "fumaça",
        "enchente",
        "tempestade"
       ],
       "emoji": "1f525",
       "en": "fire",
       "example_en": "The fire is very hot.",
       "example_pt": "O fogo está muito quente.",
       "key": "fire",
       "part_of_speech": "noun",
       "pt": "fogo"
      },
      {
       "crossword_clue": "The people who keep the law and stop crime",
       "distractors_en": [
        "army",
        "nurse",
        "judge"
       ],
       "distractors_pt": [
        "exército",
        "enfermeiro",
        "juiz"
       ],
       "emoji": "1f693",
       "en": "police",
       "example_en": "Call the police!",
       "example_pt": "Chame a polícia!",
       "key": "police",
       "part_of_speech": "noun",
       "pt": "polícia"
      },
      {
       "crossword_clue": "A vehicle that takes sick people to the hospital",
       "distractors_en": [
        "taxi",
        "truck",
        "bus"
       ],
       "distractors_pt": [
        "táxi",
        "caminhão",
        "ônibus"
       ],
       "emoji": "1f691",
       "en": "ambulance",
       "example_en": "The ambulance is on its way.",
       "example_pt": "A ambulância está a caminho.",
       "key": "ambulance",
       "part_of_speech": "noun",
       "pt": "ambulância"
      },
      {
       "crossword_clue": "A loud sound from a police car",
       "distractors_en": [
        "bell",
        "horn",
        "whistle"
       ],
       "distractors_pt": [
        "sino",
        "buzina",
        "apito"
       ],
       "emoji": "1f6a8",
       "en": "siren",
       "example_en": "I can hear a siren outside.",
       "example_pt": "Eu ouço uma sirene lá fora.",
       "key": "siren",
       "part_of_speech": "noun",
       "pt": "sirene"
      },
      {
       "crossword_clue": "Something bad that happens by chance, like a crash",
       "distractors_en": [
        "party",
        "race",
        "meeting"
       ],
       "distractors_pt": [
        "festa",
        "corrida",
        "reunião"
       ],
       "emoji": null,
       "en": "accident",
       "example_en": "There was an accident on the road.",
       "example_pt": "Houve um acidente na estrada.",
       "key": "accident",
       "part_of_speech": "noun",
       "pt": "acidente"
      },
      {
       "crossword_clue": "Something that can hurt you",
       "distractors_en": [
        "safety",
        "luck",
        "peace"
       ],
       "distractors_pt": [
        "segurança",
        "sorte",
        "paz"
       ],
       "emoji": "26a0",
       "en": "danger",
       "example_en": "Danger! Do not swim here.",
       "example_pt": "Perigo! Não nade aqui.",
       "key": "danger",
       "part_of_speech": "noun",
       "pt": "perigo"
      },
      {
       "crossword_clue": "In pain after an accident",
       "distractors_en": [
        "safe",
        "calm",
        "tired"
       ],
       "distractors_pt": [
        "seguro",
        "calmo",
        "cansado"
       ],
       "emoji": "1f915",
       "en": "hurt",
       "example_en": "Is anyone hurt?",
       "example_pt": "Alguém está machucado?",
       "key": "hurt",
       "part_of_speech": "adjective",
       "pt": "machucado"
      },
      {
       "crossword_clue": "Not in danger",
       "distractors_en": [
        "lost",
        "hurt",
        "scared"
       ],
       "distractors_pt": [
        "perdido",
        "machucado",
        "com medo"
       ],
       "emoji": null,
       "en": "safe",
       "example_en": "You are safe now.",
       "example_pt": "Você está seguro agora.",
       "key": "safe",
       "part_of_speech": "adjective",
       "pt": "seguro"
      },
      {
       "crossword_clue": "A person who steals things",
       "distractors_en": [
        "guard",
        "officer",
        "judge"
       ],
       "distractors_pt": [
        "guarda",
        "policial",
        "juiz"
       ],
       "emoji": null,
       "en": "thief",
       "example_en": "The thief took my bag.",
       "example_pt": "O ladrão levou minha bolsa.",
       "key": "thief",
       "part_of_speech": "noun",
       "pt": "ladrão"
      }
     ]
    },
    {
     "key": "l4-s12",
     "position": 12,
     "sentences": [
      {
       "en": "The gym opens at six.",
       "key": "l4-s12-x1",
       "position": 1,
       "pt": "A academia abre às seis.",
       "target_word_key": "gym"
      },
      {
       "en": "Listen to the coach.",
       "key": "l4-s12-x2",
       "position": 2,
       "pt": "Escute o treinador.",
       "target_word_key": "coach"
      },
      {
       "en": "Do you do yoga?",
       "key": "l4-s12-x3",
       "position": 3,
       "pt": "Você faz ioga?",
       "target_word_key": "yoga"
      },
      {
       "en": "That was a great goal!",
       "key": "l4-s12-x4",
       "position": 4,
       "pt": "Aquele foi um gol incrível!",
       "target_word_key": "goal"
      },
      {
       "en": "Lift the box with your legs.",
       "key": "l4-s12-x5",
       "position": 5,
       "pt": "Levante a caixa com as pernas.",
       "target_word_key": "lift"
      }
     ],
     "title": "Academia e esporte",
     "words": [
      {
       "crossword_clue": "A place with machines where you work out",
       "distractors_en": [
        "pool",
        "park",
        "club"
       ],
       "distractors_pt": [
        "piscina",
        "parque",
        "clube"
       ],
       "emoji": null,
       "en": "gym",
       "example_en": "I go to the gym after work.",
       "example_pt": "Eu vou à academia depois do trabalho.",
       "key": "gym",
       "part_of_speech": "noun",
       "pt": "academia"
      },
      {
       "crossword_clue": "Moving your body to stay healthy",
       "distractors_en": [
        "rest",
        "diet",
        "sleep"
       ],
       "distractors_pt": [
        "descanso",
        "dieta",
        "sono"
       ],
       "emoji": null,
       "en": "exercise",
       "example_en": "Exercise is good for you.",
       "example_pt": "Exercício faz bem para você.",
       "key": "exercise",
       "part_of_speech": "noun",
       "pt": "exercício"
      },
      {
       "crossword_clue": "The person who trains a team",
       "distractors_en": [
        "player",
        "fan",
        "referee"
       ],
       "distractors_pt": [
        "jogador",
        "torcedor",
        "árbitro"
       ],
       "emoji": null,
       "en": "coach",
       "example_en": "Our coach is very strict.",
       "example_pt": "Nosso treinador é muito rigoroso.",
       "key": "coach",
       "part_of_speech": "noun",
       "pt": "treinador"
      },
      {
       "crossword_clue": "Move something up with your arms",
       "distractors_en": [
        "drop",
        "pull",
        "throw"
       ],
       "distractors_pt": [
        "soltar",
        "puxar",
        "arremessar"
       ],
       "emoji": "1f3cb",
       "en": "lift",
       "example_en": "He can lift very heavy weights.",
       "example_pt": "Ele consegue levantar pesos muito pesados.",
       "key": "lift",
       "part_of_speech": "verb",
       "pt": "levantar"
      },
      {
       "crossword_clue": "Make your arms and legs long to warm up",
       "distractors_en": [
        "bend",
        "shake",
        "twist"
       ],
       "distractors_pt": [
        "dobrar",
        "sacudir",
        "torcer"
       ],
       "emoji": null,
       "en": "stretch",
       "example_en": "Stretch your legs before you run.",
       "example_pt": "Alongue as pernas antes de correr.",
       "key": "stretch",
       "part_of_speech": "verb",
       "pt": "alongar"
      },
      {
       "crossword_clue": "Slow exercise with breathing and calm poses",
       "distractors_en": [
        "karate",
        "ballet",
        "judo"
       ],
       "distractors_pt": [
        "caratê",
        "balé",
        "judô"
       ],
       "emoji": "1f9d8",
       "en": "yoga",
       "example_en": "Yoga helps me relax.",
       "example_pt": "A ioga me ajuda a relaxar.",
       "key": "yoga",
       "part_of_speech": "noun",
       "pt": "ioga"
      },
      {
       "crossword_clue": "When the ball goes into the net",
       "distractors_en": [
        "point",
        "foul",
        "pass"
       ],
       "distractors_pt": [
        "ponto",
        "falta",
        "passe"
       ],
       "emoji": "1f945",
       "en": "goal",
       "example_en": "He scored a goal in the last minute.",
       "example_pt": "Ele marcou um gol no último minuto.",
       "key": "goal",
       "part_of_speech": "noun",
       "pt": "gol"
      },
      {
       "crossword_clue": "The number of points in a game",
       "distractors_en": [
        "prize",
        "team",
        "rule"
       ],
       "distractors_pt": [
        "prêmio",
        "equipe",
        "regra"
       ],
       "emoji": null,
       "en": "score",
       "example_en": "What is the score?",
       "example_pt": "Qual é o placar?",
       "key": "score",
       "part_of_speech": "noun",
       "pt": "placar"
      },
      {
       "crossword_clue": "Get wet skin when you are hot",
       "distractors_en": [
        "cry",
        "shake",
        "breathe"
       ],
       "distractors_pt": [
        "chorar",
        "tremer",
        "respirar"
       ],
       "emoji": "1f4a6",
       "en": "sweat",
       "example_en": "I sweat a lot at the gym.",
       "example_pt": "Eu suo muito na academia.",
       "key": "sweat",
       "part_of_speech": "verb",
       "pt": "suar"
      },
      {
       "crossword_clue": "Healthy and strong from exercise",
       "distractors_en": [
        "weak",
        "lazy",
        "tired"
       ],
       "distractors_pt": [
        "fraco",
        "preguiçoso",
        "cansado"
       ],
       "emoji": null,
       "en": "fit",
       "example_en": "She runs every day to stay fit.",
       "example_pt": "Ela corre todo dia para ficar em forma.",
       "key": "fit",
       "part_of_speech": "adjective",
       "pt": "em forma"
      }
     ]
    }
   ]
  },
  {
   "level": {
    "cefr": "B1",
    "code": "L5",
    "description": "Carreira, opiniões, sociedade e futuro.",
    "position": 5,
    "title": "Mais longe"
   },
   "schema_version": "1.1.0",
   "stages": [
    {
     "key": "l5-s01",
     "position": 1,
     "sentences": [
      {
       "en": "Her career started in a bank.",
       "key": "l5-s01-x1",
       "position": 1,
       "pt": "A carreira dela começou em um banco.",
       "target_word_key": "career"
      },
      {
       "en": "They will hire a new manager.",
       "key": "l5-s01-x2",
       "position": 2,
       "pt": "Eles vão contratar um novo gerente.",
       "target_word_key": "hire"
      },
      {
       "en": "You should learn a new skill.",
       "key": "l5-s01-x3",
       "position": 3,
       "pt": "Você deveria aprender uma nova habilidade.",
       "target_word_key": "skill"
      },
      {
       "en": "She is a natural leader.",
       "key": "l5-s01-x4",
       "position": 4,
       "pt": "Ela é uma líder nata.",
       "target_word_key": "leader"
      },
      {
       "en": "We closed a big deal.",
       "key": "l5-s01-x5",
       "position": 5,
       "pt": "Nós fechamos um grande negócio.",
       "target_word_key": "deal"
      }
     ],
     "title": "Carreira",
     "words": [
      {
       "crossword_clue": "The jobs you do over your working life",
       "distractors_en": [
        "hobby",
        "habit",
        "trip"
       ],
       "distractors_pt": [
        "passatempo",
        "hábito",
        "viagem"
       ],
       "emoji": null,
       "en": "career",
       "example_en": "She wants a career in science.",
       "example_pt": "Ela quer uma carreira na ciência.",
       "key": "career",
       "part_of_speech": "noun",
       "pt": "carreira"
      },
      {
       "crossword_clue": "Something you can do well after practice",
       "distractors_en": [
        "habit",
        "rule",
        "task"
       ],
       "distractors_pt": [
        "hábito",
        "regra",
        "tarefa"
       ],
       "emoji": null,
       "en": "skill",
       "example_en": "Speaking English is a useful skill.",
       "example_pt": "Falar inglês é uma habilidade útil.",
       "key": "skill",
       "part_of_speech": "noun",
       "pt": "habilidade"
      },
      {
       "crossword_clue": "Give someone a job",
       "distractors_en": [
        "dismiss",
        "promote",
        "retire"
       ],
       "distractors_pt": [
        "demitir",
        "promover",
        "aposentar"
       ],
       "emoji": null,
       "en": "hire",
       "example_en": "The company will hire two new workers.",
       "example_pt": "A empresa vai contratar dois novos funcionários.",
       "key": "hire",
       "part_of_speech": "verb",
       "pt": "contratar"
      },
      {
       "crossword_clue": "Leave your job because you want to",
       "distractors_en": [
        "apply",
        "start",
        "stay"
       ],
       "distractors_pt": [
        "candidatar-se",
        "começar",
        "ficar"
       ],
       "emoji": null,
       "en": "quit",
       "example_en": "He decided to quit his job.",
       "example_pt": "Ele decidiu pedir demissão do emprego.",
       "key": "quit",
       "part_of_speech": "verb",
       "pt": "pedir demissão"
      },
      {
       "crossword_clue": "Get money for the work you do",
       "distractors_en": [
        "spend",
        "owe",
        "lose"
       ],
       "distractors_pt": [
        "gastar",
        "dever",
        "perder"
       ],
       "emoji": null,
       "en": "earn",
       "example_en": "Nurses should earn more money.",
       "example_pt": "Enfermeiros deveriam ganhar mais dinheiro.",
       "key": "earn",
       "part_of_speech": "verb",
       "pt": "ganhar"
      },
      {
       "crossword_clue": "A person who works for a company",
       "distractors_en": [
        "customer",
        "visitor",
        "owner"
       ],
       "distractors_pt": [
        "cliente",
        "visitante",
        "dono"
       ],
       "emoji": "1f9d1-200d-1f4bc",
       "en": "employee",
       "example_en": "Every employee gets a day off.",
       "example_pt": "Todo funcionário ganha um dia de folga.",
       "key": "employee",
       "part_of_speech": "noun",
       "pt": "funcionário"
      },
      {
       "crossword_clue": "When two sides agree to do business",
       "distractors_en": [
        "fight",
        "debt",
        "mistake"
       ],
       "distractors_pt": [
        "briga",
        "dívida",
        "erro"
       ],
       "emoji": "1f91d",
       "en": "deal",
       "example_en": "We made a deal with the new client.",
       "example_pt": "Nós fechamos um acordo com o novo cliente.",
       "key": "deal",
       "part_of_speech": "noun",
       "pt": "acordo"
      },
      {
       "crossword_clue": "When something gets bigger over time",
       "distractors_en": [
        "loss",
        "drop",
        "crisis"
       ],
       "distractors_pt": [
        "perda",
        "queda",
        "crise"
       ],
       "emoji": "1f4c8",
       "en": "growth",
       "example_en": "The company had fast growth last year.",
       "example_pt": "A empresa teve um crescimento rápido no ano passado.",
       "key": "growth",
       "part_of_speech": "noun",
       "pt": "crescimento"
      },
      {
       "crossword_clue": "A result you plan to reach",
       "distractors_en": [
        "rule",
        "limit",
        "reward"
       ],
       "distractors_pt": [
        "regra",
        "limite",
        "recompensa"
       ],
       "emoji": "1f3af",
       "en": "target",
       "example_en": "Our sales target is very high.",
       "example_pt": "Nossa meta de vendas é muito alta.",
       "key": "target",
       "part_of_speech": "noun",
       "pt": "meta"
      },
      {
       "crossword_clue": "The person who guides a group",
       "distractors_en": [
        "follower",
        "member",
        "guest"
       ],
       "distractors_pt": [
        "seguidor",
        "membro",
        "convidado"
       ],
       "emoji": null,
       "en": "leader",
       "example_en": "A good leader listens to the team.",
       "example_pt": "Um bom líder escuta a equipe.",
       "key": "leader",
       "part_of_speech": "noun",
       "pt": "líder"
      }
     ]
    },
    {
     "key": "l5-s02",
     "position": 2,
     "sentences": [
      {
       "en": "Plastic is bad for the ocean.",
       "key": "l5-s02-x1",
       "position": 1,
       "pt": "O plástico faz mal ao oceano.",
       "target_word_key": "plastic"
      },
      {
       "en": "We should save energy at home.",
       "key": "l5-s02-x2",
       "position": 2,
       "pt": "Nós devemos economizar energia em casa.",
       "target_word_key": "energy"
      },
      {
       "en": "Our planet is in danger.",
       "key": "l5-s02-x3",
       "position": 3,
       "pt": "Nosso planeta está em perigo.",
       "target_word_key": "planet"
      },
      {
       "en": "Can we recycle this box?",
       "key": "l5-s02-x4",
       "position": 4,
       "pt": "Nós podemos reciclar esta caixa?",
       "target_word_key": "recycle"
      },
      {
       "en": "The climate has changed a lot.",
       "key": "l5-s02-x5",
       "position": 5,
       "pt": "O clima mudou muito.",
       "target_word_key": "climate"
      }
     ],
     "title": "Meio ambiente",
     "words": [
      {
       "crossword_clue": "The air, water and land around us",
       "distractors_en": [
        "economy",
        "industry",
        "traffic"
       ],
       "distractors_pt": [
        "economia",
        "indústria",
        "trânsito"
       ],
       "emoji": null,
       "en": "environment",
       "example_en": "We must protect the environment.",
       "example_pt": "Nós devemos proteger o meio ambiente.",
       "key": "environment",
       "part_of_speech": "noun",
       "pt": "meio ambiente"
      },
      {
       "crossword_clue": "Dirty air, water or land",
       "distractors_en": [
        "traffic",
        "noise",
        "weather"
       ],
       "distractors_pt": [
        "trânsito",
        "barulho",
        "tempo"
       ],
       "emoji": null,
       "en": "pollution",
       "example_en": "Air pollution is a big problem in cities.",
       "example_pt": "A poluição do ar é um grande problema nas cidades.",
       "key": "pollution",
       "part_of_speech": "noun",
       "pt": "poluição"
      },
      {
       "crossword_clue": "Use old things again to make new ones",
       "distractors_en": [
        "burn",
        "throw",
        "buy"
       ],
       "distractors_pt": [
        "queimar",
        "jogar",
        "comprar"
       ],
       "emoji": "267b",
       "en": "recycle",
       "example_en": "We recycle paper and glass.",
       "example_pt": "Nós reciclamos papel e vidro.",
       "key": "recycle",
       "part_of_speech": "verb",
       "pt": "reciclar"
      },
      {
       "crossword_clue": "A light material used for bags and bottles",
       "distractors_en": [
        "glass",
        "metal",
        "wood"
       ],
       "distractors_pt": [
        "vidro",
        "metal",
        "madeira"
       ],
       "emoji": null,
       "en": "plastic",
       "example_en": "This bottle is made of plastic.",
       "example_pt": "Esta garrafa é feita de plástico.",
       "key": "plastic",
       "part_of_speech": "noun",
       "pt": "plástico"
      },
      {
       "crossword_clue": "Power that makes machines and lights work",
       "distractors_en": [
        "fuel",
        "smoke",
        "heat"
       ],
       "distractors_pt": [
        "combustível",
        "fumaça",
        "calor"
       ],
       "emoji": "26a1",
       "en": "energy",
       "example_en": "Solar energy comes from the sun.",
       "example_pt": "A energia solar vem do sol.",
       "key": "energy",
       "part_of_speech": "noun",
       "pt": "energia"
      },
      {
       "crossword_clue": "The usual weather in a place over many years",
       "distractors_en": [
        "season",
        "landscape",
        "soil"
       ],
       "distractors_pt": [
        "estação",
        "paisagem",
        "solo"
       ],
       "emoji": null,
       "en": "climate",
       "example_en": "The climate is changing fast.",
       "example_pt": "O clima está mudando rápido.",
       "key": "climate",
       "part_of_speech": "noun",
       "pt": "clima"
      },
      {
       "crossword_clue": "Earth and Mars are two of them",
       "distractors_en": [
        "star",
        "moon",
        "comet"
       ],
       "distractors_pt": [
        "estrela",
        "lua",
        "cometa"
       ],
       "emoji": "1f30d",
       "en": "planet",
       "example_en": "Earth is the only planet we have.",
       "example_pt": "A Terra é o único planeta que nós temos.",
       "key": "planet",
       "part_of_speech": "noun",
       "pt": "planeta"
      },
      {
       "crossword_clue": "A living thing that grows in the ground",
       "distractors_en": [
        "rock",
        "insect",
        "mushroom"
       ],
       "distractors_pt": [
        "pedra",
        "inseto",
        "cogumelo"
       ],
       "emoji": "1f331",
       "en": "plant",
       "example_en": "This plant needs a lot of water.",
       "example_pt": "Esta planta precisa de muita água.",
       "key": "plant",
       "part_of_speech": "noun",
       "pt": "planta"
      },
      {
       "crossword_clue": "Keep something safe from harm",
       "distractors_en": [
        "destroy",
        "ignore",
        "attack"
       ],
       "distractors_pt": [
        "destruir",
        "ignorar",
        "atacar"
       ],
       "emoji": null,
       "en": "protect",
       "example_en": "Trees protect us from the heat.",
       "example_pt": "As árvores nos protegem do calor.",
       "key": "protect",
       "part_of_speech": "verb",
       "pt": "proteger"
      },
      {
       "crossword_clue": "Using too much of something for no reason",
       "distractors_en": [
        "profit",
        "saving",
        "harvest"
       ],
       "distractors_pt": [
        "lucro",
        "economia",
        "colheita"
       ],
       "emoji": null,
       "en": "waste",
       "example_en": "Food waste is a serious problem.",
       "example_pt": "O desperdício de comida é um problema sério.",
       "key": "waste",
       "part_of_speech": "noun",
       "pt": "desperdício"
      }
     ]
    },
    {
     "key": "l5-s03",
     "position": 3,
     "sentences": [
      {
       "en": "We don't agree on this.",
       "key": "l5-s03-x1",
       "position": 1,
       "pt": "Nós não concordamos nisso.",
       "target_word_key": "agree"
      },
      {
       "en": "I am very proud of you.",
       "key": "l5-s03-x2",
       "position": 2,
       "pt": "Eu estou muito orgulhoso de você.",
       "target_word_key": "proud"
      },
      {
       "en": "What is your opinion?",
       "key": "l5-s03-x3",
       "position": 3,
       "pt": "Qual é a sua opinião?",
       "target_word_key": "opinion"
      },
      {
       "en": "She seems a bit confused.",
       "key": "l5-s03-x4",
       "position": 4,
       "pt": "Ela parece um pouco confusa.",
       "target_word_key": "confused"
      },
      {
       "en": "I can't believe it!",
       "key": "l5-s03-x5",
       "position": 5,
       "pt": "Eu não acredito!",
       "target_word_key": "believe"
      }
     ],
     "title": "Emoções e opiniões",
     "words": [
      {
       "crossword_clue": "What you think about something",
       "distractors_en": [
        "fact",
        "rule",
        "answer"
       ],
       "distractors_pt": [
        "fato",
        "regra",
        "resposta"
       ],
       "emoji": null,
       "en": "opinion",
       "example_en": "In my opinion, the movie is too long.",
       "example_pt": "Na minha opinião, o filme é longo demais.",
       "key": "opinion",
       "part_of_speech": "noun",
       "pt": "opinião"
      },
      {
       "crossword_clue": "Have the same opinion as someone",
       "distractors_en": [
        "argue",
        "refuse",
        "doubt"
       ],
       "distractors_pt": [
        "discutir",
        "recusar",
        "duvidar"
       ],
       "emoji": null,
       "en": "agree",
       "example_en": "I agree with you.",
       "example_pt": "Eu concordo com você.",
       "key": "agree",
       "part_of_speech": "verb",
       "pt": "concordar"
      },
      {
       "crossword_clue": "Think that something is true",
       "distractors_en": [
        "doubt",
        "forget",
        "deny"
       ],
       "distractors_pt": [
        "duvidar",
        "esquecer",
        "negar"
       ],
       "emoji": null,
       "en": "believe",
       "example_en": "I believe that you can win.",
       "example_pt": "Eu acredito que você pode ganhar.",
       "key": "believe",
       "part_of_speech": "verb",
       "pt": "acreditar"
      },
      {
       "crossword_clue": "Happy about something good that you did",
       "distractors_en": [
        "ashamed",
        "jealous",
        "bored"
       ],
       "distractors_pt": [
        "envergonhado",
        "ciumento",
        "entediado"
       ],
       "emoji": null,
       "en": "proud",
       "example_en": "My parents are proud of me.",
       "example_pt": "Meus pais estão orgulhosos de mim.",
       "key": "proud",
       "part_of_speech": "adjective",
       "pt": "orgulhoso"
      },
      {
       "crossword_clue": "Sad because you have no friends near you",
       "distractors_en": [
        "popular",
        "busy",
        "excited"
       ],
       "distractors_pt": [
        "popular",
        "ocupado",
        "animado"
       ],
       "emoji": null,
       "en": "lonely",
       "example_en": "He feels lonely in the big city.",
       "example_pt": "Ele se sente sozinho na cidade grande.",
       "key": "lonely",
       "part_of_speech": "adjective",
       "pt": "solitário"
      },
      {
       "crossword_clue": "Unhappy and a little angry",
       "distractors_en": [
        "relaxed",
        "thankful",
        "calm"
       ],
       "distractors_pt": [
        "relaxado",
        "grato",
        "calmo"
       ],
       "emoji": null,
       "en": "upset",
       "example_en": "She was upset about the news.",
       "example_pt": "Ela ficou chateada com a notícia.",
       "key": "upset",
       "part_of_speech": "adjective",
       "pt": "chateado"
      },
      {
       "crossword_clue": "Not able to understand or think clearly",
       "distractors_en": [
        "sure",
        "calm",
        "ready"
       ],
       "distractors_pt": [
        "certo",
        "calmo",
        "pronto"
       ],
       "emoji": "1f615",
       "en": "confused",
       "example_en": "I am confused by this map.",
       "example_pt": "Estou confuso com este mapa.",
       "key": "confused",
       "part_of_speech": "adjective",
       "pt": "confuso"
      },
      {
       "crossword_clue": "Very surprised by something bad",
       "distractors_en": [
        "bored",
        "pleased",
        "sleepy"
       ],
       "distractors_pt": [
        "entediado",
        "satisfeito",
        "sonolento"
       ],
       "emoji": "1f631",
       "en": "shocked",
       "example_en": "We were shocked by the price.",
       "example_pt": "Nós ficamos chocados com o preço.",
       "key": "shocked",
       "part_of_speech": "adjective",
       "pt": "chocado"
      },
      {
       "crossword_clue": "Happy because a problem is over",
       "distractors_en": [
        "nervous",
        "angry",
        "worried"
       ],
       "distractors_pt": [
        "nervoso",
        "bravo",
        "preocupado"
       ],
       "emoji": "1f60c",
       "en": "relieved",
       "example_en": "I was relieved when the exam ended.",
       "example_pt": "Fiquei aliviado quando a prova acabou.",
       "key": "relieved",
       "part_of_speech": "adjective",
       "pt": "aliviado"
      },
      {
       "crossword_clue": "Use your mind to have ideas",
       "distractors_en": [
        "forget",
        "ignore",
        "sleep"
       ],
       "distractors_pt": [
        "esquecer",
        "ignorar",
        "dormir"
       ],
       "emoji": "1f914",
       "en": "think",
       "example_en": "I think about my future a lot.",
       "example_pt": "Eu penso muito no meu futuro.",
       "key": "think",
       "part_of_speech": "verb",
       "pt": "pensar"
      }
     ]
    },
    {
     "key": "l5-s04",
     "position": 4,
     "sentences": [
      {
       "en": "The news was not good.",
       "key": "l5-s04-x1",
       "position": 1,
       "pt": "As notícias não eram boas.",
       "target_word_key": "news"
      },
      {
       "en": "Who wrote this article?",
       "key": "l5-s04-x2",
       "position": 2,
       "pt": "Quem escreveu este artigo?",
       "target_word_key": "article"
      },
      {
       "en": "Is that a fact?",
       "key": "l5-s04-x3",
       "position": 3,
       "pt": "Isso é um fato?",
       "target_word_key": "fact"
      },
      {
       "en": "The world is changing fast.",
       "key": "l5-s04-x4",
       "position": 4,
       "pt": "O mundo está mudando rápido.",
       "target_word_key": "world"
      },
      {
       "en": "I heard a strange rumor.",
       "key": "l5-s04-x5",
       "position": 5,
       "pt": "Eu ouvi um boato estranho.",
       "target_word_key": "rumor"
      }
     ],
     "title": "Notícias",
     "words": [
      {
       "crossword_clue": "New information about recent events",
       "distractors_en": [
        "story",
        "joke",
        "advice"
       ],
       "distractors_pt": [
        "história",
        "piada",
        "conselho"
       ],
       "emoji": null,
       "en": "news",
       "example_en": "Did you hear the news?",
       "example_pt": "Você ouviu as notícias?",
       "key": "news",
       "part_of_speech": "noun",
       "pt": "notícias"
      },
      {
       "crossword_clue": "Printed pages with the news of the day",
       "distractors_en": [
        "magazine",
        "book",
        "letter"
       ],
       "distractors_pt": [
        "revista",
        "livro",
        "carta"
       ],
       "emoji": "1f4f0",
       "en": "newspaper",
       "example_en": "My grandpa reads the newspaper every day.",
       "example_pt": "Meu avô lê o jornal todo dia.",
       "key": "newspaper",
       "part_of_speech": "noun",
       "pt": "jornal"
      },
      {
       "crossword_clue": "A piece of writing in a newspaper",
       "distractors_en": [
        "chapter",
        "poem",
        "ad"
       ],
       "distractors_pt": [
        "capítulo",
        "poema",
        "anúncio"
       ],
       "emoji": null,
       "en": "article",
       "example_en": "I read an article about space.",
       "example_pt": "Eu li um artigo sobre o espaço.",
       "key": "article",
       "part_of_speech": "noun",
       "pt": "artigo"
      },
      {
       "crossword_clue": "A story that gives the facts about an event",
       "distractors_en": [
        "rumor",
        "joke",
        "poem"
       ],
       "distractors_pt": [
        "boato",
        "piada",
        "poema"
       ],
       "emoji": null,
       "en": "report",
       "example_en": "I saw a report about the fire on TV.",
       "example_pt": "Eu vi uma reportagem sobre o incêndio na TV.",
       "key": "report",
       "part_of_speech": "noun",
       "pt": "reportagem"
      },
      {
       "crossword_clue": "Something that is true",
       "distractors_en": [
        "lie",
        "guess",
        "dream"
       ],
       "distractors_pt": [
        "mentira",
        "palpite",
        "sonho"
       ],
       "emoji": null,
       "en": "fact",
       "example_en": "That is a fact, not an opinion.",
       "example_pt": "Isso é um fato, não uma opinião.",
       "key": "fact",
       "part_of_speech": "noun",
       "pt": "fato"
      },
      {
       "crossword_clue": "A story people tell that may not be true",
       "distractors_en": [
        "fact",
        "report",
        "truth"
       ],
       "distractors_pt": [
        "fato",
        "reportagem",
        "verdade"
       ],
       "emoji": null,
       "en": "rumor",
       "example_en": "Don't believe every rumor you hear.",
       "example_pt": "Não acredite em todo boato que você ouve.",
       "key": "rumor",
       "part_of_speech": "noun",
       "pt": "boato"
      },
      {
       "crossword_clue": "Newspapers, magazines and reporters as a group",
       "distractors_en": [
        "public",
        "police",
        "crowd"
       ],
       "distractors_pt": [
        "público",
        "polícia",
        "multidão"
       ],
       "emoji": null,
       "en": "press",
       "example_en": "The press asked the coach many questions.",
       "example_pt": "A imprensa fez muitas perguntas ao treinador.",
       "key": "press",
       "part_of_speech": "noun",
       "pt": "imprensa"
      },
      {
       "crossword_clue": "Earth and all the people on it",
       "distractors_en": [
        "country",
        "city",
        "town"
       ],
       "distractors_pt": [
        "país",
        "cidade",
        "vila"
       ],
       "emoji": "1f30e",
       "en": "world",
       "example_en": "This news is important for the world.",
       "example_pt": "Esta notícia é importante para o mundo.",
       "key": "world",
       "part_of_speech": "noun",
       "pt": "mundo"
      },
      {
       "crossword_clue": "A box with a screen that shows programs",
       "distractors_en": [
        "radio",
        "computer",
        "phone"
       ],
       "distractors_pt": [
        "rádio",
        "computador",
        "celular"
       ],
       "emoji": "1f4fa",
       "en": "television",
       "example_en": "We watched the game on television.",
       "example_pt": "Nós assistimos ao jogo na televisão.",
       "key": "television",
       "part_of_speech": "noun",
       "pt": "televisão"
      },
      {
       "crossword_clue": "You speak into it to make your voice louder",
       "distractors_en": [
        "speaker",
        "camera",
        "headset"
       ],
       "distractors_pt": [
        "alto-falante",
        "câmera",
        "fone"
       ],
       "emoji": "1f3a4",
       "en": "microphone",
       "example_en": "The reporter held the microphone.",
       "example_pt": "O repórter segurou o microfone.",
       "key": "microphone",
       "part_of_speech": "noun",
       "pt": "microfone"
      }
     ]
    },
    {
     "key": "l5-s05",
     "position": 5,
     "sentences": [
      {
       "en": "Stress is bad for your health.",
       "key": "l5-s05-x1",
       "position": 1,
       "pt": "O estresse faz mal para a saúde.",
       "target_word_key": "health"
      },
      {
       "en": "You need to relax more.",
       "key": "l5-s05-x2",
       "position": 2,
       "pt": "Você precisa relaxar mais.",
       "target_word_key": "relax"
      },
      {
       "en": "I started a new diet.",
       "key": "l5-s05-x3",
       "position": 3,
       "pt": "Eu comecei uma dieta nova.",
       "target_word_key": "diet"
      },
      {
       "en": "He has a bad habit.",
       "key": "l5-s05-x4",
       "position": 4,
       "pt": "Ele tem um mau hábito.",
       "target_word_key": "habit"
      },
      {
       "en": "The baby needs a nap.",
       "key": "l5-s05-x5",
       "position": 5,
       "pt": "O bebê precisa de um cochilo.",
       "target_word_key": "nap"
      }
     ],
     "title": "Bem-estar",
     "words": [
      {
       "crossword_clue": "How well your body and mind are",
       "distractors_en": [
        "wealth",
        "beauty",
        "luck"
       ],
       "distractors_pt": [
        "riqueza",
        "beleza",
        "sorte"
       ],
       "emoji": null,
       "en": "health",
       "example_en": "Sleep is important for your health.",
       "example_pt": "O sono é importante para a sua saúde.",
       "key": "health",
       "part_of_speech": "noun",
       "pt": "saúde"
      },
      {
       "crossword_clue": "A feeling of worry from too much pressure",
       "distractors_en": [
        "peace",
        "rest",
        "joy"
       ],
       "distractors_pt": [
        "paz",
        "descanso",
        "alegria"
       ],
       "emoji": null,
       "en": "stress",
       "example_en": "Too much work causes stress.",
       "example_pt": "Trabalho demais causa estresse.",
       "key": "stress",
       "part_of_speech": "noun",
       "pt": "estresse"
      },
      {
       "crossword_clue": "Rest and become calm",
       "distractors_en": [
        "worry",
        "hurry",
        "work"
       ],
       "distractors_pt": [
        "preocupar-se",
        "apressar-se",
        "trabalhar"
       ],
       "emoji": null,
       "en": "relax",
       "example_en": "I like to relax on the weekend.",
       "example_pt": "Eu gosto de relaxar no fim de semana.",
       "key": "relax",
       "part_of_speech": "verb",
       "pt": "relaxar"
      },
      {
       "crossword_clue": "The food you usually eat",
       "distractors_en": [
        "menu",
        "meal",
        "recipe"
       ],
       "distractors_pt": [
        "cardápio",
        "refeição",
        "receita"
       ],
       "emoji": null,
       "en": "diet",
       "example_en": "A good diet has many vegetables.",
       "example_pt": "Uma boa dieta tem muitos legumes.",
       "key": "diet",
       "part_of_speech": "noun",
       "pt": "dieta"
      },
      {
       "crossword_clue": "Something you do often without thinking",
       "distractors_en": [
        "skill",
        "hobby",
        "rule"
       ],
       "distractors_pt": [
        "habilidade",
        "passatempo",
        "regra"
       ],
       "emoji": null,
       "en": "habit",
       "example_en": "Reading is a good habit.",
       "example_pt": "Ler é um bom hábito.",
       "key": "habit",
       "part_of_speech": "noun",
       "pt": "hábito"
      },
      {
       "crossword_clue": "When things are equal and stable",
       "distractors_en": [
        "pressure",
        "conflict",
        "speed"
       ],
       "distractors_pt": [
        "pressão",
        "conflito",
        "velocidade"
       ],
       "emoji": null,
       "en": "balance",
       "example_en": "Try to find a balance between work and fun.",
       "example_pt": "Tente encontrar um equilíbrio entre trabalho e diversão.",
       "key": "balance",
       "part_of_speech": "noun",
       "pt": "equilíbrio"
      },
      {
       "crossword_clue": "Rubbing the body to make the muscles soft",
       "distractors_en": [
        "exercise",
        "shower",
        "stretch"
       ],
       "distractors_pt": [
        "exercício",
        "chuveiro",
        "alongamento"
       ],
       "emoji": "1f486",
       "en": "massage",
       "example_en": "A massage helps my back pain.",
       "example_pt": "Uma massagem ajuda na minha dor nas costas.",
       "key": "massage",
       "part_of_speech": "noun",
       "pt": "massagem"
      },
      {
       "crossword_clue": "A hot room where you sit and sweat",
       "distractors_en": [
        "pool",
        "gym",
        "garden"
       ],
       "distractors_pt": [
        "piscina",
        "academia",
        "jardim"
       ],
       "emoji": "1f9d6",
       "en": "sauna",
       "example_en": "The hotel has a sauna and a pool.",
       "example_pt": "O hotel tem uma sauna e uma piscina.",
       "key": "sauna",
       "part_of_speech": "noun",
       "pt": "sauna"
      },
      {
       "crossword_clue": "A short sleep during the day",
       "distractors_en": [
        "snack",
        "walk",
        "break"
       ],
       "distractors_pt": [
        "lanche",
        "caminhada",
        "pausa"
       ],
       "emoji": "1f4a4",
       "en": "nap",
       "example_en": "I take a short nap after lunch.",
       "example_pt": "Eu tiro um cochilo depois do almoço.",
       "key": "nap",
       "part_of_speech": "noun",
       "pt": "cochilo"
      },
      {
       "crossword_clue": "You sit in warm water to wash your body",
       "distractors_en": [
        "meal",
        "walk",
        "drink"
       ],
       "distractors_pt": [
        "refeição",
        "passeio",
        "bebida"
       ],
       "emoji": "1f6c0",
       "en": "bath",
       "example_en": "A hot bath helps me sleep.",
       "example_pt": "Um banho quente me ajuda a dormir.",
       "key": "bath",
       "part_of_speech": "noun",
       "pt": "banho"
      }
     ]
    },
    {
     "key": "l5-s06",
     "position": 6,
     "sentences": [
      {
       "en": "The festival was a big success.",
       "key": "l5-s06-x1",
       "position": 1,
       "pt": "O festival foi um grande sucesso.",
       "target_word_key": "festival"
      },
      {
       "en": "This castle is very old.",
       "key": "l5-s06-x2",
       "position": 2,
       "pt": "Este castelo é muito antigo.",
       "target_word_key": "castle"
      },
      {
       "en": "We visited the museum.",
       "key": "l5-s06-x3",
       "position": 3,
       "pt": "Nós visitamos o museu.",
       "target_word_key": "museum"
      },
      {
       "en": "She studies history at college.",
       "key": "l5-s06-x4",
       "position": 4,
       "pt": "Ela estuda história na faculdade.",
       "target_word_key": "history"
      },
      {
       "en": "It is an old tradition.",
       "key": "l5-s06-x5",
       "position": 5,
       "pt": "É uma tradição antiga.",
       "target_word_key": "tradition"
      }
     ],
     "title": "Cultura",
     "words": [
      {
       "crossword_clue": "The ideas, art and way of life of a group",
       "distractors_en": [
        "nature",
        "science",
        "sport"
       ],
       "distractors_pt": [
        "natureza",
        "ciência",
        "esporte"
       ],
       "emoji": null,
       "en": "culture",
       "example_en": "Food is an important part of our culture.",
       "example_pt": "A comida é uma parte importante da nossa cultura.",
       "key": "culture",
       "part_of_speech": "noun",
       "pt": "cultura"
      },
      {
       "crossword_clue": "Something people have done for many years",
       "distractors_en": [
        "rule",
        "law",
        "trend"
       ],
       "distractors_pt": [
        "regra",
        "lei",
        "tendência"
       ],
       "emoji": null,
       "en": "tradition",
       "example_en": "Eating cake on birthdays is a tradition.",
       "example_pt": "Comer bolo em aniversários é uma tradição.",
       "key": "tradition",
       "part_of_speech": "noun",
       "pt": "tradição"
      },
      {
       "crossword_clue": "The usual way people do things in a place",
       "distractors_en": [
        "trend",
        "fashion",
        "mistake"
       ],
       "distractors_pt": [
        "tendência",
        "moda",
        "erro"
       ],
       "emoji": null,
       "en": "custom",
       "example_en": "It is a local custom to shake hands.",
       "example_pt": "É um costume local apertar as mãos.",
       "key": "custom",
       "part_of_speech": "noun",
       "pt": "costume"
      },
      {
       "crossword_clue": "A big event with music, food or art",
       "distractors_en": [
        "meeting",
        "class",
        "market"
       ],
       "distractors_pt": [
        "reunião",
        "aula",
        "mercado"
       ],
       "emoji": null,
       "en": "festival",
       "example_en": "The music festival lasts three days.",
       "example_pt": "O festival de música dura três dias.",
       "key": "festival",
       "part_of_speech": "noun",
       "pt": "festival"
      },
      {
       "crossword_clue": "A building where you see art and old objects",
       "distractors_en": [
        "library",
        "theater",
        "school"
       ],
       "distractors_pt": [
        "biblioteca",
        "teatro",
        "escola"
       ],
       "emoji": "1f3db",
       "en": "museum",
       "example_en": "The museum has old paintings.",
       "example_pt": "O museu tem pinturas antigas.",
       "key": "museum",
       "part_of_speech": "noun",
       "pt": "museu"
      },
      {
       "crossword_clue": "The study of the past",
       "distractors_en": [
        "science",
        "geography",
        "math"
       ],
       "distractors_pt": [
        "ciência",
        "geografia",
        "matemática"
       ],
       "emoji": null,
       "en": "history",
       "example_en": "I love learning about history.",
       "example_pt": "Eu adoro aprender sobre história.",
       "key": "history",
       "part_of_speech": "noun",
       "pt": "história"
      },
      {
       "crossword_clue": "A large old building with high stone walls",
       "distractors_en": [
        "tower",
        "bridge",
        "farm"
       ],
       "distractors_pt": [
        "torre",
        "ponte",
        "fazenda"
       ],
       "emoji": "1f3f0",
       "en": "castle",
       "example_en": "The king lived in a big castle.",
       "example_pt": "O rei morava num grande castelo.",
       "key": "castle",
       "part_of_speech": "noun",
       "pt": "castelo"
      },
      {
       "crossword_clue": "A king wears it on his head",
       "distractors_en": [
        "hat",
        "ring",
        "necklace"
       ],
       "distractors_pt": [
        "chapéu",
        "anel",
        "colar"
       ],
       "emoji": "1f451",
       "en": "crown",
       "example_en": "The queen wears a gold crown.",
       "example_pt": "A rainha usa uma coroa de ouro.",
       "key": "crown",
       "part_of_speech": "noun",
       "pt": "coroa"
      },
      {
       "crossword_clue": "A pot for flowers or a work of art",
       "distractors_en": [
        "bowl",
        "jar",
        "cup"
       ],
       "distractors_pt": [
        "tigela",
        "pote",
        "xícara"
       ],
       "emoji": "1f3fa",
       "en": "vase",
       "example_en": "This old vase is very valuable.",
       "example_pt": "Este vaso antigo é muito valioso.",
       "key": "vase",
       "part_of_speech": "noun",
       "pt": "vaso"
      },
      {
       "crossword_clue": "An old story that may not be true",
       "distractors_en": [
        "fact",
        "report",
        "recipe"
       ],
       "distractors_pt": [
        "fato",
        "reportagem",
        "receita"
       ],
       "emoji": null,
       "en": "legend",
       "example_en": "There is an old legend about this lake.",
       "example_pt": "Existe uma lenda antiga sobre este lago.",
       "key": "legend",
       "part_of_speech": "noun",
       "pt": "lenda"
      }
     ]
    },
    {
     "key": "l5-s07",
     "position": 7,
     "sentences": [
      {
       "en": "Visit our website.",
       "key": "l5-s07-x1",
       "position": 1,
       "pt": "Visite o nosso site.",
       "target_word_key": "website"
      },
      {
       "en": "Can I share your post?",
       "key": "l5-s07-x2",
       "position": 2,
       "pt": "Posso compartilhar sua publicação?",
       "target_word_key": "share"
      },
      {
       "en": "The link does not work.",
       "key": "l5-s07-x3",
       "position": 3,
       "pt": "O link não funciona.",
       "target_word_key": "link"
      },
      {
       "en": "Never share your password online.",
       "key": "l5-s07-x4",
       "position": 4,
       "pt": "Nunca compartilhe sua senha online.",
       "target_word_key": "online"
      },
      {
       "en": "I will download the app.",
       "key": "l5-s07-x5",
       "position": 5,
       "pt": "Eu vou baixar o aplicativo.",
       "target_word_key": "download"
      }
     ],
     "title": "Internet",
     "words": [
      {
       "crossword_clue": "A group of pages on the internet",
       "distractors_en": [
        "app",
        "channel",
        "magazine"
       ],
       "distractors_pt": [
        "aplicativo",
        "canal",
        "revista"
       ],
       "emoji": null,
       "en": "website",
       "example_en": "Our school has a new website.",
       "example_pt": "Nossa escola tem um site novo.",
       "key": "website",
       "part_of_speech": "noun",
       "pt": "site"
      },
      {
       "crossword_clue": "On the internet",
       "distractors_en": [
        "offline",
        "abroad",
        "outside"
       ],
       "distractors_pt": [
        "offline",
        "no exterior",
        "lá fora"
       ],
       "emoji": null,
       "en": "online",
       "example_en": "I buy most things online.",
       "example_pt": "Eu compro a maioria das coisas pela internet.",
       "key": "online",
       "part_of_speech": "adverb",
       "pt": "online"
      },
      {
       "crossword_clue": "Copy something from the internet to your device",
       "distractors_en": [
        "upload",
        "delete",
        "print"
       ],
       "distractors_pt": [
        "enviar",
        "apagar",
        "imprimir"
       ],
       "emoji": null,
       "en": "download",
       "example_en": "You can download the file for free.",
       "example_pt": "Você pode baixar o arquivo de graça.",
       "key": "download",
       "part_of_speech": "verb",
       "pt": "baixar"
      },
      {
       "crossword_clue": "Look for something on the internet",
       "distractors_en": [
        "hide",
        "lose",
        "close"
       ],
       "distractors_pt": [
        "esconder",
        "perder",
        "fechar"
       ],
       "emoji": "1f50d",
       "en": "search",
       "example_en": "Search for the answer on the web.",
       "example_pt": "Pesquise a resposta na internet.",
       "key": "search",
       "part_of_speech": "verb",
       "pt": "pesquisar"
      },
      {
       "crossword_clue": "Words you click to go to another page",
       "distractors_en": [
        "button",
        "page",
        "tab"
       ],
       "distractors_pt": [
        "botão",
        "página",
        "aba"
       ],
       "emoji": "1f517",
       "en": "link",
       "example_en": "Click the link to see the video.",
       "example_pt": "Clique no link para ver o vídeo.",
       "key": "link",
       "part_of_speech": "noun",
       "pt": "link"
      },
      {
       "crossword_clue": "Let other people see or use something",
       "distractors_en": [
        "hide",
        "delete",
        "keep"
       ],
       "distractors_pt": [
        "esconder",
        "apagar",
        "guardar"
       ],
       "emoji": null,
       "en": "share",
       "example_en": "Share this photo with your friends.",
       "example_pt": "Compartilhe esta foto com seus amigos.",
       "key": "share",
       "part_of_speech": "verb",
       "pt": "compartilhar"
      },
      {
       "crossword_clue": "Put a photo or a message on social media",
       "distractors_en": [
        "delete",
        "hide",
        "copy"
       ],
       "distractors_pt": [
        "apagar",
        "esconder",
        "copiar"
       ],
       "emoji": null,
       "en": "post",
       "example_en": "She will post the photos tonight.",
       "example_pt": "Ela vai publicar as fotos hoje à noite.",
       "key": "post",
       "part_of_speech": "verb",
       "pt": "publicar"
      },
      {
       "crossword_clue": "A person who uses an app or a website",
       "distractors_en": [
        "owner",
        "seller",
        "guest"
       ],
       "distractors_pt": [
        "dono",
        "vendedor",
        "convidado"
       ],
       "emoji": "1f464",
       "en": "user",
       "example_en": "Each user has a profile.",
       "example_pt": "Cada usuário tem um perfil.",
       "key": "user",
       "part_of_speech": "noun",
       "pt": "usuário"
      },
      {
       "crossword_clue": "Keeping your personal life secret from others",
       "distractors_en": [
        "speed",
        "access",
        "storage"
       ],
       "distractors_pt": [
        "velocidade",
        "acesso",
        "armazenamento"
       ],
       "emoji": "1f512",
       "en": "privacy",
       "example_en": "Check your privacy settings.",
       "example_pt": "Confira suas configurações de privacidade.",
       "key": "privacy",
       "part_of_speech": "noun",
       "pt": "privacidade"
      },
      {
       "crossword_clue": "Click a thumbs up to show you enjoy a post",
       "distractors_en": [
        "block",
        "report",
        "ignore"
       ],
       "distractors_pt": [
        "bloquear",
        "denunciar",
        "ignorar"
       ],
       "emoji": "1f44d",
       "en": "like",
       "example_en": "Like the page to follow us.",
       "example_pt": "Curta a página para nos seguir.",
       "key": "like",
       "part_of_speech": "verb",
       "pt": "curtir"
      }
     ]
    },
    {
     "key": "l5-s08",
     "position": 8,
     "sentences": [
      {
       "en": "The customer is always right.",
       "key": "l5-s08-x1",
       "position": 1,
       "pt": "O cliente tem sempre razão.",
       "target_word_key": "customer"
      },
      {
       "en": "Is this shirt on sale?",
       "key": "l5-s08-x2",
       "position": 2,
       "pt": "Esta camisa está em liquidação?",
       "target_word_key": "sale"
      },
      {
       "en": "Can I get a discount?",
       "key": "l5-s08-x3",
       "position": 3,
       "pt": "Posso ganhar um desconto?",
       "target_word_key": "discount"
      },
      {
       "en": "This brand is very popular.",
       "key": "l5-s08-x4",
       "position": 4,
       "pt": "Esta marca é muito popular.",
       "target_word_key": "brand"
      },
      {
       "en": "I found my wallet.",
       "key": "l5-s08-x5",
       "position": 5,
       "pt": "Eu achei minha carteira.",
       "target_word_key": "wallet"
      }
     ],
     "title": "Consumo",
     "words": [
      {
       "crossword_clue": "A person who buys from a store",
       "distractors_en": [
        "seller",
        "owner",
        "worker"
       ],
       "distractors_pt": [
        "vendedor",
        "dono",
        "operário"
       ],
       "emoji": null,
       "en": "customer",
       "example_en": "The customer wants to speak to the manager.",
       "example_pt": "O cliente quer falar com o gerente.",
       "key": "customer",
       "part_of_speech": "noun",
       "pt": "cliente"
      },
      {
       "crossword_clue": "Something that is made to be sold",
       "distractors_en": [
        "service",
        "price",
        "market"
       ],
       "distractors_pt": [
        "serviço",
        "preço",
        "mercado"
       ],
       "emoji": null,
       "en": "product",
       "example_en": "This new product sells very well.",
       "example_pt": "Este produto novo vende muito bem.",
       "key": "product",
       "part_of_speech": "noun",
       "pt": "produto"
      },
      {
       "crossword_clue": "The name a company gives to its products",
       "distractors_en": [
        "model",
        "size",
        "price"
       ],
       "distractors_pt": [
        "modelo",
        "tamanho",
        "preço"
       ],
       "emoji": "2122",
       "en": "brand",
       "example_en": "What brand is your phone?",
       "example_pt": "Qual é a marca do seu celular?",
       "key": "brand",
       "part_of_speech": "noun",
       "pt": "marca"
      },
      {
       "crossword_clue": "A time when things in a shop cost less",
       "distractors_en": [
        "fee",
        "debt",
        "loss"
       ],
       "distractors_pt": [
        "taxa",
        "dívida",
        "prejuízo"
       ],
       "emoji": null,
       "en": "sale",
       "example_en": "The store has a big sale this week.",
       "example_pt": "A loja está com uma grande liquidação nesta semana.",
       "key": "sale",
       "part_of_speech": "noun",
       "pt": "liquidação"
      },
      {
       "crossword_clue": "Money taken off the usual price",
       "distractors_en": [
        "tax",
        "fee",
        "tip"
       ],
       "distractors_pt": [
        "imposto",
        "taxa",
        "gorjeta"
       ],
       "emoji": null,
       "en": "discount",
       "example_en": "Students get a ten percent discount.",
       "example_pt": "Estudantes ganham dez por cento de desconto.",
       "key": "discount",
       "part_of_speech": "noun",
       "pt": "desconto"
      },
      {
       "crossword_clue": "Money a store gives back to you",
       "distractors_en": [
        "receipt",
        "loan",
        "bill"
       ],
       "distractors_pt": [
        "recibo",
        "empréstimo",
        "conta"
       ],
       "emoji": null,
       "en": "refund",
       "example_en": "I asked for a refund.",
       "example_pt": "Eu pedi um reembolso.",
       "key": "refund",
       "part_of_speech": "noun",
       "pt": "reembolso"
      },
      {
       "crossword_clue": "A small paper with facts about a product",
       "distractors_en": [
        "receipt",
        "ticket",
        "box"
       ],
       "distractors_pt": [
        "recibo",
        "bilhete",
        "caixa"
       ],
       "emoji": "1f3f7",
       "en": "label",
       "example_en": "Read the label before you buy.",
       "example_pt": "Leia a etiqueta antes de comprar.",
       "key": "label",
       "part_of_speech": "noun",
       "pt": "etiqueta"
      },
      {
       "crossword_clue": "A building where machines make things",
       "distractors_en": [
        "office",
        "farm",
        "store"
       ],
       "distractors_pt": [
        "escritório",
        "fazenda",
        "loja"
       ],
       "emoji": "1f3ed",
       "en": "factory",
       "example_en": "My uncle works in a car factory.",
       "example_pt": "Meu tio trabalha numa fábrica de carros.",
       "key": "factory",
       "part_of_speech": "noun",
       "pt": "fábrica"
      },
      {
       "crossword_clue": "A small case for your money and cards",
       "distractors_en": [
        "backpack",
        "basket",
        "box"
       ],
       "distractors_pt": [
        "mochila",
        "cesta",
        "caixa"
       ],
       "emoji": null,
       "en": "wallet",
       "example_en": "I left my wallet at home.",
       "example_pt": "Eu deixei minha carteira em casa.",
       "key": "wallet",
       "part_of_speech": "noun",
       "pt": "carteira"
      },
      {
       "crossword_clue": "A short message that tries to sell you something",
       "distractors_en": [
        "review",
        "article",
        "receipt"
       ],
       "distractors_pt": [
        "avaliação",
        "artigo",
        "recibo"
       ],
       "emoji": "1f4e3",
       "en": "ad",
       "example_en": "I saw an ad for a new phone.",
       "example_pt": "Eu vi um anúncio de um celular novo.",
       "key": "ad",
       "part_of_speech": "noun",
       "pt": "anúncio"
      }
     ]
    },
    {
     "key": "l5-s09",
     "position": 9,
     "sentences": [
      {
       "en": "We live in a free society.",
       "key": "l5-s09-x1",
       "position": 1,
       "pt": "Nós vivemos numa sociedade livre.",
       "target_word_key": "society"
      },
      {
       "en": "Nobody is above the law.",
       "key": "l5-s09-x2",
       "position": 2,
       "pt": "Ninguém está acima da lei.",
       "target_word_key": "law"
      },
      {
       "en": "Our neighborhood has a new school.",
       "key": "l5-s09-x3",
       "position": 3,
       "pt": "Nosso bairro tem uma escola nova.",
       "target_word_key": "neighborhood"
      },
      {
       "en": "The group will meet at noon.",
       "key": "l5-s09-x4",
       "position": 4,
       "pt": "O grupo vai se reunir ao meio-dia.",
       "target_word_key": "group"
      },
      {
       "en": "They fight for peace.",
       "key": "l5-s09-x5",
       "position": 5,
       "pt": "Eles lutam pela paz.",
       "target_word_key": "peace"
      }
     ],
     "title": "Sociedade",
     "words": [
      {
       "crossword_clue": "All the people who live together in a country",
       "distractors_en": [
        "company",
        "team",
        "class"
       ],
       "distractors_pt": [
        "empresa",
        "equipe",
        "turma"
       ],
       "emoji": null,
       "en": "society",
       "example_en": "Every society needs good schools.",
       "example_pt": "Toda sociedade precisa de boas escolas.",
       "key": "society",
       "part_of_speech": "noun",
       "pt": "sociedade"
      },
      {
       "crossword_clue": "A group of people who live in the same area",
       "distractors_en": [
        "company",
        "army",
        "crowd"
       ],
       "distractors_pt": [
        "empresa",
        "exército",
        "multidão"
       ],
       "emoji": null,
       "en": "community",
       "example_en": "Our community built a new park.",
       "example_pt": "Nossa comunidade construiu um parque novo.",
       "key": "community",
       "part_of_speech": "noun",
       "pt": "comunidade"
      },
      {
       "crossword_clue": "A person who belongs to a country",
       "distractors_en": [
        "tourist",
        "stranger",
        "guest"
       ],
       "distractors_pt": [
        "turista",
        "estranho",
        "convidado"
       ],
       "emoji": null,
       "en": "citizen",
       "example_en": "A good citizen respects the law.",
       "example_pt": "Um bom cidadão respeita a lei.",
       "key": "citizen",
       "part_of_speech": "noun",
       "pt": "cidadão"
      },
      {
       "crossword_clue": "A rule that everyone in a country must follow",
       "distractors_en": [
        "tip",
        "wish",
        "habit"
       ],
       "distractors_pt": [
        "dica",
        "desejo",
        "hábito"
       ],
       "emoji": null,
       "en": "law",
       "example_en": "It is against the law to drive fast here.",
       "example_pt": "É contra a lei dirigir rápido aqui.",
       "key": "law",
       "part_of_speech": "noun",
       "pt": "lei"
      },
      {
       "crossword_clue": "Things that every person should be free to have",
       "distractors_en": [
        "duties",
        "chores",
        "taxes"
       ],
       "distractors_pt": [
        "deveres",
        "tarefas",
        "impostos"
       ],
       "emoji": null,
       "en": "rights",
       "example_en": "Children have rights too.",
       "example_pt": "As crianças também têm direitos.",
       "key": "rights",
       "part_of_speech": "noun",
       "pt": "direitos"
      },
      {
       "crossword_clue": "Fair treatment for all people",
       "distractors_en": [
        "crime",
        "power",
        "luck"
       ],
       "distractors_pt": [
        "crime",
        "poder",
        "sorte"
       ],
       "emoji": "2696",
       "en": "justice",
       "example_en": "The judge wants justice for all.",
       "example_pt": "O juiz quer justiça para todos.",
       "key": "justice",
       "part_of_speech": "noun",
       "pt": "justiça"
      },
      {
       "crossword_clue": "A time without war or fighting",
       "distractors_en": [
        "war",
        "anger",
        "noise"
       ],
       "distractors_pt": [
        "guerra",
        "raiva",
        "barulho"
       ],
       "emoji": "1f54a",
       "en": "peace",
       "example_en": "We all want peace in the world.",
       "example_pt": "Todos nós queremos paz no mundo.",
       "key": "peace",
       "part_of_speech": "noun",
       "pt": "paz"
      },
      {
       "crossword_clue": "The area of a city where you live",
       "distractors_en": [
        "country",
        "state",
        "island"
       ],
       "distractors_pt": [
        "país",
        "estado",
        "ilha"
       ],
       "emoji": "1f3d8",
       "en": "neighborhood",
       "example_en": "My neighborhood is quiet and safe.",
       "example_pt": "Meu bairro é tranquilo e seguro.",
       "key": "neighborhood",
       "part_of_speech": "noun",
       "pt": "bairro"
      },
      {
       "crossword_clue": "A number of people together",
       "distractors_en": [
        "person",
        "leader",
        "guest"
       ],
       "distractors_pt": [
        "pessoa",
        "líder",
        "convidado"
       ],
       "emoji": "1f465",
       "en": "group",
       "example_en": "Our group meets every Monday.",
       "example_pt": "Nosso grupo se reúne toda segunda-feira.",
       "key": "group",
       "part_of_speech": "noun",
       "pt": "grupo"
      },
      {
       "crossword_clue": "A person who works for free to help others",
       "distractors_en": [
        "boss",
        "client",
        "tourist"
       ],
       "distractors_pt": [
        "chefe",
        "cliente",
        "turista"
       ],
       "emoji": null,
       "en": "volunteer",
       "example_en": "She works as a volunteer at the hospital.",
       "example_pt": "Ela trabalha como voluntária no hospital.",
       "key": "volunteer",
       "part_of_speech": "noun",
       "pt": "voluntário"
      }
     ]
    },
    {
     "key": "l5-s10",
     "position": 10,
     "sentences": [
      {
       "en": "I love science class.",
       "key": "l5-s10-x1",
       "position": 1,
       "pt": "Eu adoro a aula de ciências.",
       "target_word_key": "science"
      },
      {
       "en": "The result was a surprise.",
       "key": "l5-s10-x2",
       "position": 2,
       "pt": "O resultado foi uma surpresa.",
       "target_word_key": "result"
      },
      {
       "en": "This theory is very old.",
       "key": "l5-s10-x3",
       "position": 3,
       "pt": "Esta teoria é muito antiga.",
       "target_word_key": "theory"
      },
      {
       "en": "We can prove it.",
       "key": "l5-s10-x4",
       "position": 4,
       "pt": "Nós podemos provar isso.",
       "target_word_key": "prove"
      },
      {
       "en": "The rocket is ready to launch.",
       "key": "l5-s10-x5",
       "position": 5,
       "pt": "O foguete está pronto para o lançamento.",
       "target_word_key": "rocket"
      }
     ],
     "title": "Ciência",
     "words": [
      {
       "crossword_clue": "The study of nature through tests and facts",
       "distractors_en": [
        "history",
        "art",
        "music"
       ],
       "distractors_pt": [
        "história",
        "arte",
        "música"
       ],
       "emoji": null,
       "en": "science",
       "example_en": "Science helps us understand the world.",
       "example_pt": "A ciência nos ajuda a entender o mundo.",
       "key": "science",
       "part_of_speech": "noun",
       "pt": "ciência"
      },
      {
       "crossword_clue": "An idea that tries to explain something",
       "distractors_en": [
        "fact",
        "rule",
        "story"
       ],
       "distractors_pt": [
        "fato",
        "regra",
        "história"
       ],
       "emoji": null,
       "en": "theory",
       "example_en": "His theory was wrong.",
       "example_pt": "A teoria dele estava errada.",
       "key": "theory",
       "part_of_speech": "noun",
       "pt": "teoria"
      },
      {
       "crossword_clue": "Show that something is true",
       "distractors_en": [
        "guess",
        "doubt",
        "hide"
       ],
       "distractors_pt": [
        "adivinhar",
        "duvidar",
        "esconder"
       ],
       "emoji": null,
       "en": "prove",
       "example_en": "Can you prove it?",
       "example_pt": "Você consegue provar isso?",
       "key": "prove",
       "part_of_speech": "verb",
       "pt": "provar"
      },
      {
       "crossword_clue": "Facts and numbers that you collect",
       "distractors_en": [
        "money",
        "time",
        "luck"
       ],
       "distractors_pt": [
        "dinheiro",
        "tempo",
        "sorte"
       ],
       "emoji": null,
       "en": "data",
       "example_en": "We need more data to decide.",
       "example_pt": "Nós precisamos de mais dados para decidir.",
       "key": "data",
       "part_of_speech": "noun",
       "pt": "dados"
      },
      {
       "crossword_clue": "What happens at the end of something",
       "distractors_en": [
        "cause",
        "reason",
        "question"
       ],
       "distractors_pt": [
        "causa",
        "motivo",
        "pergunta"
       ],
       "emoji": null,
       "en": "result",
       "example_en": "The result of the test was good.",
       "example_pt": "O resultado do teste foi bom.",
       "key": "result",
       "part_of_speech": "noun",
       "pt": "resultado"
      },
      {
       "crossword_clue": "The smallest part of a chemical element",
       "distractors_en": [
        "planet",
        "cell",
        "stone"
       ],
       "distractors_pt": [
        "planeta",
        "célula",
        "pedra"
       ],
       "emoji": "269b",
       "en": "atom",
       "example_en": "An atom is too small to see.",
       "example_pt": "Um átomo é pequeno demais para ver.",
       "key": "atom",
       "part_of_speech": "noun",
       "pt": "átomo"
      },
      {
       "crossword_clue": "A piece of metal that pulls iron to it",
       "distractors_en": [
        "battery",
        "coin",
        "wire"
       ],
       "distractors_pt": [
        "bateria",
        "moeda",
        "fio"
       ],
       "emoji": "1f9f2",
       "en": "magnet",
       "example_en": "The magnet sticks to the fridge.",
       "example_pt": "O ímã gruda na geladeira.",
       "key": "magnet",
       "part_of_speech": "noun",
       "pt": "ímã"
      },
      {
       "crossword_clue": "It flies into space with fire under it",
       "distractors_en": [
        "plane",
        "balloon",
        "satellite"
       ],
       "distractors_pt": [
        "avião",
        "balão",
        "satélite"
       ],
       "emoji": "1f680",
       "en": "rocket",
       "example_en": "The rocket flew into space.",
       "example_pt": "O foguete voou para o espaço.",
       "key": "rocket",
       "part_of_speech": "noun",
       "pt": "foguete"
      },
      {
       "crossword_clue": "You use it to see very tiny things",
       "distractors_en": [
        "telescope",
        "camera",
        "ruler"
       ],
       "distractors_pt": [
        "telescópio",
        "câmera",
        "régua"
       ],
       "emoji": "1f52c",
       "en": "microscope",
       "example_en": "We used a microscope in class.",
       "example_pt": "Nós usamos um microscópio na aula.",
       "key": "microscope",
       "part_of_speech": "noun",
       "pt": "microscópio"
      },
      {
       "crossword_clue": "A test scientists do to learn something new",
       "distractors_en": [
        "lesson",
        "meeting",
        "trip"
       ],
       "distractors_pt": [
        "aula",
        "reunião",
        "viagem"
       ],
       "emoji": "1f9ea",
       "en": "experiment",
       "example_en": "The experiment took three hours.",
       "example_pt": "O experimento levou três horas.",
       "key": "experiment",
       "part_of_speech": "noun",
       "pt": "experimento"
      }
     ]
    },
    {
     "key": "l5-s11",
     "position": 11,
     "sentences": [
      {
       "en": "The artist is very young.",
       "key": "l5-s11-x1",
       "position": 1,
       "pt": "O artista é muito jovem.",
       "target_word_key": "artist"
      },
      {
       "en": "I wrote a short poem.",
       "key": "l5-s11-x2",
       "position": 2,
       "pt": "Eu escrevi um poema curto.",
       "target_word_key": "poem"
      },
      {
       "en": "Her painting won a prize.",
       "key": "l5-s11-x3",
       "position": 3,
       "pt": "A pintura dela ganhou um prêmio.",
       "target_word_key": "painting"
      },
      {
       "en": "This novel has many pages.",
       "key": "l5-s11-x4",
       "position": 4,
       "pt": "Este romance tem muitas páginas.",
       "target_word_key": "novel"
      },
      {
       "en": "He has his own style.",
       "key": "l5-s11-x5",
       "position": 5,
       "pt": "Ele tem seu próprio estilo.",
       "target_word_key": "style"
      }
     ],
     "title": "Arte",
     "words": [
      {
       "crossword_clue": "Paintings, music and other beautiful things people make",
       "distractors_en": [
        "math",
        "law",
        "sport"
       ],
       "distractors_pt": [
        "matemática",
        "direito",
        "esporte"
       ],
       "emoji": null,
       "en": "art",
       "example_en": "She studies art in college.",
       "example_pt": "Ela estuda arte na faculdade.",
       "key": "art",
       "part_of_speech": "noun",
       "pt": "arte"
      },
      {
       "crossword_clue": "A person who paints or draws",
       "distractors_en": [
        "doctor",
        "lawyer",
        "banker"
       ],
       "distractors_pt": [
        "médico",
        "advogado",
        "banqueiro"
       ],
       "emoji": "1f9d1-200d-1f3a8",
       "en": "artist",
       "example_en": "The artist painted the wall.",
       "example_pt": "O artista pintou o muro.",
       "key": "artist",
       "part_of_speech": "noun",
       "pt": "artista"
      },
      {
       "crossword_clue": "A picture made with paint",
       "distractors_en": [
        "photo",
        "statue",
        "poster"
       ],
       "distractors_pt": [
        "foto",
        "estátua",
        "pôster"
       ],
       "emoji": "1f5bc",
       "en": "painting",
       "example_en": "This painting is very famous.",
       "example_pt": "Esta pintura é muito famosa.",
       "key": "painting",
       "part_of_speech": "noun",
       "pt": "pintura"
      },
      {
       "crossword_clue": "Short writing with lines that often rhyme",
       "distractors_en": [
        "song",
        "letter",
        "speech"
       ],
       "distractors_pt": [
        "canção",
        "carta",
        "discurso"
       ],
       "emoji": null,
       "en": "poem",
       "example_en": "He wrote a poem for his wife.",
       "example_pt": "Ele escreveu um poema para a esposa.",
       "key": "poem",
       "part_of_speech": "noun",
       "pt": "poema"
      },
      {
       "crossword_clue": "A long book that tells a made-up story",
       "distractors_en": [
        "poem",
        "magazine",
        "diary"
       ],
       "distractors_pt": [
        "poema",
        "revista",
        "diário"
       ],
       "emoji": null,
       "en": "novel",
       "example_en": "I am reading a long novel.",
       "example_pt": "Eu estou lendo um romance longo.",
       "key": "novel",
       "part_of_speech": "noun",
       "pt": "romance"
      },
      {
       "crossword_clue": "A tool with hair at the end for painting",
       "distractors_en": [
        "pencil",
        "pen",
        "crayon"
       ],
       "distractors_pt": [
        "lápis",
        "caneta",
        "giz de cera"
       ],
       "emoji": "1f58c",
       "en": "brush",
       "example_en": "Clean the brush after you paint.",
       "example_pt": "Limpe o pincel depois de pintar.",
       "key": "brush",
       "part_of_speech": "noun",
       "pt": "pincel"
      },
      {
       "crossword_clue": "A kind of dance with soft shoes and jumps",
       "distractors_en": [
        "opera",
        "yoga",
        "karate"
       ],
       "distractors_pt": [
        "ópera",
        "ioga",
        "caratê"
       ],
       "emoji": "1fa70",
       "en": "ballet",
       "example_en": "My daughter takes ballet classes.",
       "example_pt": "Minha filha faz aulas de balé.",
       "key": "ballet",
       "part_of_speech": "noun",
       "pt": "balé"
      },
      {
       "crossword_clue": "Good at making new and original things",
       "distractors_en": [
        "boring",
        "lazy",
        "shy"
       ],
       "distractors_pt": [
        "chato",
        "preguiçoso",
        "tímido"
       ],
       "emoji": null,
       "en": "creative",
       "example_en": "You are very creative.",
       "example_pt": "Você é muito criativo.",
       "key": "creative",
       "part_of_speech": "adjective",
       "pt": "criativo"
      },
      {
       "crossword_clue": "A special way of doing or making something",
       "distractors_en": [
        "size",
        "price",
        "color"
       ],
       "distractors_pt": [
        "tamanho",
        "preço",
        "cor"
       ],
       "emoji": null,
       "en": "style",
       "example_en": "I like the style of this house.",
       "example_pt": "Eu gosto do estilo desta casa.",
       "key": "style",
       "part_of_speech": "noun",
       "pt": "estilo"
      },
      {
       "crossword_clue": "A room or building that shows art",
       "distractors_en": [
        "library",
        "garage",
        "kitchen"
       ],
       "distractors_pt": [
        "biblioteca",
        "garagem",
        "cozinha"
       ],
       "emoji": null,
       "en": "gallery",
       "example_en": "We visited an art gallery.",
       "example_pt": "Nós visitamos uma galeria de arte.",
       "key": "gallery",
       "part_of_speech": "noun",
       "pt": "galeria"
      }
     ]
    },
    {
     "key": "l5-s12",
     "position": 12,
     "sentences": [
      {
       "en": "I have a new plan.",
       "key": "l5-s12-x1",
       "position": 1,
       "pt": "Eu tenho um plano novo.",
       "target_word_key": "plan"
      },
      {
       "en": "The future looks bright.",
       "key": "l5-s12-x2",
       "position": 2,
       "pt": "O futuro parece brilhante.",
       "target_word_key": "future"
      },
      {
       "en": "Never give up on your dream.",
       "key": "l5-s12-x3",
       "position": 3,
       "pt": "Nunca desista do seu sonho.",
       "target_word_key": "dream"
      },
      {
       "en": "Things will change.",
       "key": "l5-s12-x4",
       "position": 4,
       "pt": "As coisas vão mudar.",
       "target_word_key": "change"
      },
      {
       "en": "I have hope for the future.",
       "key": "l5-s12-x5",
       "position": 5,
       "pt": "Eu tenho esperança no futuro.",
       "target_word_key": "hope"
      }
     ],
     "title": "Futuro e planos",
     "words": [
      {
       "crossword_clue": "The time that is still to come",
       "distractors_en": [
        "past",
        "present",
        "history"
       ],
       "distractors_pt": [
        "passado",
        "presente",
        "história"
       ],
       "emoji": null,
       "en": "future",
       "example_en": "Nobody knows the future.",
       "example_pt": "Ninguém sabe o futuro.",
       "key": "future",
       "part_of_speech": "noun",
       "pt": "futuro"
      },
      {
       "crossword_clue": "What you decide to do later",
       "distractors_en": [
        "problem",
        "memory",
        "reason"
       ],
       "distractors_pt": [
        "problema",
        "lembrança",
        "motivo"
       ],
       "emoji": null,
       "en": "plan",
       "example_en": "What is your plan for next year?",
       "example_pt": "Qual é o seu plano para o ano que vem?",
       "key": "plan",
       "part_of_speech": "noun",
       "pt": "plano"
      },
      {
       "crossword_clue": "Something you really want to happen one day",
       "distractors_en": [
        "fear",
        "memory",
        "job"
       ],
       "distractors_pt": [
        "medo",
        "lembrança",
        "emprego"
       ],
       "emoji": "1f4ad",
       "en": "dream",
       "example_en": "Her dream is to be a doctor.",
       "example_pt": "O sonho dela é ser médica.",
       "key": "dream",
       "part_of_speech": "noun",
       "pt": "sonho"
      },
      {
       "crossword_clue": "A feeling that good things will happen",
       "distractors_en": [
        "fear",
        "doubt",
        "anger"
       ],
       "distractors_pt": [
        "medo",
        "dúvida",
        "raiva"
       ],
       "emoji": "1f91e",
       "en": "hope",
       "example_en": "There is still hope.",
       "example_pt": "Ainda há esperança.",
       "key": "hope",
       "part_of_speech": "noun",
       "pt": "esperança"
      },
      {
       "crossword_clue": "Something you want very much",
       "distractors_en": [
        "fear",
        "rule",
        "duty"
       ],
       "distractors_pt": [
        "medo",
        "regra",
        "dever"
       ],
       "emoji": "1f320",
       "en": "wish",
       "example_en": "My wish is to travel the world.",
       "example_pt": "Meu desejo é viajar pelo mundo.",
       "key": "wish",
       "part_of_speech": "noun",
       "pt": "desejo"
      },
      {
       "crossword_clue": "Make a choice",
       "distractors_en": [
        "wait",
        "forget",
        "doubt"
       ],
       "distractors_pt": [
        "esperar",
        "esquecer",
        "duvidar"
       ],
       "emoji": null,
       "en": "decide",
       "example_en": "You need to decide now.",
       "example_pt": "Você precisa decidir agora.",
       "key": "decide",
       "part_of_speech": "verb",
       "pt": "decidir"
      },
      {
       "crossword_clue": "Make something different",
       "distractors_en": [
        "keep",
        "repeat",
        "wait"
       ],
       "distractors_pt": [
        "manter",
        "repetir",
        "esperar"
       ],
       "emoji": null,
       "en": "change",
       "example_en": "I want to change my life.",
       "example_pt": "Eu quero mudar a minha vida.",
       "key": "change",
       "part_of_speech": "verb",
       "pt": "mudar"
      },
      {
       "crossword_clue": "Make something better",
       "distractors_en": [
        "forget",
        "lose",
        "break"
       ],
       "distractors_pt": [
        "esquecer",
        "perder",
        "quebrar"
       ],
       "emoji": null,
       "en": "improve",
       "example_en": "I want to improve my English.",
       "example_pt": "Eu quero melhorar meu inglês.",
       "key": "improve",
       "part_of_speech": "verb",
       "pt": "melhorar"
      },
      {
       "crossword_clue": "In a short time from now",
       "distractors_en": [
        "never",
        "again",
        "always"
       ],
       "distractors_pt": [
        "nunca",
        "de novo",
        "sempre"
       ],
       "emoji": null,
       "en": "soon",
       "example_en": "See you soon!",
       "example_pt": "Até breve!",
       "key": "soon",
       "part_of_speech": "adverb",
       "pt": "em breve"
      },
      {
       "crossword_clue": "Perhaps; it is possible",
       "distractors_en": [
        "always",
        "never",
        "today"
       ],
       "distractors_pt": [
        "sempre",
        "nunca",
        "hoje"
       ],
       "emoji": "1f937",
       "en": "maybe",
       "example_en": "Maybe it will rain tomorrow.",
       "example_pt": "Talvez chova amanhã.",
       "key": "maybe",
       "part_of_speech": "adverb",
       "pt": "talvez"
      }
     ]
    }
   ]
  }
 ]
}$bitenglish_pkg$::jsonb as doc;

create temp table _cnt (tabela text primary key, inseridos integer not null default 0, removidos integer not null default 0)
  on commit drop;

create temp table _lv on commit drop as
select f->'level'->>'code' as code, (f->'level'->>'position')::smallint as position, f->'level'->>'cefr' as cefr,
       f->'level'->>'title' as title, f->'level'->>'description' as description
  from _pkg, jsonb_array_elements(_pkg.doc->'levels') as f;

create temp table _st on commit drop as
select f->'level'->>'code' as level_code, s->>'key' as key, (s->>'position')::smallint as position,
       s->>'title' as title, s as raw
  from _pkg, jsonb_array_elements(_pkg.doc->'levels') as f, jsonb_array_elements(f->'stages') as s;

create temp table _wd on commit drop as
select st.key as stage_key, w.ord::smallint as position, w.v->>'key' as key, w.v->>'en' as en, w.v->>'pt' as pt,
       (w.v->>'part_of_speech')::public.part_of_speech as part_of_speech, w.v->>'emoji' as emoji,
       w.v->>'example_en' as example_en, w.v->>'example_pt' as example_pt,
       array(select jsonb_array_elements_text(w.v->'distractors_en')) as distractors_en,
       array(select jsonb_array_elements_text(w.v->'distractors_pt')) as distractors_pt,
       w.v->>'crossword_clue' as crossword_clue
  from _st as st, jsonb_array_elements(st.raw->'words') with ordinality as w(v, ord);

create temp table _se on commit drop as
select st.key as stage_key, x->>'key' as key, (x->>'position')::smallint as position,
       x->>'en' as en, x->>'pt' as pt, x->>'target_word_key' as target_word_key
  from _st as st, jsonb_array_elements(st.raw->'sentences') as x;

create temp table _cw on commit drop as
select c->>'stage_key' as stage_key, c->>'word_key' as word_key, (c->>'number')::smallint as number,
       c->>'direction' as direction, (c->>'start_row')::smallint as start_row, (c->>'start_col')::smallint as start_col
  from _pkg, jsonb_array_elements(_pkg.doc->'crossword') as c;

-- levels
insert into public.levels as t (code, position, cefr, title, description, published)
select code, position, cefr, title, description, true from _lv
on conflict (code) do update
   set position = excluded.position, cefr = excluded.cefr, title = excluded.title,
       description = excluded.description, published = true
 where (t.position, t.cefr, t.title, t.description, t.published)
       is distinct from (excluded.position, excluded.cefr, excluded.title, excluded.description, true);

-- stages
insert into public.stages as t (level_id, key, position, title, published)
select l.id, s.key, s.position, s.title, true from _st s join public.levels l on l.code = s.level_code
on conflict (key) do update
   set level_id = excluded.level_id, position = excluded.position, title = excluded.title, published = true
 where (t.level_id, t.position, t.title, t.published)
       is distinct from (excluded.level_id, excluded.position, excluded.title, true);

-- words (o validador garante key única no pacote, V06)
insert into public.words as t (key, en, pt, part_of_speech, emoji, example_en, example_pt,
                               distractors_en, distractors_pt, crossword_clue, published)
select key, en, pt, part_of_speech, emoji, example_en, example_pt, distractors_en, distractors_pt, crossword_clue, true
  from _wd
on conflict (key) do update
   set en = excluded.en, pt = excluded.pt, part_of_speech = excluded.part_of_speech, emoji = excluded.emoji,
       example_en = excluded.example_en, example_pt = excluded.example_pt, distractors_en = excluded.distractors_en,
       distractors_pt = excluded.distractors_pt, crossword_clue = excluded.crossword_clue, published = true
 where (t.en, t.pt, t.part_of_speech, t.emoji, t.example_en, t.example_pt, t.distractors_en, t.distractors_pt,
        t.crossword_clue, t.published)
       is distinct from (excluded.en, excluded.pt, excluded.part_of_speech, excluded.emoji, excluded.example_en,
        excluded.example_pt, excluded.distractors_en, excluded.distractors_pt, excluded.crossword_clue, true);

-- stage_words: recalculado por etapa do pacote (apaga só os pares que divergem; a cascata leva as entries deles)
create temp table _sw on commit drop as
select s.id as stage_id, w.id as word_id, d.position
  from _wd d join public.stages s on s.key = d.stage_key join public.words w on w.key = d.key;

with d as (
  delete from public.stage_words sw
   where sw.stage_id in (select stage_id from _sw)
     and not exists (select 1 from _sw n
                      where n.stage_id = sw.stage_id and n.word_id = sw.word_id and n.position = sw.position)
  returning 1
)
insert into _cnt (tabela, removidos) select 'stage_words', count(*) from d;

with i as (
  insert into public.stage_words (stage_id, word_id, position)
  select stage_id, word_id, position from _sw
  on conflict (stage_id, word_id) do nothing   -- quem sobrou já está na posição certa
  returning 1
)
update _cnt set inseridos = (select count(*) from i) where tabela = 'stage_words';

-- stage_crossword_entries: recalculado por etapa do pacote (word_key -> word_id)
create temp table _ce on commit drop as
select s.id as stage_id, w.id as word_id, c.number, c.direction, c.start_row, c.start_col
  from _cw c join public.stages s on s.key = c.stage_key join public.words w on w.key = c.word_key;

with d as (
  delete from public.stage_crossword_entries e
   where e.stage_id in (select s.id from public.stages s join _st on _st.key = s.key)
     and not exists (select 1 from _ce n
                      where n.stage_id = e.stage_id and n.word_id = e.word_id and n.number = e.number
                        and n.direction = e.direction and n.start_row = e.start_row and n.start_col = e.start_col)
  returning 1
)
insert into _cnt (tabela, removidos) select 'stage_crossword_entries', count(*) from d;

with i as (
  insert into public.stage_crossword_entries (stage_id, word_id, number, direction, start_row, start_col)
  select stage_id, word_id, number, direction, start_row, start_col from _ce
  on conflict (stage_id, word_id) do nothing   -- quem sobrou é idêntico
  returning 1
)
update _cnt set inseridos = (select count(*) from i) where tabela = 'stage_crossword_entries';

-- sentences (target_word_key -> target_word_id)
insert into public.sentences as t (key, stage_id, position, en, pt, target_word_id, published)
select x.key, s.id, x.position, x.en, x.pt, w.id, true
  from _se x join public.stages s on s.key = x.stage_key left join public.words w on w.key = x.target_word_key
on conflict (key) do update
   set stage_id = excluded.stage_id, position = excluded.position, en = excluded.en, pt = excluded.pt,
       target_word_id = excluded.target_word_id, published = true
 where (t.stage_id, t.position, t.en, t.pt, t.target_word_id, t.published)
       is distinct from (excluded.stage_id, excluded.position, excluded.en, excluded.pt, excluded.target_word_id, true);

-- despublicar o que saiu do pacote (nunca apagar: word_progress, game_sessions e content_reports continuam válidos)
update public.sentences set published = false where published and key  not in (select key  from _se);
update public.words     set published = false where published and key  not in (select key  from _wd);
update public.stages    set published = false where published and key  not in (select key  from _st);
update public.levels    set published = false where published and code not in (select code from _lv);

-- contagens desta execução (now() é constante na transação; set_updated_at grava now())
select tabela, inseridos, atualizados, despublicados, removidos, publicados_total
  from (
    select 1 as ordem, 'levels' as tabela,
           count(*) filter (where created_at = now())::integer as inseridos,
           count(*) filter (where updated_at = now() and created_at < now() and published)::integer as atualizados,
           count(*) filter (where updated_at = now() and created_at < now() and not published)::integer as despublicados,
           0 as removidos, count(*) filter (where published)::integer as publicados_total
      from public.levels
    union all
    select 2, 'stages', count(*) filter (where created_at = now())::integer,
           count(*) filter (where updated_at = now() and created_at < now() and published)::integer,
           count(*) filter (where updated_at = now() and created_at < now() and not published)::integer,
           0, count(*) filter (where published)::integer
      from public.stages
    union all
    select 3, 'words', count(*) filter (where created_at = now())::integer,
           count(*) filter (where updated_at = now() and created_at < now() and published)::integer,
           count(*) filter (where updated_at = now() and created_at < now() and not published)::integer,
           0, count(*) filter (where published)::integer
      from public.words
    union all
    select 4, 'stage_words', c.inseridos, 0, 0, c.removidos, (select count(*) from public.stage_words)::integer
      from _cnt c where c.tabela = 'stage_words'
    union all
    select 5, 'stage_crossword_entries', c.inseridos, 0, 0, c.removidos,
           (select count(*) from public.stage_crossword_entries)::integer
      from _cnt c where c.tabela = 'stage_crossword_entries'
    union all
    select 6, 'sentences', count(*) filter (where created_at = now())::integer,
           count(*) filter (where updated_at = now() and created_at < now() and published)::integer,
           count(*) filter (where updated_at = now() and created_at < now() and not published)::integer,
           0, count(*) filter (where published)::integer
      from public.sentences
  ) as n
 order by ordem;

commit;

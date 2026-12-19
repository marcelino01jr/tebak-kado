begin;

create schema if not exists tebak_kado_private;
revoke all on schema tebak_kado_private from public, anon, authenticated;

create table if not exists tebak_kado_private.packages (
  code text primary key,
  payload jsonb not null
);

create table if not exists tebak_kado_private.games (
  id uuid primary key default gen_random_uuid(),
  code text not null references tebak_kado_private.packages(code),
  wrong_count integer not null default 0 check (wrong_count between 0 and 5),
  status text not null default 'playing' check (status in ('playing', 'won', 'lost'))
);

alter table tebak_kado_private.packages enable row level security;
alter table tebak_kado_private.games enable row level security;
revoke all on tebak_kado_private.packages, tebak_kado_private.games from public, anon, authenticated;

create or replace function tebak_kado_private.normalize_guess(value text)
returns text
language sql
immutable
strict
set search_path = ''
as $$
  select regexp_replace(normalize(lower(value), NFD) collate "C", '[^a-z0-9]', '', 'g');
$$;

create or replace function tebak_kado_private.is_match(guess text, answer text)
returns boolean
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  g text := tebak_kado_private.normalize_guess(guess);
  a text := tebak_kado_private.normalize_guess(answer);
  guess_length integer := length(g);
  answer_length integer := length(a);
  longer text;
  shorter text;
begin
  if guess_length = 0 or answer_length = 0 then return false; end if;
  if g = a then return true; end if;
  if guess_length >= 4 and answer_length >= 4 then
    if strpos(g, a) > 0 or (strpos(a, g) > 0 and guess_length * 10 >= answer_length * 7) then
      return true;
    end if;
  end if;
  if answer_length <= 4 or abs(guess_length - answer_length) > 1 then return false; end if;

  if guess_length = answer_length then
    return (
      select count(*) <= 1 from generate_series(1, answer_length) i
      where substr(g, i, 1) <> substr(a, i, 1)
    );
  end if;

  longer := case when guess_length > answer_length then g else a end;
  shorter := case when guess_length > answer_length then a else g end;
  return exists(
    select 1 from generate_series(1, length(longer)) i
    where left(longer, i - 1) || substr(longer, i + 1) = shorter
  );
end;
$$;

create or replace function tebak_kado_private.game_view(game tebak_kado_private.games, gift jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', game.id,
    'code', game.code,
    'sender', gift -> 'f',
    'recipient', gift -> 't',
    'totalClues', jsonb_array_length(gift -> 'c'),
    'clues', (
      select jsonb_agg(clue order by i)
      from jsonb_array_elements(gift -> 'c') with ordinality as clues(clue, i)
      where game.status <> 'playing' or i <= game.wrong_count + 1
    ),
    'wrongCount', game.wrong_count,
    'done', game.status <> 'playing',
    'won', game.status = 'won',
    'result', case when game.status <> 'playing' then jsonb_build_object(
      'a', gift -> 'a', 'p', gift -> 'p', 'l', gift -> 'l', 'v', gift -> 'v', 'm', gift -> 'm'
    ) end
  );
$$;

create or replace function public.tebak_kado_save(gift jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_code text;
  payload jsonb;
begin
  if jsonb_typeof(gift) is distinct from 'object' or octet_length(gift::text) > 16000 then
    raise exception 'Isi paket tidak valid.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from (values ('f', 30, true), ('t', 30, true), ('a', 60, true), ('l', 500, true),
                 ('v', 120, false), ('m', 300, false)) as field(name, max_length, required)
    where jsonb_typeof(gift -> field.name) is distinct from 'string'
       or length(gift ->> field.name) > field.max_length
       or (field.required and (gift ->> field.name) !~ '[^[:space:]]')
  ) or (gift ->> 'l') !~* '^https?://[^[:space:]]+$'
    or jsonb_typeof(gift -> 'p') is distinct from 'number'
    or jsonb_typeof(gift -> 'alt') is distinct from 'array'
    or jsonb_typeof(gift -> 'c') is distinct from 'array' then
    raise exception 'Isi paket tidak valid.' using errcode = '22023';
  end if;

  if (gift ->> 'p') !~ '^[0-9]{1,12}$'
     or jsonb_array_length(gift -> 'c') not between 3 and 5
     or exists (
       select 1 from jsonb_array_elements(gift -> 'c') as clue(value)
       where jsonb_typeof(value) <> 'string' or length(value #>> '{}') > 160 or value #>> '{}' !~ '[^[:space:]]'
     ) or exists (
       select 1 from jsonb_array_elements(gift -> 'alt') as answer(value)
       where jsonb_typeof(value) <> 'string' or value #>> '{}' !~ '[^[:space:]]'
     ) or (
       select length(string_agg(answer, ',')) > 100 from jsonb_array_elements_text(gift -> 'alt') as answers(answer)
     ) then
    raise exception 'Isi paket tidak valid.' using errcode = '22023';
  end if;

  select jsonb_object_agg(field, gift -> field) into payload
  from unnest(array['f', 't', 'a', 'alt', 'p', 'l', 'v', 'm', 'c']) as fields(field);

  loop
    new_code := 'PAKET-DB-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 12)
      || left(replace(gen_random_uuid()::text, '-', ''), 8));
    insert into tebak_kado_private.packages (code, payload)
    values (new_code, payload) on conflict do nothing;
    exit when found;
  end loop;
  return new_code;
end;
$$;

create or replace function public.tebak_kado_start(package_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  game tebak_kado_private.games%rowtype;
  gift jsonb;
begin
  if package_code is null or package_code !~* '^PAKET-DB-[0-9A-F]{20}$' then return null; end if;
  select payload into gift from tebak_kado_private.packages where code = upper(package_code);
  if not found then return null; end if;
  insert into tebak_kado_private.games (code) values (upper(package_code)) returning * into game;
  return tebak_kado_private.game_view(game, gift);
end;
$$;

create or replace function public.tebak_kado_turn(game_id uuid, guess_text text, give_up boolean, expected_wrong_count integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  game tebak_kado_private.games%rowtype;
  gift jsonb;
  won boolean := false;
  misses integer;
begin
  if give_up is null or expected_wrong_count is null or expected_wrong_count not between 0 and 5
     or (not give_up and (guess_text is null or length(guess_text) > 60 or guess_text !~ '[^[:space:]]')) then
    raise exception 'Tebakan tidak valid.' using errcode = '22023';
  end if;

  select * into game from tebak_kado_private.games where id = game_id for update;
  if not found then return null; end if;
  select payload into gift from tebak_kado_private.packages where code = game.code;

  if game.status = 'playing' and game.wrong_count = expected_wrong_count then
    if not give_up then
      won := tebak_kado_private.is_match(guess_text, gift ->> 'a') or exists (
        select 1 from jsonb_array_elements_text(gift -> 'alt') as answers(answer)
        where tebak_kado_private.is_match(guess_text, answer)
      );
    end if;
    misses := game.wrong_count + case when give_up or won then 0 else 1 end;
    update tebak_kado_private.games
    set wrong_count = misses,
        status = case when won then 'won'
                      when give_up or misses >= jsonb_array_length(gift -> 'c') then 'lost'
                      else 'playing' end
    where id = game_id returning * into game;
  end if;
  return tebak_kado_private.game_view(game, gift);
end;
$$;

revoke execute on function tebak_kado_private.normalize_guess(text), tebak_kado_private.is_match(text, text),
  tebak_kado_private.game_view(tebak_kado_private.games, jsonb) from public, anon, authenticated;
revoke execute on function public.tebak_kado_save(jsonb), public.tebak_kado_start(text),
  public.tebak_kado_turn(uuid, text, boolean, integer) from public, anon, authenticated;
-- Akses aplikasi diberikan melalui kado_pasangan pada migrasi kuis.

notify pgrst, 'reload schema';
commit;

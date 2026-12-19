-- Jalankan setelah 20261218000000_tebak_kado.sql.
begin;

create table if not exists tebak_kado_private.couple (
  player text primary key check (player in ('Marcel', 'Mentari')),
  login_code uuid not null unique default gen_random_uuid(),
  questions jsonb,
  revision uuid
);
alter table tebak_kado_private.couple enable row level security;
revoke all on tebak_kado_private.couple from public, anon, authenticated;
insert into tebak_kado_private.couple (player) values ('Marcel'), ('Mentari')
on conflict (player) do nothing;

create table if not exists tebak_kado_private.sessions (
  token uuid primary key default gen_random_uuid(),
  player text not null references tebak_kado_private.couple(player),
  expires_at timestamptz not null default now() + interval '12 hours',
  passed uuid
);
alter table tebak_kado_private.sessions enable row level security;
revoke all on tebak_kado_private.sessions from public, anon, authenticated;

-- Semua operasi kado harus melewati pemeriksaan sesi dan versi kuis.
revoke execute on function public.tebak_kado_save(jsonb), public.tebak_kado_start(text),
  public.tebak_kado_turn(uuid, text, boolean, integer) from public, anon, authenticated;

create or replace function public.kado_pasangan(action text, data jsonb, session_token uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  s tebak_kado_private.sessions%rowtype;
  me tebak_kado_private.couple%rowtype;
  partner tebak_kado_private.couple%rowtype;
  score integer;
  unlocked boolean;
begin
  if action = 'login' then
    select * into me from tebak_kado_private.couple
      where player = data->>'player' and login_code::text = lower(data->>'code');
    if not found then return jsonb_build_object('error', 'login'); end if;
    delete from tebak_kado_private.sessions where expires_at <= now();
    insert into tebak_kado_private.sessions(player) values (me.player) returning * into s;
  else
    select * into s from tebak_kado_private.sessions
      where token = session_token and expires_at > now() for update;
    if not found then return jsonb_build_object('error', 'login'); end if;
    if action = 'logout' then
      delete from tebak_kado_private.sessions where token = s.token;
      return '{}'::jsonb;
    end if;
    select * into me from tebak_kado_private.couple where player = s.player;
  end if;

  if action = 'publish' then
    if jsonb_typeof(data->'items') is distinct from 'array' then
      return jsonb_build_object('error','invalid');
    end if;
    if jsonb_array_length(data->'items') <> 3 or exists (
      select 1 from jsonb_array_elements(data->'items') item
      where jsonb_typeof(item->'question') is distinct from 'string'
         or jsonb_typeof(item->'answer') is distinct from 'string'
         or length(btrim(item->>'question')) not between 1 and 160
         or length(btrim(item->>'answer')) not between 1 and 80
    ) then return jsonb_build_object('error','invalid'); end if;
    update tebak_kado_private.couple set questions = data->'items', revision = gen_random_uuid()
      where player = s.player returning * into me;
  end if;
  select * into partner from tebak_kado_private.couple where player <> s.player;
  if action = 'answer' then
    if partner.revision is null or partner.revision::text is distinct from data->>'revision' then
      return jsonb_build_object('error','changed');
    end if;
    select count(*) into score from jsonb_array_elements(partner.questions) with ordinality as q(item, i)
      where lower(btrim(item->>'answer')) = lower(btrim(data->'answers'->>(i::int - 1)));
    if score >= 2 then
      update tebak_kado_private.sessions set passed = partner.revision
        where token = s.token returning * into s;
    end if;
  end if;
  unlocked := partner.revision is not null and s.passed is not distinct from partner.revision;
  if action in ('save','start','turn','check') then
    if not unlocked then return jsonb_build_object('error','locked'); end if;
    case action
      when 'save' then return to_jsonb(public.tebak_kado_save(
        (data->'gift') || jsonb_build_object('f',me.player,'t',partner.player)));
      when 'start' then return public.tebak_kado_start(data->>'package_code');
      when 'turn' then return public.tebak_kado_turn((data->>'game_id')::uuid,
        data->>'guess_text', (data->>'give_up')::boolean, (data->>'expected_wrong_count')::integer);
      else return '{}'::jsonb;
    end case;
  end if;
  return jsonb_build_object(
    'token', s.token, 'player', me.player, 'partner', partner.player,
    'own', me.questions, 'revision', partner.revision, 'unlocked', unlocked, 'score', score,
    'questions', (select jsonb_agg(item->>'question' order by i)
      from jsonb_array_elements(partner.questions) with ordinality q(item,i))
  );
end;
$$;
revoke execute on function public.kado_pasangan(text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.kado_pasangan(text,jsonb,uuid) to anon;
notify pgrst, 'reload schema';
commit;

-- Simpan hasil ini secara pribadi. Bagikan hanya kode milik pasanganmu.
select player as nama, login_code as kode_masuk from tebak_kado_private.couple order by player;

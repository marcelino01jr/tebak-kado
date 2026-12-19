-- Sesudah migrasi login tanggal lahir. Sesi lama berakhir sekali saat fitur dipasang.
begin;
do $$
begin
  if to_regclass('tebak_kado_private.private_questions') is null then
    update tebak_kado_private.sessions set expires_at = now() where expires_at > now();
  end if;
end;
$$;
create table if not exists tebak_kado_private.private_questions (
  player text primary key references tebak_kado_private.couple(player),
  prompt text not null check(length(btrim(prompt)) between 6 and 160),
  salt text not null check(salt ~ '^[a-f0-9]{32}$'),
  digest text not null check(digest ~ '^[a-f0-9]{128}$')
);
alter table tebak_kado_private.private_questions enable row level security;
revoke all on tebak_kado_private.private_questions from public, anon, authenticated;
revoke execute on function public.natal_login(text,text) from public, anon, authenticated;

create or replace function public.natal_private_login(player text, server_key text, params jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  saved tebak_kado_private.private_questions%rowtype;
begin
  if encode(sha256(convert_to(server_key,'UTF8')), 'hex') is distinct from 'a34e0178792fb8c5b79ad3fd70fd4f6956503b84cd2f0e7217da78cf4fba21c3' then
    return jsonb_build_object('error','server');
  end if;
  perform 1 from tebak_kado_private.couple c where c.player = $1 for update;
  if not found then return jsonb_build_object('error','login'); end if;
  select * into saved from tebak_kado_private.private_questions q where q.player = $1;
  if params->>'mode' = 'challenge' then
    return jsonb_build_object('prompt',saved.prompt,'salt',saved.salt);
  elsif params->>'mode' = 'setup' and saved.player is null then
    insert into tebak_kado_private.private_questions(player,prompt,salt,digest)
      values ($1,params->>'prompt',params->>'salt',params->>'digest');
  elsif params->>'mode' is distinct from 'verify' or saved.player is null
      or saved.digest is distinct from params->>'digest' then
    return jsonb_build_object('error','private');
  end if;
  return public.natal_login($1,server_key);
end;
$$;
revoke execute on function public.natal_private_login(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.natal_private_login(text,text,jsonb) to anon;
notify pgrst, 'reload schema';
commit;

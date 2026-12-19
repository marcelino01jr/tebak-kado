-- Jalankan setelah migrasi kuis pasangan dan tebak sampai benar.
begin;
create table if not exists tebak_kado_private.adventure (
  id integer primary key check (id = 1),
  version integer not null default 0,
  state jsonb,
  marcel_photo text,
  mentari_photo text
);
insert into tebak_kado_private.adventure (id) values (1) on conflict do nothing;
alter table tebak_kado_private.adventure enable row level security;
revoke all on tebak_kado_private.adventure from public, anon, authenticated;

-- Kelulusan tersimpan per pemain dan berlaku hanya untuk revisi kuis yang sama.
alter table tebak_kado_private.couple add column if not exists passed_revision uuid;
create or replace function tebak_kado_private.remember_quiz()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    select passed_revision into new.passed from tebak_kado_private.couple where player = new.player;
  elsif new.passed is not null then
    update tebak_kado_private.couple set passed_revision = new.passed where player = new.player;
  end if;
  return new;
end;
$$;
revoke execute on function tebak_kado_private.remember_quiz() from public, anon, authenticated;
drop trigger if exists remember_quiz on tebak_kado_private.sessions;
create trigger remember_quiz before insert or update of passed on tebak_kado_private.sessions
for each row execute function tebak_kado_private.remember_quiz();

-- Server memvalidasi langkah pemain. SQL hanya menyimpan hash kunci server.
create or replace function public.natal_adventure(session_token uuid, server_key text, params jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  who text;
  result jsonb;
begin
  if encode(sha256(convert_to(server_key,'UTF8')), 'hex') is distinct from 'a34e0178792fb8c5b79ad3fd70fd4f6956503b84cd2f0e7217da78cf4fba21c3' then
    return jsonb_build_object('error','server');
  end if;
  select s.player into who from tebak_kado_private.sessions s
    join tebak_kado_private.couple p on p.player <> s.player and p.revision = s.passed
    where s.token = session_token and s.expires_at > now();
  if not found then return jsonb_build_object('error','login'); end if;

  if params ? 'state' then
    update tebak_kado_private.adventure set state = params->'state', version = version + 1,
      marcel_photo = case when who = 'Marcel' then coalesce(params->>'photo', marcel_photo) else marcel_photo end,
      mentari_photo = case when who = 'Mentari' then coalesce(params->>'photo', mentari_photo) else mentari_photo end
    where id = 1 and version = (params->>'version')::integer;
    return to_jsonb(found);
  end if;
  select jsonb_build_object('version', version, 'state', state, 'photo',
    case when params->>'photo' = 'true' then
      case when who = 'Marcel' then mentari_photo else marcel_photo end
    end) into result from tebak_kado_private.adventure where id = 1;
  return result;
end;
$$;
revoke execute on function public.natal_adventure(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.natal_adventure(uuid,text,jsonb) to anon;
notify pgrst, 'reload schema';
commit;

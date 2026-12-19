-- Jalankan setelah DDL Petualangan Natal. Server memeriksa tanggal lahir.
begin;

-- Pindahkan implementasi lama ke skema privat sekali saja.
do $$
begin
  if to_regprocedure('tebak_kado_private.kado_pasangan(text,jsonb,uuid)') is null then
    alter function public.kado_pasangan(text,jsonb,uuid) set schema tebak_kado_private;
  end if;
end;
$$;
revoke execute on function tebak_kado_private.kado_pasangan(text,jsonb,uuid) from public, anon, authenticated;

create or replace function public.kado_pasangan(action text, data jsonb, session_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if action = 'login' then return jsonb_build_object('error','login'); end if;
  return tebak_kado_private.kado_pasangan(action, data, session_token);
end;
$$;
revoke execute on function public.kado_pasangan(text,jsonb,uuid) from public, anon, authenticated;
grant execute on function public.kado_pasangan(text,jsonb,uuid) to anon;

create or replace function public.natal_login(player text, server_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  account tebak_kado_private.couple%rowtype;
begin
  if encode(sha256(convert_to(server_key,'UTF8')), 'hex') is distinct from 'a34e0178792fb8c5b79ad3fd70fd4f6956503b84cd2f0e7217da78cf4fba21c3' then
    return jsonb_build_object('error','server');
  end if;
  select * into account from tebak_kado_private.couple c where c.player = $1;
  if not found then return jsonb_build_object('error','login'); end if;
  return tebak_kado_private.kado_pasangan('login', jsonb_build_object(
    'player', account.player, 'code', account.login_code::text
  ), null);
end;
$$;
revoke execute on function public.natal_login(text,text) from public,anon,authenticated;
grant execute on function public.natal_login(text,text) to anon;
notify pgrst, 'reload schema';
commit;

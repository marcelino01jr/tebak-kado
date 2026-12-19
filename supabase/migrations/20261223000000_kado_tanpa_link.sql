-- Untuk penyimpanan paket berkode lama. Jalankan setelah migrasi login.
begin;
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
    from (values ('f', 30, true), ('t', 30, true), ('a', 60, true),
                 ('v', 120, false), ('m', 300, false)) as field(name, max_length, required)
    where jsonb_typeof(gift -> field.name) is distinct from 'string'
       or length(gift ->> field.name) > field.max_length
       or (field.required and (gift ->> field.name) !~ '[^[:space:]]')
  )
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
  from unnest(array['f', 't', 'a', 'alt', 'p', 'v', 'm', 'c']) as fields(field);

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

revoke execute on function public.tebak_kado_save(jsonb) from public, anon, authenticated;
commit;

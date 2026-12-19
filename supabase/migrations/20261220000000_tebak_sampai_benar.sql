-- Jalankan setelah DDL kuis pasangan. Kode dan paket lama tetap berlaku.
begin;
alter table tebak_kado_private.games drop constraint if exists games_wrong_count_check;
alter table tebak_kado_private.games add constraint games_wrong_count_check check (wrong_count >= 0);
update tebak_kado_private.games set status = 'playing' where status = 'lost';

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
  answer text;
  visible integer;
  total integer;
  hint text;
begin
  if give_up is distinct from false or expected_wrong_count is null or expected_wrong_count < 0
     or guess_text is null or length(guess_text) > 60 or guess_text !~ '[^[:space:]]' then
    raise exception 'Tebakan tidak valid.' using errcode = '22023';
  end if;

  select * into game from tebak_kado_private.games where id = game_id for update;
  if not found then return null; end if;
  select payload into gift from tebak_kado_private.packages where code = game.code;
  total := jsonb_array_length(gift -> 'c');
  answer := btrim(gift ->> 'a');

  if game.status <> 'won' and game.wrong_count = expected_wrong_count then
    won := exists (
      select 1 from jsonb_array_elements_text(jsonb_build_array(answer) || (gift -> 'alt')) as targets(value)
      where lower(btrim(guess_text)) = lower(btrim(value))
         or tebak_kado_private.is_match(guess_text, value)
    );
    update tebak_kado_private.games
      set wrong_count = wrong_count + case when won then 0 else 1 end,
          status = case when won then 'won' else 'playing' end
      where id = game_id returning * into game;
  end if;

  if game.status <> 'won' and game.wrong_count >= total and length(answer) > 1 then
    visible := least(game.wrong_count - total + 1, (length(answer) + 1) / 2);
    hint := left(answer, visible) || repeat('•', length(answer) - visible);
  end if;
  return tebak_kado_private.game_view(game, gift) || jsonb_build_object('bonusHint', hint);
end;
$$;

revoke execute on function public.tebak_kado_turn(uuid, text, boolean, integer) from public, anon, authenticated;
notify pgrst, 'reload schema';
commit;

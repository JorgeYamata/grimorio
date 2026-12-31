-- Grimorio · Pulido del combate 2: salvaciones automáticas de las criaturas del DM.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido tiradas.sql, iniciativa-3.sql, estados-y-xp.sql y danio-enemigos.sql.
-- Se puede correr más de una vez sin problema.
--
-- Cuando un jugador usa algo que pide salvación a una criatura (Golpe aturdidor, Abjurar enemigos,
-- un conjuro como Bola de fuego…), el servidor tira la salvación de cada criatura, la deja en las tiradas
-- de la mesa para que todos la vean, le baja el daño (completo, la mitad o nada) y, si falla, le pone el
-- estado (aturdido, asustado…). El bonificador de salvación sale del bestiario de la app.

create or replace function public.player_enemy_saves(
  p_targets jsonb,        -- [{ "entry_id": "…", "bonus": 4 }]
  p_ability text,         -- str, dex, con, int, wis, cha
  p_dc integer,
  p_label text,           -- "Golpe aturdidor", "Bola de fuego"
  p_conditions text[],    -- estados si falla (puede ir vacío)
  p_amount integer,       -- daño (null = sin daño)
  p_half_on_save boolean,
  p_attacker text
)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_target jsonb;
  v_entry table_initiative;
  v_table uuid := null;
  v_bonus integer;
  v_roll integer;
  v_total integer;
  v_passed boolean;
  v_damage integer;
  v_before integer;
  v_after integer;
  v_name text;
  v_ability_label text;
  v_condition text;
  v_results jsonb := '[]'::jsonb;
  v_count integer := 0;
begin
  if auth.uid() is null then raise exception 'Inicia sesión para jugar en la mesa.'; end if;
  if p_ability not in ('str', 'dex', 'con', 'int', 'wis', 'cha') then raise exception 'Salvación no válida.'; end if;
  if p_dc is null or p_dc < 1 or p_dc > 40 then raise exception 'La CD debe estar entre 1 y 40.'; end if;
  if jsonb_typeof(p_targets) <> 'array' or jsonb_array_length(p_targets) not between 1 and 20 then
    raise exception 'Elige entre 1 y 20 criaturas.';
  end if;
  if coalesce(array_length(p_conditions, 1), 0) > 3 then raise exception 'Máximo 3 estados.'; end if;
  foreach v_condition in array coalesce(p_conditions, '{}') loop
    if v_condition not in ('blinded', 'charmed', 'deafened', 'frightened', 'grappled', 'incapacitated',
      'invisible', 'paralyzed', 'petrified', 'poisoned', 'prone', 'restrained', 'stunned', 'unconscious') then
      raise exception 'Estado no válido: %', v_condition;
    end if;
  end loop;

  v_ability_label := case p_ability
    when 'str' then 'FUE' when 'dex' then 'DES' when 'con' then 'CON'
    when 'int' then 'INT' when 'wis' then 'SAB' else 'CAR' end;

  for v_target in select * from jsonb_array_elements(p_targets) loop
    v_count := v_count + 1;
    select * into v_entry from table_initiative where id = (v_target ->> 'entry_id')::uuid;
    if not found then continue; end if; -- la criatura ya salió del combate
    if v_entry.user_id is not null then raise exception 'Solo las criaturas del DM hacen estas salvaciones.'; end if;
    if v_table is null then
      v_table := v_entry.table_id;
      if not (public.is_table_member(v_table) or public.is_table_dm(v_table)) then
        raise exception 'No estás en esta mesa.';
      end if;
      v_name := left(trim(coalesce(nullif(trim(p_attacker), ''), (
        select display_name from table_members where table_id = v_table and user_id = auth.uid()
      ), 'Un jugador')), 60);
    elsif v_entry.table_id <> v_table then
      raise exception 'Todas las criaturas deben ser de la misma mesa.';
    end if;

    v_bonus := greatest(-10, least(30, coalesce((v_target ->> 'bonus')::int, 0)));
    v_roll := 1 + floor(random() * 20)::int;
    v_total := v_roll + v_bonus;
    v_passed := v_total >= p_dc;

    -- La tirada queda en la mesa: todos ven que la criatura se salvó o no.
    insert into table_rolls (table_id, user_id, roller_name, character_name, label, formula, mode, result, total, secret)
    values (
      v_table, auth.uid(), v_entry.name, v_entry.name,
      left(format('Salvación de %s CD %s contra %s: %s', v_ability_label, p_dc, coalesce(p_label, ''),
        case when v_passed then 'la supera' else 'falla' end), 80),
      case when v_bonus = 0 then '1d20' when v_bonus > 0 then '1d20+' || v_bonus else '1d20' || v_bonus end,
      'normal',
      jsonb_build_object(
        'terms', jsonb_build_array(jsonb_build_object('sides', 20, 'sign', 1, 'rolls', jsonb_build_array(v_roll), 'kept', jsonb_build_array(v_roll))),
        'modifier', v_bonus, 'total', v_total, 'natural', v_roll
      ),
      v_total, false
    );

    -- Daño: completo si falla; la mitad o nada si la supera.
    v_damage := null;
    if p_amount is not null and p_amount > 0 then
      v_damage := case
        when not v_passed then least(999, p_amount)
        when coalesce(p_half_on_save, false) then least(999, p_amount) / 2
        else 0 end;
      if v_damage > 0 then
        select hp_current into v_before from table_initiative_hp where entry_id = v_entry.id for update;
        v_after := null;
        if v_before is not null then
          v_after := greatest(0, v_before - v_damage);
          update table_initiative_hp set hp_current = v_after where entry_id = v_entry.id;
        end if;
        insert into table_enemy_hits (table_id, entry_id, entry_name, attacker_user, attacker_name, amount, label, hp_before, hp_after)
        values (v_table, v_entry.id, v_entry.name, auth.uid(), v_name, v_damage,
          left(coalesce(p_label, '') || case when v_passed then ' (superó la salvación)' else '' end, 80), v_before, v_after);
      end if;
    end if;

    -- Estados si falla.
    if not v_passed and coalesce(array_length(p_conditions, 1), 0) > 0 then
      update table_initiative
      set conditions = (select array_agg(distinct c) from unnest(conditions || p_conditions) as c)
      where id = v_entry.id;
    end if;

    -- Al jugador le vuelve quién se salvó y cuánto daño recibió (nunca los PG).
    v_results := v_results || jsonb_build_object(
      'entry_id', v_entry.id, 'name', v_entry.name, 'total', v_total, 'passed', v_passed, 'damage', v_damage
    );
  end loop;

  return v_results;
end;
$$;

revoke all on function public.player_enemy_saves(jsonb, text, integer, text, text[], integer, boolean, text) from public, anon;
grant execute on function public.player_enemy_saves(jsonb, text, integer, text, text[], integer, boolean, text) to authenticated;

-- Interruptor del DM: si los jugadores ven si sus ataques impactan (por defecto sí).
alter table public.game_tables add column if not exists show_hits boolean not null default true;
grant update (show_hits) on public.game_tables to authenticated;

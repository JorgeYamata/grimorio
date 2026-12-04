-- Grimorio · Etapa 11.4: tiradas públicas en la mesa.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido schema.sql, mesas.sql y recompensas.sql.

-- Cada fila es una tirada hecha en una mesa. Los dados los tira EL SERVIDOR (función roll_for_table),
-- así nadie puede inventar el resultado desde su teléfono.
create table if not exists public.table_rolls (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.game_tables (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  roller_name text not null,
  character_name text not null default '',
  label text not null default '' check (char_length(label) <= 80),
  formula text not null check (char_length(formula) between 1 and 80),
  mode text not null default 'normal' check (mode in ('normal', 'advantage', 'disadvantage')),
  result jsonb not null, -- {terms: [{sides, sign, rolls, kept}], modifier, total, natural}
  total integer not null,
  secret boolean not null default false, -- tirada oculta del DM: solo la ve él
  created_at timestamptz not null default now()
);

create index if not exists table_rolls_table on public.table_rolls (table_id, created_at desc);

alter table public.table_rolls enable row level security;

-- Las ven todos los de la mesa, menos las tiradas ocultas del DM.
create policy "Ven las tiradas los de la mesa" on public.table_rolls
  for select to authenticated
  using (
    (public.is_table_member(table_id) or public.is_table_dm(table_id))
    and (secret = false or user_id = auth.uid())
  );

-- El DM puede limpiar el historial de tiradas de su mesa.
create policy "El DM limpia el historial" on public.table_rolls
  for delete to authenticated using (public.is_table_dm(table_id));

-- Tirar dados en una mesa. p_terms: [{"count": 1, "sides": 20, "sign": 1}, ...]
create or replace function public.roll_for_table(
  p_table uuid,
  p_formula text,
  p_terms jsonb,
  p_modifier integer,
  p_mode text,
  p_label text,
  p_character_name text,
  p_secret boolean
) returns public.table_rolls
language plpgsql security definer set search_path = public as $$
declare
  v_is_dm boolean := public.is_table_dm(p_table);
  v_name text;
  v_term jsonb;
  v_count int;
  v_sides int;
  v_sign int;
  v_total_dice int := 0;
  v_rolls int[];
  v_kept int[];
  v_terms jsonb := '[]'::jsonb;
  v_total int := 0;
  v_natural int := null;
  v_mode text := coalesce(p_mode, 'normal');
  v_row table_rolls;
begin
  if auth.uid() is null then raise exception 'Inicia sesión para tirar en la mesa.'; end if;

  if v_is_dm then
    select dm_name into v_name from game_tables where id = p_table;
  else
    select display_name into v_name from table_members where table_id = p_table and user_id = auth.uid();
  end if;
  if v_name is null then raise exception 'No formas parte de esta mesa.'; end if;
  if p_secret and not v_is_dm then raise exception 'Solo el DM puede hacer tiradas ocultas.'; end if;

  if jsonb_typeof(p_terms) <> 'array' or jsonb_array_length(p_terms) between 1 and 10 is not true then
    raise exception 'La tirada debe tener entre 1 y 10 grupos de dados.';
  end if;
  if abs(coalesce(p_modifier, 0)) > 1000 then raise exception 'El modificador es demasiado grande.'; end if;

  -- Ventaja o desventaja: solo con un único d20.
  if v_mode <> 'normal' and not (
    jsonb_array_length(p_terms) = 1
    and (p_terms -> 0 ->> 'count')::int = 1
    and (p_terms -> 0 ->> 'sides')::int = 20
  ) then
    v_mode := 'normal';
  end if;

  for v_term in select * from jsonb_array_elements(p_terms) loop
    v_count := (v_term ->> 'count')::int;
    v_sides := (v_term ->> 'sides')::int;
    v_sign := case when (v_term ->> 'sign')::int < 0 then -1 else 1 end;
    if v_count is null or v_count < 1 or v_sides is null or v_sides < 2 or v_sides > 1000 then
      raise exception 'Dados no válidos.';
    end if;
    if v_mode <> 'normal' then v_count := 2; end if;
    v_total_dice := v_total_dice + v_count;
    if v_total_dice > 100 then raise exception 'Máximo 100 dados por tirada.'; end if;

    select array_agg(1 + floor(random() * v_sides)::int) into v_rolls from generate_series(1, v_count);
    if v_mode = 'advantage' then
      v_kept := array[greatest(v_rolls[1], v_rolls[2])];
    elsif v_mode = 'disadvantage' then
      v_kept := array[least(v_rolls[1], v_rolls[2])];
    else
      v_kept := v_rolls;
    end if;

    v_total := v_total + v_sign * (select sum(x) from unnest(v_kept) as x);
    v_terms := v_terms || jsonb_build_object('sides', v_sides, 'sign', v_sign, 'rolls', to_jsonb(v_rolls), 'kept', to_jsonb(v_kept));
  end loop;

  v_total := v_total + coalesce(p_modifier, 0);
  if jsonb_array_length(v_terms) = 1 and v_sides = 20 and array_length(v_kept, 1) = 1 then
    v_natural := v_kept[1];
  end if;

  insert into table_rolls (table_id, user_id, roller_name, character_name, label, formula, mode, result, total, secret)
  values (
    p_table, auth.uid(), v_name, left(coalesce(p_character_name, ''), 80), left(coalesce(p_label, ''), 80),
    left(p_formula, 80), v_mode,
    jsonb_build_object('terms', v_terms, 'modifier', coalesce(p_modifier, 0), 'total', v_total, 'natural', v_natural),
    v_total, coalesce(p_secret, false)
  )
  returning * into v_row;
  return v_row;
end;
$$;

grant select, delete on public.table_rolls to authenticated;
revoke all on function public.roll_for_table(uuid, text, jsonb, integer, text, text, text, boolean) from public, anon;
grant execute on function public.roll_for_table(uuid, text, jsonb, integer, text, text, text, boolean) to authenticated;

-- Tiempo real: avisa al instante a todos los de la mesa cuando alguien tira.
alter publication supabase_realtime add table public.table_rolls;

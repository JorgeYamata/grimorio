-- Grimorio · Etapa 11.2: mesas (un DM y sus jugadores).
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido schema.sql (Etapa 11.1).

-- ---------- Tablas ----------

-- Una mesa: la crea el DM y tiene un código para invitar jugadores.
create table if not exists public.game_tables (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  -- Reglas de la mesa: '2014', '2024' o 'mixed' (se aceptan personajes de las dos).
  edition text not null default 'mixed' check (edition in ('2014', '2024', 'mixed')),
  dm uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dm_name text not null check (char_length(dm_name) between 1 and 40),
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

-- Jugadores de cada mesa, y el personaje con el que juega cada uno.
create table if not exists public.table_members (
  table_id uuid not null references public.game_tables (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  character_id text,
  joined_at timestamptz not null default now(),
  primary key (table_id, user_id)
);

alter table public.game_tables enable row level security;
alter table public.table_members enable row level security;

-- ---------- Funciones de apoyo para las reglas ----------
-- "security definer" = se ejecutan con permisos del dueño, para que las reglas no se llamen a sí mismas en bucle.

create or replace function public.is_table_dm(p_table uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from game_tables where id = p_table and dm = auth.uid());
$$;

create or replace function public.is_table_member(p_table uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from table_members where table_id = p_table and user_id = auth.uid());
$$;

-- ---------- Reglas (RLS) ----------

-- Mesas: las ven su DM y sus jugadores; solo el DM puede renombrarlas o borrarlas.
create policy "Ven la mesa su DM y sus jugadores" on public.game_tables
  for select to authenticated using (dm = auth.uid() or public.is_table_member(id));
create policy "Solo el DM edita su mesa" on public.game_tables
  for update to authenticated using (dm = auth.uid()) with check (dm = auth.uid());
create policy "Solo el DM borra su mesa" on public.game_tables
  for delete to authenticated using (dm = auth.uid());

-- Jugadores: se ven entre los de la misma mesa; cada quien edita su propia fila;
-- uno puede salirse y el DM puede sacar a alguien.
create policy "Se ven los de la misma mesa" on public.table_members
  for select to authenticated
  using (user_id = auth.uid() or public.is_table_member(table_id) or public.is_table_dm(table_id));
create policy "Cada jugador edita su fila" on public.table_members
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Salirse o que el DM te saque" on public.table_members
  for delete to authenticated using (user_id = auth.uid() or public.is_table_dm(table_id));

-- El DM puede VER (no cambiar) el personaje que cada jugador enlazó a su mesa.
create policy "El DM ve los personajes de su mesa" on public.characters
  for select to authenticated
  using (exists (
    select 1 from public.table_members m
    join public.game_tables t on t.id = m.table_id
    where t.dm = auth.uid() and m.user_id = characters.owner and m.character_id = characters.id
  ));

-- ---------- Acciones (se llaman desde la app) ----------

-- Crear una mesa con un código único de 6 letras/números (sin 0, O, 1, I ni L para no confundirse).
create or replace function public.create_game_table(p_name text, p_edition text, p_dm_name text)
returns public.game_tables
language plpgsql security definer set search_path = public as $$
declare
  v_code text;
  v_row game_tables;
begin
  if auth.uid() is null then raise exception 'Inicia sesión para crear una mesa.'; end if;
  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1);
    end loop;
    exit when not exists (select 1 from game_tables where invite_code = v_code);
  end loop;
  insert into game_tables (name, edition, dm, dm_name, invite_code)
  values (trim(p_name), p_edition, auth.uid(), trim(p_dm_name), v_code)
  returning * into v_row;
  return v_row;
end;
$$;

-- Unirse a una mesa con su código.
create or replace function public.join_game_table(p_code text, p_display_name text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_table game_tables;
begin
  if auth.uid() is null then raise exception 'Inicia sesión para unirte a una mesa.'; end if;
  select * into v_table from game_tables where invite_code = upper(trim(p_code));
  if v_table.id is null then raise exception 'No existe una mesa con ese código.'; end if;
  if v_table.dm = auth.uid() then raise exception 'Eres el DM de esta mesa.'; end if;
  insert into table_members (table_id, user_id, display_name)
  values (v_table.id, auth.uid(), trim(p_display_name))
  on conflict (table_id, user_id) do update set display_name = excluded.display_name;
  return v_table.id;
end;
$$;

-- Cambiar el código (por si se compartió con quien no debía). Solo el DM.
create or replace function public.regenerate_invite_code(p_table uuid)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_code text;
begin
  if not public.is_table_dm(p_table) then raise exception 'Solo el DM puede cambiar el código.'; end if;
  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1);
    end loop;
    exit when not exists (select 1 from game_tables where invite_code = v_code);
  end loop;
  update game_tables set invite_code = v_code where id = p_table;
  return v_code;
end;
$$;

-- ---------- Permisos ----------

grant select, delete on public.game_tables to authenticated;
grant update (name) on public.game_tables to authenticated;
grant select, delete on public.table_members to authenticated;
grant update (display_name, character_id) on public.table_members to authenticated;

revoke all on function public.is_table_dm(uuid) from public, anon;
revoke all on function public.is_table_member(uuid) from public, anon;
revoke all on function public.create_game_table(text, text, text) from public, anon;
revoke all on function public.join_game_table(text, text) from public, anon;
revoke all on function public.regenerate_invite_code(uuid) from public, anon;
grant execute on function public.is_table_dm(uuid) to authenticated;
grant execute on function public.is_table_member(uuid) to authenticated;
grant execute on function public.create_game_table(text, text, text) to authenticated;
grant execute on function public.join_game_table(text, text) to authenticated;
grant execute on function public.regenerate_invite_code(uuid) to authenticated;

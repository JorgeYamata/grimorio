-- Grimorio · Mapas de batalla (fase 5, paso 5a).
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido mesas.sql. Se puede correr más de una vez sin problema.
--
-- Qué crea:
--   · table_maps: los mapas de cada mesa (la imagen vive en el almacenamiento "mapas").
--   · map_tokens: las fichas sobre cada mapa. Las posiciones se guardan aquí, así que una
--     batalla que queda a medias sigue igual en la siguiente sesión.
--   · game_tables.active_map: el mapa que el DM les muestra a sus jugadores.
--   · El almacenamiento privado "mapas" (solo los de la mesa pueden ver sus imágenes).

-- ---------- Mapas ----------

create table if not exists public.table_maps (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.game_tables (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  image_path text not null check (char_length(image_path) between 1 and 200), -- <table_id>/<archivo>.webp
  width integer not null check (width between 16 and 8192),   -- tamaño de la imagen en píxeles
  height integer not null check (height between 16 and 8192),
  grid_size real not null default 70 check (grid_size between 8 and 600), -- píxeles de la imagen por cuadro
  grid_offset_x real not null default 0 check (grid_offset_x between -600 and 600),
  grid_offset_y real not null default 0 check (grid_offset_y between -600 and 600),
  show_grid boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists table_maps_table on public.table_maps (table_id);

-- Tope de seguridad por mesa (la app aplica el límite del plan gratis/Pro antes de llegar aquí).
create or replace function public.table_maps_limit() returns trigger
language plpgsql set search_path = public as $$
begin
  if (select count(*) from table_maps where table_id = new.table_id) >= 50 then
    raise exception 'Esta mesa ya tiene 50 mapas. Borra alguno para subir otro.';
  end if;
  return new;
end;
$$;

drop trigger if exists table_maps_limit on public.table_maps;
create trigger table_maps_limit before insert on public.table_maps
  for each row execute function public.table_maps_limit();

-- El mapa que ven los jugadores (vacío = ninguno).
alter table public.game_tables
  add column if not exists active_map uuid references public.table_maps (id) on delete set null;
grant update (active_map) on public.game_tables to authenticated;

alter table public.table_maps enable row level security;

drop policy if exists "Ven los mapas los de la mesa" on public.table_maps;
create policy "Ven los mapas los de la mesa" on public.table_maps
  for select to authenticated
  using (public.is_table_member(table_id) or public.is_table_dm(table_id));

drop policy if exists "El DM sube mapas" on public.table_maps;
create policy "El DM sube mapas" on public.table_maps
  for insert to authenticated with check (public.is_table_dm(table_id));

drop policy if exists "El DM ajusta sus mapas" on public.table_maps;
create policy "El DM ajusta sus mapas" on public.table_maps
  for update to authenticated
  using (public.is_table_dm(table_id)) with check (public.is_table_dm(table_id));

drop policy if exists "El DM borra sus mapas" on public.table_maps;
create policy "El DM borra sus mapas" on public.table_maps
  for delete to authenticated using (public.is_table_dm(table_id));

grant select, insert, delete on public.table_maps to authenticated;
grant update (name, grid_size, grid_offset_x, grid_offset_y, show_grid) on public.table_maps to authenticated;

-- ---------- Fichas ----------

create table if not exists public.map_tokens (
  id uuid primary key default gen_random_uuid(),
  map_id uuid not null references public.table_maps (id) on delete cascade,
  table_id uuid not null references public.game_tables (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade, -- la ficha de un jugador; vacío = ficha del DM
  kind text not null default 'enemy' check (kind in ('player', 'enemy', 'npc')),
  label text not null check (char_length(label) between 1 and 40),
  color text not null default '#e8695a' check (color ~ '^#[0-9a-fA-F]{6}$'),
  x real not null check (x between -50 and 1000), -- columna de la cuadrícula (esquina de la ficha)
  y real not null check (y between -50 and 1000), -- fila de la cuadrícula
  size real not null default 1 check (size between 0.5 and 6), -- en cuadros (Mediano = 1, Grande = 2…)
  hidden boolean not null default false, -- escondida: solo la ve el DM
  updated_at timestamptz not null default now()
);

create index if not exists map_tokens_map on public.map_tokens (map_id);
create index if not exists map_tokens_table on public.map_tokens (table_id);

-- Cada jugador tiene una sola ficha por mapa.
create unique index if not exists map_tokens_one_per_player
  on public.map_tokens (map_id, user_id) where user_id is not null;

alter table public.map_tokens enable row level security;

-- Los jugadores no ven las fichas escondidas; el DM ve todas.
drop policy if exists "Ven las fichas los de la mesa" on public.map_tokens;
create policy "Ven las fichas los de la mesa" on public.map_tokens
  for select to authenticated
  using (public.is_table_dm(table_id) or (public.is_table_member(table_id) and not hidden));

-- El DM pone cualquier ficha; un jugador pone solo la suya, visible y en un mapa de su mesa.
drop policy if exists "Poner fichas" on public.map_tokens;
create policy "Poner fichas" on public.map_tokens
  for insert to authenticated
  with check (
    exists (select 1 from public.table_maps m where m.id = map_id and m.table_id = map_tokens.table_id)
    and (
      public.is_table_dm(table_id)
      or (
        public.is_table_member(table_id)
        and user_id = auth.uid()
        and kind = 'player'
        and hidden = false
        and size between 0.5 and 2
      )
    )
  );

-- Cambiar nombre, color, tamaño o esconder: solo el DM. (Los jugadores mueven su ficha con move_map_token.)
drop policy if exists "El DM edita las fichas" on public.map_tokens;
create policy "El DM edita las fichas" on public.map_tokens
  for update to authenticated
  using (public.is_table_dm(table_id)) with check (public.is_table_dm(table_id));

drop policy if exists "Quitar fichas" on public.map_tokens;
create policy "Quitar fichas" on public.map_tokens
  for delete to authenticated
  using (public.is_table_dm(table_id) or user_id = auth.uid());

grant select, insert, delete on public.map_tokens to authenticated;
grant update (label, color, x, y, size, hidden, updated_at) on public.map_tokens to authenticated;

-- Mover una ficha: el DM mueve cualquiera; un jugador, solo la suya.
create or replace function public.move_map_token(p_token uuid, p_x real, p_y real)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_token map_tokens;
begin
  select * into v_token from map_tokens where id = p_token;
  if not found then raise exception 'Esa ficha ya no está en el mapa.'; end if;
  if not (public.is_table_dm(v_token.table_id) or v_token.user_id = auth.uid()) then
    raise exception 'Solo puedes mover tu propia ficha.';
  end if;
  update map_tokens
    set x = greatest(-50, least(1000, p_x)), y = greatest(-50, least(1000, p_y)), updated_at = now()
    where id = p_token;
end;
$$;

grant execute on function public.move_map_token(uuid, real, real) to authenticated;

-- ---------- Imágenes (almacenamiento privado "mapas") ----------
-- Cada imagen se guarda como <id de la mesa>/<archivo>. Las ven los de la mesa; las sube y borra el DM.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mapas', 'mapas', false, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png'];

-- La mesa a la que pertenece un archivo (vacío si el nombre no empieza con un id válido).
create or replace function public.map_file_table(p_name text) returns uuid
language sql immutable as $$
  select case
    when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then split_part(p_name, '/', 1)::uuid
    else null
  end;
$$;

drop policy if exists "Mapas: ven los de la mesa" on storage.objects;
create policy "Mapas: ven los de la mesa" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'mapas'
    and (public.is_table_member(public.map_file_table(name)) or public.is_table_dm(public.map_file_table(name)))
  );

drop policy if exists "Mapas: sube el DM" on storage.objects;
create policy "Mapas: sube el DM" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'mapas' and public.is_table_dm(public.map_file_table(name)));

drop policy if exists "Mapas: borra el DM" on storage.objects;
create policy "Mapas: borra el DM" on storage.objects
  for delete to authenticated
  using (bucket_id = 'mapas' and public.is_table_dm(public.map_file_table(name)));

-- ---------- Tiempo real ----------
-- Que los cambios de mapas y fichas lleguen al instante a todos los de la mesa.
do $$
declare
  v_table text;
begin
  foreach v_table in array array['table_maps', 'map_tokens'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end;
$$;

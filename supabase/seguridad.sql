-- Grimorio · Seguridad de las cuentas y de las mesas (revisión del 1 ene 2027).
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Córrelo DESPUÉS de todos los demás archivos (el último es mapas-3.sql). Se puede correr más de una vez sin problema.
-- (Supabase avisa de "destructive operations" por los "drop policy" y "revoke": solo cambia reglas, no borra datos.)
--
-- Si más adelante se vuelve a correr mapas.sql, hay que volver a correr este archivo al final:
-- mapas.sql trae la versión anterior de algunas reglas.

-- ---------- 1) Mover fichas: solo el DM o el dueño de la ficha ----------
-- Antes, con una ficha del DM (sin dueño) la comparación daba "nulo" y la función dejaba pasar a cualquiera.
create or replace function public.move_map_token(p_token uuid, p_x real, p_y real)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_token map_tokens;
begin
  if auth.uid() is null then raise exception 'Inicia sesión para mover fichas.'; end if;
  select * into v_token from map_tokens where id = p_token;
  if not found then raise exception 'Esa ficha ya no está en el mapa.'; end if;
  if not (
    public.is_table_dm(v_token.table_id)
    or (coalesce(v_token.user_id = auth.uid(), false) and public.is_table_member(v_token.table_id))
  ) then
    raise exception 'Solo puedes mover tu propia ficha.';
  end if;
  update map_tokens
    set x = greatest(-50, least(1000, p_x)), y = greatest(-50, least(1000, p_y)), updated_at = now()
    where id = p_token;
end;
$$;

-- ---------- 2) Los jugadores solo ven el mapa que el DM está mostrando ----------
-- Antes, la app no los enseñaba, pero el servidor sí se los mandaba (y con ellos, las fichas y la imagen).
create or replace function public.is_shown_map(p_map uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from game_tables t
    join table_members m on m.table_id = t.id
    where t.active_map = p_map and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_shown_map_file(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from table_maps f
    join game_tables t on t.active_map = f.id
    join table_members m on m.table_id = t.id
    where f.image_path = p_name and m.user_id = auth.uid()
  );
$$;

drop policy if exists "Ven los mapas los de la mesa" on public.table_maps;
create policy "Ven los mapas los de la mesa" on public.table_maps
  for select to authenticated
  using (public.is_table_dm(table_id) or public.is_shown_map(id));

drop policy if exists "Ven las fichas los de la mesa" on public.map_tokens;
create policy "Ven las fichas los de la mesa" on public.map_tokens
  for select to authenticated
  using (public.is_table_dm(table_id) or (not hidden and public.is_shown_map(map_id)));

drop policy if exists "Mapas: ven los de la mesa" on storage.objects;
create policy "Mapas: ven los de la mesa" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'mapas'
    and (public.is_table_dm(public.map_file_table(name)) or public.is_shown_map_file(name))
  );

-- ---------- 3) Permisos exactos en cada tabla ----------
-- Algunos proyectos de Supabase dan por defecto TODOS los permisos a cada tabla nueva. Así, permisos como
-- "el jugador solo cambia su nombre y su personaje" no limitaban nada. Se quitan todos y se dan solo los que usa la app.
revoke all on all tables in schema public from anon, authenticated;

grant select, insert, update, delete on
  public.characters, public.custom_spells, public.custom_subclasses, public.custom_feats, public.custom_items,
  public.table_packs, public.table_encounters, public.table_initiative_hp
  to authenticated;

grant select, delete on public.game_tables to authenticated;
grant update (name, level_mode, call_link, initiative_turn, initiative_round, active_map, show_hits)
  on public.game_tables to authenticated;

grant select, delete on public.table_members to authenticated;
grant update (display_name, character_id) on public.table_members to authenticated;

grant select, insert, delete on public.table_awards to authenticated;
grant select, delete on public.table_rolls to authenticated; -- las tiradas las escribe solo el servidor

grant select, insert, delete on public.table_initiative to authenticated;
grant update (name, initiative, bonus, conditions, condition_ends) on public.table_initiative to authenticated;

grant select, insert on public.table_damage to authenticated;
grant update (applied_at) on public.table_damage to authenticated;

grant select, delete on public.table_enemy_hits to authenticated;

grant select, insert on public.table_save_requests to authenticated;
grant update (status, results, resolved_at) on public.table_save_requests to authenticated;

grant select, insert, delete on public.table_player_saves to authenticated;
grant update (status, total, passed, damage_taken, rolled_at) on public.table_player_saves to authenticated;

grant select, insert, delete on public.table_maps to authenticated;
grant update (name, grid_size, grid_offset_x, grid_offset_y, show_grid, fog_enabled, fog_revealed, difficult, drawings, walls)
  on public.table_maps to authenticated;

grant select, insert, delete on public.map_tokens to authenticated;
grant update (label, color, x, y, size, hidden, entry_id, updated_at) on public.map_tokens to authenticated;

-- Las tablas que se creen después empiezan sin permisos: cada archivo SQL da los suyos.
alter default privileges in schema public revoke all on tables from anon, authenticated;

-- ---------- 4) Borrar mi cuenta y mis datos ----------
-- Al borrar la cuenta se borra en cadena todo lo suyo: personajes, contenido propio, lugares en mesas, fichas,
-- tiradas y las mesas donde es DM (con sus mapas). Las imágenes de los mapas las borra antes la app.
-- Pide haber entrado hace menos de 15 minutos: si alguien toma un teléfono con la sesión abierta, no basta.
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_last timestamptz;
begin
  if auth.uid() is null then raise exception 'Inicia sesión para borrar tu cuenta.'; end if;
  select last_sign_in_at into v_last from auth.users where id = auth.uid();
  if v_last is null or v_last < now() - interval '15 minutes' then
    raise exception 'Por seguridad, vuelve a iniciar sesión y borra la cuenta en los siguientes 15 minutos.';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

-- ---------- 5) Funciones: nada abierto a quien no tiene sesión ----------
revoke all on all functions in schema public from public, anon;
grant execute on function
  public.move_map_token(uuid, real, real),
  public.is_shown_map(uuid),
  public.is_shown_map_file(text),
  public.map_file_table(text),
  public.delete_my_account()
  to authenticated;

-- Grimorio · Mapas 5b, parte 2: dibujos y paredes del DM.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido mapas.sql y mapas-2.sql. Se puede correr más de una vez sin problema.
--
-- Dibujos: trazos a mano alzada que ven todos. Paredes: segmentos que los jugadores no pueden atravesar
-- (solo el DM las ve; en la imagen del mapa ya están dibujadas). Se guardan en cuadros, así siguen a la cuadrícula.
alter table public.table_maps add column if not exists drawings jsonb not null default '[]'::jsonb;
alter table public.table_maps add column if not exists walls jsonb not null default '[]'::jsonb;

alter table public.table_maps drop constraint if exists table_maps_drawings_check;
alter table public.table_maps add constraint table_maps_drawings_check
  check (jsonb_typeof(drawings) = 'array' and jsonb_array_length(drawings) <= 500);
alter table public.table_maps drop constraint if exists table_maps_walls_check;
alter table public.table_maps add constraint table_maps_walls_check
  check (jsonb_typeof(walls) = 'array' and jsonb_array_length(walls) <= 3000);

-- Solo el DM los cambia (la regla "El DM ajusta sus mapas" ya lo limita al DM).
grant update (drawings, walls) on public.table_maps to authenticated;

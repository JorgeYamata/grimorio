-- Grimorio · Mapas 5b: niebla de guerra, terreno difícil y fichas ligadas a la iniciativa.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido mapas.sql. Se puede correr más de una vez sin problema.

-- Niebla de guerra: los cuadros que el DM ya reveló ("x,y"). Con la niebla apagada se ve todo el mapa.
-- Terreno difícil: los cuadros que cuestan el doble de movimiento ("x,y").
alter table public.table_maps add column if not exists fog_enabled boolean not null default false;
alter table public.table_maps add column if not exists fog_revealed jsonb not null default '[]'::jsonb;
alter table public.table_maps add column if not exists difficult jsonb not null default '[]'::jsonb;

alter table public.table_maps drop constraint if exists table_maps_fog_revealed_check;
alter table public.table_maps add constraint table_maps_fog_revealed_check
  check (jsonb_typeof(fog_revealed) = 'array' and jsonb_array_length(fog_revealed) <= 40000);
alter table public.table_maps drop constraint if exists table_maps_difficult_check;
alter table public.table_maps add constraint table_maps_difficult_check
  check (jsonb_typeof(difficult) = 'array' and jsonb_array_length(difficult) <= 40000);

-- Solo el DM los cambia (la regla "El DM ajusta sus mapas" ya lo limita al DM).
grant update (fog_enabled, fog_revealed, difficult) on public.table_maps to authenticated;

-- Ficha ligada a su lugar en la iniciativa: se resalta en su turno y el DM ve sus PG y estados.
-- Si la criatura sale del combate, la ficha se queda en el mapa sin liga.
alter table public.map_tokens add column if not exists entry_id uuid
  references public.table_initiative(id) on delete set null;
grant update (entry_id) on public.map_tokens to authenticated;

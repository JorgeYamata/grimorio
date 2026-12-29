-- Grimorio · Objetos de los paquetes de contenido (armas, armaduras, objetos mágicos y pociones).
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Igual que las dotes: cada cuenta solo ve y cambia los suyos. Además agrega los objetos a los
-- paquetes compartidos en la mesa (antes debes haber corrido paquetes-mesa.sql).
-- Se puede correr más de una vez sin problema.

create table if not exists public.custom_items (
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null,
  primary key (owner, id)
);

grant select, insert, update, delete on public.custom_items to authenticated;
alter table public.custom_items enable row level security;

drop policy if exists "Cada cuenta lee sus objetos" on public.custom_items;
drop policy if exists "Cada cuenta crea sus objetos" on public.custom_items;
drop policy if exists "Cada cuenta edita sus objetos" on public.custom_items;
drop policy if exists "Cada cuenta borra sus objetos" on public.custom_items;

create policy "Cada cuenta lee sus objetos" on public.custom_items
  for select to authenticated using (owner = auth.uid());
create policy "Cada cuenta crea sus objetos" on public.custom_items
  for insert to authenticated with check (owner = auth.uid());
create policy "Cada cuenta edita sus objetos" on public.custom_items
  for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "Cada cuenta borra sus objetos" on public.custom_items
  for delete to authenticated using (owner = auth.uid());

-- Objetos en los paquetes de la mesa.
alter table public.table_packs
  add column if not exists items jsonb not null default '[]'::jsonb;

alter table public.table_packs drop constraint if exists table_packs_items_array;
alter table public.table_packs
  add constraint table_packs_items_array check (jsonb_typeof(items) = 'array' and octet_length(items::text) < 3000000);

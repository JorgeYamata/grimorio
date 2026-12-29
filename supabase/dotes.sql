-- Grimorio · Dotes de los paquetes de contenido (catálogo de dotes con sus efectos).
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Igual que las subclases: cada cuenta solo ve y cambia las suyas. Además agrega las dotes a los
-- paquetes compartidos en la mesa (antes debes haber corrido paquetes-mesa.sql).
-- Se puede correr más de una vez sin problema.

create table if not exists public.custom_feats (
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null,
  primary key (owner, id)
);

grant select, insert, update, delete on public.custom_feats to authenticated;
alter table public.custom_feats enable row level security;

drop policy if exists "Cada cuenta lee sus dotes" on public.custom_feats;
drop policy if exists "Cada cuenta crea sus dotes" on public.custom_feats;
drop policy if exists "Cada cuenta edita sus dotes" on public.custom_feats;
drop policy if exists "Cada cuenta borra sus dotes" on public.custom_feats;

create policy "Cada cuenta lee sus dotes" on public.custom_feats
  for select to authenticated using (owner = auth.uid());
create policy "Cada cuenta crea sus dotes" on public.custom_feats
  for insert to authenticated with check (owner = auth.uid());
create policy "Cada cuenta edita sus dotes" on public.custom_feats
  for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "Cada cuenta borra sus dotes" on public.custom_feats
  for delete to authenticated using (owner = auth.uid());

-- Dotes en los paquetes de la mesa.
alter table public.table_packs
  add column if not exists feats jsonb not null default '[]'::jsonb;

alter table public.table_packs drop constraint if exists table_packs_feats_array;
alter table public.table_packs
  add constraint table_packs_feats_array check (jsonb_typeof(feats) = 'array' and octet_length(feats::text) < 2000000);

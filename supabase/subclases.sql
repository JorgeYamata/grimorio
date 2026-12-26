-- Grimorio · Subclases de los paquetes de contenido (menú de subclases).
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Igual que los hechizos personalizados: cada cuenta solo ve y cambia las suyas.

create table if not exists public.custom_subclasses (
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null,
  primary key (owner, id)
);

grant select, insert, update, delete on public.custom_subclasses to authenticated;
alter table public.custom_subclasses enable row level security;

drop policy if exists "Cada cuenta lee sus subclases" on public.custom_subclasses;
drop policy if exists "Cada cuenta crea sus subclases" on public.custom_subclasses;
drop policy if exists "Cada cuenta edita sus subclases" on public.custom_subclasses;
drop policy if exists "Cada cuenta borra sus subclases" on public.custom_subclasses;

create policy "Cada cuenta lee sus subclases" on public.custom_subclasses
  for select to authenticated using (owner = auth.uid());
create policy "Cada cuenta crea sus subclases" on public.custom_subclasses
  for insert to authenticated with check (owner = auth.uid());
create policy "Cada cuenta edita sus subclases" on public.custom_subclasses
  for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "Cada cuenta borra sus subclases" on public.custom_subclasses
  for delete to authenticated using (owner = auth.uid());
-- Run this in your Supabase SQL Editor (https://supabase.com/dashboard)
create table if not exists public.citizens (
  handle text primary key,
  taluka text not null,
  created_at timestamptz not null default now()
);

-- Allow anyone to view and add their house on the 3D map
grant usage on schema public to anon, authenticated;
grant select, insert, update on table public.citizens to anon, authenticated;

alter table public.citizens enable row level security;

create policy "Public read citizens"
  on public.citizens for select
  using (true);

create policy "Public insert citizens"
  on public.citizens for insert
  with check (char_length(handle) between 2 and 40);

create policy "Public update citizens"
  on public.citizens for update
  using (true)
  with check (char_length(handle) between 2 and 40);

-- Enable real-time live updates for all visitors
alter publication supabase_realtime add table public.citizens;

-- Seed creator house
insert into public.citizens (handle, taluka)
values ('@avinash_bhaliya', 'taluka-talaja')
on conflict (handle) do nothing;

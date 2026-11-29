-- Shared pronunciation text. Only explicitly registered administrators may write.
create table public.kokoro_reading_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.kokoro_reading_admins enable row level security;
revoke all on public.kokoro_reading_admins from anon, authenticated;
grant select on public.kokoro_reading_admins to authenticated;
create policy "Administrators see their own grant" on public.kokoro_reading_admins
  for select to authenticated using (user_id = (select auth.uid()));

create table public.kokoro_readings (
  card_index integer primary key check (card_index between 0 and 388),
  reading text not null check (length(btrim(reading)) between 1 and 10000),
  updated_at timestamptz not null default now()
);
alter table public.kokoro_readings enable row level security;
revoke all on public.kokoro_readings from anon, authenticated;
grant select on public.kokoro_readings to anon, authenticated;
grant insert, update on public.kokoro_readings to authenticated;
create policy "Everyone can read published pronunciations" on public.kokoro_readings
  for select to anon, authenticated using (true);
create policy "Only administrators can publish pronunciations" on public.kokoro_readings
  for insert to authenticated with check (
    (select auth.uid()) in (select user_id from public.kokoro_reading_admins)
  );
create policy "Only administrators can edit pronunciations" on public.kokoro_readings
  for update to authenticated using (
    (select auth.uid()) in (select user_id from public.kokoro_reading_admins)
  ) with check (
    (select auth.uid()) in (select user_id from public.kokoro_reading_admins)
  );

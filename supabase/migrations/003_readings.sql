-- Phase 2: readings. Every save is one timestamped row; there is no limit per day.
-- Temperature is stored in Celsius; the app converts for people who prefer Fahrenheit.

alter table public.accounts
  add column temperature_unit text not null default 'C' check (temperature_unit in ('C', 'F'));

create table public.readings (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.health_profiles (id) on delete cascade,
  recorded_at timestamptz not null default now(),
  systolic smallint check (systolic between 40 and 300),
  diastolic smallint check (diastolic between 20 and 200),
  sugar_mg_dl numeric(5, 1) check (sugar_mg_dl between 10 and 1500),
  sugar_context text check (sugar_context in ('Fasting', 'Before meal', 'After meal', 'Random')),
  spo2 numeric(4, 1) check (spo2 between 50 and 100),
  pulse smallint check (pulse between 20 and 300),
  temperature_c numeric(4, 1) check (temperature_c between 30 and 45),
  weight_kg numeric(5, 1) check (weight_kg between 1 and 700),
  note text check (char_length(note) <= 500),
  created_by uuid default auth.uid() references public.accounts (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint readings_bp_pair check ((systolic is null) = (diastolic is null)),
  constraint readings_context_needs_sugar check (sugar_context is null or sugar_mg_dl is not null),
  constraint readings_has_value check (num_nonnulls(systolic, sugar_mg_dl, spo2, pulse, temperature_c, weight_kg) > 0)
);
create index readings_profile_time_idx on public.readings (profile_id, recorded_at desc);

alter table public.readings enable row level security;

create policy readings_select on public.readings for select to authenticated
  using (public.profile_role(profile_id) is not null);
create policy readings_insert on public.readings for insert to authenticated
  with check (public.profile_role(profile_id) in ('owner', 'editor'));
create policy readings_update on public.readings for update to authenticated
  using (public.profile_role(profile_id) in ('owner', 'editor'))
  with check (public.profile_role(profile_id) in ('owner', 'editor'));
create policy readings_delete on public.readings for delete to authenticated
  using (public.profile_role(profile_id) in ('owner', 'editor'));

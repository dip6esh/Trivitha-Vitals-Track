-- Phase 1: accounts, health profiles and the access model that sharing (Phase 6) will use.

create table public.accounts (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  full_name text,
  created_at timestamptz not null default now(),
  constraint accounts_username_format check (username ~ '^[a-z0-9_]{3,24}$')
);
create unique index accounts_username_key on public.accounts (lower(username));

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.accounts (id, username, full_name)
  values (new.id, lower(new.raw_user_meta_data ->> 'username'), nullif(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.health_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.accounts (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 80),
  date_of_birth date not null check (date_of_birth <= current_date),
  gender text not null check (gender in ('Male', 'Female', 'Other')),
  relationship text not null check (relationship in ('Self', 'Mother', 'Father', 'Spouse', 'Child', 'Other')),
  height_cm numeric(4, 1) check (height_cm > 0 and height_cm < 300),
  photo_path text,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
create index health_profiles_owner_idx on public.health_profiles (owner_id);

-- Who else may open a profile. Managed by the profile owner; used from Phase 6.
create table public.profile_access (
  profile_id uuid not null references public.health_profiles (id) on delete cascade,
  user_id uuid not null references public.accounts (id) on delete cascade,
  role text not null check (role in ('editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (profile_id, user_id)
);
create index profile_access_user_idx on public.profile_access (user_id);

-- Security definer helpers avoid recursive row-level-security checks between the two tables.
create function public.is_profile_owner(pid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.health_profiles where id = pid and owner_id = (select auth.uid()))
$$;

create function public.profile_role(pid uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.health_profiles where id = pid and owner_id = (select auth.uid())) then 'owner'
    else (select role from public.profile_access where profile_id = pid and user_id = (select auth.uid()))
  end
$$;

alter table public.accounts enable row level security;
alter table public.health_profiles enable row level security;
alter table public.profile_access enable row level security;

create policy accounts_select_own on public.accounts for select to authenticated
  using (id = (select auth.uid()));
create policy accounts_update_own on public.accounts for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy profiles_select on public.health_profiles for select to authenticated
  using (owner_id = (select auth.uid()) or public.profile_role(id) is not null);
create policy profiles_insert on public.health_profiles for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy profiles_update on public.health_profiles for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy profiles_delete on public.health_profiles for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy access_select on public.profile_access for select to authenticated
  using (user_id = (select auth.uid()) or public.is_profile_owner(profile_id));
create policy access_insert on public.profile_access for insert to authenticated
  with check (public.is_profile_owner(profile_id));
create policy access_update on public.profile_access for update to authenticated
  using (public.is_profile_owner(profile_id)) with check (public.is_profile_owner(profile_id));
create policy access_delete on public.profile_access for delete to authenticated
  using (public.is_profile_owner(profile_id));

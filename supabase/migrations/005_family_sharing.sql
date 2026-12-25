-- Phase 6: family sharing.
-- Only an owner can invite. Invitations go to an email address and take effect only when the invited
-- person accepts. Access is either to one profile or to every profile an owner has (a "workspace").

alter table public.profile_access
  add column email text,
  add column shared_by_name text;

create table public.workspace_access (
  owner_id uuid not null references public.accounts (id) on delete cascade,
  user_id uuid not null references public.accounts (id) on delete cascade,
  role text not null check (role in ('editor', 'viewer')),
  email text,
  shared_by_name text,
  created_at timestamptz not null default now(),
  primary key (owner_id, user_id),
  check (owner_id <> user_id)
);
create index workspace_access_user_idx on public.workspace_access (user_id);

create table public.profile_invitations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.accounts (id) on delete cascade,
  profile_id uuid references public.health_profiles (id) on delete cascade, -- null means every profile
  email text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  role text not null check (role in ('editor', 'viewer')),
  invited_by_name text not null,
  profile_name text, -- the profile's name when invited, so the invited person can see what it is before accepting
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'revoked')),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);
create unique index profile_invitations_pending_key on public.profile_invitations
  (owner_id, coalesce(profile_id, '00000000-0000-0000-0000-000000000000'::uuid), email) where status = 'pending';
create index profile_invitations_email_idx on public.profile_invitations (email) where status = 'pending';

alter table public.workspace_access enable row level security;
alter table public.profile_invitations enable row level security;

-- The highest role a person has on a profile: owner, editor, viewer, or nothing.
create or replace function public.profile_role(pid uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.health_profiles where id = pid and owner_id = (select auth.uid())) then 'owner'
    else (
      select r.role from (
        select role from public.profile_access where profile_id = pid and user_id = (select auth.uid())
        union all
        select w.role from public.workspace_access w join public.health_profiles p on p.owner_id = w.owner_id
          where p.id = pid and w.user_id = (select auth.uid())
      ) r order by (r.role = 'editor') desc limit 1
    )
  end
$$;

-- Access rows are created only by accepting an invitation, never directly by an owner.
drop policy access_insert on public.profile_access;
create policy access_delete_self on public.profile_access for delete to authenticated
  using (user_id = (select auth.uid()));

create policy workspace_select on public.workspace_access for select to authenticated
  using (owner_id = (select auth.uid()) or user_id = (select auth.uid()));
create policy workspace_update on public.workspace_access for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy workspace_delete on public.workspace_access for delete to authenticated
  using (owner_id = (select auth.uid()) or user_id = (select auth.uid()));

create policy invitations_select on public.profile_invitations for select to authenticated
  using (owner_id = (select auth.uid()) or email = lower(coalesce((select auth.jwt()) ->> 'email', '')));
create policy invitations_revoke on public.profile_invitations for update to authenticated
  using (owner_id = (select auth.uid()) and status = 'pending')
  with check (owner_id = (select auth.uid()) and status = 'revoked');

-- Readings: visible to owners, to people with access to the profile, and to workspace members, matched once per query.
drop policy readings_select on public.readings;
create policy readings_select on public.readings for select to authenticated
  using (
    profile_id in (select id from public.health_profiles where owner_id = (select auth.uid()))
    or profile_id in (select profile_id from public.profile_access where user_id = (select auth.uid()))
    or profile_id in (select p.id from public.health_profiles p join public.workspace_access w on w.owner_id = p.owner_id where w.user_id = (select auth.uid()))
  );

create or replace function public.invite_to_profile(p_profile uuid, p_email text, p_role text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  mail text := lower(btrim(p_email));
  my_mail text;
  inv uuid;
begin
  if me is null then raise exception 'Not signed in' using errcode = '28000'; end if;
  if p_role not in ('editor', 'viewer') then raise exception 'Invalid role' using errcode = '22023'; end if;
  if p_profile is not null and not public.is_profile_owner(p_profile) then raise exception 'You can only share your own profiles' using errcode = '42501'; end if;
  select lower(email) into my_mail from auth.users where id = me;
  if mail = my_mail then raise exception 'You cannot invite yourself' using errcode = '22023'; end if;
  insert into public.profile_invitations (owner_id, profile_id, email, role, invited_by_name, profile_name)
  values (me, p_profile, mail, p_role, coalesce((select username from public.accounts where id = me), 'Someone'),
          case when p_profile is null then null else (select full_name from public.health_profiles where id = p_profile) end)
  on conflict (owner_id, coalesce(profile_id, '00000000-0000-0000-0000-000000000000'::uuid), email) where status = 'pending'
  do update set role = excluded.role
  returning id into inv;
  return inv; -- the same answer whether or not the address belongs to an account
end $$;

create or replace function public.accept_invitation(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  my_mail text;
  inv public.profile_invitations;
begin
  select lower(email) into my_mail from auth.users where id = me and email_confirmed_at is not null;
  select * into inv from public.profile_invitations where id = p_id and status = 'pending' for update;
  if inv.id is null or my_mail is null or my_mail <> inv.email or inv.owner_id = me then
    raise exception 'Invitation not found' using errcode = 'P0002';
  end if;
  if inv.profile_id is null then
    insert into public.workspace_access (owner_id, user_id, role, email, shared_by_name)
    values (inv.owner_id, me, inv.role, inv.email, inv.invited_by_name)
    on conflict (owner_id, user_id) do update set role = excluded.role;
  else
    insert into public.profile_access (profile_id, user_id, role, email, shared_by_name)
    values (inv.profile_id, me, inv.role, inv.email, inv.invited_by_name)
    on conflict (profile_id, user_id) do update set role = excluded.role;
  end if;
  update public.profile_invitations set status = 'accepted', responded_at = now() where id = inv.id;
end $$;

create or replace function public.decline_invitation(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare my_mail text;
begin
  select lower(email) into my_mail from auth.users where id = (select auth.uid());
  update public.profile_invitations set status = 'declined', responded_at = now()
    where id = p_id and status = 'pending' and email = my_mail;
end $$;

revoke all on function public.invite_to_profile(uuid, text, text), public.accept_invitation(uuid), public.decline_invitation(uuid) from public, anon;
grant execute on function public.invite_to_profile(uuid, text, text), public.accept_invitation(uuid), public.decline_invitation(uuid) to authenticated;

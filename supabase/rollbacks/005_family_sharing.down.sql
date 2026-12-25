drop function if exists public.decline_invitation(uuid);
drop function if exists public.accept_invitation(uuid);
drop function if exists public.invite_to_profile(uuid, text, text);

drop policy if exists readings_select on public.readings;
create policy readings_select on public.readings for select to authenticated
  using (
    profile_id in (select id from public.health_profiles where owner_id = (select auth.uid()))
    or profile_id in (select profile_id from public.profile_access where user_id = (select auth.uid()))
  );

drop table if exists public.profile_invitations;
drop table if exists public.workspace_access;

drop policy if exists access_delete_self on public.profile_access;
create policy access_insert on public.profile_access for insert to authenticated
  with check (public.is_profile_owner(profile_id));
alter table public.profile_access drop column if exists email, drop column if exists shared_by_name;

create or replace function public.profile_role(pid uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.health_profiles where id = pid and owner_id = (select auth.uid())) then 'owner'
    else (select role from public.profile_access where profile_id = pid and user_id = (select auth.uid()))
  end
$$;

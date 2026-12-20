-- Reading rows used to call profile_role() once per row to check access.
-- This version works out the allowed profiles once, then matches rows against that list.
drop policy readings_select on public.readings;
create policy readings_select on public.readings for select to authenticated
  using (
    profile_id in (select id from public.health_profiles where owner_id = (select auth.uid()))
    or profile_id in (select profile_id from public.profile_access where user_id = (select auth.uid()))
  );

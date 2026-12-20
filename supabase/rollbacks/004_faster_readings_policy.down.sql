drop policy readings_select on public.readings;
create policy readings_select on public.readings for select to authenticated
  using (public.profile_role(profile_id) is not null);

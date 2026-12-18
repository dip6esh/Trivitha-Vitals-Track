drop table if exists public.profile_access;
drop table if exists public.health_profiles;
drop function if exists public.profile_role(uuid);
drop function if exists public.is_profile_owner(uuid);
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();
drop table if exists public.accounts;

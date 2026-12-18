drop policy if exists photos_select on storage.objects;
drop policy if exists photos_insert on storage.objects;
drop policy if exists photos_update on storage.objects;
drop policy if exists photos_delete on storage.objects;
-- Empty the bucket in the dashboard first; Supabase refuses to drop a bucket that still holds files.
delete from storage.buckets where id = 'profile-photos';

-- Fixes from the Phase 2 review.

-- A signed upload URL is checked when it is made, not when it is used. Many
-- could be made while the quota is still free, or before an account is deleted.
-- So only a direct upload is accepted.
drop policy "documents: add own" on storage.objects;
create policy "documents: add own" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and cardinality(storage.foldername(name)) = 1
    and storage.operation() in ('storage.object.upload', 'object.upload')
    and (select private.has_profile())
    and (select private.has_storage_left())
  );

-- One plain file name after the owner's id: no "..", no second folder.
alter table public.documents add constraint documents_storage_path_shape
  check (storage_path ~ ('^' || owner_id::text || '/[A-Za-z0-9_-]+(\.[A-Za-z0-9]+)?$'));

-- Stars come from tested code on the server, so users can only read them.
revoke insert, update, delete on public.topic_stats from authenticated;
drop policy "owner does everything" on public.topic_stats;
create policy "read own stars" on public.topic_stats
  for select to authenticated using (owner_id = (select auth.uid()));

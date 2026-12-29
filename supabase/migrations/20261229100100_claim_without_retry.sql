-- A retry now puts the document back to "uploaded" first, so claiming one does
-- not need to know about retries.
drop function public.claim_document(uuid, uuid, boolean);

create function public.claim_document(p_document uuid, p_owner uuid)
returns setof public.documents
language sql
set search_path = ''
as $$
  update public.documents set
    processing_token = gen_random_uuid(),
    processing_started_at = now(),
    error_code = null,
    status = case when extracted_text is null and source_text is null
      then 'extracting' else 'structuring' end::public.document_status
  where id = p_document and owner_id = p_owner
    and status in ('uploaded', 'extracting', 'structuring')
    and (processing_started_at is null
      or processing_started_at < now() - interval '330 seconds')
  returning *;
$$;
revoke all on function public.claim_document from public, anon, authenticated;
grant execute on function public.claim_document to service_role;

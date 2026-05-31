-- 0016 — Phase 2: storage buckets + storage.objects policies.
-- Four buckets per agentic context §30. Originals + private renditions are
-- private (signed-URL/proxy delivery only); public renditions + share cards are
-- public (CDN-served for approved public content). ACCEPTANCE P2b.

insert into storage.buckets (id, name, public)
values
  ('media-originals-private', 'media-originals-private', false),
  ('media-private-renditions', 'media-private-renditions', false),
  ('media-public-renditions', 'media-public-renditions', true),
  ('share-cards-public', 'share-cards-public', true)
on conflict (id) do nothing;

-- storage.objects already has RLS enabled by the Supabase platform; we only add
-- policies. Object keys are `<ownerId>/<uuid>.<ext>` (see @legible/media
-- generateObjectKey), so the first path segment is the uploader's UUID.

-- An authenticated owner may write/read/delete only their own originals.
create policy "media originals owner insert" on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'media-originals-private'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "media originals owner select" on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'media-originals-private'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "media originals owner delete" on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'media-originals-private'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Public renditions are world-readable (CDN). Writes are service-role only.
create policy "media public renditions read" on storage.objects
  for select
  using (bucket_id = 'media-public-renditions');

-- Share cards bucket (public, reserved for a later phase) is world-readable.
create policy "share cards read" on storage.objects
  for select
  using (bucket_id = 'share-cards-public');

-- The private renditions bucket has no client read policy: those renditions are
-- delivered only via short-lived signed URLs minted by the edge function after
-- media_visible_to passes (migration 0017).

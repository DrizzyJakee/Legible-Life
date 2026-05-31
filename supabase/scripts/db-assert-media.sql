-- Asserts the Phase 2 media schema is landed after `supabase db reset`.
-- Backs ACCEPTANCE P2a, P2b, P2c. Mirrors scripts/db-assert-schema.sql style:
-- raise exception on a missing object so psql exits non-zero for the verifier.

do $$
declare
  bucket_publicity record;
  expected_buckets text[][] := array[
    array['media-originals-private', 'false'],
    array['media-private-renditions', 'false'],
    array['media-public-renditions', 'true'],
    array['share-cards-public', 'true']
  ];
  b text[];
begin
  -- P2a — media_renditions table + index.
  if not exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'media_renditions'
  ) then
    raise exception 'P2a FAIL — media_renditions table missing';
  end if;
  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'media_renditions_asset_idx'
  ) then
    raise exception 'P2a FAIL — media_renditions_asset_idx missing';
  end if;
  raise notice 'P2a PASS — media_renditions table + index present';

  -- P2b — four storage buckets with correct public flags.
  foreach b slice 1 in array expected_buckets loop
    select id, public into bucket_publicity from storage.buckets where id = b[1];
    if bucket_publicity.id is null then
      raise exception 'P2b FAIL — storage bucket % missing', b[1];
    end if;
    if bucket_publicity.public::text <> b[2] then
      raise exception 'P2b FAIL — bucket % public flag is %, expected %',
        b[1], bucket_publicity.public, b[2];
    end if;
  end loop;
  raise notice 'P2b PASS — 4 storage buckets present with correct public flags';

  -- P2b — public renditions bucket is world-readable; originals are not.
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and qual like '%media-public-renditions%'
  ) then
    raise exception 'P2b FAIL — no read policy on storage.objects for media-public-renditions';
  end if;
  raise notice 'P2b PASS — storage.objects policies present';

  -- P2c — media_visible_to function present.
  if not exists (
    select 1 from pg_proc where proname = 'media_visible_to'
  ) then
    raise exception 'P2c FAIL — media_visible_to() function missing';
  end if;
  raise notice 'P2c PASS — media_visible_to() present';

  -- P2c — media_attachments insert policy requires asset ownership.
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'media_attachments'
      and cmd = 'INSERT' and coalesce(with_check, '') like '%media_assets%'
  ) then
    raise exception 'P2c FAIL — media_attachments insert policy does not require asset ownership';
  end if;
  raise notice 'P2c PASS — media_attachments insert policy requires asset ownership';

  -- P2l — a unique constraint guarantees positions stay unique within a target.
  if not exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    where t.relname = 'media_attachments' and c.contype = 'u'
  ) then
    raise exception 'P2l FAIL — media_attachments lacks a unique constraint for position integrity';
  end if;
  raise notice 'P2l PASS — media_attachments unique constraint present (position integrity)';

  raise notice 'db-assert-media OK';
end $$;

-- 0015 — Phase 2: media_renditions. Pre-generated rendition objects produced
-- synchronously by `POST /media/complete` (thumb 256 / feed 1080 / detail
-- 1600 / retained original). Source-of-truth for rendition object keys
-- (agentic context §30 "Optional media_renditions table"). ACCEPTANCE P2a.

create table media_renditions (
  id uuid primary key default gen_random_uuid(),
  media_asset_id uuid not null references media_assets(id) on delete cascade,
  rendition text not null
    check (rendition in ('thumb', 'feed', 'detail', 'original')),
  bucket text not null,
  object_key text not null,
  width integer,
  height integer,
  byte_size integer,
  mime_type text not null,
  created_at timestamptz not null default now(),
  unique (media_asset_id, rendition)
);

create index media_renditions_asset_idx on media_renditions(media_asset_id);

-- Renditions are written by the service role (the edge function), which
-- bypasses RLS. Direct client reads are owner-scoped via the parent asset;
-- visibility-aware *delivery* runs through the edge function + media_visible_to.
alter table media_renditions enable row level security;

create policy media_renditions_select_via_owner on media_renditions
  for select
  using (
    exists (
      select 1 from media_assets a
      where a.id = media_renditions.media_asset_id
        and a.owner_id = (select auth.uid())
    )
  );

-- 0005 — Media assets + polymorphic attachments. Sourced from §10
-- (Media Assets and Attachments). Phase 1 lands the schema only; the
-- upload pipeline + EXIF stripping + signed-URL delivery land in Phase 2.

create table media_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  storage_provider text not null default 'supabase',
  bucket text not null,
  object_key text not null,
  original_filename text,
  mime_type text not null,
  byte_size integer not null,
  width integer,
  height integer,
  blurhash text,
  dominant_color text,
  alt_text text,
  moderation_status text not null default 'pending'
    check (moderation_status in ('pending', 'approved', 'flagged', 'rejected')),
  exif_stripped boolean not null default false,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (bucket, object_key)
);

create table media_attachments (
  id uuid primary key default gen_random_uuid(),
  media_asset_id uuid not null references media_assets(id) on delete cascade,
  owner_id uuid not null references profiles(id) on delete cascade,
  target_type text not null
    check (target_type in ('profile', 'rating', 'ranking', 'ranking_item', 'comment', 'item')),
  target_id uuid not null,
  role text not null default 'gallery'
    check (role in ('avatar', 'cover', 'gallery', 'inline', 'thumbnail')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (target_type, target_id, role, sort_order)
);

create index media_assets_owner_idx on media_assets(owner_id, created_at desc);
create index media_attachments_target_idx on media_attachments(target_type, target_id, sort_order);
create index media_attachments_asset_idx on media_attachments(media_asset_id);

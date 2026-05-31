-- 0002 — Profiles. Sourced from §10 (Users and Profiles).
-- Profile rows reference auth.users (Supabase platform default).

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  bio text,
  avatar_url text,
  location_label text,
  default_visibility text not null default 'friends'
    check (default_visibility in ('private', 'friends', 'public')),
  is_creator boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_username_trgm_idx on profiles using gin (username gin_trgm_ops);
create index profiles_display_name_trgm_idx on profiles using gin (display_name gin_trgm_ops);

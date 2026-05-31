-- 0012 — Accolade definitions + per-user progress. Sourced from §10
-- (Accolades). The `rule` JSON shape is defined by the Phase 9 accolade
-- engine; Phase 1 only requires non-empty `rule` for seeded definitions.

create table accolades (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,
  name text not null,
  description text not null,
  category text,
  level integer not null default 1,
  rule jsonb not null,
  icon_key text,
  created_at timestamptz not null default now()
);

create table user_accolades (
  user_id uuid not null references profiles(id) on delete cascade,
  accolade_id uuid not null references accolades(id) on delete cascade,
  progress integer not null default 0,
  threshold integer not null default 1,
  level integer not null default 1,
  earned_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, accolade_id)
);

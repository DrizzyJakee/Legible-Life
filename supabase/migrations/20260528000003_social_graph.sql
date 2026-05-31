-- 0003 — Social graph: friendships (mutual) and follows (one-way).
-- Sourced from §10 (Social Graph).

create table friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references profiles(id) on delete cascade,
  addressee_id uuid not null references profiles(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (requester_id, addressee_id)
);

create table follows (
  follower_id uuid not null references profiles(id) on delete cascade,
  following_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id)
);

create index friendships_requester_idx on friendships(requester_id, status);
create index friendships_addressee_idx on friendships(addressee_id, status);
create index follows_following_idx on follows(following_id);

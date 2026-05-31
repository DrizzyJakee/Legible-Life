-- 0020 — Phase 4: dedicated directional block + mute tables.
--
-- `blocks`: blocker_id has blocked blocked_id (asymmetric). `mutes`: muter_id
-- has muted muted_id (a one-way feed/suggestion filter — the muted user is not
-- notified and edges are untouched). The block edge-cleanup + block-prevents-
-- edge triggers land in 0021; the are_friends/can_view/friend_suggestions
-- predicates that read these tables land in 0022.
--
-- ACCEPTANCE P4l (block), P4m (mute). Project C4.

create table blocks (
  blocker_id uuid not null references profiles(id) on delete cascade,
  blocked_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table mutes (
  muter_id uuid not null references profiles(id) on delete cascade,
  muted_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (muter_id, muted_id),
  check (muter_id <> muted_id)
);

-- Reverse-lookup indexes: "who has blocked me?" (can_view) and the mute filter.
create index blocks_blocked_idx on blocks(blocked_id);
create index mutes_muter_idx on mutes(muter_id);

-- RLS: a user reads/writes only their own block/mute rows. The SECURITY DEFINER
-- predicates in 0022 read these tables regardless of caller RLS; the edge
-- function uses the service role. Keeping these client-private means a muted
-- user can never observe that they were muted.
alter table blocks enable row level security;

create policy blocks_modify_owner on blocks
  for all
  using (blocker_id = (select auth.uid()))
  with check (blocker_id = (select auth.uid()));

alter table mutes enable row level security;

create policy mutes_modify_owner on mutes
  for all
  using (muter_id = (select auth.uid()))
  with check (muter_id = (select auth.uid()));

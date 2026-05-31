-- 0021 — Phase 4: friendship race-collapse guard + block edge-cleanup +
-- block-prevents-edge triggers. Behavior lives in the DB (the Phase-3 trigger
-- philosophy) so it is SQL-testable without serving an edge function.
--
-- ACCEPTANCE P4h (race-collapse), P4l (block cleans up + prevents edges).

-- (P4h) Canonical-pair guard: at most one friendship row per *unordered* pair.
-- The existing unique(requester_id, addressee_id) does not stop a crossed
-- A->B + B->A duplicate; this expression index does, so simultaneous/crossed
-- requests collapse (the second insert raises unique_violation, which the
-- request handler treats as "edge already exists").
create unique index friendships_pair_uidx
  on friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

-- (P4l) When a block is created, remove any friendship between the two users
-- (either direction) and any follow (either direction). SECURITY DEFINER so it
-- deletes regardless of the caller's RLS.
create or replace function enforce_block_cleanup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from friendships f
  where (f.requester_id = new.blocker_id and f.addressee_id = new.blocked_id)
     or (f.requester_id = new.blocked_id and f.addressee_id = new.blocker_id);
  delete from follows fo
  where (fo.follower_id = new.blocker_id and fo.following_id = new.blocked_id)
     or (fo.follower_id = new.blocked_id and fo.following_id = new.blocker_id);
  return new;
end;
$$;

drop trigger if exists blocks_enforce_cleanup on blocks;
create trigger blocks_enforce_cleanup
  after insert on blocks
  for each row execute function enforce_block_cleanup();

-- (P4l) Prevent new friend/follow edges while a block stands in either
-- direction. SECURITY DEFINER so it reads `blocks` regardless of caller RLS.
create or replace function reject_friendship_when_blocked()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from blocks b
    where (b.blocker_id = new.requester_id and b.blocked_id = new.addressee_id)
       or (b.blocker_id = new.addressee_id and b.blocked_id = new.requester_id)
  ) then
    raise exception 'cannot create friendship: a block exists between these users'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists friendships_reject_when_blocked on friendships;
create trigger friendships_reject_when_blocked
  before insert on friendships
  for each row execute function reject_friendship_when_blocked();

create or replace function reject_follow_when_blocked()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from blocks b
    where (b.blocker_id = new.follower_id and b.blocked_id = new.following_id)
       or (b.blocker_id = new.following_id and b.blocked_id = new.follower_id)
  ) then
    raise exception 'cannot create follow: a block exists between these users'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists follows_reject_when_blocked on follows;
create trigger follows_reject_when_blocked
  before insert on follows
  for each row execute function reject_follow_when_blocked();

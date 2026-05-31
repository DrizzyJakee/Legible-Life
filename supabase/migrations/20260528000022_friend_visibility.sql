-- 0022 — Phase 4: friend-aware visibility predicates + friend suggestions +
-- the friends-sensitive RLS rewrite. Mirrors the Phase-2 media_visible_to
-- pattern (STABLE SECURITY DEFINER with a pinned search_path). Phase 11 still
-- owns the full RLS audit + CI regression gate.
--
-- ACCEPTANCE P4j (suggestions), P4n (are_friends/can_view + RLS rewrite).
-- Preserves the Phase-3 P3n result (a non-friend stranger still sees only
-- public ratings/events).

-- are_friends — true iff an `accepted` friendship joins the unordered pair.
create or replace function are_friends(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from friendships f
    where f.status = 'accepted'
      and (
        (f.requester_id = a and f.addressee_id = b)
        or (f.requester_id = b and f.addressee_id = a)
      )
  );
$$;

-- can_view — the single visibility predicate for ratings/activity_events (and
-- the Phase-5 feed). Owner sees own; a block in either direction hides
-- everything; otherwise public is visible to all, friends to accepted friends,
-- private to the owner only. `viewer` is NULL for the anon role (public only).
create or replace function can_view(viewer uuid, owner_id uuid, vis text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if owner_id = viewer then
    return true;
  end if;
  if viewer is null then
    return vis = 'public';
  end if;
  if exists (
    select 1 from blocks b
    where (b.blocker_id = viewer and b.blocked_id = owner_id)
       or (b.blocker_id = owner_id and b.blocked_id = viewer)
  ) then
    return false;
  end if;
  if vis = 'public' then
    return true;
  elsif vis = 'friends' then
    return are_friends(viewer, owner_id);
  else
    return false; -- private, non-owner
  end if;
end;
$$;

-- friend_suggestions — up to max_n candidates for `viewer`: friends-of-friends
-- + followed-by-friends ranked by mutual-connection count, excluding self,
-- already-connected (accepted OR pending), blocked (either direction), and
-- muted. Cold-start fallback to popular (most-followed) / recently-active
-- profiles when the 2nd-degree set is empty. SECURITY DEFINER to traverse the
-- graph regardless of caller RLS. ACCEPTANCE P4j (project C3).
create or replace function friend_suggestions(viewer uuid, max_n int default 25)
returns table (id uuid, mutual_count int, reason text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return query
  with my_friends as (
    select case when f.requester_id = viewer then f.addressee_id else f.requester_id end as fid
    from friendships f
    where f.status = 'accepted' and (f.requester_id = viewer or f.addressee_id = viewer)
  ),
  excluded as (
    select viewer as uid
    union
    select case when f.requester_id = viewer then f.addressee_id else f.requester_id end
      from friendships f
      where (f.requester_id = viewer or f.addressee_id = viewer) -- accepted OR pending
    union select b.blocked_id from blocks b where b.blocker_id = viewer
    union select b.blocker_id from blocks b where b.blocked_id = viewer
    union select m.muted_id from mutes m where m.muter_id = viewer
  ),
  fof as ( -- friends of my accepted friends
    select case when f.requester_id = mf.fid then f.addressee_id else f.requester_id end as cand
    from my_friends mf
    join friendships f on f.status = 'accepted'
      and (f.requester_id = mf.fid or f.addressee_id = mf.fid)
  ),
  fbf as ( -- who my accepted friends follow
    select fo.following_id as cand
    from my_friends mf
    join follows fo on fo.follower_id = mf.fid
  ),
  candidates as (
    select cand, count(*)::int as mutual_count, 'friends_of_friends'::text as reason
      from fof group by cand
    union all
    select cand, count(*)::int as mutual_count, 'followed_by_friends'::text as reason
      from fbf group by cand
  ),
  ranked as (
    select c.cand as id,
           sum(c.mutual_count)::int as mutual_count,
           (array_agg(c.reason order by c.mutual_count desc))[1] as reason
    from candidates c
    where c.cand not in (select uid from excluded where uid is not null)
    group by c.cand
    order by 2 desc
    limit max_n
  )
  select r.id, r.mutual_count, r.reason from ranked r;

  -- Cold-start fallback: nothing at 2nd degree -> popular / recently-active.
  if not found then
    return query
    with excluded as (
      select viewer as uid
      union
      select case when f.requester_id = viewer then f.addressee_id else f.requester_id end
        from friendships f
        where (f.requester_id = viewer or f.addressee_id = viewer)
      union select b.blocked_id from blocks b where b.blocker_id = viewer
      union select b.blocker_id from blocks b where b.blocked_id = viewer
      union select m.muted_id from mutes m where m.muter_id = viewer
    ),
    follower_counts as (
      select p.id,
             p.created_at,
             (select count(*)::int from follows fo where fo.following_id = p.id) as fc
      from profiles p
    )
    select fc.id,
           fc.fc as mutual_count,
           case when fc.fc > 0 then 'popular' else 'recently_active' end as reason
    from follower_counts fc
    where fc.id <> viewer
      and fc.id not in (select uid from excluded where uid is not null)
    order by fc.fc desc, fc.created_at desc
    limit max_n;
  end if;
end;
$$;

-- RLS rewrite: replace the Phase-1 public-or-owner SELECT policies with
-- can_view, so accepted friends finally see friends-only rows and blocked
-- viewers are excluded. The owner-write (FOR ALL) policies are unchanged.
drop policy if exists ratings_select_public_or_owner on ratings;
create policy ratings_select_visible on ratings
  for select
  using (can_view((select auth.uid()), user_id, visibility));

drop policy if exists activity_events_select_public_or_owner on activity_events;
create policy activity_events_select_visible on activity_events
  for select
  using (can_view((select auth.uid()), actor_id, visibility));

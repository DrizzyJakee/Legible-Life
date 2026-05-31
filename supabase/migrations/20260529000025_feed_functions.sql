-- 0025 — Phase 5: feed + post-detail read functions (the MVP pull model, §11).
--
-- All reads are SECURITY DEFINER SQL functions so the privacy + scoring logic is
-- provable by psql alone (test:feed-rls / test:fyp) and computed in a single
-- round trip (counts + viewerState inline, no N+1). Every function applies the
-- Phase-4 can_view predicate + mute exclusion. The edge `feed` function (P5n)
-- calls these via rpc and hydrates actor profiles / media / payloads.
--
-- Feed posts are activity_events with a post verb:
--   rated|reviewed -> 'rating', created_list|updated_list -> 'ranking',
--   earned_accolade -> 'accolade'. Interaction verbs (liked/commented/saved/
--   followed) are not posts and never appear in the feed.
--
-- Likes/comments are post-centric (target the activity_event). Saves target the
-- underlying item (rating posts) / ranking (list posts), so a post's save count
-- is that item's/ranking's save count.
--
-- ACCEPTANCE P5b (friends), P5c (following), P5d (FYP), P5f (privacy),
-- P5g (keyset pagination), P5h (post detail), P5u (FYP flag).

-- FYP feature flag (project F4 / RISKS "FYP abuse"): toggle without a redeploy
-- or migration; psql-testable. When disabled, feed_fyp falls back to recency.
create table if not exists feature_flags (
  key text primary key,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into feature_flags (key, enabled) values ('fyp_ranking', true)
  on conflict (key) do nothing;

-- Map a post verb to a feed-item type discriminant.
create or replace function feed_item_type(p_verb text)
returns text
language sql
immutable
as $$
  select case
    when p_verb in ('rated', 'reviewed') then 'rating'
    when p_verb in ('created_list', 'updated_list') then 'ranking'
    else 'accolade'
  end;
$$;

-- Friends feed (project F2): the viewer's own posts + accepted friends' posts,
-- scoped by can_view (owner sees own at any visibility; friends see
-- friends/public; blocked excluded), muted authors removed. Keyset on
-- (created_at, id) for stable, duplicate-free pagination (F7).
create or replace function feed_friends(viewer uuid, lim int, before_ts timestamptz, before_id uuid)
returns table (
  id uuid,
  actor_id uuid,
  type text,
  visibility text,
  created_at timestamptz,
  item_id uuid,
  ranking_id uuid,
  likes int,
  comments int,
  saves int,
  viewer_liked boolean,
  viewer_saved boolean,
  viewer_commented boolean
)
language sql
stable
security definer
set search_path = public
as $$
  with friends as (
    select case when f.requester_id = viewer then f.addressee_id else f.requester_id end as fid
    from friendships f
    where f.status = 'accepted' and (f.requester_id = viewer or f.addressee_id = viewer)
  )
  select
    ae.id,
    ae.actor_id,
    feed_item_type(ae.verb),
    ae.visibility,
    ae.created_at,
    ae.item_id,
    ae.ranking_id,
    (select count(*) from reactions r
       where r.target_type = 'activity_event' and r.target_id = ae.id and r.reaction_type = 'like')::int,
    (select count(*) from comments c
       where c.target_type = 'activity_event' and c.target_id = ae.id and c.deleted_at is null)::int,
    (select count(*) from saves s
       where (ae.item_id is not null and s.target_type = 'item' and s.target_id = ae.item_id)
          or (ae.ranking_id is not null and s.target_type = 'ranking' and s.target_id = ae.ranking_id))::int,
    exists(select 1 from reactions r
       where r.user_id = viewer and r.target_type = 'activity_event'
         and r.target_id = ae.id and r.reaction_type = 'like'),
    exists(select 1 from saves s where s.user_id = viewer and (
         (ae.item_id is not null and s.target_type = 'item' and s.target_id = ae.item_id)
      or (ae.ranking_id is not null and s.target_type = 'ranking' and s.target_id = ae.ranking_id))),
    exists(select 1 from comments c
       where c.user_id = viewer and c.target_type = 'activity_event'
         and c.target_id = ae.id and c.deleted_at is null)
  from activity_events ae
  where (ae.actor_id = viewer or ae.actor_id in (select fid from friends))
    and ae.verb in ('rated', 'reviewed', 'created_list', 'updated_list', 'earned_accolade')
    and can_view(viewer, ae.actor_id, ae.visibility)
    and ae.actor_id not in (select muted_id from mutes where muter_id = viewer)
    and (before_ts is null or (ae.created_at, ae.id) < (before_ts, before_id))
  order by ae.created_at desc, ae.id desc
  limit lim;
$$;

-- Following feed (project F3): public posts from accounts the viewer follows.
create or replace function feed_following(viewer uuid, lim int, before_ts timestamptz, before_id uuid)
returns table (
  id uuid,
  actor_id uuid,
  type text,
  visibility text,
  created_at timestamptz,
  item_id uuid,
  ranking_id uuid,
  likes int,
  comments int,
  saves int,
  viewer_liked boolean,
  viewer_saved boolean,
  viewer_commented boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    ae.id,
    ae.actor_id,
    feed_item_type(ae.verb),
    ae.visibility,
    ae.created_at,
    ae.item_id,
    ae.ranking_id,
    (select count(*) from reactions r
       where r.target_type = 'activity_event' and r.target_id = ae.id and r.reaction_type = 'like')::int,
    (select count(*) from comments c
       where c.target_type = 'activity_event' and c.target_id = ae.id and c.deleted_at is null)::int,
    (select count(*) from saves s
       where (ae.item_id is not null and s.target_type = 'item' and s.target_id = ae.item_id)
          or (ae.ranking_id is not null and s.target_type = 'ranking' and s.target_id = ae.ranking_id))::int,
    exists(select 1 from reactions r
       where r.user_id = viewer and r.target_type = 'activity_event'
         and r.target_id = ae.id and r.reaction_type = 'like'),
    exists(select 1 from saves s where s.user_id = viewer and (
         (ae.item_id is not null and s.target_type = 'item' and s.target_id = ae.item_id)
      or (ae.ranking_id is not null and s.target_type = 'ranking' and s.target_id = ae.ranking_id))),
    exists(select 1 from comments c
       where c.user_id = viewer and c.target_type = 'activity_event'
         and c.target_id = ae.id and c.deleted_at is null)
  from activity_events ae
  where ae.actor_id in (select following_id from follows where follower_id = viewer)
    and ae.verb in ('rated', 'reviewed', 'created_list', 'updated_list', 'earned_accolade')
    and ae.visibility = 'public'
    and can_view(viewer, ae.actor_id, ae.visibility)
    and ae.actor_id not in (select muted_id from mutes where muter_id = viewer)
    and (before_ts is null or (ae.created_at, ae.id) < (before_ts, before_id))
  order by ae.created_at desc, ae.id desc
  limit lim;
$$;

-- FYP feed (project F4): public posts (excluding the viewer's own + muted +
-- blocked) over a 30-day window, scored by the §11 formula. When the
-- fyp_ranking flag is off, falls back to recency. Returns the per-term breakdown
-- for the dev explainer.
create or replace function feed_fyp(viewer uuid, lim int, before_ts timestamptz, before_id uuid)
returns table (
  id uuid,
  actor_id uuid,
  type text,
  visibility text,
  created_at timestamptz,
  item_id uuid,
  ranking_id uuid,
  likes int,
  comments int,
  saves int,
  viewer_liked boolean,
  viewer_saved boolean,
  viewer_commented boolean,
  interest_match numeric,
  engagement_velocity numeric,
  taste_similarity numeric,
  recency numeric,
  diversity_bonus numeric,
  seen_penalty numeric,
  blocked_author_penalty numeric,
  total numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
-- The RETURNS TABLE column names (id, item_id, …) shadow real table columns;
-- resolve any ambiguous unqualified reference (e.g. `items.id` in the
-- interest_match subquery) to the column, not the OUT variable.
#variable_conflict use_column
declare
  v_flag boolean;
begin
  select enabled into v_flag from feature_flags where key = 'fyp_ranking';
  v_flag := coalesce(v_flag, true);

  return query
  with base as (
    select
      ae.id,
      ae.actor_id,
      ae.verb,
      ae.visibility,
      ae.created_at,
      ae.item_id,
      ae.ranking_id,
      (select count(*) from reactions r
         where r.target_type = 'activity_event' and r.target_id = ae.id and r.reaction_type = 'like')::int as likes,
      (select count(*) from comments c
         where c.target_type = 'activity_event' and c.target_id = ae.id and c.deleted_at is null)::int as comments,
      (select count(*) from saves s
         where (ae.item_id is not null and s.target_type = 'item' and s.target_id = ae.item_id)
            or (ae.ranking_id is not null and s.target_type = 'ranking' and s.target_id = ae.ranking_id))::int as saves,
      exists(select 1 from reactions r
         where r.user_id = viewer and r.target_type = 'activity_event'
           and r.target_id = ae.id and r.reaction_type = 'like') as v_liked,
      exists(select 1 from saves s where s.user_id = viewer and (
           (ae.item_id is not null and s.target_type = 'item' and s.target_id = ae.item_id)
        or (ae.ranking_id is not null and s.target_type = 'ranking' and s.target_id = ae.ranking_id))) as v_saved,
      exists(select 1 from comments c
         where c.user_id = viewer and c.target_type = 'activity_event'
           and c.target_id = ae.id and c.deleted_at is null) as v_commented
    from activity_events ae
    where ae.visibility = 'public'
      and ae.verb in ('rated', 'reviewed', 'created_list', 'updated_list', 'earned_accolade')
      and ae.actor_id <> viewer
      and can_view(viewer, ae.actor_id, 'public')
      and ae.actor_id not in (select muted_id from mutes where muter_id = viewer)
      and ae.created_at > now() - interval '30 days'
      and (before_ts is null or (ae.created_at, ae.id) < (before_ts, before_id))
  ),
  scored as (
    select
      b.*,
      least(1.0, (
        select count(*) from ratings rv join items it on it.id = rv.item_id
        where rv.user_id = viewer and b.item_id is not null
          and it.category = (select category from items where id = b.item_id)
      ) / 5.0)::numeric as interest_match,
      least(1.0, (b.likes + b.comments + b.saves) / 10.0)::numeric as engagement_velocity,
      least(1.0, (
        select count(*) from ratings ra join ratings rb on ra.item_id = rb.item_id
        where ra.user_id = viewer and rb.user_id = b.actor_id
      ) / 5.0)::numeric as taste_similarity,
      (1.0 - least(1.0, extract(epoch from (now() - b.created_at)) / (30 * 86400)))::numeric as recency,
      (case when row_number() over (partition by b.actor_id order by b.created_at desc) = 1
            then 0.1 else 0.0 end)::numeric as diversity_bonus,
      (case when b.v_liked or b.v_saved or b.v_commented then 0.2 else 0.0 end)::numeric as seen_penalty,
      0.0::numeric as blocked_author_penalty
    from base b
  ),
  totaled as (
    select
      s.*,
      (0.35 * s.interest_match + 0.25 * s.engagement_velocity + 0.20 * s.taste_similarity
        + 0.10 * s.recency + 0.10 * s.diversity_bonus
        - s.seen_penalty - s.blocked_author_penalty)::numeric as total
    from scored s
  )
  select
    t.id,
    t.actor_id,
    feed_item_type(t.verb),
    t.visibility,
    t.created_at,
    t.item_id,
    t.ranking_id,
    t.likes,
    t.comments,
    t.saves,
    t.v_liked,
    t.v_saved,
    t.v_commented,
    t.interest_match,
    t.engagement_velocity,
    t.taste_similarity,
    t.recency,
    t.diversity_bonus,
    t.seen_penalty,
    t.blocked_author_penalty,
    t.total
  from totaled t
  order by
    (case when v_flag then t.total else 0 end) desc,
    t.created_at desc,
    t.id desc
  limit lim;
end;
$$;

-- Post detail core (project G1 / P5h): one event, only if can_view-able.
create or replace function post_core(viewer uuid, event_id uuid)
returns table (
  id uuid,
  actor_id uuid,
  type text,
  visibility text,
  created_at timestamptz,
  item_id uuid,
  ranking_id uuid,
  likes int,
  comments int,
  saves int,
  viewer_liked boolean,
  viewer_saved boolean,
  viewer_commented boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    ae.id,
    ae.actor_id,
    feed_item_type(ae.verb),
    ae.visibility,
    ae.created_at,
    ae.item_id,
    ae.ranking_id,
    (select count(*) from reactions r
       where r.target_type = 'activity_event' and r.target_id = ae.id and r.reaction_type = 'like')::int,
    (select count(*) from comments c
       where c.target_type = 'activity_event' and c.target_id = ae.id and c.deleted_at is null)::int,
    (select count(*) from saves s
       where (ae.item_id is not null and s.target_type = 'item' and s.target_id = ae.item_id)
          or (ae.ranking_id is not null and s.target_type = 'ranking' and s.target_id = ae.ranking_id))::int,
    exists(select 1 from reactions r
       where r.user_id = viewer and r.target_type = 'activity_event'
         and r.target_id = ae.id and r.reaction_type = 'like'),
    exists(select 1 from saves s where s.user_id = viewer and (
         (ae.item_id is not null and s.target_type = 'item' and s.target_id = ae.item_id)
      or (ae.ranking_id is not null and s.target_type = 'ranking' and s.target_id = ae.ranking_id))),
    exists(select 1 from comments c
       where c.user_id = viewer and c.target_type = 'activity_event'
         and c.target_id = ae.id and c.deleted_at is null)
  from activity_events ae
  where ae.id = event_id
    and can_view(viewer, ae.actor_id, ae.visibility);
$$;

-- Who liked a post (project G1) — liker ids, only when the post is viewable.
create or replace function post_liked_by(viewer uuid, event_id uuid)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select r.user_id
  from reactions r
  join activity_events ae on ae.id = event_id
  where r.target_type = 'activity_event' and r.target_id = event_id and r.reaction_type = 'like'
    and can_view(viewer, ae.actor_id, ae.visibility)
    -- don't surface a liker the viewer has blocked / been blocked by
    and can_view(viewer, r.user_id, 'public')
  order by r.created_at desc;
$$;

-- Friend-ratings summary for the post's item (project G1).
create or replace function post_friend_ratings(viewer uuid, p_item_id uuid)
returns table (user_id uuid, rating_value numeric)
language sql
stable
security definer
set search_path = public
as $$
  with friends as (
    select case when f.requester_id = viewer then f.addressee_id else f.requester_id end as fid
    from friendships f
    where f.status = 'accepted' and (f.requester_id = viewer or f.addressee_id = viewer)
  )
  select r.user_id, r.rating_value
  from ratings r
  where r.item_id = p_item_id
    and r.user_id in (select fid from friends)
    and can_view(viewer, r.user_id, r.visibility)
  order by r.rating_value desc;
$$;

-- Post comment thread (project G3/G6): one-level comments + per-comment reaction
-- count + the viewer's reaction. Deleted comments are returned as tombstones
-- (empty body, deleted=true) so the thread still renders.
create or replace function post_comments(viewer uuid, event_id uuid)
returns table (
  id uuid,
  author_id uuid,
  body text,
  created_at timestamptz,
  parent_comment_id uuid,
  reaction_count int,
  viewer_reacted boolean,
  deleted boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id,
    c.user_id,
    case when c.deleted_at is not null then '' else c.body end,
    c.created_at,
    c.parent_comment_id,
    (select count(*) from reactions r
       where r.target_type = 'comment' and r.target_id = c.id and r.reaction_type = 'like')::int,
    exists(select 1 from reactions r
       where r.user_id = viewer and r.target_type = 'comment'
         and r.target_id = c.id and r.reaction_type = 'like'),
    (c.deleted_at is not null)
  from comments c
  join activity_events ae on ae.id = event_id
  where c.target_type = 'activity_event' and c.target_id = event_id
    and can_view(viewer, ae.actor_id, ae.visibility)
  order by c.created_at asc;
$$;

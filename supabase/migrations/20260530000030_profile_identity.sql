-- 0030 — Phase 8: the profile-identity surface (project B5 / J1–J5).
--
-- Additive over the Phase-1 schema. Two storage changes + four SECURITY DEFINER
-- read functions (mirrors the Phase 5/6/7 read-function pattern: the privacy +
-- derivation logic is provable by psql alone — test:profile-rls /
-- test:profile-genres — and the edge `profiles` fn rpc-calls these + hydrates).
--
--   1. profiles.taste_tags — the owner's selected taste-identity tags (project J3).
--      A text[] validated edge-side against SUGGESTED_TASTE_TAGS; written by the
--      service role (like avatar_url).
--   2. profile_top_items — owner-curated Top 5 picks per surface (project J2).
--   3. profile_top5 / profile_top_genres / profile_lists / profile_activity —
--      the can_view-scoped derivations behind GET /profiles/:username.
--
-- Locked privacy rule (SPEC §privacy): curated Top 5 picks are owner-chosen
-- identity and are always returned; the *rating-derived* surfaces (Top 5
-- fallback, Top Genres) + activity + lists are can_view-scoped, so a non-friend
-- never learns a private/friends rating through a derived surface. (A curated
-- pick's rating_value is still gated — NULL when the rating is not viewable.)

-- 1. Taste-tags storage --------------------------------------------------------
alter table profiles add column if not exists taste_tags text[] not null default '{}';

-- 2. Top 5 curation storage ----------------------------------------------------
create table if not exists profile_top_items (
  user_id uuid not null references profiles(id) on delete cascade,
  surface text not null
    check (surface in ('movies', 'albums', 'books', 'restaurants', 'date_spots')),
  item_id uuid not null references items(id) on delete cascade,
  position int not null check (position between 1 and 5),
  created_at timestamptz not null default now(),
  primary key (user_id, surface, position),
  unique (user_id, surface, item_id)
);
create index if not exists profile_top_items_user_surface_idx
  on profile_top_items (user_id, surface, position);

alter table profile_top_items enable row level security;
-- Identity metadata (no private rating data lives in the row): any authenticated
-- viewer may read; only the owner may write. (Edge writes use the service role.)
drop policy if exists profile_top_items_select on profile_top_items;
create policy profile_top_items_select on profile_top_items
  for select using ((select auth.uid()) is not null);
drop policy if exists profile_top_items_modify on profile_top_items;
create policy profile_top_items_modify on profile_top_items
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 3. profile_top5 — the five Top-5 cards (project J2). Curated rows win wholesale
-- per surface (curated=true, always shown); an uncurated surface falls back to
-- the target's highest-rated items in the surface's categories, can_view-scoped.
-- Date Spots = bar + restaurant blended. Deterministic ordering throughout.
create or replace function profile_top5(p_viewer uuid, p_target uuid)
returns table (
  surface text,
  item_id uuid,
  slot int,
  curated boolean,
  rating_value numeric,
  title text,
  image_url text,
  category text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_surface text;
  v_categories text[];
  v_has_curated boolean;
begin
  foreach v_surface in array array['movies', 'albums', 'books', 'restaurants', 'date_spots']
  loop
    v_categories := case v_surface
      when 'movies' then array['movie']
      when 'albums' then array['album']
      when 'books' then array['book']
      when 'restaurants' then array['restaurant']
      when 'date_spots' then array['bar', 'restaurant']
    end;

    select exists (
      select 1 from profile_top_items pti
      where pti.user_id = p_target and pti.surface = v_surface
    ) into v_has_curated;

    if v_has_curated then
      return query
        select
          v_surface,
          pti.item_id,
          pti.position,
          true,
          (select r.rating_value from ratings r
             where r.user_id = p_target and r.item_id = pti.item_id
               and can_view(p_viewer, p_target, r.visibility)),
          it.title,
          it.image_url,
          it.category
        from profile_top_items pti
        join items it on it.id = pti.item_id
        where pti.user_id = p_target and pti.surface = v_surface
        order by pti.position;
    else
      return query
        select
          v_surface,
          r.item_id,
          (row_number() over (
            order by r.rating_value desc, r.experienced_at desc nulls last, r.item_id
          ))::int,
          false,
          r.rating_value,
          it.title,
          it.image_url,
          it.category
        from ratings r
        join items it on it.id = r.item_id
        where r.user_id = p_target
          and it.category = any (v_categories)
          and can_view(p_viewer, p_target, r.visibility)
        order by r.rating_value desc, r.experienced_at desc nulls last, r.item_id
        limit 5;
    end if;
  end loop;
end;
$$;

-- 4. profile_top_genres — percentage-weighted Top Genres / Categories (J5).
-- Primary signal: rating_tags weighted by rating_value; pct = round(100 *
-- weight / peak) normalized to the user's own peak. Falls back to the category
-- distribution when the (viewer-visible) tagged-rating count is < 3; empty when
-- the user has no viewable ratings. Deterministic tie-break (weight desc, label
-- asc, [tag id]) so re-rendering never jitters the numbers.
create or replace function profile_top_genres(p_viewer uuid, p_target uuid)
returns table (label text, pct int, kind text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tagged_count int;
begin
  select count(*) into v_tagged_count
  from rating_tags rt
  join ratings r on r.id = rt.rating_id
  where r.user_id = p_target and can_view(p_viewer, p_target, r.visibility);

  if v_tagged_count >= 3 then
    return query
      with weights as (
        select t.id as tag_id, t.name as label, sum(r.rating_value) as weight
        from rating_tags rt
        join ratings r on r.id = rt.rating_id
        join tags t on t.id = rt.tag_id
        where r.user_id = p_target and can_view(p_viewer, p_target, r.visibility)
        group by t.id, t.name
      ),
      ranked as (
        select w.label, w.weight, w.tag_id, max(w.weight) over () as maxw
        from weights w
        order by w.weight desc, w.label asc, w.tag_id
        limit 8
      )
      select ranked.label, round(100 * ranked.weight / nullif(ranked.maxw, 0))::int, 'tag'::text
      from ranked
      order by ranked.weight desc, ranked.label asc, ranked.tag_id;
  else
    return query
      with weights as (
        select it.category as label, count(*)::numeric as weight
        from ratings r
        join items it on it.id = r.item_id
        where r.user_id = p_target and can_view(p_viewer, p_target, r.visibility)
        group by it.category
      ),
      ranked as (
        select w.label, w.weight, max(w.weight) over () as maxw
        from weights w
        order by w.weight desc, w.label asc
        limit 8
      )
      select ranked.label, round(100 * ranked.weight / nullif(ranked.maxw, 0))::int, 'category'::text
      from ranked
      order by ranked.weight desc, ranked.label asc;
  end if;
end;
$$;

-- 5. profile_lists — the target's rankings the viewer can see (project J1 Lists
-- tab + featured strip). is_featured_on_profile drives the featured strip;
-- featured first, then newest. The runtime hydrates RankingSummary from the ids.
create or replace function profile_lists(p_viewer uuid, p_target uuid)
returns table (id uuid, is_featured_on_profile boolean)
language sql
stable
security definer
set search_path = public
as $$
  select r.id, r.is_featured_on_profile
  from rankings r
  where r.user_id = p_target
    and can_view(p_viewer, r.user_id, r.visibility)
  order by r.is_featured_on_profile desc, r.created_at desc;
$$;

-- 6. profile_activity — the target's post-verb activity, can_view-scoped, keyset
-- paginated (project J1 Activity tab / B5). Mirrors feed_friends' row shape so
-- the profiles runtime reuses the feed FeedItem hydration. Mute is feed-only
-- (Phase 4), so a muted author's own profile still shows their activity.
create or replace function profile_activity(
  p_viewer uuid,
  p_target uuid,
  lim int,
  before_ts timestamptz,
  before_id uuid
)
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
       where r.user_id = p_viewer and r.target_type = 'activity_event'
         and r.target_id = ae.id and r.reaction_type = 'like'),
    exists(select 1 from saves s where s.user_id = p_viewer and (
         (ae.item_id is not null and s.target_type = 'item' and s.target_id = ae.item_id)
      or (ae.ranking_id is not null and s.target_type = 'ranking' and s.target_id = ae.ranking_id))),
    exists(select 1 from comments c
       where c.user_id = p_viewer and c.target_type = 'activity_event'
         and c.target_id = ae.id and c.deleted_at is null)
  from activity_events ae
  where ae.actor_id = p_target
    and ae.verb in ('rated', 'reviewed', 'created_list', 'updated_list', 'earned_accolade')
    and can_view(p_viewer, ae.actor_id, ae.visibility)
    and (before_ts is null or (ae.created_at, ae.id) < (before_ts, before_id))
  order by ae.created_at desc, ae.id desc
  limit lim;
$$;

-- 0029 — Phase 7: transactional reorder + Lists Hub scoping functions.
--
-- All SECURITY DEFINER with a pinned search_path (mirrors the Phase 4/6 read
-- functions): they traverse the graph / write positions regardless of caller RLS
-- and resolve visibility through `can_view` (0022) explicitly. Phase 11 owns the
-- full audit.

-- reorder_ranking — apply a full new order transactionally (ACCEPTANCE P7d / H2).
-- `p_item_ids` must be a permutation of the ranking's current item ids and the
-- caller must own the ranking. Dodges the unique(ranking_id, position) constraint
-- with a two-phase offset: bump every position by 1_000_000 (a bijective shift, so
-- still unique), then renumber to 1..n from the array's ordinality. The final
-- 1..n never overlaps the offset band, so no transient uniqueness violation — all
-- in one function call (one transaction), all-or-nothing.
create or replace function reorder_ranking(p_viewer uuid, p_ranking_id uuid, p_item_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_current_count int;
  v_input_count int;
  v_distinct_count int;
begin
  select user_id into v_owner from rankings where id = p_ranking_id;
  if v_owner is null then
    raise exception 'ranking % not found', p_ranking_id using errcode = 'P0002';
  end if;
  if v_owner is distinct from p_viewer then
    raise exception 'not the owner of ranking %', p_ranking_id using errcode = '42501';
  end if;

  v_input_count := coalesce(array_length(p_item_ids, 1), 0);
  select count(distinct x) into v_distinct_count from unnest(p_item_ids) as x;
  select count(*) into v_current_count from ranking_items where ranking_id = p_ranking_id;

  -- Must be a permutation: no duplicates, same cardinality, same membership.
  if v_input_count = 0
     or v_input_count <> v_distinct_count
     or v_input_count <> v_current_count
     or exists (
       select 1 from unnest(p_item_ids) as x
       where x not in (select item_id from ranking_items where ranking_id = p_ranking_id)
     )
  then
    raise exception 'reorder set must be a permutation of the current items'
      using errcode = '22023';
  end if;

  update ranking_items
    set position = position + 1000000
    where ranking_id = p_ranking_id;

  update ranking_items ri
    set position = arr.ord
    from (select item_id, ord from unnest(p_item_ids) with ordinality as t(item_id, ord)) arr
    where ri.ranking_id = p_ranking_id and ri.item_id = arr.item_id;
end;
$$;

-- make_my_version — clone a viewable source ranking under the viewer with
-- attribution (ACCEPTANCE P7i / project H4). Copies title/description/category +
-- every ranking_item (item_id, position, note) in order; records source_ranking_id
-- (+ source_ranking_title snapshot for the tombstone). The clone defaults to
-- `public` (the project list default) and is a wholly separate set of rows, so
-- editing it never touches the source. SECURITY DEFINER + can_view gate: a viewer
-- can only clone a list they can actually see. The 0028 trigger fires on the
-- insert, giving the clone its own created_list feed event. Returns the new id.
create or replace function make_my_version(p_viewer uuid, p_source_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_title text;
  v_description text;
  v_category text;
  v_visibility text;
  v_new_id uuid;
begin
  select user_id, title, description, category, visibility
    into v_owner, v_title, v_description, v_category, v_visibility
    from rankings where id = p_source_id;
  if v_owner is null then
    raise exception 'source ranking % not found', p_source_id using errcode = 'P0002';
  end if;
  if not can_view(p_viewer, v_owner, v_visibility) then
    raise exception 'source ranking % is not viewable by %', p_source_id, p_viewer
      using errcode = '42501';
  end if;

  insert into rankings
    (user_id, title, description, category, visibility, source_ranking_id, source_ranking_title)
  values
    (p_viewer, v_title, v_description, v_category, 'public', p_source_id, v_title)
  returning id into v_new_id;

  insert into ranking_items (ranking_id, item_id, position, note)
  select v_new_id, item_id, position, note
    from ranking_items where ranking_id = p_source_id;

  return v_new_id;
end;
$$;

-- list_save_source — the server-derived attribution for a save-from-list
-- (ACCEPTANCE P7m / project O4). Returns the list creator + the list's
-- created_list event id, or (NULL, NULL) when the viewer cannot see the ranking
-- (so a forged client `source_user_id`/`source_activity_id` can never be honored
-- — closes B-save-attribution-server-derive for the list path). The engagement
-- runtime calls this instead of trusting the client; psql proves the negative
-- path (non-viewable source → NULL attribution).
create or replace function list_save_source(p_viewer uuid, p_ranking_id uuid)
returns table (source_user_id uuid, source_activity_id uuid)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not can_view_target(p_viewer, 'ranking', p_ranking_id) then
    return query select null::uuid, null::uuid;
    return;
  end if;
  return query
    select r.user_id, ae.id
    from rankings r
    join activity_events ae on ae.ranking_id = r.id and ae.verb = 'created_list'
    where r.id = p_ranking_id;
  if not found then
    return query select null::uuid, null::uuid;
  end if;
end;
$$;

-- ranking_engagement — saves(on the ranking) + likes + comments(on its
-- created_list post) since `p_since` (null = all-time). Drives Featured /
-- Trending ordering. STABLE; the created_list event is 1:1 with the ranking.
create or replace function ranking_engagement(p_ranking_id uuid, p_since timestamptz)
returns int
language sql
stable
security definer
set search_path = public
as $$
  with evt as (
    select id from activity_events
    where ranking_id = p_ranking_id and verb = 'created_list'
  )
  select
    (select count(*) from saves s
       where s.target_type = 'ranking' and s.target_id = p_ranking_id
         and (p_since is null or s.created_at >= p_since))
  + (select count(*) from reactions rx
       where rx.target_type = 'activity_event'
         and rx.target_id in (select id from evt)
         and (p_since is null or rx.created_at >= p_since))
  + (select count(*) from comments c
       where c.target_type = 'activity_event'
         and c.target_id in (select id from evt)
         and c.deleted_at is null
         and (p_since is null or c.created_at >= p_since));
$$;

-- rankings_hub — the four scoped Lists Hub tabs (ACCEPTANCE P7k / project H5).
-- Returns ranking ids in tab order; the runtime hydrates summaries. All tabs are
-- can_view-scoped (so blocked authors / non-viewable lists never surface):
--   featured  — public lists by all-time engagement (excludes the viewer's own)
--   trending  — public lists by 14-day engagement (excludes the viewer's own)
--   following — public lists by creators the viewer follows
--   friends   — friends/public lists from the viewer's accepted friends
create or replace function rankings_hub(viewer uuid, p_tab text, lim int)
returns table (id uuid)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_tab = 'featured' then
    return query
      select r.id from rankings r
      where r.visibility = 'public'
        and r.user_id is distinct from viewer
        and can_view(viewer, r.user_id, r.visibility)
      order by ranking_engagement(r.id, null) desc, r.created_at desc
      limit lim;

  elsif p_tab = 'trending' then
    return query
      select r.id from rankings r
      where r.visibility = 'public'
        and r.user_id is distinct from viewer
        and can_view(viewer, r.user_id, r.visibility)
      order by ranking_engagement(r.id, now() - interval '14 days') desc, r.created_at desc
      limit lim;

  elsif p_tab = 'following' then
    return query
      select r.id from rankings r
      join follows f on f.following_id = r.user_id and f.follower_id = viewer
      where r.visibility = 'public'
        and can_view(viewer, r.user_id, r.visibility)
      order by r.created_at desc
      limit lim;

  elsif p_tab = 'friends' then
    return query
      select r.id from rankings r
      where are_friends(viewer, r.user_id)
        and r.visibility in ('friends', 'public')
        and can_view(viewer, r.user_id, r.visibility)
      order by r.created_at desc
      limit lim;

  else
    raise exception 'unknown hub tab %', p_tab using errcode = '22023';
  end if;
end;
$$;

-- featured_legible_lists — the editorial rail (ACCEPTANCE P7l / project H7).
-- `featured_by_legible = true`, can_view-scoped, empty-state-safe (returns no
-- rows rather than erroring when none are curated).
create or replace function featured_legible_lists(viewer uuid, lim int)
returns table (id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select r.id from rankings r
  where r.featured_by_legible = true
    and can_view(viewer, r.user_id, r.visibility)
  order by r.created_at desc
  limit lim;
$$;

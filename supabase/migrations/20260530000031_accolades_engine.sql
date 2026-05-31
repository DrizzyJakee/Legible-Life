-- 0031 — Phase 9: the accolades engine (project K1–K6).
--
-- Additive over the Phase-1 `accolades` / `user_accolades` / `notifications`
-- tables. Mirrors the Phase 5/6/7/8 read-function pattern: the rule evaluation +
-- side effects live in SECURITY DEFINER SQL (psql-provable — test:accolades-engine
-- / test:accolades-percentile), and the new `accolades` edge fn rpc-calls these.
--
--   1. accolades.family — groups the per-(family,level) rows into one progression
--      (movie_critic spans L1 + L2). Backfilled; seed sets it directly on insert.
--   2. accolade_requirement_count / accolade_req_label — rule-kind helpers.
--   3. recalculate_accolades(p_user) — the synchronous evaluator: upserts the
--      family-anchored user_accolades row + emits exactly-once earned_accolade
--      activity + accolade_earned notification per newly-crossed level.
--   4. accolade_overview / accolade_detail / accolade_percentiles — the reads.
--
-- Rule JSON shape (seed): { requirements: [ {kind, ...fields, threshold}... ],
-- xp_threshold }. requirements[0] is the family's primary XP metric; a level is
-- earned only when EVERY requirement is met. XP = primary_count × xp_per_unit
-- where xp_per_unit = L1.xp_threshold ÷ L1.requirements[0].threshold.

-- 1. family discriminator ------------------------------------------------------
alter table accolades add column if not exists family text;

-- Backfill for any non-reset environment (on a fresh db:reset the seed sets
-- family directly, since migrations run before seed on an empty table).
update accolades set family = case
  when key like 'movie_critic%' then 'movie_critic'
  when key like 'book_worm%' then 'book_worm'
  when key like 'food_connoisseur%' then 'food_connoisseur'
  when key like 'list_maker%' then 'list_maker'
  when key like 'trusted_reviewer%' then 'trusted_reviewer'
  when key like 'hidden_gem_finder%' then 'hidden_gem_finder'
  else split_part(key, '_l', 1)
end
where family is null;

create index if not exists accolades_family_level_idx on accolades (family, level);

-- 2. rule-kind helpers ---------------------------------------------------------

-- Count the user's qualifying actions for a single requirement. SECURITY DEFINER
-- so it counts ALL of the user's own rows regardless of RLS (recalc is for the
-- acting/affected user themselves).
create or replace function accolade_requirement_count(p_user uuid, p_req jsonb)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_kind text := p_req->>'kind';
  v_count integer := 0;
begin
  if v_kind = 'rate_count' then
    select count(*) into v_count
      from ratings r join items i on i.id = r.item_id
      where r.user_id = p_user and i.category = (p_req->>'category');
  elsif v_kind = 'rate_count_any' then
    select count(*) into v_count
      from ratings r join items i on i.id = r.item_id
      where r.user_id = p_user
        and i.category in (select jsonb_array_elements_text(p_req->'categories'));
  elsif v_kind = 'review_count' then
    select count(*) into v_count
      from ratings r join items i on i.id = r.item_id
      where r.user_id = p_user and i.category = (p_req->>'category')
        and r.review_text is not null and length(btrim(r.review_text)) > 0;
  elsif v_kind = 'ranking_count' then
    select count(*) into v_count from rankings where user_id = p_user;
  elsif v_kind = 'saves_received_from_friends' then
    select count(*) into v_count from saves s
      where s.source_user_id = p_user and are_friends(s.user_id, p_user);
  elsif v_kind = 'saves_on_low_global_items' then
    select count(*) into v_count
      from saves s join item_stats ist on ist.item_id = s.target_id
      where s.source_user_id = p_user and s.target_type = 'item'
        and ist.rating_count < (p_req->>'low_threshold_count')::int;
  else
    v_count := 0;
  end if;
  return v_count;
end;
$$;

-- A human label for the detail-screen requirement checklist (project K4).
create or replace function accolade_req_label(p_req jsonb)
returns text
language sql
immutable
as $$
  select case p_req->>'kind'
    when 'rate_count' then 'Rate ' || (p_req->>'category') || 's'
    when 'rate_count_any' then
      'Rate ' ||
      array_to_string(array(select jsonb_array_elements_text(p_req->'categories')), ' or ') || 's'
    when 'review_count' then 'Write ' || (p_req->>'category') || ' reviews'
    when 'ranking_count' then 'Create lists'
    when 'saves_received_from_friends' then 'Saves from friends'
    when 'saves_on_low_global_items' then 'Saves on hidden gems'
    else p_req->>'kind'
  end;
$$;

-- 3. the synchronous evaluator -------------------------------------------------
create or replace function recalculate_accolades(p_user uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_family text;
  v_anchor_id uuid;
  v_anchor_name text;
  v_anchor_rule jsonb;
  v_max_level int;
  v_earned_level int;
  v_stored_level int;
  v_primary_req jsonb;
  v_xp_per_unit numeric;
  v_primary_count int;
  v_progress int;
  v_next_threshold int;
  v_l1_threshold int;
  v_l1_xp int;
  lvl record;
  req jsonb;
  v_all_met boolean;
  v_l int;
  v_level_accolade_id uuid;
begin
  for v_family in select distinct family from accolades where family is not null
  loop
    select id, name, rule into v_anchor_id, v_anchor_name, v_anchor_rule
      from accolades where family = v_family and level = 1 limit 1;
    if v_anchor_id is null then continue; end if;

    select max(level) into v_max_level from accolades where family = v_family;

    -- L1 primary requirement → xp_per_unit + current XP
    v_primary_req := v_anchor_rule->'requirements'->0;
    v_l1_xp := (v_anchor_rule->>'xp_threshold')::int;
    v_l1_threshold := (v_primary_req->>'threshold')::int;
    if v_l1_threshold is null or v_l1_threshold = 0 then
      v_xp_per_unit := 0;
    else
      v_xp_per_unit := v_l1_xp::numeric / v_l1_threshold::numeric;
    end if;
    v_primary_count := accolade_requirement_count(p_user, v_primary_req);
    v_progress := floor(v_primary_count * v_xp_per_unit)::int;

    -- earned level = highest contiguous level whose every requirement is met
    v_earned_level := 0;
    for lvl in select level, rule from accolades where family = v_family order by level asc
    loop
      v_all_met := true;
      for req in select jsonb_array_elements(lvl.rule->'requirements')
      loop
        if accolade_requirement_count(p_user, req) < (req->>'threshold')::int then
          v_all_met := false;
        end if;
      end loop;
      if v_all_met and lvl.level = v_earned_level + 1 then
        v_earned_level := lvl.level;
      end if;
    end loop;

    -- next-level XP target (the current/max level's threshold when maxed)
    select (rule->>'xp_threshold')::int into v_next_threshold
      from accolades where family = v_family and level = least(v_earned_level + 1, v_max_level);

    -- stored earned level (0 if no row)
    select level into v_stored_level
      from user_accolades where user_id = p_user and accolade_id = v_anchor_id;
    if v_stored_level is null then v_stored_level := 0; end if;

    -- upsert the family-anchored row
    insert into user_accolades (user_id, accolade_id, progress, threshold, level, earned_at, updated_at)
    values (p_user, v_anchor_id, v_progress, v_next_threshold, v_earned_level,
            case when v_earned_level >= 1 then now() else null end, now())
    on conflict (user_id, accolade_id) do update
      set progress = excluded.progress,
          threshold = excluded.threshold,
          level = excluded.level,
          earned_at = case
            when excluded.level >= 1 and user_accolades.earned_at is null then now()
            when excluded.level = 0 then null
            else user_accolades.earned_at end,
          updated_at = now();

    -- side effects: one earned_accolade activity + one accolade_earned
    -- notification per newly-crossed level, guarded by not-exists (idempotent).
    if v_earned_level > v_stored_level then
      for v_l in (v_stored_level + 1) .. v_earned_level loop
        select id into v_level_accolade_id
          from accolades where family = v_family and level = v_l;

        insert into activity_events (actor_id, verb, target_type, target_id, visibility, metadata)
        select p_user, 'earned_accolade', 'accolade', v_level_accolade_id, 'public',
               jsonb_build_object('level', v_l, 'family', v_family)
        where not exists (
          select 1 from activity_events
          where actor_id = p_user and verb = 'earned_accolade' and target_id = v_level_accolade_id
        );

        insert into notifications (recipient_id, actor_id, type, target_type, target_id, metadata)
        select p_user, null, 'accolade_earned', 'accolade', v_level_accolade_id,
               jsonb_build_object('level', v_l, 'family', v_family, 'name', v_anchor_name)
        where not exists (
          select 1 from notifications
          where recipient_id = p_user and type = 'accolade_earned'
            and target_id = v_level_accolade_id
        );
      end loop;
    end if;
  end loop;
end;
$$;

-- 4. reads ---------------------------------------------------------------------

-- The overview grid (project K5). Driven by the L1 definitions left-joined to the
-- target's progress, so every family shows even with no user_accolades row yet.
-- Public identity: counts/levels only. (p_viewer reserved for future scoping.)
create or replace function accolade_overview(p_viewer uuid, p_target uuid)
returns table (
  family text,
  name text,
  icon_key text,
  level int,
  max_level int,
  earned boolean,
  progress int,
  threshold int
)
language sql
stable
security definer
set search_path = public
as $$
  select
    a1.family,
    a1.name,
    a1.icon_key,
    coalesce(ua.level, 0)::int,
    (select max(a2.level) from accolades a2 where a2.family = a1.family)::int,
    (coalesce(ua.level, 0) >= 1),
    coalesce(ua.progress, 0)::int,
    coalesce(ua.threshold, (a1.rule->>'xp_threshold')::int)::int
  from accolades a1
  left join user_accolades ua on ua.user_id = p_target and ua.accolade_id = a1.id
  where a1.level = 1 and a1.family is not null
  order by a1.family;
$$;

-- The detail document (project K4): current level + XP + the next level's
-- requirement checklist (have/need) + recent milestones + next-level reward.
create or replace function accolade_detail(p_viewer uuid, p_target uuid, p_family text)
returns table (
  family text,
  name text,
  icon_key text,
  level int,
  max_level int,
  progress int,
  threshold int,
  next_level_reward text,
  requirements jsonb,
  recent_milestones jsonb
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_anchor accolades%rowtype;
  v_max int;
  v_level int;
  v_progress int;
  v_threshold int;
  v_target_level int;
  v_target_rule jsonb;
  v_reqs jsonb;
  v_miles jsonb;
  v_reward text;
begin
  select a.* into v_anchor from accolades a where a.family = p_family and a.level = 1;
  if not found then return; end if;

  select max(a.level) into v_max from accolades a where a.family = p_family;

  select ua.level, ua.progress, ua.threshold
    into v_level, v_progress, v_threshold
    from user_accolades ua where ua.user_id = p_target and ua.accolade_id = v_anchor.id;
  if v_level is null then
    v_level := 0; v_progress := 0; v_threshold := (v_anchor.rule->>'xp_threshold')::int;
  end if;

  v_target_level := least(v_level + 1, v_max);
  select a.rule into v_target_rule from accolades a where a.family = p_family and a.level = v_target_level;

  select coalesce(jsonb_agg(jsonb_build_object(
           'label', accolade_req_label(req.value),
           'have', accolade_requirement_count(p_target, req.value),
           'need', (req.value->>'threshold')::int)), '[]'::jsonb)
    into v_reqs
  from jsonb_array_elements(v_target_rule->'requirements') as req(value);

  select coalesce(jsonb_agg(jsonb_build_object(
           'level', (ae.metadata->>'level')::int,
           'earnedAt', ae.created_at) order by ae.created_at desc), '[]'::jsonb)
    into v_miles
  from activity_events ae
  where ae.actor_id = p_target and ae.verb = 'earned_accolade'
    and ae.target_id in (select a.id from accolades a where a.family = p_family);

  v_reward := v_anchor.name || ' L' || v_target_level::text || ' badge';

  return query select
    p_family, v_anchor.name, v_anchor.icon_key, v_level, v_max,
    v_progress, v_threshold, v_reward, v_reqs, v_miles;
end;
$$;

-- Percentile rank by Σ-earned-levels against all-users and friends cohorts
-- (project K6). NULL per cohort when fewer than 10 users have ≥ 1 earned accolade.
create or replace function accolade_percentiles(p_target uuid)
returns table (all_pct numeric, friends_pct numeric)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_target_count int;
  v_all_cohort int;
  v_all_ge int;
  v_fr_cohort int;
  v_fr_ge int;
  v_all numeric := null;
  v_fr numeric := null;
begin
  select coalesce(sum(level), 0) into v_target_count
    from user_accolades where user_id = p_target and level >= 1;

  -- all users with ≥ 1 earned accolade
  with counts as (
    select user_id, sum(level) as c from user_accolades where level >= 1 group by user_id
  )
  select count(*), count(*) filter (where c >= v_target_count)
    into v_all_cohort, v_all_ge from counts;
  if v_all_cohort >= 10 and v_target_count > 0 then
    v_all := round(100.0 * v_all_ge / v_all_cohort, 0);
  end if;

  -- the target + their accepted friends, with ≥ 1 earned accolade
  with counts as (
    select ua.user_id, sum(ua.level) as c
    from user_accolades ua
    where ua.level >= 1
      and (ua.user_id = p_target or are_friends(ua.user_id, p_target))
    group by ua.user_id
  )
  select count(*), count(*) filter (where c >= v_target_count)
    into v_fr_cohort, v_fr_ge from counts;
  if v_fr_cohort >= 10 and v_target_count > 0 then
    v_fr := round(100.0 * v_fr_ge / v_fr_cohort, 0);
  end if;

  return query select v_all, v_fr;
end;
$$;

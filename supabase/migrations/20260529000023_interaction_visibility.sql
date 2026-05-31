-- 0023 — Phase 5: visibility-aware reads for the interaction tables.
--
-- Baseline RLS (0014) left `comments` world-readable (`comments_select_all`) and
-- `reactions` with NO policy at all (the table was created in 0010 but RLS was
-- never enabled). The feed + post detail read comments and reactions, so Phase 5
-- closes both gaps with a polymorphic visibility predicate that delegates to the
-- Phase-4 `can_view` (migration 0022). `saves` SELECT stays owner-only — saves
-- are private; only the aggregate count is exposed (computed server-side).
--
-- ACCEPTANCE P5f (privacy), P5j (comment visibility), P5u (RLS rewrite).
-- Mirrors the Phase-2 `media_visible_to` / Phase-4 `can_view` pattern
-- (STABLE SECURITY DEFINER, pinned search_path) so the predicates run regardless
-- of the caller's RLS and Phase 11 still owns the full audit + CI gate.

-- target_owner — resolve the owning user of a polymorphic interaction target.
-- Used by the Phase-5 notification triggers (0024). NULL when the target is
-- missing or of an unknown type.
create or replace function target_owner(p_target_type text, p_target_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_owner uuid;
begin
  if p_target_type = 'rating' then
    select user_id into v_owner from ratings where id = p_target_id;
  elsif p_target_type = 'ranking' then
    select user_id into v_owner from rankings where id = p_target_id;
  elsif p_target_type = 'activity_event' then
    select actor_id into v_owner from activity_events where id = p_target_id;
  elsif p_target_type = 'comment' then
    select user_id into v_owner from comments where id = p_target_id;
  end if;
  return v_owner;
end;
$$;

-- can_view_target — true iff `viewer` may see a polymorphic target. Resolves the
-- target to its (owner, visibility) and delegates to can_view. A `comment`
-- target resolves to the comment's own target (the root post), so a heart on a
-- comment / a reply read is scoped to the post's visibility. SECURITY DEFINER so
-- it can be used inside the `comments` / `reactions` SELECT policies without RLS
-- recursion.
create or replace function can_view_target(viewer uuid, p_target_type text, p_target_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_vis text;
  c_target_type text;
  c_target_id uuid;
begin
  if p_target_type = 'rating' then
    select user_id, visibility into v_owner, v_vis from ratings where id = p_target_id;
  elsif p_target_type = 'ranking' then
    select user_id, visibility into v_owner, v_vis from rankings where id = p_target_id;
  elsif p_target_type = 'activity_event' then
    select actor_id, visibility into v_owner, v_vis from activity_events where id = p_target_id;
  elsif p_target_type = 'comment' then
    select target_type, target_id into c_target_type, c_target_id
      from comments where id = p_target_id;
    if c_target_type is null then
      return false;
    end if;
    return can_view_target(viewer, c_target_type, c_target_id);
  else
    return false;
  end if;
  if v_owner is null then
    return false; -- target missing
  end if;
  return can_view(viewer, v_owner, v_vis);
end;
$$;

-- reactions: enable RLS (gap from 0014) + visibility-aware SELECT + owner modify.
alter table reactions enable row level security;

drop policy if exists reactions_select_visible on reactions;
create policy reactions_select_visible on reactions
  for select
  using (can_view_target((select auth.uid()), target_type, target_id));

drop policy if exists reactions_modify_owner on reactions;
create policy reactions_modify_owner on reactions
  for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- comments: replace the world-readable SELECT policy with a visibility-aware one
-- (still hides soft-deleted rows). Owner-modify policy (0014) is unchanged.
drop policy if exists comments_select_all on comments;
drop policy if exists comments_select_visible on comments;
create policy comments_select_visible on comments
  for select
  using (
    deleted_at is null
    and can_view_target((select auth.uid()), target_type, target_id)
  );

-- 0028 — Phase 7: the rankings write path + the friends-visibility RLS rewrite.
--
-- Three additive changes over the Phase-1 rankings schema (0008):
--
--   1. `source_ranking_title` — a clone-time snapshot of the source list's title.
--      The `source_ranking_id` FK is `ON DELETE SET NULL` (0008), so once a source
--      is deleted a clone can't otherwise tell it ever had one. The snapshot drives
--      the "original deleted" tombstone (ACCEPTANCE P7j / project H4 edge).
--
--   2. RLS rewrite — baseline 0014 left `rankings` / `ranking_items` SELECT
--      **public-or-owner only**, so `friends`-visibility lists were unreadable by
--      accepted friends. Rewrite both to `can_view` (mirrors the Phase-4 ratings /
--      activity_events rewrite in 0022). Headline privacy change (P7h / project
--      H5/M2); Phase 11 still owns the full RLS audit + CI gate.
--
--   3. `sync_ranking_activity` — keep exactly one `created_list` activity_events
--      row per ranking, in a DB trigger (parallel to `sync_rating_activity`, 0019)
--      so the feed event + its visibility are guaranteed regardless of which path
--      writes the ranking, and so the invariant is provable in SQL (P7b). The
--      `activity_events.ranking_id` FK is `ON DELETE CASCADE` (0009), so a ranking
--      delete removes its event automatically — no DELETE branch needed.

-- 1. Tombstone snapshot column ------------------------------------------------
alter table rankings add column if not exists source_ranking_title text;

-- 2. RLS rewrite: public-or-owner -> can_view --------------------------------
drop policy if exists rankings_select_public_or_owner on rankings;
drop policy if exists rankings_select_visible on rankings;
create policy rankings_select_visible on rankings
  for select
  using (can_view((select auth.uid()), user_id, visibility));

drop policy if exists ranking_items_select_via_parent on ranking_items;
drop policy if exists ranking_items_select_visible on ranking_items;
create policy ranking_items_select_visible on ranking_items
  for select
  using (
    exists (
      select 1 from rankings r
      where r.id = ranking_items.ranking_id
        and can_view((select auth.uid()), r.user_id, r.visibility)
    )
  );

-- 3. One created_list activity_events row per ranking -------------------------
-- SECURITY DEFINER + pinned search_path: the actor_id is taken from the ranking
-- row (not auth.uid()), and the event insert must run regardless of caller RLS
-- (the edge function writes with the service role; psql fixtures write as the
-- table owner). Mirrors sync_rating_activity (0019).
create or replace function sync_ranking_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into activity_events (actor_id, verb, target_type, target_id, ranking_id, visibility)
    values (new.user_id, 'created_list', 'ranking', new.id, new.id, new.visibility);
    return new;

  elsif tg_op = 'UPDATE' then
    -- Mirror a visibility change onto the feed event; one event per ranking, no
    -- second row, and no churn on title/description-only edits.
    if new.visibility is distinct from old.visibility then
      update activity_events
        set visibility = new.visibility
        where ranking_id = new.id and verb = 'created_list';
    end if;
    return new;
  end if;

  return null;
end;
$$;

drop trigger if exists rankings_sync_activity on rankings;
create trigger rankings_sync_activity
  after insert or update on rankings
  for each row
  execute function sync_ranking_activity();

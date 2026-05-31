-- 0019 — Phase 3: the rating write path, owned by the database.
--
-- On every rating INSERT/UPDATE/DELETE the server must, synchronously (§5 data
-- flow): keep exactly one activity_events row per rating in sync, and recompute
-- item_stats + user_stats. Doing this in triggers (rather than in the edge
-- function) guarantees the invariants regardless of which path writes a rating
-- and makes them provable by SQL alone — no served function required.
-- ACCEPTANCE P3g, P3h, P3l. RISKS: "Concurrent rating writes", "Stats drift".
--
-- All functions are SECURITY DEFINER with a pinned search_path so the
-- activity_events insert and the stats upserts run regardless of the caller's
-- RLS (the actor_id is taken from the rating row, not auth.uid()).

-- Recompute denormalized item counters from the ratings rows for one item.
-- An empty set yields rating_count = 0 / rating_avg = NULL (post-delete state).
create or replace function recompute_item_stats(p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into item_stats (item_id, rating_count, rating_avg, review_count, updated_at)
  select
    p_item_id,
    count(*),
    round(avg(rating_value), 2),
    count(*) filter (where review_text is not null and length(btrim(review_text)) > 0),
    now()
  from ratings
  where item_id = p_item_id
  on conflict (item_id) do update set
    rating_count = excluded.rating_count,
    rating_avg = excluded.rating_avg,
    review_count = excluded.review_count,
    updated_at = excluded.updated_at;
end;
$$;

-- Recompute the actor's rating/review counters. Leaves the Phase 5/7-owned
-- counters (likes_received, saves_received, comment_count, ranking_count) intact.
create or replace function recompute_user_stats(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into user_stats (user_id, rating_count, review_count, updated_at)
  select
    p_user_id,
    count(*),
    count(*) filter (where review_text is not null and length(btrim(review_text)) > 0),
    now()
  from ratings
  where user_id = p_user_id
  on conflict (user_id) do update set
    rating_count = excluded.rating_count,
    review_count = excluded.review_count,
    updated_at = excluded.updated_at;
end;
$$;

-- Keep one activity_events row per rating in sync, then recompute stats.
--   INSERT -> create one event (verb 'rated', or 'reviewed' when a review is set)
--   UPDATE -> update that event's verb/visibility (no second row; re-rate via
--             `on conflict do update` fires this branch)
--   DELETE -> remove the event
create or replace function sync_rating_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_verb text;
begin
  if tg_op = 'INSERT' then
    v_verb := case
      when new.review_text is not null and length(btrim(new.review_text)) > 0 then 'reviewed'
      else 'rated'
    end;
    insert into activity_events (actor_id, verb, target_type, target_id, item_id, visibility)
    values (new.user_id, v_verb, 'rating', new.id, new.item_id, new.visibility);
    perform recompute_item_stats(new.item_id);
    perform recompute_user_stats(new.user_id);
    return new;

  elsif tg_op = 'UPDATE' then
    v_verb := case
      when new.review_text is not null and length(btrim(new.review_text)) > 0 then 'reviewed'
      else 'rated'
    end;
    update activity_events
      set verb = v_verb, visibility = new.visibility, item_id = new.item_id
      where target_type = 'rating' and target_id = new.id;
    if new.item_id is distinct from old.item_id then
      perform recompute_item_stats(old.item_id);
    end if;
    perform recompute_item_stats(new.item_id);
    perform recompute_user_stats(new.user_id);
    return new;

  elsif tg_op = 'DELETE' then
    delete from activity_events where target_type = 'rating' and target_id = old.id;
    perform recompute_item_stats(old.item_id);
    perform recompute_user_stats(old.user_id);
    return old;
  end if;

  return null;
end;
$$;

drop trigger if exists ratings_sync_activity on ratings;
create trigger ratings_sync_activity
  after insert or update or delete on ratings
  for each row
  execute function sync_rating_activity();

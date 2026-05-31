-- 0014 — Baseline Row Level Security. Phase 1 only **enables** RLS on the
-- visibility-sensitive tables and installs conservative starter policies
-- (owner-only writes; public reads for public rows; owner reads for own
-- rows). Friend-aware visibility lands with the friend graph in Phase 4;
-- the full audit + CI regression suite lands in Phase 11.
--
-- ACCEPTANCE link: P1k. RISKS link: project RISKS "Supabase RLS regression".

-- ratings ---------------------------------------------------------------------
alter table ratings enable row level security;

create policy ratings_select_public_or_owner on ratings
  for select
  using (visibility = 'public' or user_id = (select auth.uid()));

create policy ratings_modify_owner on ratings
  for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- rankings --------------------------------------------------------------------
alter table rankings enable row level security;

create policy rankings_select_public_or_owner on rankings
  for select
  using (visibility = 'public' or user_id = (select auth.uid()));

create policy rankings_modify_owner on rankings
  for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ranking_items ---------------------------------------------------------------
alter table ranking_items enable row level security;

create policy ranking_items_select_via_parent on ranking_items
  for select
  using (
    exists (
      select 1 from rankings r
      where r.id = ranking_items.ranking_id
        and (r.visibility = 'public' or r.user_id = (select auth.uid()))
    )
  );

create policy ranking_items_modify_owner on ranking_items
  for all
  using (
    exists (
      select 1 from rankings r
      where r.id = ranking_items.ranking_id
        and r.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from rankings r
      where r.id = ranking_items.ranking_id
        and r.user_id = (select auth.uid())
    )
  );

-- activity_events -------------------------------------------------------------
alter table activity_events enable row level security;

create policy activity_events_select_public_or_owner on activity_events
  for select
  using (visibility = 'public' or actor_id = (select auth.uid()));

create policy activity_events_modify_owner on activity_events
  for all
  using (actor_id = (select auth.uid()))
  with check (actor_id = (select auth.uid()));

-- comments --------------------------------------------------------------------
alter table comments enable row level security;

create policy comments_select_all on comments
  for select
  using (deleted_at is null);

create policy comments_modify_owner on comments
  for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- saves -----------------------------------------------------------------------
alter table saves enable row level security;

create policy saves_select_owner on saves
  for select
  using (user_id = (select auth.uid()));

create policy saves_modify_owner on saves
  for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- media_assets ----------------------------------------------------------------
alter table media_assets enable row level security;

create policy media_assets_select_owner on media_assets
  for select
  using (owner_id = (select auth.uid()));

create policy media_assets_modify_owner on media_assets
  for all
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- media_attachments -----------------------------------------------------------
alter table media_attachments enable row level security;

create policy media_attachments_select_owner on media_attachments
  for select
  using (owner_id = (select auth.uid()));

create policy media_attachments_modify_owner on media_attachments
  for all
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

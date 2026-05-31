-- 0017 — Phase 2: the single media authorization predicate + a tightened
-- media_attachments insert policy. ACCEPTANCE P2c, P2k, P2n, P2o, P2p, P2q.
--
-- `media_visible_to(viewer, media_asset_id)` is the one source of truth for
-- "can this viewer receive a URL for this media asset?". Both the SQL tests
-- (scripts/test-media-rls.sql) and the `media` edge function (GET /media/:id)
-- call it. It is SECURITY DEFINER so it can evaluate the asset's attached
-- targets (ratings/rankings) and the friend graph regardless of the caller's
-- own RLS, with a pinned search_path.

create or replace function media_visible_to(viewer uuid, p_media_asset_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_owner uuid;
begin
  select owner_id into v_owner
  from media_assets
  where id = p_media_asset_id and deleted_at is null;

  -- Missing or soft-deleted asset is visible to nobody.
  if v_owner is null then
    return false;
  end if;

  -- The owner can always see their own asset.
  if v_owner = viewer then
    return true;
  end if;

  -- Otherwise: visible if ANY attached target is viewable by `viewer`.
  -- Effective visibility/owner is resolved per target type:
  --   rating       -> ratings.visibility / ratings.user_id
  --   ranking      -> rankings.visibility / rankings.user_id
  --   ranking_item -> parent ranking's visibility / user_id
  --   profile/item/comment -> treated as public (Phase 5 refines comment)
  return exists (
    select 1
    from media_attachments ma
    join media_assets a on a.id = ma.media_asset_id
    left join ratings r on ma.target_type = 'rating' and r.id = ma.target_id
    left join rankings rk on ma.target_type = 'ranking' and rk.id = ma.target_id
    left join ranking_items ri on ma.target_type = 'ranking_item' and ri.id = ma.target_id
    left join rankings rkp on rkp.id = ri.ranking_id
    cross join lateral (
      select
        case ma.target_type
          when 'rating' then r.visibility
          when 'ranking' then rk.visibility
          when 'ranking_item' then rkp.visibility
          else 'public'
        end as eff_vis,
        case ma.target_type
          when 'rating' then r.user_id
          when 'ranking' then rk.user_id
          when 'ranking_item' then rkp.user_id
          else null::uuid
        end as eff_owner
    ) eff
    where ma.media_asset_id = p_media_asset_id
      -- Non-owners never see a hidden asset, regardless of target visibility.
      and a.moderation_status not in ('rejected', 'flagged')
      and (
        (eff.eff_vis = 'public' and a.moderation_status = 'approved')
        or (
          eff.eff_vis = 'friends'
          and exists (
            select 1
            from friendships f
            where f.status = 'accepted'
              and (
                (f.requester_id = viewer and f.addressee_id = eff.eff_owner)
                or (f.requester_id = eff.eff_owner and f.addressee_id = viewer)
              )
          )
        )
        or (eff.eff_vis = 'private' and eff.eff_owner = viewer)
      )
  );
end;
$$;

-- Tighten the media_attachments insert path: the baseline (migration 0014) only
-- checked owner_id = auth.uid(), which would let a user attach an asset they do
-- not own by setting owner_id to themselves. Replace the FOR ALL owner policy
-- with split policies whose insert with_check also requires that the referenced
-- asset is owned by the inserter. ACCEPTANCE E3 / P2k.

drop policy media_attachments_modify_owner on media_attachments;

create policy media_attachments_insert_owner_and_asset on media_attachments
  for insert
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from media_assets a
      where a.id = media_attachments.media_asset_id
        and a.owner_id = (select auth.uid())
    )
  );

create policy media_attachments_update_owner on media_attachments
  for update
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy media_attachments_delete_owner on media_attachments
  for delete
  using (owner_id = (select auth.uid()));

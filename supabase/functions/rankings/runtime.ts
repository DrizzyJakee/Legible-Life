// Concrete Supabase-backed implementation of the rankings ports. EXCLUDED from
// `tsc -p functions/tsconfig.json` (Deno + supabase-js runtime only); exercised
// by the manual `M-lists-e2e` check. Types are intentionally loose — the
// typechecked contract is in ./types.ts + ./handlers.ts. The created_list event,
// the transactional reorder, the clone, and the hub scoping are DB-owned
// (0028/0029); this file authorizes ownership/visibility and hydrates DTOs.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { dispatchPushes } from '../notifications/runtime.ts';
import type {
  AuthedUser,
  CreateRankingArgs,
  RankingItemInputArg,
  RankingsDbGateway,
  UpdateRankingArgs,
} from './types.ts';

type SupabaseClient = ReturnType<typeof createClient>;

/**
 * Best-effort synchronous accolade recalc for the affected user (project K2,
 * Phase 9) — the list creator (List Maker). A failure must NOT fail the list write.
 */
async function recalcAccolades(client: SupabaseClient, userId: string): Promise<void> {
  try {
    await client.rpc('recalculate_accolades', { p_user: userId });
  } catch (_e) {
    // swallow — the ranking already committed.
  }
  // Phase 10: drain any accolade_earned push the recalc just created (project L3).
  await dispatchPushes(client, userId);
}

export async function getUserFromRequest(
  req: Request,
  supabaseUrl: string,
  serviceKey: string,
): Promise<AuthedUser | null> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return null;
  const token = authHeader.replace(/^Bearer\s+/i, '');
  const client = createClient(supabaseUrl, serviceKey);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id };
}

/** Structured-log captor (PII-safe — list_created carries no raw title/notes). */
export function makeRankingsCaptor() {
  return {
    capture(event: { name: string; properties: Record<string, unknown> }) {
      console.log(JSON.stringify({ analytics: event.name, ...event.properties }));
    },
  };
}

export function makeRankingsDbGateway(client: SupabaseClient): RankingsDbGateway {
  async function assetOwner(assetId: string): Promise<string | null> {
    const { data } = await client
      .from('media_assets')
      .select('owner_id')
      .eq('id', assetId)
      .is('deleted_at', null)
      .maybeSingle();
    return (data?.owner_id as string | undefined) ?? null;
  }

  async function rankingOwner(rankingId: string): Promise<string | null | undefined> {
    const { data } = await client
      .from('rankings')
      .select('user_id')
      .eq('id', rankingId)
      .maybeSingle();
    if (!data) return undefined; // not found
    return data.user_id as string;
  }

  function toPublicProfile(p: any): any {
    return {
      id: p.id,
      username: p.username,
      displayName: p.display_name,
      ...(p.avatar_url ? { avatarUrl: p.avatar_url } : {}),
      isCreator: !!p.is_creator,
      counts: { friends: 0, following: 0, ratings: 0, lists: 0 },
    };
  }

  async function attachCover(rankingId: string, ownerId: string, assetId: string): Promise<void> {
    await client
      .from('media_attachments')
      .delete()
      .eq('target_type', 'ranking')
      .eq('target_id', rankingId)
      .eq('role', 'cover');
    await client.from('media_attachments').insert({
      media_asset_id: assetId,
      owner_id: ownerId,
      target_type: 'ranking',
      target_id: rankingId,
      role: 'cover',
      sort_order: 0,
    });
    const { data: asset } = await client
      .from('media_assets')
      .select('bucket, object_key')
      .eq('id', assetId)
      .maybeSingle();
    if (asset) {
      const { data: pub } = client.storage.from(asset.bucket).getPublicUrl(asset.object_key);
      await client
        .from('rankings')
        .update({ cover_image_url: pub?.publicUrl ?? null, updated_at: new Date().toISOString() })
        .eq('id', rankingId);
    }
  }

  async function previewItems(rankingId: string): Promise<any[]> {
    const { data } = await client
      .from('ranking_items')
      .select('item_id, items(id, title, image_url)')
      .eq('ranking_id', rankingId)
      .order('position', { ascending: true })
      .limit(3);
    return ((data ?? []) as any[]).map((ri) => ({
      id: ri.items?.id ?? ri.item_id,
      title: ri.items?.title ?? '',
      ...(ri.items?.image_url ? { imageUrl: ri.items.image_url } : {}),
    }));
  }

  async function rankingItemCount(rankingId: string): Promise<number> {
    const { count } = await client
      .from('ranking_items')
      .select('id', { count: 'exact', head: true })
      .eq('ranking_id', rankingId);
    return count ?? 0;
  }

  async function rankingCounts(rankingId: string): Promise<{ saves: number; comments: number }> {
    const { count: saves } = await client
      .from('saves')
      .select('id', { count: 'exact', head: true })
      .eq('target_type', 'ranking')
      .eq('target_id', rankingId);
    const { data: evt } = await client
      .from('activity_events')
      .select('id')
      .eq('ranking_id', rankingId)
      .eq('verb', 'created_list')
      .maybeSingle();
    let comments = 0;
    if (evt?.id) {
      const { count: c } = await client
        .from('comments')
        .select('id', { count: 'exact', head: true })
        .eq('target_type', 'activity_event')
        .eq('target_id', evt.id)
        .is('deleted_at', null);
      comments = c ?? 0;
    }
    return { saves: saves ?? 0, comments };
  }

  async function hydrateSummaries(ids: string[]): Promise<any[]> {
    const out: any[] = [];
    for (const id of ids) {
      const { data: r } = await client
        .from('rankings')
        .select('id, title, user_id, cover_image_url, category, visibility')
        .eq('id', id)
        .maybeSingle();
      if (!r) continue;
      const { data: creator } = await client
        .from('profiles')
        .select('id, username, display_name, avatar_url, is_creator')
        .eq('id', r.user_id)
        .maybeSingle();
      const [counts, itemCount, items] = await Promise.all([
        rankingCounts(id),
        rankingItemCount(id),
        previewItems(id),
      ]);
      out.push({
        id: r.id,
        title: r.title,
        creator: toPublicProfile(
          creator ?? {
            id: r.user_id,
            username: 'unknown',
            display_name: 'Unknown',
            is_creator: false,
          },
        ),
        ...(r.cover_image_url ? { coverImageUrl: r.cover_image_url } : {}),
        previewItems: items,
        itemCount,
        ...(r.category ? { category: r.category } : {}),
        visibility: r.visibility,
        counts: { ...counts, shares: 0 },
      });
    }
    return out;
  }

  return {
    async createRanking(args: CreateRankingArgs): Promise<any> {
      if (args.coverMediaAssetId) {
        const owner = await assetOwner(args.coverMediaAssetId);
        if (owner !== args.userId) return { status: 'forbidden' };
      }
      const { count } = await client
        .from('rankings')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', args.userId);
      const isFirstList = (count ?? 0) === 0;

      const { data: r, error } = await client
        .from('rankings')
        .insert({
          user_id: args.userId,
          title: args.title,
          description: args.description ?? null,
          category: args.category ?? null,
          visibility: args.visibility,
        })
        .select('id, visibility, category')
        .single();
      if (error || !r) throw error ?? new Error('createRanking failed');

      if (args.items.length) {
        const rows = args.items.map((it: RankingItemInputArg, i: number) => ({
          ranking_id: r.id,
          item_id: it.itemId,
          position: i + 1,
          note: it.note ?? null,
        }));
        await client
          .from('ranking_items')
          .upsert(rows, { onConflict: 'ranking_id,item_id', ignoreDuplicates: true });
      }
      if (args.coverMediaAssetId) await attachCover(r.id, args.userId, args.coverMediaAssetId);

      await recalcAccolades(client, args.userId);

      return {
        status: 'created',
        rankingId: r.id,
        isFirstList,
        itemCount: args.items.length,
        visibility: r.visibility,
        category: r.category ?? null,
      };
    },

    async getDetail(viewerId: string, rankingId: string): Promise<any> {
      const { data: canView } = await client.rpc('can_view_target', {
        viewer: viewerId,
        p_target_type: 'ranking',
        p_target_id: rankingId,
      });
      if (canView !== true) return null;

      const { data: r } = await client
        .from('rankings')
        .select('*')
        .eq('id', rankingId)
        .maybeSingle();
      if (!r) return null;
      const { data: creator } = await client
        .from('profiles')
        .select('id, username, display_name, avatar_url, is_creator')
        .eq('id', r.user_id)
        .maybeSingle();

      const { data: ris } = await client
        .from('ranking_items')
        .select(
          'item_id, position, note, items(id, title, image_url, category, location_lat, location_lng)',
        )
        .eq('ranking_id', rankingId)
        .order('position', { ascending: true });
      const items = ((ris ?? []) as any[]).map((ri) => ({
        itemId: ri.item_id,
        position: ri.position,
        ...(ri.note ? { note: ri.note } : {}),
        title: ri.items?.title ?? '',
        ...(ri.items?.image_url ? { imageUrl: ri.items.image_url } : {}),
        category: ri.items?.category ?? 'other',
        ...(ri.items?.location_lat != null ? { locationLat: Number(ri.items.location_lat) } : {}),
        ...(ri.items?.location_lng != null ? { locationLng: Number(ri.items.location_lng) } : {}),
      }));

      const counts = await rankingCounts(rankingId);
      const { data: evt } = await client
        .from('activity_events')
        .select('id')
        .eq('ranking_id', rankingId)
        .eq('verb', 'created_list')
        .maybeSingle();
      let liked = false;
      if (evt?.id) {
        const { data: lk } = await client
          .from('reactions')
          .select('id')
          .eq('user_id', viewerId)
          .eq('target_type', 'activity_event')
          .eq('target_id', evt.id)
          .maybeSingle();
        liked = !!lk;
      }
      const { data: sv } = await client
        .from('saves')
        .select('id')
        .eq('user_id', viewerId)
        .eq('target_type', 'ranking')
        .eq('target_id', rankingId)
        .maybeSingle();

      let sourceRanking: any;
      let sourceDeleted = false;
      if (r.source_ranking_id) {
        const { data: src } = await client
          .from('rankings')
          .select('id, title')
          .eq('id', r.source_ranking_id)
          .maybeSingle();
        if (src) sourceRanking = { id: src.id, title: src.title };
        else sourceDeleted = true;
      } else if (r.source_ranking_title) {
        sourceDeleted = true; // FK nulled the id on source delete; snapshot remains
      }

      return {
        id: r.id,
        title: r.title,
        creator: toPublicProfile(
          creator ?? {
            id: r.user_id,
            username: 'unknown',
            display_name: 'Unknown',
            is_creator: false,
          },
        ),
        ...(r.description ? { description: r.description } : {}),
        ...(r.category ? { category: r.category } : {}),
        visibility: r.visibility,
        ...(r.cover_image_url ? { coverImageUrl: r.cover_image_url } : {}),
        activityEventId: evt?.id ?? '',
        counts: { ...counts, shares: 0 },
        items,
        viewerState: { isOwner: r.user_id === viewerId, liked, saved: !!sv },
        ...(sourceRanking ? { sourceRanking } : {}),
        sourceDeleted,
      };
    },

    async updateRanking(
      viewerId: string,
      rankingId: string,
      fields: UpdateRankingArgs,
    ): Promise<any> {
      const owner = await rankingOwner(rankingId);
      if (owner === undefined) return 'not_found';
      if (owner !== viewerId) return 'forbidden';
      if (fields.coverMediaAssetId) {
        const ao = await assetOwner(fields.coverMediaAssetId);
        if (ao !== viewerId) return 'forbidden';
      }
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (fields.title !== undefined) patch.title = fields.title;
      if (fields.description !== undefined) patch.description = fields.description;
      if (fields.category !== undefined) patch.category = fields.category;
      if (fields.visibility !== undefined) patch.visibility = fields.visibility;
      await client.from('rankings').update(patch).eq('id', rankingId);
      if (fields.coverMediaAssetId)
        await attachCover(rankingId, viewerId, fields.coverMediaAssetId);
      return 'ok';
    },

    async deleteRanking(viewerId: string, rankingId: string): Promise<any> {
      const owner = await rankingOwner(rankingId);
      if (owner === undefined) return 'not_found';
      if (owner !== viewerId) return 'forbidden';
      // Polymorphic cover attachments have no FK to rankings — remove them first;
      // the ranking delete cascades ranking_items + the created_list event.
      await client
        .from('media_attachments')
        .delete()
        .eq('target_type', 'ranking')
        .eq('target_id', rankingId);
      await client.from('rankings').delete().eq('id', rankingId);
      return 'ok';
    },

    async addItems(
      viewerId: string,
      rankingId: string,
      items: RankingItemInputArg[],
    ): Promise<any> {
      const owner = await rankingOwner(rankingId);
      if (owner === undefined) return 'not_found';
      if (owner !== viewerId) return 'forbidden';
      const { data: maxRow } = await client
        .from('ranking_items')
        .select('position')
        .eq('ranking_id', rankingId)
        .order('position', { ascending: false })
        .limit(1)
        .maybeSingle();
      let pos = (maxRow?.position as number | undefined) ?? 0;
      const rows = items.map((it) => ({
        ranking_id: rankingId,
        item_id: it.itemId,
        position: ++pos,
        note: it.note ?? null,
      }));
      await client
        .from('ranking_items')
        .upsert(rows, { onConflict: 'ranking_id,item_id', ignoreDuplicates: true });
      return 'ok';
    },

    async reorder(viewerId: string, rankingId: string, itemIds: string[]): Promise<any> {
      const owner = await rankingOwner(rankingId);
      if (owner === undefined) return 'not_found';
      const { error } = await client.rpc('reorder_ranking', {
        p_viewer: viewerId,
        p_ranking_id: rankingId,
        p_item_ids: itemIds,
      });
      if (error) {
        if (/owner/i.test(error.message)) return 'forbidden';
        if (/permutation/i.test(error.message)) return 'invalid';
        if (/not found/i.test(error.message)) return 'not_found';
        throw error;
      }
      return 'ok';
    },

    async makeMyVersion(viewerId: string, sourceId: string): Promise<any> {
      const { data: src } = await client
        .from('rankings')
        .select('id')
        .eq('id', sourceId)
        .maybeSingle();
      if (!src) return { status: 'not_found' };
      const { data: newId, error } = await client.rpc('make_my_version', {
        p_viewer: viewerId,
        p_source_id: sourceId,
      });
      if (error) {
        if (/not viewable/i.test(error.message)) return { status: 'forbidden' };
        if (/not found/i.test(error.message)) return { status: 'not_found' };
        throw error;
      }
      // A clone is a list event for the viewer (List Maker, project K2).
      await recalcAccolades(client, viewerId);
      return { status: 'created', rankingId: newId as string };
    },

    async hub(viewerId: string, tab: string, limit: number): Promise<any> {
      const { data, error } = await client.rpc('rankings_hub', {
        viewer: viewerId,
        p_tab: tab,
        lim: limit,
      });
      if (error) throw error;
      return hydrateSummaries(((data ?? []) as any[]).map((r) => r.id));
    },

    async featuredByLegible(viewerId: string, limit: number): Promise<any> {
      const { data, error } = await client.rpc('featured_legible_lists', {
        viewer: viewerId,
        lim: limit,
      });
      if (error) throw error;
      return hydrateSummaries(((data ?? []) as any[]).map((r) => r.id));
    },
  };
}

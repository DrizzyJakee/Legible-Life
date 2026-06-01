// Concrete Supabase-backed implementations of the profiles ports. EXCLUDED from
// `tsc -p functions/tsconfig.json` (Deno + supabase-js runtime only); exercised
// by the manual `M-auth-e2e` check. Types are intentionally loose here — the
// typechecked contract is in ./types.ts and ./handlers.ts.

import { createClient } from 'npm:@supabase/supabase-js@2';

import type { Profile, PublicProfile } from '@legible/types';

import type { AuthedUser, ProfileUpsertFields, ProfilesDbGateway } from './types.ts';

type SupabaseClient = ReturnType<typeof createClient>;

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

async function countWhere(
  client: SupabaseClient,
  table: string,
  build: (q: any) => any,
): Promise<number> {
  const { count } = await build(client.from(table).select('*', { count: 'exact', head: true }));
  return count ?? 0;
}

// ---------------------------------------------------------------------------
// Phase 8 — profile-identity hydration. Top5/genres/lists/activity are computed
// by the migration-0030 can_view-scoped SQL functions; this runtime rpc-calls
// them and hydrates RankingSummary / FeedItem (the "SQL returns ids, runtime
// hydrates" pattern). runtime.ts is tsc-excluded, so types are loose.
// ---------------------------------------------------------------------------

const TOP5_SURFACE_ORDER = ['movies', 'albums', 'books', 'restaurants', 'date_spots'];
const TOP5_SURFACE_LABEL: Record<string, string> = {
  movies: 'Movies',
  albums: 'Albums',
  books: 'Books',
  restaurants: 'Restaurants',
  date_spots: 'Date Spots',
};
const TOP5_SURFACE_CATEGORIES: Record<string, string[]> = {
  movies: ['movie'],
  albums: ['album'],
  books: ['book'],
  restaurants: ['restaurant'],
  date_spots: ['bar', 'restaurant'],
};

/**
 * A structured-log analytics captor (mirrors search's makeSearchCaptor). The
 * real PostHog client lands in Phase 12; until then `profile_viewed` is a log.
 */
export function makeProfilesCaptor() {
  return {
    capture(event: { name: string; properties: unknown }): void {
      console.log(JSON.stringify({ analytics: event.name, properties: event.properties }));
    },
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

/** Hydrate RankingSummary[] (aligned to listRows order) for a single creator. */
async function hydrateRankingSummaries(
  client: SupabaseClient,
  listRows: Any[],
  creator: Any,
): Promise<Any[]> {
  const ids = listRows.map((r) => r.id);
  if (ids.length === 0) return [];
  const { data: rks } = await client
    .from('rankings')
    .select('id, title, cover_image_url, category, visibility')
    .in('id', ids);
  const rkMap = new Map((rks ?? []).map((r: Any) => [r.id, r]));
  const { data: ri } = await client
    .from('ranking_items')
    .select('ranking_id, position, items(id, title, image_url)')
    .in('ranking_id', ids)
    .order('position', { ascending: true });
  const previewMap = new Map<string, Any[]>();
  const itemCountMap = new Map<string, number>();
  for (const row of (ri ?? []) as Any[]) {
    itemCountMap.set(row.ranking_id, (itemCountMap.get(row.ranking_id) ?? 0) + 1);
    const arr = previewMap.get(row.ranking_id) ?? [];
    if (arr.length < 4 && row.items) {
      arr.push({
        id: row.items.id,
        title: row.items.title,
        ...(row.items.image_url ? { imageUrl: row.items.image_url } : {}),
      });
    }
    previewMap.set(row.ranking_id, arr);
  }
  const { data: events } = await client
    .from('activity_events')
    .select('id, ranking_id')
    .eq('verb', 'created_list')
    .in('ranking_id', ids);
  const evtByRanking = new Map((events ?? []).map((e: Any) => [e.ranking_id, e.id]));
  const out: Any[] = [];
  for (const lr of listRows) {
    const rk: Any = rkMap.get(lr.id);
    if (!rk) continue;
    const saves = await countWhere(client, 'saves', (q: Any) =>
      q.eq('target_type', 'ranking').eq('target_id', lr.id),
    );
    const evtId = evtByRanking.get(lr.id);
    const comments = evtId
      ? await countWhere(client, 'comments', (q: Any) =>
          q.eq('target_type', 'activity_event').eq('target_id', evtId).is('deleted_at', null),
        )
      : 0;
    out.push({
      id: rk.id,
      title: rk.title,
      creator,
      ...(rk.cover_image_url ? { coverImageUrl: rk.cover_image_url } : {}),
      previewItems: previewMap.get(lr.id) ?? [],
      itemCount: itemCountMap.get(lr.id) ?? 0,
      ...(rk.category ? { category: rk.category } : {}),
      visibility: rk.visibility,
      counts: { saves, comments, shares: 0 },
    });
  }
  return out;
}

/** Activity FeedItem hydration — single actor = the profile being viewed. */
async function hydrateActivity(client: SupabaseClient, rows: Any[], actor: Any): Promise<Any[]> {
  if (rows.length === 0) return [];
  const { data: evData } = await client
    .from('activity_events')
    .select('id, target_id, verb, metadata')
    .in(
      'id',
      rows.map((r) => r.id),
    );
  const events = new Map((evData ?? []).map((e: Any) => [e.id, e]));

  const itemIds = rows.filter((r) => r.type === 'rating' && r.item_id).map((r) => r.item_id);
  const ratingIds = rows
    .filter((r) => r.type === 'rating')
    .map((r) => events.get(r.id)?.target_id)
    .filter(Boolean);
  const rankingIds = rows
    .filter((r) => r.type === 'ranking' && r.ranking_id)
    .map((r) => r.ranking_id);
  const accoladeIds = rows
    .filter((r) => r.type === 'accolade')
    .map((r) => events.get(r.id)?.target_id)
    .filter(Boolean);

  const itemMap = new Map();
  if (itemIds.length) {
    const { data } = await client
      .from('items')
      .select('id, title, subtitle, category, image_url')
      .in('id', [...new Set(itemIds)]);
    for (const it of (data ?? []) as Any[]) itemMap.set(it.id, it);
  }
  const ratingMap = new Map();
  if (ratingIds.length) {
    const { data } = await client
      .from('ratings')
      .select('id, rating_value, review_text')
      .in('id', [...new Set(ratingIds)]);
    for (const r of (data ?? []) as Any[]) ratingMap.set(r.id, r);
  }
  const rankingMap = new Map();
  const rankingPreview = new Map<string, string[]>();
  const rankingCount = new Map<string, number>();
  if (rankingIds.length) {
    const { data } = await client
      .from('rankings')
      .select('id, title')
      .in('id', [...new Set(rankingIds)]);
    for (const rk of (data ?? []) as Any[]) rankingMap.set(rk.id, rk);
    const { data: ris } = await client
      .from('ranking_items')
      .select('ranking_id, position, items(title)')
      .in('ranking_id', [...new Set(rankingIds)])
      .order('position', { ascending: true });
    for (const row of (ris ?? []) as Any[]) {
      const arr = rankingPreview.get(row.ranking_id) ?? [];
      if (arr.length < 3 && row.items?.title) arr.push(row.items.title);
      rankingPreview.set(row.ranking_id, arr);
      rankingCount.set(row.ranking_id, (rankingCount.get(row.ranking_id) ?? 0) + 1);
    }
  }
  const accoladeMap = new Map();
  if (accoladeIds.length) {
    const { data } = await client
      .from('accolades')
      .select('id, key, name, icon_key')
      .in('id', [...new Set(accoladeIds)]);
    for (const ac of (data ?? []) as Any[]) accoladeMap.set(ac.id, ac);
  }

  const mediaMap = new Map<string, Any[]>();
  if (ratingIds.length) {
    const { data: atts } = await client
      .from('media_attachments')
      .select('media_asset_id, target_id, sort_order')
      .eq('target_type', 'rating')
      .eq('role', 'gallery')
      .in('target_id', [...new Set(ratingIds)])
      .order('sort_order', { ascending: true });
    const assetIds = (atts ?? []).map((a: Any) => a.media_asset_id);
    if (assetIds.length) {
      const { data: assets } = await client
        .from('media_assets')
        .select('id, bucket, object_key, blurhash, alt_text, width, height')
        .in('id', assetIds);
      const assetMap = new Map((assets ?? []).map((a: Any) => [a.id, a]));
      for (const att of (atts ?? []) as Any[]) {
        const a: Any = assetMap.get(att.media_asset_id);
        if (!a) continue;
        const preview = {
          id: a.id,
          url: client.storage.from(a.bucket).getPublicUrl(a.object_key).data.publicUrl,
          ...(a.width ? { width: a.width } : {}),
          ...(a.height ? { height: a.height } : {}),
          ...(a.blurhash ? { blurhash: a.blurhash } : {}),
          ...(a.alt_text ? { altText: a.alt_text } : {}),
        };
        const arr = mediaMap.get(att.target_id) ?? [];
        arr.push(preview);
        mediaMap.set(att.target_id, arr);
      }
    }
  }

  return rows.map((r) => {
    const ev = events.get(r.id);
    let payload: Any;
    if (r.type === 'rating') {
      const item: Any = itemMap.get(r.item_id) ?? {};
      const rating: Any = ratingMap.get(ev?.target_id) ?? {};
      const snippet =
        typeof rating.review_text === 'string' && rating.review_text.length > 0
          ? rating.review_text.slice(0, 200)
          : undefined;
      payload = {
        ratingId: ev?.target_id ?? r.item_id,
        itemId: r.item_id,
        itemTitle: item.title ?? 'Unknown item',
        ...(item.subtitle ? { itemSubtitle: item.subtitle } : {}),
        category: item.category ?? 'other',
        ratingValue: Number(rating.rating_value ?? 0),
        ...(snippet ? { reviewSnippet: snippet } : {}),
      };
    } else if (r.type === 'ranking') {
      const ranking: Any = rankingMap.get(r.ranking_id) ?? {};
      payload = {
        rankingId: r.ranking_id,
        title: ranking.title ?? 'Untitled list',
        previewItemTitles: rankingPreview.get(r.ranking_id) ?? [],
        itemCount: rankingCount.get(r.ranking_id) ?? 0,
      };
    } else {
      const ac: Any = accoladeMap.get(ev?.target_id) ?? {};
      payload = {
        accoladeKey: ac.key ?? 'accolade',
        name: ac.name ?? 'Accolade',
        level: Number(ev?.metadata?.level ?? 1),
        ...(ac.icon_key ? { iconKey: ac.icon_key } : {}),
      };
    }
    const ratingId = ev?.target_id;
    const preview = r.type === 'rating' && ratingId ? mediaMap.get(ratingId) : undefined;
    return {
      id: r.id,
      type: r.type,
      actor,
      createdAt: new Date(r.created_at).toISOString(),
      visibility: r.visibility,
      payload,
      ...(preview && preview.length ? { mediaPreview: preview } : {}),
      counts: { likes: r.likes, comments: r.comments, saves: r.saves },
      viewerState: { liked: r.viewer_liked, saved: r.viewer_saved, commented: r.viewer_commented },
    };
  });
}

export function makeProfilesDbGateway(client: SupabaseClient): ProfilesDbGateway {
  return {
    async getProfile(id: string): Promise<Profile | null> {
      const { data } = await client.from('profiles').select('*').eq('id', id).maybeSingle();
      return (data as Profile | null) ?? null;
    },

    async profileExists(id: string): Promise<boolean> {
      const { data } = await client.from('profiles').select('id').eq('id', id).maybeSingle();
      return data !== null;
    },

    async usernameTaken(username: string, excludeId: string): Promise<boolean> {
      const { data } = await client
        .from('profiles')
        .select('id')
        .eq('username', username)
        .neq('id', excludeId)
        .maybeSingle();
      return data !== null;
    },

    async upsertProfile(id: string, fields: ProfileUpsertFields): Promise<Profile> {
      const row: Record<string, unknown> = { id, updated_at: new Date().toISOString() };
      if (fields.username !== undefined) row.username = fields.username;
      if (fields.displayName !== undefined) row.display_name = fields.displayName;
      if (fields.bio !== undefined) row.bio = fields.bio;
      if (fields.defaultVisibility !== undefined) row.default_visibility = fields.defaultVisibility;
      const { data, error } = await client
        .from('profiles')
        .upsert(row, { onConflict: 'id' })
        .select('*')
        .single();
      if (error || !data) throw error ?? new Error('upsertProfile failed');
      return data as Profile;
    },

    async assetOwner(assetId: string): Promise<string | null> {
      const { data } = await client
        .from('media_assets')
        .select('owner_id')
        .eq('id', assetId)
        .is('deleted_at', null)
        .maybeSingle();
      return (data?.owner_id as string | undefined) ?? null;
    },

    async attachAvatar(ownerId: string, assetId: string): Promise<void> {
      await client
        .from('media_attachments')
        .delete()
        .eq('target_type', 'profile')
        .eq('target_id', ownerId)
        .eq('role', 'avatar');
      await client.from('media_attachments').insert({
        media_asset_id: assetId,
        owner_id: ownerId,
        target_type: 'profile',
        target_id: ownerId,
        role: 'avatar',
        sort_order: 0,
      });
      // Avatars are public; resolve a public rendition (or the original) URL.
      const { data: asset } = await client
        .from('media_assets')
        .select('bucket, object_key')
        .eq('id', assetId)
        .maybeSingle();
      let avatarUrl: string | null = null;
      if (asset) {
        const { data: rendition } = await client
          .from('media_renditions')
          .select('bucket, object_key')
          .eq('media_asset_id', assetId)
          .eq('kind', 'feed')
          .maybeSingle();
        const src = rendition ?? asset;
        avatarUrl = client.storage.from(src.bucket).getPublicUrl(src.object_key).data.publicUrl;
      }
      await client.from('profiles').update({ avatar_url: avatarUrl }).eq('id', ownerId);
    },

    async clearAvatar(ownerId: string): Promise<void> {
      await client
        .from('media_attachments')
        .delete()
        .eq('target_type', 'profile')
        .eq('target_id', ownerId)
        .eq('role', 'avatar');
      await client.from('profiles').update({ avatar_url: null }).eq('id', ownerId);
    },

    async getPublicProfile(username: string): Promise<PublicProfile | null> {
      const { data: p } = await client
        .from('profiles')
        .select('id, username, display_name, avatar_url, is_creator')
        .eq('username', username)
        .maybeSingle();
      if (!p) return null;
      const friends = await countWhere(client, 'friendships', (q) =>
        q.eq('status', 'accepted').or(`requester_id.eq.${p.id},addressee_id.eq.${p.id}`),
      );
      const following = await countWhere(client, 'follows', (q) => q.eq('follower_id', p.id));
      const ratings = await countWhere(client, 'ratings', (q) => q.eq('user_id', p.id));
      const lists = await countWhere(client, 'rankings', (q) => q.eq('user_id', p.id));
      return {
        id: p.id as string,
        username: p.username as string,
        displayName: p.display_name as string,
        ...(p.avatar_url ? { avatarUrl: p.avatar_url as string } : {}),
        isCreator: Boolean(p.is_creator),
        counts: { friends, following, ratings, lists },
      };
    },

    async getProfileView(viewer: string, username: string): Promise<Any> {
      const { data: p } = await client
        .from('profiles')
        .select('id, username, display_name, avatar_url, bio, is_creator, taste_tags')
        .eq('username', username)
        .maybeSingle();
      if (!p) return null;
      const targetId = p.id as string;

      const ratings = await countWhere(client, 'ratings', (q: Any) => q.eq('user_id', targetId));
      const lists = await countWhere(client, 'rankings', (q: Any) => q.eq('user_id', targetId));
      const followers = await countWhere(client, 'follows', (q: Any) =>
        q.eq('following_id', targetId),
      );
      const following = await countWhere(client, 'follows', (q: Any) =>
        q.eq('follower_id', targetId),
      );
      const friends = await countWhere(client, 'friendships', (q: Any) =>
        q.eq('status', 'accepted').or(`requester_id.eq.${targetId},addressee_id.eq.${targetId}`),
      );
      const { data: us } = await client
        .from('user_stats')
        .select('review_count')
        .eq('user_id', targetId)
        .maybeSingle();
      const reviews = (us?.review_count as number | undefined) ?? 0;

      const creator: Any = {
        id: p.id,
        username: p.username,
        displayName: p.display_name,
        ...(p.avatar_url ? { avatarUrl: p.avatar_url } : {}),
        isCreator: Boolean(p.is_creator),
        counts: { friends, following, ratings, lists },
      };

      const { data: t5rows } = await client.rpc('profile_top5', {
        p_viewer: viewer,
        p_target: targetId,
      });
      const top5 = TOP5_SURFACE_ORDER.map((surface) => {
        const rows = ((t5rows ?? []) as Any[]).filter((r) => r.surface === surface);
        return {
          surface,
          label: TOP5_SURFACE_LABEL[surface],
          curated: rows.length > 0 ? Boolean(rows[0].curated) : false,
          items: rows.map((r) => ({
            itemId: r.item_id,
            title: r.title ?? 'Unknown',
            ...(r.image_url ? { imageUrl: r.image_url } : {}),
            category: r.category,
            position: r.slot,
            ...(r.rating_value != null ? { ratingValue: Number(r.rating_value) } : {}),
          })),
        };
      });

      const { data: genres } = await client.rpc('profile_top_genres', {
        p_viewer: viewer,
        p_target: targetId,
      });
      const topGenres = ((genres ?? []) as Any[]).map((g) => ({
        label: g.label,
        pct: g.pct,
        kind: g.kind,
      }));

      const { data: listRows } = await client.rpc('profile_lists', {
        p_viewer: viewer,
        p_target: targetId,
      });
      const summaries = await hydrateRankingSummaries(client, (listRows ?? []) as Any[], creator);
      const featuredIds = new Set(
        ((listRows ?? []) as Any[]).filter((r) => r.is_featured_on_profile).map((r) => r.id),
      );
      const featuredLists = summaries.filter((s) => featuredIds.has(s.id));

      const { data: accs } = await client
        .from('user_accolades')
        .select('level, earned_at, accolades(key, name, icon_key)')
        .eq('user_id', targetId);
      const accolades = ((accs ?? []) as Any[]).map((a) => ({
        key: a.accolades?.key ?? 'accolade',
        name: a.accolades?.name ?? 'Accolade',
        level: a.level ?? 1,
        ...(a.accolades?.icon_key ? { iconKey: a.accolades.icon_key } : {}),
        earned: a.earned_at != null,
      }));

      return {
        id: p.id,
        username: p.username,
        displayName: p.display_name,
        ...(p.avatar_url ? { avatarUrl: p.avatar_url } : {}),
        ...(p.bio ? { bio: p.bio } : {}),
        isCreator: Boolean(p.is_creator),
        isOwnProfile: targetId === viewer,
        counts: { ratings, reviews, lists, followers, following, friends },
        tasteTags: (p.taste_tags as string[] | null) ?? [],
        top5,
        topGenres,
        featuredLists,
        lists: summaries,
        accolades,
      };
    },

    async getProfileActivity(
      viewer: string,
      username: string,
      limit: number,
      beforeCreatedAt: string | null,
      beforeId: string | null,
    ): Promise<Any> {
      const { data: p } = await client
        .from('profiles')
        .select('id, username, display_name, avatar_url, is_creator')
        .eq('username', username)
        .maybeSingle();
      if (!p) return null;
      const actor: Any = {
        id: p.id,
        username: p.username,
        displayName: p.display_name,
        ...(p.avatar_url ? { avatarUrl: p.avatar_url } : {}),
        isCreator: Boolean(p.is_creator),
        counts: { friends: 0, following: 0, ratings: 0, lists: 0 },
      };
      const { data, error } = await client.rpc('profile_activity', {
        p_viewer: viewer,
        p_target: p.id,
        lim: limit,
        before_ts: beforeCreatedAt,
        before_id: beforeId,
      });
      if (error) throw error;
      return await hydrateActivity(client, (data ?? []) as Any[], actor);
    },

    async setTop5(ownerId: string, surface: string, itemIds: string[]): Promise<void> {
      const allowed = TOP5_SURFACE_CATEGORIES[surface] ?? [];
      if (itemIds.length) {
        const { data: items } = await client.from('items').select('id, category').in('id', itemIds);
        const found = new Map(((items ?? []) as Any[]).map((i) => [i.id, i.category]));
        for (const id of itemIds) {
          const cat = found.get(id);
          if (!cat || !allowed.includes(cat as string)) {
            throw new Error(`item ${id} does not match surface ${surface}`);
          }
        }
      }
      await client.from('profile_top_items').delete().eq('user_id', ownerId).eq('surface', surface);
      if (itemIds.length) {
        const rows = itemIds.map((id, i) => ({
          user_id: ownerId,
          surface,
          item_id: id,
          position: i + 1,
        }));
        const { error } = await client.from('profile_top_items').insert(rows);
        if (error) throw error;
      }
    },

    async setTasteTags(ownerId: string, tags: string[]): Promise<void> {
      const { error } = await client
        .from('profiles')
        .update({ taste_tags: tags, updated_at: new Date().toISOString() })
        .eq('id', ownerId);
      if (error) throw error;
    },
  };
}

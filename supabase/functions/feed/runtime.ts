// Concrete Supabase-backed implementation of the feed ports. EXCLUDED from
// `tsc -p functions/tsconfig.json` (Deno + supabase-js); exercised by the manual
// `M-feed-e2e` check. The scoping/scoring/counts are done by the SECURITY DEFINER
// SQL functions (migration 0025); this file rpc-calls them and hydrates actor
// profiles + payloads + media previews ("SQL returns ids, runtime hydrates", the
// social.runtime pattern). Types are intentionally loose — the typechecked
// contract is in ./types.ts + ./handlers.ts.

import { createClient } from 'npm:@supabase/supabase-js@2';

import type { AuthedUser, FeedDbGateway, FeedPageQuery } from './types.ts';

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

const RPC_BY_TAB: Record<string, string> = {
  friends: 'feed_friends',
  following: 'feed_following',
  fyp: 'feed_fyp',
};

export function makeFeedDbGateway(client: SupabaseClient): FeedDbGateway {
  // Minimal public-profile shape for feed actors. Counts are zeroed here — the
  // feed card shows name/avatar only; the full profile counts are a Phase 8
  // surface, computed per-profile, not per-feed-card (avoids N+1).
  async function profilesByIds(ids: string[]): Promise<Map<string, any>> {
    const map = new Map<string, any>();
    const unique = [...new Set(ids)].filter(Boolean);
    if (unique.length === 0) return map;
    const { data } = await client
      .from('profiles')
      .select('id, username, display_name, avatar_url, is_creator')
      .in('id', unique);
    for (const p of data ?? []) map.set(p.id, p);
    return map;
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

  // Gallery media previews for a set of rating ids → MediaAssetPreview[] keyed by rating id.
  async function mediaByRatingIds(ratingIds: string[]): Promise<Map<string, any[]>> {
    const map = new Map<string, any[]>();
    const unique = [...new Set(ratingIds)].filter(Boolean);
    if (unique.length === 0) return map;
    const { data: atts } = await client
      .from('media_attachments')
      .select('media_asset_id, target_id, sort_order')
      .eq('target_type', 'rating')
      .eq('role', 'gallery')
      .in('target_id', unique)
      .order('sort_order', { ascending: true });
    const assetIds = (atts ?? []).map((a: any) => a.media_asset_id);
    if (assetIds.length === 0) return map;
    const { data: assets } = await client
      .from('media_assets')
      .select('id, bucket, object_key, blurhash, alt_text, width, height')
      .in('id', assetIds);
    const assetMap = new Map<string, any>();
    for (const a of assets ?? []) assetMap.set(a.id, a);
    for (const att of atts ?? []) {
      const a = assetMap.get(att.media_asset_id);
      if (!a) continue;
      const preview = {
        id: a.id,
        url: client.storage.from(a.bucket).getPublicUrl(a.object_key).data.publicUrl,
        ...(a.width ? { width: a.width } : {}),
        ...(a.height ? { height: a.height } : {}),
        ...(a.blurhash ? { blurhash: a.blurhash } : {}),
        ...(a.alt_text ? { altText: a.alt_text } : {}),
      };
      const arr = map.get(att.target_id) ?? [];
      arr.push(preview);
      map.set(att.target_id, arr);
    }
    return map;
  }

  // Resolve the activity_event → { target_id, verb } for a set of event ids.
  async function eventsByIds(ids: string[]): Promise<Map<string, any>> {
    const map = new Map<string, any>();
    if (ids.length === 0) return map;
    const { data } = await client
      .from('activity_events')
      .select('id, target_id, verb, metadata')
      .in('id', ids);
    for (const e of data ?? []) map.set(e.id, e);
    return map;
  }

  function fallbackPreview(
    id: string | null | undefined,
    url: string | null | undefined,
    altText: string | null | undefined,
  ): any[] | undefined {
    if (!id || !url) return undefined;
    return [
      {
        id,
        url,
        ...(altText ? { altText } : {}),
      },
    ];
  }

  async function buildPayloads(
    rows: any[],
    events: Map<string, any>,
  ): Promise<{ payloads: Map<string, any>; fallbackMedia: Map<string, any[]> }> {
    const payloads = new Map<string, any>();
    const fallbackMedia = new Map<string, any[]>();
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

    const itemMap = new Map<string, any>();
    if (itemIds.length) {
      const { data } = await client
        .from('items')
        .select('id, title, subtitle, category, image_url')
        .in('id', [...new Set(itemIds)]);
      for (const it of data ?? []) itemMap.set(it.id, it);
    }
    const ratingMap = new Map<string, any>();
    if (ratingIds.length) {
      const { data } = await client
        .from('ratings')
        .select('id, rating_value, review_text')
        .in('id', [...new Set(ratingIds)]);
      for (const r of data ?? []) ratingMap.set(r.id, r);
    }
    const rankingMap = new Map<string, any>();
    if (rankingIds.length) {
      const { data } = await client
        .from('rankings')
        .select('id, title, cover_image_url')
        .in('id', [...new Set(rankingIds)]);
      for (const rk of data ?? []) rankingMap.set(rk.id, rk);
    }
    const accoladeMap = new Map<string, any>();
    if (accoladeIds.length) {
      const { data } = await client
        .from('accolades')
        .select('id, key, name, icon_key')
        .in('id', [...new Set(accoladeIds)]);
      for (const ac of data ?? []) accoladeMap.set(ac.id, ac);
    }

    for (const r of rows) {
      const ev = events.get(r.id);
      if (r.type === 'rating') {
        const item = itemMap.get(r.item_id) ?? {};
        const rating = ratingMap.get(ev?.target_id) ?? {};
        const snippet =
          typeof rating.review_text === 'string' && rating.review_text.length > 0
            ? rating.review_text.slice(0, 200)
            : undefined;
        payloads.set(r.id, {
          ratingId: ev?.target_id ?? r.item_id,
          itemId: r.item_id,
          itemTitle: item.title ?? 'Unknown item',
          ...(item.subtitle ? { itemSubtitle: item.subtitle } : {}),
          category: item.category ?? 'other',
          ratingValue: Number(rating.rating_value ?? 0),
          ...(snippet ? { reviewSnippet: snippet } : {}),
        });
        const preview = fallbackPreview(item.id, item.image_url, item.title);
        if (preview) fallbackMedia.set(r.id, preview);
      } else if (r.type === 'ranking') {
        const ranking = rankingMap.get(r.ranking_id) ?? {};
        const { data: items } = await client
          .from('ranking_items')
          .select('item_id, position, items(id, title, image_url)')
          .eq('ranking_id', r.ranking_id)
          .order('position', { ascending: true })
          .limit(3);
        const titles = (items ?? []).map((ri: any) => ri.items?.title).filter(Boolean);
        const itemPreviews = (items ?? [])
          .map((ri: any) => ri.items)
          .filter((it: any) => it?.id && it?.image_url)
          .map((it: any) => ({
            id: it.id,
            url: it.image_url,
            ...(it.title ? { altText: it.title } : {}),
          }));
        const { count } = await client
          .from('ranking_items')
          .select('item_id', { count: 'exact', head: true })
          .eq('ranking_id', r.ranking_id);
        payloads.set(r.id, {
          rankingId: r.ranking_id,
          title: ranking.title ?? 'Untitled list',
          previewItemTitles: titles,
          itemCount: count ?? titles.length,
        });
        const preview =
          itemPreviews.length > 0
            ? itemPreviews
            : fallbackPreview(ranking.id, ranking.cover_image_url, ranking.title);
        if (preview) fallbackMedia.set(r.id, preview);
      } else {
        const ac = accoladeMap.get(ev?.target_id) ?? {};
        payloads.set(r.id, {
          accoladeKey: ac.key ?? 'accolade',
          name: ac.name ?? 'Accolade',
          level: Number(ev?.metadata?.level ?? 1),
          ...(ac.icon_key ? { iconKey: ac.icon_key } : {}),
        });
      }
    }
    return { payloads, fallbackMedia };
  }

  function rowToFeedItem(
    r: any,
    profiles: Map<string, any>,
    payloads: Map<string, any>,
    media: Map<string, any[]>,
    events: Map<string, any>,
    fallbackMedia: Map<string, any[]>,
  ): any {
    const ev = events.get(r.id);
    const ratingId = ev?.target_id;
    const uploadedPreview = r.type === 'rating' && ratingId ? media.get(ratingId) : undefined;
    const preview =
      uploadedPreview && uploadedPreview.length > 0 ? uploadedPreview : fallbackMedia.get(r.id);
    const base: any = {
      id: r.id,
      type: r.type,
      actor: toPublicProfile(
        profiles.get(r.actor_id) ?? {
          id: r.actor_id,
          username: 'unknown',
          display_name: 'Unknown',
          is_creator: false,
        },
      ),
      createdAt: new Date(r.created_at).toISOString(),
      visibility: r.visibility,
      payload: payloads.get(r.id),
      ...(preview && preview.length ? { mediaPreview: preview } : {}),
      counts: { likes: r.likes, comments: r.comments, saves: r.saves },
      viewerState: { liked: r.viewer_liked, saved: r.viewer_saved, commented: r.viewer_commented },
    };
    if (r.total !== undefined && r.total !== null) {
      base.fypScore = {
        total: Number(r.total),
        interestMatch: Number(r.interest_match),
        engagementVelocity: Number(r.engagement_velocity),
        tasteSimilarity: Number(r.taste_similarity),
        recency: Number(r.recency),
        diversityBonus: Number(r.diversity_bonus),
        seenPenalty: Number(r.seen_penalty),
        blockedAuthorPenalty: Number(r.blocked_author_penalty),
      };
    }
    return base;
  }

  return {
    async feedPage(query: FeedPageQuery): Promise<any> {
      const fn = RPC_BY_TAB[query.tab];
      const { data, error } = await client.rpc(fn, {
        viewer: query.viewer,
        lim: query.limit,
        before_ts: query.beforeCreatedAt,
        before_id: query.beforeId,
      });
      if (error) throw error;
      const rows = (data ?? []) as any[];
      const events = await eventsByIds(rows.map((r) => r.id));
      const profiles = await profilesByIds(rows.map((r) => r.actor_id));
      const { payloads, fallbackMedia } = await buildPayloads(rows, events);
      const ratingIds = rows
        .filter((r) => r.type === 'rating')
        .map((r) => events.get(r.id)?.target_id)
        .filter(Boolean);
      const media = await mediaByRatingIds(ratingIds);
      return rows.map((r) => rowToFeedItem(r, profiles, payloads, media, events, fallbackMedia));
    },

    async getPost(viewer: string, eventId: string): Promise<any> {
      const { data: coreRows, error } = await client.rpc('post_core', {
        viewer,
        event_id: eventId,
      });
      if (error) throw error;
      const core = (coreRows ?? [])[0];
      if (!core) return null;

      const events = await eventsByIds([core.id]);
      const profiles = await profilesByIds([core.actor_id]);
      const { payloads, fallbackMedia } = await buildPayloads([core], events);
      const ratingId = events.get(core.id)?.target_id;
      const media = await mediaByRatingIds(core.type === 'rating' && ratingId ? [ratingId] : []);
      const item = rowToFeedItem(core, profiles, payloads, media, events, fallbackMedia);

      // who liked
      const { data: likedRows } = await client.rpc('post_liked_by', { viewer, event_id: eventId });
      const likerIds = (likedRows ?? []).map((l: any) => l.user_id);
      const likerProfiles = await profilesByIds(likerIds);
      const likedBy = likerIds
        .map((id: string) => likerProfiles.get(id))
        .filter(Boolean)
        .map(toPublicProfile);

      // friend ratings (for rating posts)
      let friendRatings: any[] = [];
      if (core.type === 'rating' && core.item_id) {
        const { data: frRows } = await client.rpc('post_friend_ratings', {
          viewer,
          p_item_id: core.item_id,
        });
        const frIds = (frRows ?? []).map((f: any) => f.user_id);
        const frProfiles = await profilesByIds(frIds);
        friendRatings = (frRows ?? [])
          .filter((f: any) => frProfiles.get(f.user_id))
          .map((f: any) => ({
            user: toPublicProfile(frProfiles.get(f.user_id)),
            ratingValue: Number(f.rating_value),
          }));
      }

      // comment thread
      const { data: commentRows } = await client.rpc('post_comments', {
        viewer,
        event_id: eventId,
      });
      const authorIds = (commentRows ?? []).map((c: any) => c.author_id);
      const authorProfiles = await profilesByIds(authorIds);
      const comments = (commentRows ?? []).map((c: any) => ({
        id: c.id,
        author: toPublicProfile(
          authorProfiles.get(c.author_id) ?? {
            id: c.author_id,
            username: 'unknown',
            display_name: 'Unknown',
            is_creator: false,
          },
        ),
        body: c.body,
        createdAt: new Date(c.created_at).toISOString(),
        parentCommentId: c.parent_comment_id ?? null,
        reactionCount: c.reaction_count,
        viewerReacted: c.viewer_reacted,
        deleted: c.deleted,
      }));

      // Post detail shows the FULL review (G1/P5h), not the feed-card snippet.
      let reviewText: string | null = null;
      if (core.type === 'rating') {
        const ratingId = events.get(core.id)?.target_id;
        if (ratingId) {
          const { data: full } = await client
            .from('ratings')
            .select('review_text')
            .eq('id', ratingId)
            .maybeSingle();
          reviewText = (full?.review_text as string | null) ?? null;
        }
      }

      return { ...item, reviewText, likedBy, friendRatings, comments };
    },
  };
}

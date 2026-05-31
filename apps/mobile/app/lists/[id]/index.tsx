// List Detail (project H3/H4/H8/H9). Header (title / creator / description /
// save·comment·share counts), a List·Map segmented control (Map only when ≥ 2
// items have lat/lng — H8), ranked items with notes + per-item Save (H3,
// save_from_list O4), like/save the list, a share sheet, the one-level comment
// thread (reusing Phase-5 CommentThread on the list's created_list post), the
// primary Make My Version button (H4), and a tombstone when the source was
// deleted. Item / pin taps open the rate flow (the item-detail surrogate).

import type { CommentNode, PostDetail, RankingDetail, RankingItemView } from '@legible/types';
import { tokens } from '@legible/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Share, Text, View } from 'react-native';

import {
  createComment,
  likePost,
  reactToComment,
  savePost,
  unlikePost,
  unreactToComment,
  unsave,
} from '../../../src/api/engagement';
import { fetchPost } from '../../../src/api/feed';
import { getRanking, makeMyVersion } from '../../../src/api/rankings';
import { useSession } from '../../../src/auth/useSession';
import { CollageCover } from '../../../src/components/CollageCover';
import { CommentThread } from '../../../src/components/CommentThread';
import { ScreenContainer } from '../../../src/components/forms';
import { geoItems, ListMap, mapEnabled } from '../../../src/components/ListMap';
import { listEditHref, listHref, rateHref } from '../../../src/routes';
import { Button, Card, Icon, IconButton, SegmentedTabs } from '../../../src/ui';

function uuidv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export default function ListDetailScreen(): React.JSX.Element {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const router = useRouter();
  const qc = useQueryClient();
  const detailKey = ['ranking', id];

  const q = useQuery({
    queryKey: detailKey,
    enabled: Boolean(session && id),
    queryFn: () => getRanking(token, id),
    retry: false,
  });
  const detail = q.data;

  const postKey = ['ranking-post', detail?.activityEventId ?? ''];
  const postQ = useQuery({
    queryKey: postKey,
    enabled: Boolean(session && detail?.activityEventId),
    queryFn: () => fetchPost(token, detail?.activityEventId ?? ''),
    retry: false,
  });
  const comments = postQ.data?.comments ?? [];

  const [view, setView] = useState<'list' | 'map'>('list');

  function patchDetail(fn: (d: RankingDetail) => RankingDetail): void {
    qc.setQueryData<RankingDetail>(detailKey, (old) => (old ? fn(old) : old));
  }

  function openItem(item: RankingItemView): void {
    router.push(
      rateHref({
        itemId: item.itemId,
        itemTitle: item.title,
        itemCategory: item.category,
      }),
    );
  }

  async function toggleLike(): Promise<void> {
    if (!detail) return;
    const liked = detail.viewerState.liked;
    patchDetail((d) => ({
      ...d,
      viewerState: { ...d.viewerState, liked: !liked },
    }));
    try {
      if (liked) await unlikePost(token, detail.activityEventId);
      else await likePost(token, detail.activityEventId);
    } catch {
      void qc.invalidateQueries({ queryKey: detailKey });
    }
  }

  async function toggleSaveList(): Promise<void> {
    if (!detail) return;
    const saved = detail.viewerState.saved;
    patchDetail((d) => ({
      ...d,
      viewerState: { ...d.viewerState, saved: !saved },
      counts: { ...d.counts, saves: d.counts.saves + (saved ? -1 : 1) },
    }));
    try {
      if (saved) await unsave(token, 'ranking', id);
      else await savePost(token, { targetType: 'ranking', targetId: id });
    } catch {
      void qc.invalidateQueries({ queryKey: detailKey });
    }
  }

  async function saveItem(itemId: string): Promise<void> {
    // Server derives source_user_id + source_activity_id from sourceRankingId (O4).
    try {
      await savePost(token, { targetType: 'item', targetId: itemId, sourceRankingId: id });
    } catch {
      // best-effort; idempotent server-side.
    }
  }

  async function onMakeMyVersion(): Promise<void> {
    try {
      const res = await makeMyVersion(token, id);
      router.push(listHref(res.rankingId));
    } catch {
      // 403/404 surfaced by the server; the button stays available.
    }
  }

  function onShare(): void {
    if (!detail) return;
    void Share.share({ title: detail.title, message: `${detail.title} — a list on Legible Life` });
  }

  async function toggleHeart(c: CommentNode): Promise<void> {
    const reacted = c.viewerReacted;
    qc.setQueryData<PostDetail>(postKey, (old) =>
      old
        ? {
            ...old,
            comments: old.comments.map((x) =>
              x.id === c.id
                ? {
                    ...x,
                    viewerReacted: !reacted,
                    reactionCount: x.reactionCount + (reacted ? -1 : 1),
                  }
                : x,
            ),
          }
        : old,
    );
    try {
      if (reacted) await unreactToComment(token, c.id);
      else await reactToComment(token, c.id);
    } catch {
      void qc.invalidateQueries({ queryKey: postKey });
    }
  }

  async function submitComment(body: string, parentCommentId: string | null): Promise<void> {
    if (!detail) return;
    try {
      await createComment(token, {
        targetType: parentCommentId ? 'comment' : 'activity_event',
        targetId: parentCommentId ?? detail.activityEventId,
        body,
        clientToken: uuidv4(),
      });
    } finally {
      void qc.invalidateQueries({ queryKey: postKey });
    }
  }

  if (q.isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: tokens.color.background }}>
        <ActivityIndicator color={tokens.color.accent} />
      </View>
    );
  }

  if (!detail) {
    return (
      <ScreenContainer>
        <Text testID="list-tombstone" style={{ color: tokens.color.textMuted }}>
          This list is no longer available.
        </Text>
      </ScreenContainer>
    );
  }

  const pins = geoItems(detail.items);
  const canMap = mapEnabled(detail.items);
  const showMap = canMap && view === 'map';

  return (
    <ScreenContainer>
      <View testID="list-detail" style={{ gap: tokens.spacing.sm }}>
        <Card style={{ gap: tokens.spacing.md }}>
          <View style={{ flexDirection: 'row', gap: tokens.spacing.md, alignItems: 'center' }}>
            <CollageCover
              coverImageUrl={detail.coverImageUrl}
              previewItems={detail.items.map((i) => ({
                id: i.itemId,
                title: i.title,
                ...(i.imageUrl ? { imageUrl: i.imageUrl } : {}),
              }))}
              size={84}
            />
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={{
                  color: tokens.color.text,
                  fontSize: tokens.fontSize.lg,
                  fontFamily: tokens.fontFamily.bold,
                  fontWeight: tokens.fontWeight.bold,
                }}
              >
                {detail.title}
              </Text>
              <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}>
                {`List by @${detail.creator.username}`}
              </Text>
            </View>
          </View>

          {detail.description ? (
            <Text style={{ color: tokens.color.text, lineHeight: 20 }}>{detail.description}</Text>
          ) : null}

          {detail.sourceDeleted ? (
            <Text
              testID="source-tombstone"
              style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}
            >
              Made My Version — the original list was deleted.
            </Text>
          ) : detail.sourceRanking ? (
            <Text
              testID="source-attribution"
              style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}
            >
              {`Made from "${detail.sourceRanking.title}"`}
            </Text>
          ) : null}

          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            {[
              { icon: 'heart' as const, label: 'Saves', value: detail.counts.saves },
              { icon: 'comment' as const, label: 'Comments', value: detail.counts.comments },
              { icon: 'share' as const, label: 'Shares', value: detail.counts.shares },
            ].map((s) => (
              <View key={s.label} style={{ alignItems: 'center', gap: tokens.spacing.xs }}>
                <Icon name={s.icon} size={17} color={tokens.color.accent} />
                <Text
                  style={{
                    color: tokens.color.text,
                    fontFamily: tokens.fontFamily.bold,
                    fontWeight: tokens.fontWeight.bold,
                  }}
                >
                  {s.value}
                </Text>
                <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.xs }}>
                  {s.label}
                </Text>
              </View>
            ))}
          </View>
        </Card>

        <View style={{ flexDirection: 'row', gap: tokens.spacing.lg, alignItems: 'center' }}>
          <IconButton
            testID="like-list"
            name={detail.viewerState.liked ? 'heart-filled' : 'heart'}
            accessibilityLabel={detail.viewerState.liked ? 'Unlike list' : 'Like list'}
            active={detail.viewerState.liked}
            onPress={() => void toggleLike()}
          />
          <IconButton
            testID="save-list"
            name={detail.viewerState.saved ? 'bookmark-filled' : 'bookmark'}
            accessibilityLabel={detail.viewerState.saved ? 'Unsave list' : 'Save list'}
            active={detail.viewerState.saved}
            onPress={() => void toggleSaveList()}
          />
          <IconButton
            testID="share-list"
            name="share"
            accessibilityLabel="Share list"
            onPress={onShare}
          />
          {detail.viewerState.isOwner ? (
            <IconButton
              testID="edit-list"
              name="edit"
              accessibilityLabel="Edit list"
              onPress={() => router.push(listEditHref(id))}
            />
          ) : null}
        </View>

        <Button
          testID="make-my-version"
          label="Make My Version"
          onPress={() => void onMakeMyVersion()}
        />

        {/* List · Map toggle — Map enabled only at ≥ 2 geo items (H8). */}
        {canMap ? (
          <View testID="list-view-toggle" style={{ marginTop: tokens.spacing.xs }}>
            <SegmentedTabs
              segments={[
                { key: 'list', label: 'List' },
                { key: 'map', label: 'Map' },
              ]}
              value={view}
              onChange={setView}
              testIDPrefix="view"
            />
          </View>
        ) : null}
      </View>

      {showMap ? (
        <ListMap
          items={pins}
          onSelectItem={(itemId) => router.push(rateHref(itemHref(detail.items, itemId)))}
        />
      ) : (
        <View testID="list-items" style={{ gap: tokens.spacing.sm, marginTop: tokens.spacing.sm }}>
          {detail.items.map((it: RankingItemView) => (
            <Card
              key={it.itemId}
              testID={`detail-item-${it.itemId}`}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: tokens.spacing.sm,
              }}
            >
              <Text
                style={{
                  color: tokens.color.accent,
                  width: 20,
                  fontFamily: tokens.fontFamily.bold,
                  fontWeight: tokens.fontWeight.bold,
                }}
              >
                {`${it.position}`}
              </Text>
              <CollageCover
                previewItems={[
                  {
                    id: it.itemId,
                    title: it.title,
                    ...(it.imageUrl ? { imageUrl: it.imageUrl } : {}),
                  },
                ]}
                size={48}
                testID={`detail-item-cover-${it.itemId}`}
              />
              <Pressable style={{ flex: 1 }} onPress={() => openItem(it)}>
                <Text
                  style={{
                    color: tokens.color.text,
                    fontFamily: tokens.fontFamily.semibold,
                    fontWeight: tokens.fontWeight.semibold,
                  }}
                >
                  {it.title}
                </Text>
                {it.note ? (
                  <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}>
                    {it.note}
                  </Text>
                ) : null}
              </Pressable>
              <Pressable
                testID={`save-item-${it.itemId}`}
                accessibilityRole="button"
                onPress={() => void saveItem(it.itemId)}
              >
                <Text
                  style={{
                    color: tokens.color.accent,
                    fontFamily: tokens.fontFamily.semibold,
                    fontSize: tokens.fontSize.sm,
                  }}
                >
                  Save
                </Text>
              </Pressable>
            </Card>
          ))}
        </View>
      )}

      <CommentThread
        comments={comments}
        onToggleHeart={(c) => void toggleHeart(c)}
        onSubmit={(body, parentCommentId) => void submitComment(body, parentCommentId)}
      />
    </ScreenContainer>
  );
}

/** Look up an item's title/kind for the rate-flow href (the item-detail surrogate). */
function itemHref(
  items: RankingItemView[],
  itemId: string,
): { itemId: string; itemTitle: string; itemCategory?: string } {
  const it = items.find((x) => x.itemId === itemId);
  return {
    itemId,
    itemTitle: it?.title ?? '',
    ...(it?.category ? { itemCategory: it.category } : {}),
  };
}

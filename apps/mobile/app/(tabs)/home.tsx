// Home feed (project F1–F5). Three tabs — Friends / Following / FYP — with no
// category filter chips. Each tab is an infinite scroll of feed cards; likes and
// saves are optimistic; the FYP dev explainer renders per card in __DEV__.

import type {
  FeedItem,
  FeedPage,
  FeedTab,
  RankingPostPayload,
  RatingPostPayload,
} from '@legible/types';
import { tokens } from '@legible/ui';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  captor,
  emitFeedSessionStarted,
  emitLikeCreated,
  emitSaveCreated,
  emitSaveFromFriendActivity,
} from '../../src/analytics/captor';
import { likePost, savePost, unlikePost, unsave } from '../../src/api/engagement';
import { fetchFeed } from '../../src/api/feed';
import { useSession } from '../../src/auth/useSession';
import { Bell } from '../../src/components/Bell';
import { FeedCard } from '../../src/components/FeedCard';
import { postHref, rateHref } from '../../src/routes';
import { Logo, SegmentedTabs } from '../../src/ui';

const TABS: ReadonlyArray<{ key: FeedTab; label: string }> = [
  { key: 'friends', label: 'Friends' },
  { key: 'following', label: 'Following' },
  { key: 'fyp', label: 'For You' },
];

interface FeedInfinite {
  pages: FeedPage[];
  pageParams: unknown[];
}

function patchItem(
  data: FeedInfinite,
  id: string,
  patch: (item: FeedItem) => Partial<FeedItem>,
): FeedInfinite {
  return {
    ...data,
    pages: data.pages.map((pg) => ({
      ...pg,
      items: pg.items.map((it) => (it.id === id ? { ...it, ...patch(it) } : it)),
    })),
  };
}

function saveTargetOf(item: FeedItem): { targetType: 'item' | 'ranking'; targetId: string } | null {
  if (item.type === 'rating') {
    return { targetType: 'item', targetId: (item.payload as RatingPostPayload).itemId };
  }
  if (item.type === 'ranking') {
    return { targetType: 'ranking', targetId: (item.payload as RankingPostPayload).rankingId };
  }
  return null;
}

export default function HomeTab(): React.JSX.Element {
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const router = useRouter();
  const qc = useQueryClient();
  const [tab, setTab] = useState<FeedTab>('friends');
  const insets = useSafeAreaInsets();

  useEffect(() => {
    emitFeedSessionStarted(captor, { tab });
  }, [tab]);

  const queryKey = ['feed', tab];
  const feed = useInfiniteQuery({
    queryKey,
    enabled: Boolean(session),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => fetchFeed(token, tab, pageParam),
    getNextPageParam: (last: FeedPage) => last.nextCursor ?? undefined,
  });

  const items: FeedItem[] = (feed.data?.pages ?? []).flatMap((p) => p.items);

  function optimistic(id: string, patch: (item: FeedItem) => Partial<FeedItem>): void {
    qc.setQueryData<FeedInfinite>(queryKey, (old) => (old ? patchItem(old, id, patch) : old));
  }

  async function toggleLike(item: FeedItem): Promise<void> {
    const liked = item.viewerState.liked;
    optimistic(item.id, (it) => ({
      viewerState: { ...it.viewerState, liked: !liked },
      counts: { ...it.counts, likes: it.counts.likes + (liked ? -1 : 1) },
    }));
    try {
      if (liked) {
        await unlikePost(token, item.id);
      } else {
        await likePost(token, item.id);
        emitLikeCreated(captor, { activityEventId: item.id, authorId: item.actor.id });
      }
    } catch {
      void qc.invalidateQueries({ queryKey });
    }
  }

  async function toggleSave(item: FeedItem): Promise<void> {
    const target = saveTargetOf(item);
    if (!target) return;
    const saved = item.viewerState.saved;
    optimistic(item.id, (it) => ({
      viewerState: { ...it.viewerState, saved: !saved },
      counts: { ...it.counts, saves: it.counts.saves + (saved ? -1 : 1) },
    }));
    try {
      if (saved) {
        await unsave(token, target.targetType, target.targetId);
      } else {
        await savePost(token, {
          ...target,
          sourceUserId: item.actor.id,
          sourceActivityId: item.id,
        });
        emitSaveCreated(captor, target);
        // O4 discovery-loop signal is specifically "save from a friend's post";
        // only the Friends tab is friend activity (Following/FYP are not).
        if (tab === 'friends') {
          emitSaveFromFriendActivity(captor, {
            targetId: target.targetId,
            sourceUserId: item.actor.id,
            sourceActivityId: item.id,
          });
        }
      }
    } catch {
      void qc.invalidateQueries({ queryKey });
    }
  }

  function rateItToo(payload: RatingPostPayload): void {
    router.push(
      rateHref({
        itemId: payload.itemId,
        itemTitle: payload.itemTitle,
        itemCategory: payload.category,
        itemSubtitle: payload.itemSubtitle,
      }),
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: tokens.color.background }}>
      <View
        style={{
          paddingTop: insets.top + tokens.spacing.md,
          paddingHorizontal: tokens.spacing.lg,
          paddingBottom: tokens.spacing.md,
          gap: tokens.spacing.lg,
        }}
      >
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Logo size={34} />
          <Bell surface={false} marginRight={0} />
        </View>
        <SegmentedTabs variant="pill" segments={TABS} value={tab} onChange={setTab} />
      </View>
      <FlatList
        data={items}
        keyExtractor={(it) => it.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: tokens.spacing.lg,
          paddingBottom: 96 + insets.bottom,
          gap: tokens.spacing.lg,
        }}
        renderItem={({ item }) => (
          <FeedCard
            item={item}
            showFypScore={false}
            onOpen={(id) => router.push(postHref(id))}
            onToggleLike={(it) => void toggleLike(it)}
            onToggleSave={(it) => void toggleSave(it)}
            onRateItToo={rateItToo}
          />
        )}
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (feed.hasNextPage && !feed.isFetchingNextPage) void feed.fetchNextPage();
        }}
        ListEmptyComponent={
          feed.isLoading ? (
            <ActivityIndicator color={tokens.color.accent} />
          ) : (
            <Text
              testID="feed-empty"
              style={{
                color: tokens.color.textMuted,
                textAlign: 'center',
                paddingTop: tokens.spacing.xl,
              }}
            >
              Nothing here yet. Follow some people or add friends to fill your feed.
            </Text>
          )
        }
        ListFooterComponent={
          feed.isFetchingNextPage ? <ActivityIndicator color={tokens.color.accent} /> : null
        }
      />
    </View>
  );
}

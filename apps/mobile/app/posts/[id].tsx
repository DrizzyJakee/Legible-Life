// Post detail (project G1), re-skinned to the mockup: actor header, a hero row
// (thumbnail + title/subtitle + star row), the review, who-liked + friend ratings,
// an iconed engagement row (heart · comment · bookmark), the comment thread, and a
// sticky bottom CTA ("Rate it too" + share). A removed post resolves to a tombstone.
// Every prior testID + interaction is preserved (post-detail.test.tsx).

import type {
  CommentNode,
  MediaAssetPreview,
  PostDetail,
  RankingPostPayload,
  RatingPostPayload,
} from '@legible/types';
import { tokens } from '@legible/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Text, View } from 'react-native';

import {
  captor,
  emitCommentCreated,
  emitLikeCreated,
  emitSaveCreated,
} from '../../src/analytics/captor';
import {
  createComment,
  likePost,
  reactToComment,
  savePost,
  unlikePost,
  unreactToComment,
  unsave,
} from '../../src/api/engagement';
import { fetchPost } from '../../src/api/feed';
import { useSession } from '../../src/auth/useSession';
import { CommentThread } from '../../src/components/CommentThread';
import { ScreenContainer } from '../../src/components/forms';
import { PersonName } from '../../src/components/PersonName';
import { listHref, rateHref } from '../../src/routes';
import { Avatar, Button, Icon, IconButton, StarRating } from '../../src/ui';

function uuidv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function relativeTime(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

function HeroThumb({ photo }: { photo: MediaAssetPreview | undefined }): React.JSX.Element {
  if (photo) {
    return (
      <Image
        source={{ uri: photo.url }}
        style={{ width: 84, height: 110, borderRadius: tokens.radius.md }}
        contentFit="cover"
      />
    );
  }
  return (
    <View
      style={{
        width: 84,
        height: 110,
        borderRadius: tokens.radius.md,
        backgroundColor: tokens.color.surfaceMuted,
      }}
    />
  );
}

function saveTargetOf(
  post: PostDetail,
): { targetType: 'item' | 'ranking'; targetId: string } | null {
  if (post.type === 'rating') {
    return { targetType: 'item', targetId: (post.payload as RatingPostPayload).itemId };
  }
  if (post.type === 'ranking') {
    return { targetType: 'ranking', targetId: (post.payload as RankingPostPayload).rankingId };
  }
  return null;
}

export default function PostDetailScreen(): React.JSX.Element {
  const params = useLocalSearchParams<{ id?: string }>();
  const postId = typeof params.id === 'string' ? params.id : '';
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const router = useRouter();
  const qc = useQueryClient();
  const queryKey = ['post', postId];

  const q = useQuery({
    queryKey,
    enabled: Boolean(session && postId),
    queryFn: () => fetchPost(token, postId),
    retry: false,
  });
  const post = q.data;

  function patchPost(fn: (p: PostDetail) => PostDetail): void {
    qc.setQueryData<PostDetail>(queryKey, (old) => (old ? fn(old) : old));
  }

  async function toggleHeart(c: CommentNode): Promise<void> {
    const reacted = c.viewerReacted;
    patchPost((p) => ({
      ...p,
      comments: p.comments.map((x) =>
        x.id === c.id
          ? { ...x, viewerReacted: !reacted, reactionCount: x.reactionCount + (reacted ? -1 : 1) }
          : x,
      ),
    }));
    try {
      if (reacted) await unreactToComment(token, c.id);
      else await reactToComment(token, c.id);
    } catch {
      void qc.invalidateQueries({ queryKey });
    }
  }

  async function submitComment(body: string, parentCommentId: string | null): Promise<void> {
    try {
      if (parentCommentId) {
        await createComment(token, {
          targetType: 'comment',
          targetId: parentCommentId,
          body,
          clientToken: uuidv4(),
        });
      } else {
        await createComment(token, {
          targetType: 'activity_event',
          targetId: postId,
          body,
          clientToken: uuidv4(),
        });
      }
      emitCommentCreated(captor, { activityEventId: postId, isReply: parentCommentId !== null });
      void qc.invalidateQueries({ queryKey });
    } catch {
      void qc.invalidateQueries({ queryKey });
    }
  }

  async function toggleLike(): Promise<void> {
    if (!post) return;
    const liked = post.viewerState.liked;
    patchPost((p) => ({
      ...p,
      viewerState: { ...p.viewerState, liked: !liked },
      counts: { ...p.counts, likes: p.counts.likes + (liked ? -1 : 1) },
    }));
    try {
      if (liked) await unlikePost(token, postId);
      else {
        await likePost(token, postId);
        emitLikeCreated(captor, { activityEventId: postId, authorId: post.actor.id });
      }
    } catch {
      void qc.invalidateQueries({ queryKey });
    }
  }

  async function toggleSave(): Promise<void> {
    if (!post) return;
    const target = saveTargetOf(post);
    if (!target) return;
    const saved = post.viewerState.saved;
    patchPost((p) => ({
      ...p,
      viewerState: { ...p.viewerState, saved: !saved },
      counts: { ...p.counts, saves: p.counts.saves + (saved ? -1 : 1) },
    }));
    try {
      if (saved) await unsave(token, target.targetType, target.targetId);
      else {
        await savePost(token, {
          ...target,
          sourceUserId: post.actor.id,
          sourceActivityId: postId,
        });
        emitSaveCreated(captor, target);
      }
    } catch {
      void qc.invalidateQueries({ queryKey });
    }
  }

  if (q.isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: tokens.color.background }}>
        <ActivityIndicator color={tokens.color.accent} />
      </View>
    );
  }

  if (!post) {
    return (
      <ScreenContainer>
        <Text testID="post-tombstone" style={{ color: tokens.color.textMuted }}>
          This post is no longer available.
        </Text>
      </ScreenContainer>
    );
  }

  const ratingPayload = post.type === 'rating' ? (post.payload as RatingPostPayload) : null;
  const rankingPayload = post.type === 'ranking' ? (post.payload as RankingPostPayload) : null;
  const firstPhoto = post.mediaPreview?.[0];

  return (
    <ScreenContainer>
      <View testID="post-detail" style={{ gap: tokens.spacing.md }}>
        {/* actor header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm }}>
          <Avatar url={post.actor.avatarUrl} name={post.actor.displayName} size={40} />
          <View style={{ flex: 1 }}>
            <PersonName
              displayName={post.actor.displayName}
              handle={post.actor.username}
              meta={relativeTime(post.createdAt)}
            />
          </View>
        </View>

        {ratingPayload ? (
          <View style={{ gap: tokens.spacing.sm }}>
            <View style={{ flexDirection: 'row', gap: tokens.spacing.md }}>
              <HeroThumb photo={firstPhoto} />
              <View style={{ flex: 1, gap: tokens.spacing.xs }}>
                <Text
                  style={{
                    fontSize: tokens.fontSize.xl,
                    fontFamily: tokens.fontFamily.bold,
                    fontWeight: tokens.fontWeight.bold,
                    color: tokens.color.text,
                  }}
                >
                  {ratingPayload.itemTitle}
                </Text>
                {ratingPayload.itemSubtitle ? (
                  <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}>
                    {ratingPayload.itemSubtitle}
                  </Text>
                ) : null}
                <StarRating
                  testID="post-stars"
                  value={ratingPayload.ratingValue}
                  size={20}
                  showValue
                />
                {post.reviewText ? (
                  <Text style={{ color: tokens.color.text, fontSize: tokens.fontSize.sm }}>
                    {post.reviewText}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        ) : rankingPayload ? (
          <View testID="post-ranking-card" style={{ gap: tokens.spacing.sm }}>
            <View style={{ flexDirection: 'row', gap: tokens.spacing.md }}>
              <HeroThumb photo={firstPhoto} />
              <View style={{ flex: 1, gap: tokens.spacing.xs }}>
                <Text
                  style={{
                    fontSize: tokens.fontSize.xl,
                    fontFamily: tokens.fontFamily.bold,
                    fontWeight: tokens.fontWeight.bold,
                    color: tokens.color.text,
                  }}
                >
                  {rankingPayload.title}
                </Text>
                <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}>
                  {rankingPayload.itemCount === 1
                    ? '1 item'
                    : `${rankingPayload.itemCount} items`}
                </Text>
                {rankingPayload.previewItemTitles.length > 0 ? (
                  <Text style={{ color: tokens.color.text, fontSize: tokens.fontSize.sm }}>
                    {rankingPayload.previewItemTitles.join(' · ')}
                  </Text>
                ) : null}
              </View>
            </View>
            <Button
              testID="post-view-list"
              label="View list"
              leftIcon="lists"
              onPress={() => router.push(listHref(rankingPayload.rankingId))}
            />
          </View>
        ) : (
          <Text style={{ color: tokens.color.text }}>{post.type} post</Text>
        )}

        {post.likedBy.length > 0 ? (
          <Text
            testID="liked-by"
            style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}
          >
            Liked by {post.likedBy.map((u) => u.displayName).join(', ')}
          </Text>
        ) : null}

        {post.friendRatings.length > 0 ? (
          <View testID="friend-ratings" style={{ gap: tokens.spacing.xxs }}>
            <Text
              style={{
                color: tokens.color.text,
                fontFamily: tokens.fontFamily.medium,
                fontWeight: tokens.fontWeight.medium,
              }}
            >
              Friends' ratings
            </Text>
            {post.friendRatings.map((f) => (
              <View
                key={f.user.id}
                style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm }}
              >
                <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}>
                  {f.user.displayName}
                </Text>
                <StarRating value={f.ratingValue} size={13} showValue />
              </View>
            ))}
          </View>
        ) : null}

        {/* engagement row */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: tokens.spacing.xl,
            borderTopWidth: 1,
            borderTopColor: tokens.color.divider,
            paddingTop: tokens.spacing.sm,
          }}
        >
          <IconButton
            testID="post-like"
            name={post.viewerState.liked ? 'heart-filled' : 'heart'}
            accessibilityLabel={post.viewerState.liked ? 'Unlike' : 'Like'}
            active={post.viewerState.liked}
            count={post.counts.likes}
            onPress={() => void toggleLike()}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.xs }}>
            <Icon name="comment" size={22} color={tokens.color.textMuted} />
            <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}>
              {post.counts.comments}
            </Text>
          </View>
          <IconButton
            testID="post-save"
            name={post.viewerState.saved ? 'bookmark-filled' : 'bookmark'}
            accessibilityLabel={post.viewerState.saved ? 'Unsave' : 'Save'}
            active={post.viewerState.saved}
            onPress={() => void toggleSave()}
          />
        </View>
      </View>

      <CommentThread
        comments={post.comments}
        onToggleHeart={(c) => void toggleHeart(c)}
        onSubmit={(body, parentCommentId) => void submitComment(body, parentCommentId)}
      />

      {/* sticky-style bottom CTA */}
      {ratingPayload ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: tokens.spacing.sm,
            marginTop: tokens.spacing.md,
          }}
        >
          <View style={{ flex: 1 }}>
            <Button
              testID="post-rate-too"
              label="Rate it too"
              onPress={() =>
                router.push(
                  rateHref({
                    itemId: ratingPayload.itemId,
                    itemTitle: ratingPayload.itemTitle,
                    itemCategory: ratingPayload.category,
                    itemSubtitle: ratingPayload.itemSubtitle,
                  }),
                )
              }
            />
          </View>
          <IconButton
            testID="post-share"
            name="share"
            accessibilityLabel="Share"
            onPress={() => void toggleSave()}
          />
        </View>
      ) : null}
    </ScreenContainer>
  );
}

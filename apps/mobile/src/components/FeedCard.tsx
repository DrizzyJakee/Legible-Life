// A single Home-feed card (project F5), re-skinned to the mockups: a photo-forward
// card with the actor header (avatar · name · relative time · overflow), a tappable
// body (rating / list / accolade), the dev FYP explainer, and an iconed action row
// (heart · comment · bookmark · share) with inline counts. Tapping opens post detail.
// Every prior testID + interaction is preserved (feed.test.tsx).

import type {
  AccoladePostPayload,
  FeedItem,
  RankingPostPayload,
  RatingPostPayload,
} from '@legible/types';
import { tokens } from '@legible/ui';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { listHref } from '../routes';
import { Avatar, Card, Icon, IconButton, StarRating } from '../ui';

import { FypExplainer } from './FypExplainer';
import { PersonName } from './PersonName';
import { PhotoGrid } from './PhotoGrid';

/** Compact relative time, e.g. "2h ago". */
function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  const mins = Math.max(0, Math.round((Date.now() - then) / 60000));
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return `${Math.round(days / 7)}w ago`;
}

export function FeedCard({
  item,
  onOpen,
  onToggleLike,
  onToggleSave,
  onRateItToo,
  showFypScore,
}: {
  item: FeedItem;
  onOpen: (id: string) => void;
  onToggleLike: (item: FeedItem) => void;
  onToggleSave: (item: FeedItem) => void;
  onRateItToo: (payload: RatingPostPayload) => void;
  showFypScore: boolean;
}): React.JSX.Element {
  const router = useRouter();
  return (
    <Card testID={`feed-card-${item.id}`} style={{ gap: tokens.spacing.sm }}>
      {/* actor header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm }}>
        <Avatar url={item.actor.avatarUrl} name={item.actor.displayName} size={40} />
        <View style={{ flex: 1 }}>
          <PersonName
            displayName={item.actor.displayName}
            handle={item.actor.username}
            meta={relativeTime(item.createdAt)}
          />
        </View>
        <IconButton
          name="ellipsis"
          accessibilityLabel="More options"
          onPress={() => onOpen(item.id)}
          size={20}
        />
      </View>

      {/* body — tap to open the post */}
      <Pressable
        testID={`open-${item.id}`}
        onPress={() => onOpen(item.id)}
        style={{ gap: tokens.spacing.sm }}
      >
        <FeedCardBody item={item} />
      </Pressable>

      {/* dev FYP explainer */}
      {showFypScore && item.fypScore ? (
        <FypExplainer score={item.fypScore} activityEventId={item.id} />
      ) : null}

      {/* action row */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: tokens.spacing.lg,
          paddingTop: tokens.spacing.xs,
        }}
      >
        <IconButton
          testID={`like-${item.id}`}
          name={item.viewerState.liked ? 'heart-filled' : 'heart'}
          accessibilityLabel={item.viewerState.liked ? 'Unlike' : 'Like'}
          active={item.viewerState.liked}
          count={item.counts.likes}
          onPress={() => onToggleLike(item)}
        />
        <IconButton
          testID={`comment-${item.id}`}
          name="comment"
          accessibilityLabel="Comment"
          count={item.counts.comments}
          onPress={() => onOpen(item.id)}
        />
        <IconButton
          testID={`save-${item.id}`}
          name={item.viewerState.saved ? 'bookmark-filled' : 'bookmark'}
          accessibilityLabel={item.viewerState.saved ? 'Unsave' : 'Save'}
          active={item.viewerState.saved}
          onPress={() => onToggleSave(item)}
        />
        <View style={{ flex: 1 }} />
        {item.type === 'rating' ? (
          <Pressable
            testID={`rate-too-${item.id}`}
            accessibilityRole="button"
            onPress={() => onRateItToo(item.payload as RatingPostPayload)}
          >
            <Text
              style={{
                color: tokens.color.link,
                fontFamily: tokens.fontFamily.medium,
                fontSize: tokens.fontSize.sm,
              }}
            >
              Rate it too
            </Text>
          </Pressable>
        ) : null}
        {item.type === 'ranking' ? (
          <Pressable
            testID={`view-list-${item.id}`}
            accessibilityRole="button"
            onPress={() => router.push(listHref((item.payload as RankingPostPayload).rankingId))}
          >
            <Text
              style={{
                color: tokens.color.link,
                fontFamily: tokens.fontFamily.medium,
                fontSize: tokens.fontSize.sm,
              }}
            >
              View list
            </Text>
          </Pressable>
        ) : null}
        <IconButton
          testID={`share-${item.id}`}
          name="share"
          accessibilityLabel="Share"
          onPress={() => onOpen(item.id)}
          size={20}
        />
      </View>
    </Card>
  );
}

function FeedCardBody({ item }: { item: FeedItem }): React.JSX.Element {
  if (item.type === 'rating') {
    const p = item.payload as RatingPostPayload;
    return (
      <View style={{ gap: tokens.spacing.xs }}>
        <Text
          style={{
            color: tokens.color.text,
            fontFamily: tokens.fontFamily.semibold,
            fontWeight: tokens.fontWeight.semibold,
            fontSize: tokens.fontSize.md,
          }}
        >
          {p.itemTitle}
        </Text>
        {p.itemSubtitle ? (
          <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.xs }}>
            {p.itemSubtitle}
          </Text>
        ) : null}
        <StarRating value={p.ratingValue} size={16} showValue />
        {p.reviewSnippet ? (
          <Text style={{ color: tokens.color.text, fontSize: tokens.fontSize.sm }}>
            {p.reviewSnippet}
          </Text>
        ) : null}
        {item.mediaPreview && item.mediaPreview.length > 0 ? (
          <PhotoGrid photos={item.mediaPreview} />
        ) : null}
      </View>
    );
  }
  if (item.type === 'ranking') {
    const p = item.payload as RankingPostPayload;
    return (
      <View style={{ gap: tokens.spacing.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.xs }}>
          <Icon name="lists" size={18} color={tokens.color.accent} />
          <Text
            style={{
              color: tokens.color.text,
              fontFamily: tokens.fontFamily.semibold,
              fontWeight: tokens.fontWeight.semibold,
              fontSize: tokens.fontSize.md,
            }}
          >
            {p.title}
          </Text>
        </View>
        <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.xs }}>
          List · {p.itemCount} items
        </Text>
        {p.previewItemTitles.length > 0 ? (
          <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}>
            {p.previewItemTitles.join(' · ')}
          </Text>
        ) : null}
      </View>
    );
  }
  const p = item.payload as AccoladePostPayload;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm }}>
      <Icon name="verified" size={22} color={tokens.color.gold} />
      <View>
        <Text
          style={{
            color: tokens.color.text,
            fontFamily: tokens.fontFamily.semibold,
            fontWeight: tokens.fontWeight.semibold,
            fontSize: tokens.fontSize.md,
          }}
        >
          Earned {p.name}
        </Text>
        <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.xs }}>
          Level {p.level}
        </Text>
      </View>
    </View>
  );
}

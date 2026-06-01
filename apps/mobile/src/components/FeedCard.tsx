// A single Home-feed card (project F5), matched to the supplied May 31 home
// mockup: actor header above a rounded media-left card, inline star ratings, and
// a four-action footer row. Existing feed testIDs and interactions are kept.

import type {
  AccoladePostPayload,
  FeedItem,
  MediaAssetPreview,
  RankingPostPayload,
  RatingPostPayload,
} from '@legible/types';
import { tokens } from '@legible/ui';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, Text, View, type ImageStyle, type ViewStyle } from 'react-native';

import { listHref } from '../routes';
import { Avatar, Card, Icon, type IconName, StarRating } from '../ui';
import { formatRating } from '../ui/StarRating';

import { FypExplainer } from './FypExplainer';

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

function mediaTestID(count: number): string | undefined {
  if (count <= 0) return undefined;
  if (count === 1) return 'photo-grid-single';
  if (count === 2) return 'photo-grid-2up';
  return 'photo-grid-plus';
}

function categoryIcon(category: RatingPostPayload['category']): IconName {
  switch (category) {
    case 'movie':
      return 'movie';
    case 'show':
      return 'tv';
    case 'book':
      return 'book';
    case 'restaurant':
      return 'restaurant';
    case 'bar':
      return 'bar';
    case 'place':
      return 'map';
    case 'event':
      return 'event';
    case 'album':
    case 'song':
    case 'podcast':
      return 'album';
    default:
      return 'star';
  }
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

function article(noun: string): string {
  return /^[aeiou]/i.test(noun) ? 'an' : 'a';
}

function ratingActivity(payload: RatingPostPayload): string {
  if (payload.category === 'restaurant') return 'reviewed a restaurant';
  if (payload.category === 'bar') return 'reviewed a bar';
  if (payload.category === 'place') {
    const title = payload.itemTitle.toLowerCase();
    if (title.includes('museum')) return 'rated a museum';
    if (title.includes('park')) return 'rated a park';
    return 'rated a place';
  }
  const noun =
    payload.category === 'show'
      ? 'show'
      : payload.category === 'album'
        ? 'album'
        : payload.category === 'podcast'
          ? 'podcast'
          : payload.category === 'song'
            ? 'song'
            : payload.category === 'book'
              ? 'book'
              : payload.category === 'event'
                ? 'event'
                : 'movie';
  return `rated ${article(noun)} ${noun}`;
}

function activityText(item: FeedItem): string {
  if (item.type === 'rating') return ratingActivity(item.payload as RatingPostPayload);
  if (item.type === 'ranking') return 'created a list';
  return 'earned an accolade';
}

function ExtraBadge({ count }: { count: number }): React.JSX.Element | null {
  if (count <= 0) return null;
  return (
    <View
      style={{
        position: 'absolute',
        right: 7,
        bottom: 7,
        minWidth: 32,
        height: 22,
        borderRadius: tokens.radius.pill,
        backgroundColor: tokens.color.scrim,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: tokens.spacing.xs,
      }}
    >
      <Text style={{ color: tokens.color.onAccent, fontWeight: tokens.fontWeight.bold }}>
        +{count}
      </Text>
    </View>
  );
}

function MediaTile({
  fallbackIcon,
  photo,
  style,
}: {
  fallbackIcon: IconName;
  photo?: MediaAssetPreview | undefined;
  style: ViewStyle & ImageStyle;
}): React.JSX.Element {
  if (!photo) {
    return (
      <View
        style={{
          ...style,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: tokens.color.surfaceMuted,
        }}
      >
        <Icon name={fallbackIcon} size={30} color={tokens.color.accent} />
      </View>
    );
  }
  return (
    <Image
      source={{ uri: photo.url }}
      contentFit="cover"
      style={style}
      {...(photo.blurhash ? { placeholder: { blurhash: photo.blurhash } } : {})}
      {...(photo.altText ? { accessibilityLabel: photo.altText } : {})}
    />
  );
}

function RatingMedia({
  fallbackIcon,
  photos,
}: {
  fallbackIcon: IconName;
  photos?: MediaAssetPreview[] | undefined;
}): React.JSX.Element {
  const count = photos?.length ?? 0;
  const first = photos?.[0];
  const extra = Math.max(0, count - 3);
  const baseStyle: ViewStyle & ImageStyle = {
    width: 132,
    height: 118,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: tokens.color.accentSoft,
  };

  return (
    <View testID={mediaTestID(count)} style={baseStyle}>
      <MediaTile
        fallbackIcon={fallbackIcon}
        photo={first}
        style={{ width: '100%', height: '100%' }}
      />
      <ExtraBadge count={extra} />
    </View>
  );
}

function ListCollageMedia({
  photos,
}: {
  photos?: MediaAssetPreview[] | undefined;
}): React.JSX.Element {
  const count = photos?.length ?? 0;
  const extra = Math.max(0, count - 3);
  const baseStyle: ViewStyle & ImageStyle = {
    width: 132,
    height: 118,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: tokens.color.surfaceMuted,
  };

  if (count <= 1) {
    return (
      <View testID={mediaTestID(count)} style={baseStyle}>
        <MediaTile
          fallbackIcon="lists"
          photo={photos?.[0]}
          style={{ width: '100%', height: '100%' }}
        />
      </View>
    );
  }

  return (
    <View testID={mediaTestID(count)} style={{ ...baseStyle, flexDirection: 'row', gap: 4 }}>
      <MediaTile
        fallbackIcon="lists"
        photo={photos?.[0]}
        style={{ width: 84, height: 118, borderRadius: 14, overflow: 'hidden' }}
      />
      <View style={{ flex: 1, gap: 4 }}>
        <MediaTile
          fallbackIcon="lists"
          photo={photos?.[1]}
          style={{ width: '100%', height: 57, borderRadius: 10, overflow: 'hidden' }}
        />
        <View style={{ width: '100%', height: 57, borderRadius: 10, overflow: 'hidden' }}>
          <MediaTile
            fallbackIcon="lists"
            photo={photos?.[2]}
            style={{ width: '100%', height: '100%' }}
          />
          <ExtraBadge count={extra} />
        </View>
      </View>
    </View>
  );
}

function ActionButton({
  active,
  count,
  emphasized,
  icon,
  label,
  onPress,
  testID,
}: {
  active?: boolean;
  count?: number;
  emphasized?: boolean;
  icon: IconName;
  label: string;
  onPress: () => void;
  testID: string;
}): React.JSX.Element {
  const color = active || emphasized ? tokens.color.accent : tokens.color.text;
  const text = typeof count === 'number' ? String(count) : label;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      hitSlop={8}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 58 }}
    >
      <Icon name={icon} size={23} color={color} weight={1.75} />
      <Text
        style={{
          color,
          fontFamily: tokens.fontFamily.medium,
          fontSize: 14,
        }}
      >
        {text}
      </Text>
    </Pressable>
  );
}

function FeedCardHeader({ item }: { item: FeedItem }): React.JSX.Element {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
      <Avatar url={item.actor.avatarUrl} name={item.actor.displayName} size={40} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ lineHeight: 22 }}>
          <Text
            style={{
              color: tokens.color.text,
              fontFamily: tokens.fontFamily.semibold,
              fontSize: 17,
              fontWeight: tokens.fontWeight.semibold,
            }}
          >
            {firstName(item.actor.displayName)}
          </Text>
          <Text
            style={{
              color: tokens.color.text,
              fontFamily: tokens.fontFamily.regular,
              fontSize: 16,
            }}
          >
            {' '}
            {activityText(item)}
          </Text>
        </Text>
        <Text
          style={{
            color: tokens.color.textMuted,
            fontFamily: tokens.fontFamily.regular,
            fontSize: 14,
            lineHeight: 19,
          }}
        >
          {relativeTime(item.createdAt)}
        </Text>
      </View>
    </View>
  );
}

export function FeedCard({
  item,
  onOpen,
  onToggleLike,
  onToggleSave,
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
  const rankingId = item.type === 'ranking' ? (item.payload as RankingPostPayload).rankingId : null;

  function openItem(): void {
    if (rankingId) {
      router.push(listHref(rankingId));
      return;
    }
    onOpen(item.id);
  }

  return (
    <Card
      flush
      testID={`feed-card-${item.id}`}
      style={{
        borderRadius: 18,
        borderColor: tokens.color.border,
        backgroundColor: tokens.color.surface,
      }}
    >
      <View style={{ paddingHorizontal: 16, paddingTop: 15, paddingBottom: 12 }}>
        <FeedCardHeader item={item} />
      </View>
      <View>
        <Pressable
          testID={`open-${item.id}`}
          onPress={openItem}
          style={{ paddingHorizontal: 16, paddingBottom: 15 }}
        >
          <FeedCardBody item={item} onOpenList={(id) => router.push(listHref(id))} />
        </Pressable>

        {showFypScore && item.fypScore ? (
          <View style={{ paddingHorizontal: tokens.spacing.md, paddingBottom: tokens.spacing.md }}>
            <FypExplainer score={item.fypScore} activityEventId={item.id} />
          </View>
        ) : null}

        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: tokens.color.divider,
            paddingHorizontal: 20,
            paddingVertical: 13,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <ActionButton
            testID={`like-${item.id}`}
            icon={item.viewerState.liked ? 'heart-filled' : 'heart'}
            label={item.viewerState.liked ? 'Unlike' : 'Like'}
            active={item.viewerState.liked}
            emphasized
            count={item.counts.likes}
            onPress={() => onToggleLike(item)}
          />
          <ActionButton
            testID={`comment-${item.id}`}
            icon="comment"
            label="Comment"
            count={item.counts.comments}
            onPress={openItem}
          />
          <ActionButton
            testID={`save-${item.id}`}
            icon={item.viewerState.saved ? 'bookmark-filled' : 'bookmark'}
            label={
              item.viewerState.saved ? 'Unsave' : item.type === 'ranking' ? 'Save list' : 'Save'
            }
            active={item.viewerState.saved}
            onPress={() => onToggleSave(item)}
          />
          <ActionButton testID={`share-${item.id}`} icon="share" label="Share" onPress={openItem} />
        </View>
      </View>
    </Card>
  );
}

function FeedCardBody({
  item,
  onOpenList,
}: {
  item: FeedItem;
  onOpenList: (rankingId: string) => void;
}): React.JSX.Element {
  if (item.type === 'rating') {
    const p = item.payload as RatingPostPayload;
    return (
      <View style={{ flexDirection: 'row', gap: 14 }}>
        <RatingMedia fallbackIcon={categoryIcon(p.category)} photos={item.mediaPreview} />
        <View style={{ flex: 1, paddingVertical: 7, gap: 7 }}>
          <Text
            numberOfLines={2}
            style={{
              color: tokens.color.text,
              fontFamily: tokens.fontFamily.semibold,
              fontWeight: tokens.fontWeight.semibold,
              fontSize: 19,
              lineHeight: 23,
            }}
          >
            {p.itemTitle}
          </Text>
          {p.itemSubtitle ? (
            <Text
              numberOfLines={1}
              style={{
                color: tokens.color.textMuted,
                fontFamily: tokens.fontFamily.regular,
                fontSize: 14,
                lineHeight: 18,
              }}
            >
              {p.itemSubtitle}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm }}>
            <StarRating
              testID={`feed-rating-${item.id}`}
              value={p.ratingValue}
              size={18}
              color={tokens.color.accent}
            />
            <Text
              testID={`feed-rating-${item.id}-value`}
              style={{
                color: tokens.color.textMuted,
                fontFamily: tokens.fontFamily.semibold,
                fontSize: 14,
                fontWeight: tokens.fontWeight.semibold,
              }}
            >
              {formatRating(p.ratingValue)}
            </Text>
          </View>
          {p.reviewSnippet ? (
            <Text
              numberOfLines={2}
              style={{
                color: tokens.color.text,
                fontFamily: tokens.fontFamily.regular,
                fontSize: 14,
                lineHeight: 20,
              }}
            >
              {`"${p.reviewSnippet}"`}
            </Text>
          ) : null}
        </View>
      </View>
    );
  }

  if (item.type === 'ranking') {
    const p = item.payload as RankingPostPayload;
    const titleCount = p.itemCount === 1 ? '1 title' : `${p.itemCount} titles`;
    return (
      <View style={{ flexDirection: 'row', gap: 14 }}>
        <ListCollageMedia photos={item.mediaPreview} />
        <View style={{ flex: 1, paddingVertical: 6, gap: 7 }}>
          <Pressable
            testID={`view-list-${item.id}`}
            accessibilityRole="button"
            onPress={() => onOpenList(p.rankingId)}
          >
            <Text
              numberOfLines={2}
              style={{
                color: tokens.color.text,
                fontFamily: tokens.fontFamily.semibold,
                fontWeight: tokens.fontWeight.semibold,
                fontSize: 19,
                lineHeight: 23,
              }}
            >
              {p.title}
            </Text>
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Text
              style={{
                color: tokens.color.text,
                fontFamily: tokens.fontFamily.regular,
                fontSize: 14,
              }}
            >
              {titleCount}
            </Text>
            <Text style={{ color: tokens.color.textMuted, fontSize: 14 }}>·</Text>
            <Icon name="globe" size={15} color={tokens.color.textMuted} weight={1.8} />
            <Text
              style={{
                color: tokens.color.textMuted,
                fontFamily: tokens.fontFamily.regular,
                fontSize: 14,
              }}
            >
              {item.visibility === 'public' ? 'Public' : 'Friends'}
            </Text>
          </View>
          {p.previewItemTitles.length > 0 ? (
            <Text
              numberOfLines={2}
              style={{
                color: tokens.color.text,
                fontFamily: tokens.fontFamily.regular,
                fontSize: 14,
                lineHeight: 20,
              }}
            >
              {p.previewItemTitles.join(' · ')}
            </Text>
          ) : null}
          {item.counts.saves > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
              <View style={{ flexDirection: 'row', width: 45 }}>
                {[0, 1, 2].slice(0, Math.min(3, item.counts.saves)).map((idx) => (
                  <View
                    key={idx}
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 11,
                      backgroundColor:
                        idx === 0
                          ? tokens.color.accentSoft
                          : idx === 1
                            ? tokens.color.surfaceMuted
                            : tokens.color.border,
                      borderWidth: 1,
                      borderColor: tokens.color.surface,
                      marginLeft: idx === 0 ? 0 : -8,
                    }}
                  />
                ))}
              </View>
              <Text
                style={{
                  color: tokens.color.textMuted,
                  fontFamily: tokens.fontFamily.regular,
                  fontSize: 13,
                }}
              >
                Saved by {item.counts.saves} {item.counts.saves === 1 ? 'person' : 'people'}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    );
  }

  const p = item.payload as AccoladePostPayload;
  return (
    <View style={{ flexDirection: 'row', gap: 14 }}>
      <RatingMedia fallbackIcon="verified" photos={item.mediaPreview} />
      <View style={{ flex: 1, paddingVertical: 7, gap: 7 }}>
        <Text
          numberOfLines={2}
          style={{
            color: tokens.color.text,
            fontFamily: tokens.fontFamily.semibold,
            fontWeight: tokens.fontWeight.semibold,
            fontSize: 19,
            lineHeight: 23,
          }}
        >
          Earned {p.name}
        </Text>
        <Text
          style={{
            color: tokens.color.textMuted,
            fontFamily: tokens.fontFamily.regular,
            fontSize: 14,
          }}
        >
          Level {p.level}
        </Text>
      </View>
    </View>
  );
}

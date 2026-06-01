// The shared profile-identity surface (project J1–J5 / B5), used by the own
// Profile tab and the other-user profile screen. Header + stats + Top Genres +
// featured-lists strip + the locked tab bar (Top 5s · Lists · Activity ·
// Accolades) + the owner taste-tag picker. Every section is empty-state-safe.

import type { FeedItem, ProfileAccolade, ProfileView, RatingPostPayload } from '@legible/types';
import { SUGGESTED_TASTE_TAGS } from '@legible/types';
import { tokens } from '@legible/ui';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { fetchProfileActivity, updateTasteTags } from '../api/profile';
import {
  accoladeDetailHref,
  accoladesHref,
  listHref,
  postHref,
  profileNetworkHref,
  rateHref,
} from '../routes';
import { Avatar, Button, Card, Chip, SectionHeader, SegmentedTabs } from '../ui';

import { AccoladesGrid } from './AccoladesGrid';
import { FeedCard } from './FeedCard';
import { ListCard } from './ListCard';
import { Top5Cards } from './Top5Cards';

type ProfileTab = 'top5' | 'lists' | 'activity' | 'accolades';
const TABS = [
  { key: 'top5' as const, label: 'Top 5s' },
  { key: 'lists' as const, label: 'Lists' },
  { key: 'activity' as const, label: 'Activity' },
  { key: 'accolades' as const, label: 'Accolades' },
];

function Stat({
  label,
  value,
  onPress,
}: {
  label: string;
  value: number;
  onPress?: () => void;
}): React.JSX.Element {
  const body = (
    <>
      <Text
        style={{
          fontSize: tokens.fontSize.lg,
          fontFamily: tokens.fontFamily.bold,
          fontWeight: tokens.fontWeight.bold,
          color: tokens.color.text,
        }}
      >
        {value}
      </Text>
      <Text
        style={{
          fontSize: tokens.fontSize.xs,
          fontFamily: tokens.fontFamily.medium,
          color: tokens.color.textMuted,
        }}
      >
        {label}
      </Text>
    </>
  );

  if (onPress) {
    return (
      <Pressable
        testID={`profile-stat-${label}`}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        onPress={onPress}
        style={{ alignItems: 'center', flex: 1 }}
      >
        {body}
      </Pressable>
    );
  }

  return (
    <View testID={`profile-stat-${label}`} style={{ alignItems: 'center', flex: 1 }}>
      {body}
    </View>
  );
}

export function ProfileIdentity({
  view,
  token,
  isOwner,
  onRefetch,
  headerExtra,
}: {
  view: ProfileView;
  token: string;
  isOwner: boolean;
  onRefetch: () => void;
  headerExtra?: ReactNode;
}): React.JSX.Element {
  const router = useRouter();
  const [tab, setTab] = useState<ProfileTab>('top5');
  const [editingTags, setEditingTags] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>(view.tasteTags);
  const [savingTags, setSavingTags] = useState(false);

  const activity = useQuery({
    queryKey: ['profile-activity', view.username],
    enabled: tab === 'activity',
    queryFn: () => fetchProfileActivity(token, view.username),
  });

  function toggleTag(t: string): void {
    setSelectedTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  }

  async function saveTags(): Promise<void> {
    setSavingTags(true);
    try {
      await updateTasteTags(token, { tags: selectedTags });
      setEditingTags(false);
      onRefetch();
    } finally {
      setSavingTags(false);
    }
  }

  return (
    <ScrollView
      testID="profile-identity"
      style={{ flex: 1, backgroundColor: tokens.color.background }}
      contentContainerStyle={{ padding: tokens.spacing.lg, gap: tokens.spacing.md }}
    >
      {/* header */}
      <View style={{ alignItems: 'center', gap: tokens.spacing.sm }}>
        <View testID="profile-avatar">
          <Avatar url={view.avatarUrl} name={view.displayName} size={88} />
        </View>
        {!view.avatarUrl ? (
          <View testID="profile-avatar-placeholder" style={{ width: 1, height: 1, opacity: 0 }} />
        ) : null}
        <Text
          style={{
            fontSize: tokens.fontSize.xxl,
            fontFamily: tokens.fontFamily.bold,
            fontWeight: tokens.fontWeight.bold,
            color: tokens.color.text,
          }}
        >
          {view.displayName}
        </Text>
        <Text
          style={{
            fontSize: tokens.fontSize.md,
            fontFamily: tokens.fontFamily.medium,
            color: tokens.color.textMuted,
          }}
        >
          {`@${view.username}`}
        </Text>
        {view.bio ? (
          <Text
            style={{
              color: tokens.color.text,
              fontFamily: tokens.fontFamily.regular,
              textAlign: 'center',
              lineHeight: 20,
            }}
          >
            {view.bio}
          </Text>
        ) : null}
      </View>

      {/* stats row (Ratings / Reviews / Lists / Followers / Following) */}
      <Card testID="profile-stats" style={{ paddingVertical: tokens.spacing.md }}>
        <View style={{ flexDirection: 'row' }}>
          <Stat label="Ratings" value={view.counts.ratings} />
          <Stat label="Reviews" value={view.counts.reviews} />
          <Stat label="Lists" value={view.counts.lists} />
          <Stat
            label="Followers"
            value={view.counts.followers}
            onPress={() => router.push(profileNetworkHref(view.username, 'followers'))}
          />
          <Stat
            label="Following"
            value={view.counts.following}
            onPress={() => router.push(profileNetworkHref(view.username, 'following'))}
          />
        </View>
      </Card>

      {headerExtra ? <View style={{ gap: tokens.spacing.sm }}>{headerExtra}</View> : null}

      {/* taste tags */}
      {editingTags ? (
        <View style={{ gap: tokens.spacing.sm }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.spacing.xs }}>
            {SUGGESTED_TASTE_TAGS.map((t) => {
              const on = selectedTags.includes(t);
              return (
                <Chip
                  key={t}
                  testID={`taste-toggle-${t}`}
                  label={t}
                  selected={on}
                  onPress={() => toggleTag(t)}
                />
              );
            })}
          </View>
          <Button
            testID="save-taste-tags"
            disabled={savingTags}
            label={savingTags ? 'Saving...' : 'Save tags'}
            onPress={() => void saveTags()}
          />
        </View>
      ) : view.tasteTags.length > 0 || isOwner ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: tokens.spacing.xs,
            alignItems: 'center',
          }}
        >
          {view.tasteTags.map((t) => (
            <Chip key={t} testID={`taste-tag-${t}`} label={t} />
          ))}
          {isOwner ? (
            <Pressable
              testID="edit-taste-tags"
              accessibilityRole="button"
              onPress={() => {
                setSelectedTags(view.tasteTags);
                setEditingTags(true);
              }}
            >
              <Text
                style={{
                  color: tokens.color.accent,
                  fontFamily: tokens.fontFamily.semibold,
                  fontSize: tokens.fontSize.sm,
                }}
              >
                {view.tasteTags.length > 0 ? 'Edit tags' : '+ Add taste tags'}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* Top Genres / Categories */}
      {view.topGenres.length > 0 ? (
        <View style={{ gap: tokens.spacing.xs }}>
          <SectionHeader title="Taste Identity" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.spacing.xs }}>
            {view.topGenres.map((g) => (
              <Chip
                key={`${g.label}-${g.kind}`}
                testID={`genre-chip-${g.label}`}
                label={`${g.label} ${g.pct}%`}
              />
            ))}
          </View>
        </View>
      ) : null}

      {/* featured-lists strip */}
      {view.featuredLists.length > 0 ? (
        <View testID="featured-strip" style={{ gap: tokens.spacing.xs }}>
          <SectionHeader title="Featured Lists" />
          {view.featuredLists.map((s) => (
            <ListCard key={s.id} summary={s} onPress={() => router.push(listHref(s.id))} />
          ))}
        </View>
      ) : null}

      {/* tab bar */}
      <SegmentedTabs
        segments={TABS}
        value={tab}
        onChange={(k) => setTab(k)}
        variant="underline"
        testIDPrefix="profile-tab"
      />

      {/* tab content */}
      {tab === 'top5' ? (
        <Top5Cards top5={view.top5} isOwner={isOwner} token={token} onSaved={onRefetch} />
      ) : null}

      {tab === 'lists' ? (
        view.lists.length > 0 ? (
          <View style={{ gap: tokens.spacing.sm }}>
            {view.lists.map((s) => (
              <ListCard key={s.id} summary={s} onPress={() => router.push(listHref(s.id))} />
            ))}
          </View>
        ) : (
          <Text testID="lists-empty" style={{ color: tokens.color.textMuted }}>
            No lists yet.
          </Text>
        )
      ) : null}

      {tab === 'activity' ? (
        (activity.data?.items ?? []).length > 0 ? (
          <View style={{ gap: tokens.spacing.sm }}>
            {(activity.data?.items ?? []).map((item: FeedItem) => (
              <FeedCard
                key={item.id}
                item={item}
                showFypScore={false}
                onOpen={(id) => router.push(postHref(id))}
                onToggleLike={(it) => router.push(postHref(it.id))}
                onToggleSave={(it) => router.push(postHref(it.id))}
                onRateItToo={(p: RatingPostPayload) =>
                  router.push(
                    rateHref({
                      itemId: p.itemId,
                      itemTitle: p.itemTitle,
                      itemCategory: p.category,
                      itemSubtitle: p.itemSubtitle,
                    }),
                  )
                }
              />
            ))}
          </View>
        ) : (
          <Text testID="activity-empty" style={{ color: tokens.color.textMuted }}>
            No activity yet.
          </Text>
        )
      ) : null}

      {tab === 'accolades' ? (
        <View style={{ gap: tokens.spacing.sm }}>
          <AccoladesGrid
            accolades={view.accolades}
            {...(isOwner
              ? {
                  onPressBadge: (a: ProfileAccolade) =>
                    router.push(accoladeDetailHref(a.key.replace(/_l\d+$/, ''))),
                }
              : {})}
          />
          {isOwner ? (
            <Pressable
              testID="accolades-see-all"
              accessibilityRole="button"
              onPress={() => router.push(accoladesHref())}
              style={{ paddingVertical: tokens.spacing.sm }}
            >
              <Text
                style={{
                  color: tokens.color.accent,
                  fontFamily: tokens.fontFamily.semibold,
                  fontWeight: tokens.fontWeight.semibold,
                }}
              >
                See all accolades
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </ScrollView>
  );
}

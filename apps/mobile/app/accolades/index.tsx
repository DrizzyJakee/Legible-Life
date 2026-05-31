// Accolades overview (project K5/K6): the badge grid, the total Accolades Earned
// counter, and the Top X% Among All Users / Top Y% Among Friends percentiles —
// each hidden when its cohort is under the floor (server returns null).

import type { AccoladeOverviewItem } from '@legible/types';
import { tokens } from '@legible/ui';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import { fetchAccoladeOverview } from '../../src/api/accolades';
import { useSession } from '../../src/auth/useSession';
import { accoladeDetailHref } from '../../src/routes';
import { Card, Icon, SectionHeader } from '../../src/ui';

function fmt(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function familyColor(family: string): string {
  if (family.includes('book')) return tokens.color.accoladeTier.bookworm;
  if (family.includes('food')) return tokens.color.accoladeTier.food;
  if (family.includes('list')) return tokens.color.accoladeTier.listmaker;
  if (family.includes('review')) return tokens.color.accoladeTier.reviewer;
  if (family.includes('gem')) return tokens.color.accoladeTier.gem;
  return tokens.color.accoladeTier.critic;
}

function BadgeMark({ color }: { color: string }): React.JSX.Element {
  return (
    <View
      style={{
        width: 58,
        height: 58,
        borderRadius: tokens.radius.lg,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ rotate: '45deg' }],
      }}
    >
      <View style={{ transform: [{ rotate: '-45deg' }] }}>
        <Icon name="star-filled" size={28} color={tokens.color.onAccent} />
      </View>
    </View>
  );
}

export default function AccoladesOverviewScreen(): React.JSX.Element {
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const router = useRouter();

  const overview = useQuery({
    queryKey: ['accolade-overview'],
    enabled: Boolean(session),
    queryFn: () => fetchAccoladeOverview(token),
  });

  if (overview.isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: tokens.color.background }}>
        <ActivityIndicator color={tokens.color.accent} />
      </View>
    );
  }

  const data = overview.data;
  if (!data) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: tokens.color.background }}>
        <Text
          testID="accolades-missing"
          style={{ color: tokens.color.textMuted, textAlign: 'center' }}
        >
          Accolades unavailable.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: tokens.color.background }}
      contentContainerStyle={{ padding: tokens.spacing.md, gap: tokens.spacing.md }}
    >
      <Text
        testID="accolades-title"
        style={{
          color: tokens.color.text,
          fontFamily: tokens.fontFamily.bold,
          fontSize: tokens.fontSize.xxl,
          fontWeight: tokens.fontWeight.bold,
        }}
      >
        Accolades
      </Text>

      <Card style={{ gap: tokens.spacing.sm }}>
        <View
          style={{ flexDirection: 'row', justifyContent: 'space-between', gap: tokens.spacing.md }}
        >
          <View style={{ flex: 1 }}>
            <Text
              testID="accolades-total"
              style={{
                color: tokens.color.text,
                fontFamily: tokens.fontFamily.bold,
                fontSize: tokens.fontSize.xxl,
                fontWeight: tokens.fontWeight.bold,
              }}
            >
              {data.totalEarned} Earned
            </Text>
            <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}>
              Keep exploring and sharing your taste.
            </Text>
          </View>
          {data.allPct != null ? (
            <View style={{ alignItems: 'flex-end' }}>
              <Text
                testID="accolades-pct-all"
                style={{
                  color: tokens.color.text,
                  fontFamily: tokens.fontFamily.bold,
                  fontSize: tokens.fontSize.lg,
                  fontWeight: tokens.fontWeight.bold,
                }}
              >
                Top {data.allPct}% Among All Users
              </Text>
              <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.xs }}>
                Among All Users
              </Text>
            </View>
          ) : null}
        </View>
        {data.friendsPct != null ? (
          <Text testID="accolades-pct-friends" style={{ color: tokens.color.textMuted }}>
            Top {data.friendsPct}% Among Friends
          </Text>
        ) : null}
      </Card>

      <SectionHeader title="Your Badges" />

      <View
        testID="accolades-overview-grid"
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.spacing.sm }}
      >
        {data.items.map((it: AccoladeOverviewItem) => (
          <Pressable
            key={it.family}
            testID={`accolade-card-${it.family}`}
            accessibilityRole="button"
            onPress={() => router.push(accoladeDetailHref(it.family))}
            style={{
              width: '47%',
              padding: tokens.spacing.md,
              backgroundColor: it.earned ? tokens.color.surface : tokens.color.surfaceMuted,
              borderRadius: tokens.radius.lg,
              borderWidth: 1,
              borderColor: tokens.color.border,
              gap: tokens.spacing.xs,
              alignItems: 'center',
            }}
          >
            <BadgeMark color={familyColor(it.family)} />
            <Text
              numberOfLines={1}
              style={{
                color: tokens.color.text,
                fontFamily: tokens.fontFamily.semibold,
                fontWeight: tokens.fontWeight.semibold,
                textAlign: 'center',
              }}
            >
              {it.name}
            </Text>
            <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}>
              {it.earned ? `Level ${it.level}` : 'In progress'}
            </Text>
            <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.xs }}>
              {fmt(it.progress)} / {fmt(it.threshold)} XP
            </Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

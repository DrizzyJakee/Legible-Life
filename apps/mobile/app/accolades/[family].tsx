// Accolade detail (project K4): badge, current/next level, an XP bar
// (progress / threshold), the requirement checklist with x/y progress, Recent
// Milestones, and Next Level Reward.

import type { AccoladeMilestone, AccoladeRequirementProgress } from '@legible/types';
import { tokens } from '@legible/ui';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { fetchAccoladeDetail } from '../../src/api/accolades';
import { useSession } from '../../src/auth/useSession';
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

export default function AccoladeDetailScreen(): React.JSX.Element {
  const params = useLocalSearchParams<{ family: string }>();
  const family = String(params.family ?? '');
  const { session } = useSession();
  const token = session?.access_token ?? '';

  const detail = useQuery({
    queryKey: ['accolade-detail', family],
    enabled: Boolean(session) && family.length > 0,
    queryFn: () => fetchAccoladeDetail(token, family),
  });

  if (detail.isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: tokens.color.background }}>
        <ActivityIndicator color={tokens.color.accent} />
      </View>
    );
  }

  const d = detail.data;
  if (!d) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: tokens.color.background }}>
        <Text
          testID="accolade-detail-missing"
          style={{ color: tokens.color.textMuted, textAlign: 'center' }}
        >
          Accolade not found.
        </Text>
      </View>
    );
  }

  const pct = d.threshold > 0 ? Math.min(100, Math.round((d.progress / d.threshold) * 100)) : 0;
  const badgeColor = familyColor(d.family);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: tokens.color.background }}
      contentContainerStyle={{ padding: tokens.spacing.md, gap: tokens.spacing.md }}
    >
      <Card style={{ alignItems: 'center', gap: tokens.spacing.md }}>
        <View
          style={{
            width: 112,
            height: 112,
            borderRadius: tokens.radius.xl,
            backgroundColor: badgeColor,
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ rotate: '45deg' }],
          }}
        >
          <View style={{ transform: [{ rotate: '-45deg' }] }}>
            <Icon name="star-filled" size={54} color={tokens.color.onAccent} />
          </View>
        </View>
        <Text
          testID="accolade-detail-name"
          style={{
            color: tokens.color.text,
            fontFamily: tokens.fontFamily.bold,
            fontSize: tokens.fontSize.xxl,
            fontWeight: tokens.fontWeight.bold,
            textAlign: 'center',
          }}
        >
          {d.name}
        </Text>
        <Text
          testID="accolade-detail-level"
          style={{
            color: badgeColor,
            fontFamily: tokens.fontFamily.semibold,
            fontWeight: tokens.fontWeight.semibold,
          }}
        >
          Level {d.level} / {d.maxLevel}
        </Text>

        {/* XP bar */}
        <View style={{ width: '100%', gap: tokens.spacing.xs }}>
          <View
            testID="accolade-xp-track"
            style={{
              height: 10,
              borderRadius: tokens.radius.pill,
              backgroundColor: tokens.color.surfaceMuted,
              overflow: 'hidden',
            }}
          >
            <View
              testID="accolade-xp-fill"
              style={{ width: `${pct}%`, height: 10, backgroundColor: badgeColor }}
            />
          </View>
          <Text
            testID="accolade-xp-label"
            style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}
          >
            {fmt(d.progress)} / {fmt(d.threshold)} XP
          </Text>
        </View>
      </Card>

      {/* requirement checklist */}
      <SectionHeader title="Level Progress" />
      {d.requirements.map((r: AccoladeRequirementProgress, i: number) => (
        <Card key={i} testID={`accolade-req-${i}`} style={{ padding: tokens.spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm }}>
            <Icon
              name={r.have >= r.need ? 'check' : 'star'}
              size={18}
              color={r.have >= r.need ? tokens.color.accent : tokens.color.textMuted}
            />
            <Text style={{ flex: 1, color: tokens.color.textMuted }}>
              {r.label}: {r.have} / {r.need}
            </Text>
          </View>
        </Card>
      ))}

      {/* recent milestones */}
      {d.recentMilestones.length > 0 ? (
        <View style={{ gap: 2 }}>
          <SectionHeader title="Recent Milestones" />
          {d.recentMilestones.map((m: AccoladeMilestone, i: number) => (
            <Card key={i} testID={`accolade-milestone-${i}`} style={{ padding: tokens.spacing.sm }}>
              <Text style={{ color: tokens.color.textMuted }}>Reached Level {m.level}</Text>
            </Card>
          ))}
        </View>
      ) : null}

      {/* next level reward */}
      <Card testID="accolade-reward" style={{ gap: tokens.spacing.xs }}>
        <Text
          style={{
            color: tokens.color.text,
            fontFamily: tokens.fontFamily.semibold,
            fontWeight: tokens.fontWeight.semibold,
          }}
        >
          Next Level Reward
        </Text>
        <Text style={{ color: tokens.color.textMuted }}>{d.nextLevelReward}</Text>
      </Card>
    </ScrollView>
  );
}

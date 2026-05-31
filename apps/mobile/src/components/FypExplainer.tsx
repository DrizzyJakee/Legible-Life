// Dev-mode per-card FYP score explainer (project F4). Renders the §11 term
// breakdown so the FYP ranking is legible during development. Only mounted in
// __DEV__ (the Home screen gates it); never shown in a release build.

import type { FypScoreBreakdown } from '@legible/types';
import { tokens } from '@legible/ui';
import { Text, View } from 'react-native';

export function FypExplainer({
  score,
  activityEventId,
}: {
  score: FypScoreBreakdown;
  activityEventId: string;
}): React.JSX.Element {
  const rows: ReadonlyArray<readonly [string, number]> = [
    ['interest_match', score.interestMatch],
    ['engagement_velocity', score.engagementVelocity],
    ['taste_similarity', score.tasteSimilarity],
    ['recency', score.recency],
    ['diversity_bonus', score.diversityBonus],
    ['− seen_penalty', -score.seenPenalty],
    ['− blocked_author_penalty', -score.blockedAuthorPenalty],
  ];
  return (
    <View
      testID={`fyp-explainer-${activityEventId}`}
      style={{
        marginTop: tokens.spacing.sm,
        padding: tokens.spacing.sm,
        borderRadius: tokens.radius.sm,
        backgroundColor: tokens.color.surfaceMuted,
        gap: tokens.spacing.xxs,
      }}
    >
      <Text
        style={{
          fontSize: tokens.fontSize.xs,
          fontWeight: tokens.fontWeight.bold,
          color: tokens.color.text,
        }}
      >
        FYP score {score.total.toFixed(3)}
      </Text>
      {rows.map(([label, value]) => (
        <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text
            style={{
              fontSize: tokens.fontSize.xs,
              color: tokens.color.textMuted,
              fontFamily: tokens.fontFamily.mono,
            }}
          >
            {label}
          </Text>
          <Text
            style={{
              fontSize: tokens.fontSize.xs,
              color: tokens.color.textMuted,
              fontFamily: tokens.fontFamily.mono,
            }}
          >
            {value.toFixed(2)}
          </Text>
        </View>
      ))}
    </View>
  );
}

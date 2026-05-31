// A ranking card for the Lists Hub + the editorial rail (project H5/H7). Shows the
// cover-or-collage, the title, the creator, and the save/comment counts. Tapping
// opens List Detail. Text nodes are single strings (RNTL split-text-node gotcha).

import type { RankingSummary } from '@legible/types';
import { tokens } from '@legible/ui';
import { Text, View } from 'react-native';

import { Card, Icon } from '../ui';

import { CollageCover } from './CollageCover';

export function ListCard({
  summary,
  onPress,
}: {
  summary: RankingSummary;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Card
      testID={`list-card-${summary.id}`}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        gap: tokens.spacing.md,
        alignItems: 'center',
      }}
    >
      <CollageCover
        coverImageUrl={summary.coverImageUrl}
        previewItems={summary.previewItems}
        size={56}
      />
      <View style={{ flex: 1, gap: 2 }}>
        <Text
          numberOfLines={2}
          style={{
            color: tokens.color.text,
            fontFamily: tokens.fontFamily.semibold,
            fontWeight: tokens.fontWeight.semibold,
          }}
        >
          {summary.title}
        </Text>
        <Text
          style={{
            color: tokens.color.textMuted,
            fontFamily: tokens.fontFamily.regular,
            fontSize: tokens.fontSize.sm,
          }}
        >
          {`List by @${summary.creator.username}`}
        </Text>
        <View style={{ flexDirection: 'row', gap: tokens.spacing.md, marginTop: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.xs }}>
            <Icon name="heart" size={13} color={tokens.color.textMuted} />
            <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.xs }}>
              {summary.counts.saves}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.xs }}>
            <Icon name="comment" size={13} color={tokens.color.textMuted} />
            <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.xs }}>
              {summary.counts.comments}
            </Text>
          </View>
        </View>
      </View>
      <Icon name="chevron-right" size={18} color={tokens.color.textMuted} />
    </Card>
  );
}

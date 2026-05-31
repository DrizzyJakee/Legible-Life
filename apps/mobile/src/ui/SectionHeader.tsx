// Section header (design-refresh U5): a bold title with an optional "See all"
// link on the right (Profile/Lists/Search/Accolades sections).

import { tokens } from '@legible/ui';
import { Pressable, Text, View } from 'react-native';

export interface SectionHeaderProps {
  title: string;
  onSeeAll?: () => void;
  seeAllLabel?: string;
  testID?: string;
}

export function SectionHeader({
  title,
  onSeeAll,
  seeAllLabel = 'See all',
  testID,
}: SectionHeaderProps): React.JSX.Element {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: tokens.spacing.sm,
      }}
    >
      <Text
        style={{
          color: tokens.color.text,
          fontFamily: tokens.fontFamily.bold,
          fontWeight: tokens.fontWeight.bold,
          fontSize: tokens.fontSize.lg,
        }}
      >
        {title}
      </Text>
      {onSeeAll ? (
        <Pressable
          testID={testID}
          accessibilityRole="button"
          accessibilityLabel={`${seeAllLabel} ${title}`}
          onPress={onSeeAll}
        >
          <Text
            style={{
              color: tokens.color.link,
              fontFamily: tokens.fontFamily.medium,
              fontSize: tokens.fontSize.sm,
            }}
          >
            {seeAllLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// Accolades grid for the profile Accolades tab (project J4 / B5 / K5). Renders
// the user_accolades rows with a graceful empty state. When `onPressBadge` is
// provided (Phase 9) each badge links into the accolade detail.

import type { ProfileAccolade } from '@legible/types';
import { tokens } from '@legible/ui';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '../ui';

export function AccoladesGrid({
  accolades,
  onPressBadge,
}: {
  accolades: ProfileAccolade[];
  onPressBadge?: (accolade: ProfileAccolade) => void;
}): React.JSX.Element {
  if (accolades.length === 0) {
    return (
      <Text
        testID="accolades-empty"
        style={{ color: tokens.color.textMuted, padding: tokens.spacing.md }}
      >
        No accolades yet.
      </Text>
    );
  }
  return (
    <View
      testID="accolades-grid"
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.spacing.sm }}
    >
      {accolades.map((a) => (
        <Pressable
          key={a.key}
          testID={`accolade-${a.key}`}
          accessibilityRole={onPressBadge ? 'button' : undefined}
          disabled={!onPressBadge}
          onPress={onPressBadge ? () => onPressBadge(a) : undefined}
          style={{
            width: '47%',
            padding: tokens.spacing.md,
            backgroundColor: a.earned ? tokens.color.surface : tokens.color.surfaceMuted,
            borderRadius: tokens.radius.lg,
            borderWidth: 1,
            borderColor: a.earned ? tokens.color.accentSoft : tokens.color.border,
            gap: tokens.spacing.xs,
            alignItems: 'center',
          }}
        >
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: tokens.radius.lg,
              backgroundColor: a.earned ? tokens.color.accentSoft : tokens.color.surface,
              alignItems: 'center',
              justifyContent: 'center',
              transform: [{ rotate: '45deg' }],
            }}
          >
            <View style={{ transform: [{ rotate: '-45deg' }] }}>
              <Icon
                name="star-filled"
                size={24}
                color={a.earned ? tokens.color.accent : tokens.color.textMuted}
              />
            </View>
          </View>
          <Text
            numberOfLines={1}
            style={{
              color: tokens.color.text,
              fontFamily: tokens.fontFamily.semibold,
              fontWeight: tokens.fontWeight.semibold,
              textAlign: 'center',
            }}
          >
            {a.name}
          </Text>
          <Text
            style={{
              color: tokens.color.textMuted,
              fontFamily: tokens.fontFamily.medium,
              fontSize: tokens.fontSize.sm,
            }}
          >
            {a.earned ? `Level ${a.level}` : 'In progress'}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

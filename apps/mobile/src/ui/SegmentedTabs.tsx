// Segmented tabs primitive (design-refresh U5). Two looks:
//  - 'underline': the Friends/Following/FYP, Lists-hub, List·Map, and profile
//    tab bars — active segment in accent with an underline rule.
//  - 'pill': a rounded pill group (kept for back-compat with the old
//    SegmentedControl call sites).
// Replaces src/components/SegmentedControl.tsx.

import { tokens } from '@legible/ui';
import { Pressable, Text, View } from 'react-native';

export interface Segment<T extends string> {
  key: T;
  label: string;
}

export interface SegmentedTabsProps<T extends string> {
  segments: ReadonlyArray<Segment<T>>;
  value: T;
  onChange: (key: T) => void;
  variant?: 'underline' | 'pill';
  testIDPrefix?: string;
}

export function SegmentedTabs<T extends string>({
  segments,
  value,
  onChange,
  variant = 'underline',
  testIDPrefix = 'seg',
}: SegmentedTabsProps<T>): React.JSX.Element {
  if (variant === 'pill') {
    return (
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: tokens.color.surface,
          borderRadius: tokens.radius.pill,
          padding: 3,
          gap: 3,
          borderWidth: 1,
          borderColor: tokens.color.border,
        }}
      >
        {segments.map((s) => {
          const active = s.key === value;
          return (
            <Pressable
              key={s.key}
              testID={`${testIDPrefix}-${s.key}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => onChange(s.key)}
              style={{
                flex: 1,
                minHeight: 42,
                paddingVertical: tokens.spacing.sm,
                borderRadius: tokens.radius.pill,
                backgroundColor: active ? tokens.color.surface : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
                ...(active ? tokens.elevation.card : {}),
              }}
            >
              <Text
                style={{
                  color: active ? tokens.color.accent : tokens.color.text,
                  fontFamily: active ? tokens.fontFamily.semibold : tokens.fontFamily.medium,
                  fontWeight: active ? tokens.fontWeight.semibold : tokens.fontWeight.medium,
                  fontSize: 15,
                }}
              >
                {s.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', gap: tokens.spacing.lg }}>
      {segments.map((s) => {
        const active = s.key === value;
        return (
          <Pressable
            key={s.key}
            testID={`${testIDPrefix}-${s.key}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(s.key)}
            style={{ paddingVertical: tokens.spacing.sm, alignItems: 'center' }}
          >
            <Text
              style={{
                color: active ? tokens.color.accent : tokens.color.textMuted,
                fontFamily: active ? tokens.fontFamily.semibold : tokens.fontFamily.medium,
                fontWeight: active ? tokens.fontWeight.semibold : tokens.fontWeight.regular,
                fontSize: tokens.fontSize.md,
              }}
            >
              {s.label}
            </Text>
            <View
              style={{
                height: 2,
                alignSelf: 'stretch',
                marginTop: tokens.spacing.xs,
                borderRadius: tokens.radius.pill,
                backgroundColor: active ? tokens.color.accent : 'transparent',
              }}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

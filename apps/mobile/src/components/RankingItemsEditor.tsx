// Up/down reorder + remove editor for the create/edit ranking flow (project H2,
// scope decision 2 — no drag library). The parent owns the items array + state;
// this is presentational, emitting index-based move/remove callbacks. Position
// labels are 1-based. Single-string Text nodes (RNTL gotcha).

import { tokens } from '@legible/ui';
import { Pressable, Text, View } from 'react-native';

export interface EditableRankingItem {
  itemId: string;
  title: string;
  note?: string;
}

export function RankingItemsEditor({
  items,
  onMoveUp,
  onMoveDown,
  onRemove,
}: {
  items: EditableRankingItem[];
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  /** When omitted, the remove control is hidden — e.g. editing a published
   * list, which supports reorder but not item removal (no DELETE-item endpoint). */
  onRemove?: (index: number) => void;
}): React.JSX.Element {
  return (
    <View style={{ gap: tokens.spacing.sm }}>
      {items.map((it, i) => {
        const atTop = i === 0;
        const atBottom = i === items.length - 1;
        return (
          <View
            key={it.itemId}
            testID={`editor-item-${it.itemId}`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: tokens.spacing.sm,
              padding: tokens.spacing.sm,
              backgroundColor: tokens.color.surface,
              borderRadius: tokens.radius.md,
            }}
          >
            <Text style={{ color: tokens.color.textMuted, width: 20 }}>{`${i + 1}`}</Text>
            <Text style={{ flex: 1, color: tokens.color.text }}>{it.title}</Text>
            <Pressable
              testID={`editor-up-${it.itemId}`}
              accessibilityRole="button"
              disabled={atTop}
              onPress={() => onMoveUp(i)}
            >
              <Text
                style={{
                  color: atTop ? tokens.color.border : tokens.color.accent,
                  fontSize: tokens.fontSize.lg,
                }}
              >
                Up
              </Text>
            </Pressable>
            <Pressable
              testID={`editor-down-${it.itemId}`}
              accessibilityRole="button"
              disabled={atBottom}
              onPress={() => onMoveDown(i)}
            >
              <Text
                style={{
                  color: atBottom ? tokens.color.border : tokens.color.accent,
                  fontSize: tokens.fontSize.lg,
                }}
              >
                Down
              </Text>
            </Pressable>
            {onRemove ? (
              <Pressable
                testID={`editor-remove-${it.itemId}`}
                accessibilityRole="button"
                onPress={() => onRemove(i)}
              >
                <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}>
                  Remove
                </Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

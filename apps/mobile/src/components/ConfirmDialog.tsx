// A controlled destructive-action confirmation. Rendered inline (not the
// imperative Alert.alert) so it is deterministically RNTL-testable: when
// `visible`, it shows a Confirm + Cancel button. Used to gate block (P4r).

import { tokens } from '@legible/ui';
import { Modal, Pressable, Text, View } from 'react-native';

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}): React.JSX.Element | null {
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.4)',
          alignItems: 'center',
          justifyContent: 'center',
          padding: tokens.spacing.xl,
        }}
      >
        <View
          testID="confirm-dialog"
          style={{
            width: '100%',
            backgroundColor: tokens.color.surface,
            borderRadius: tokens.radius.lg,
            padding: tokens.spacing.lg,
            gap: tokens.spacing.md,
          }}
        >
          <Text
            style={{
              fontSize: tokens.fontSize.lg,
              fontWeight: tokens.fontWeight.semibold,
              color: tokens.color.text,
            }}
          >
            {title}
          </Text>
          <Text style={{ fontSize: tokens.fontSize.md, color: tokens.color.textMuted }}>
            {message}
          </Text>
          <View
            style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: tokens.spacing.md }}
          >
            <Pressable testID="confirm-cancel" accessibilityRole="button" onPress={onCancel}>
              <Text style={{ color: tokens.color.textMuted, padding: tokens.spacing.sm }}>
                Cancel
              </Text>
            </Pressable>
            <Pressable testID="confirm-accept" accessibilityRole="button" onPress={onConfirm}>
              <Text
                style={{
                  color: tokens.color.accentDark,
                  fontWeight: tokens.fontWeight.semibold,
                  padding: tokens.spacing.sm,
                }}
              >
                {confirmLabel}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

import { tokens } from '@legible/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { fetchBlocked, fetchMuted, unblockUser, unmuteUser } from '../src/api/social';
import { useSession } from '../src/auth/useSession';
import { ScreenContainer } from '../src/components/forms';
import { Avatar, Button, Card, SectionHeader } from '../src/ui';

function EmptyCard({ children }: { children: ReactNode }) {
  return (
    <Card
      style={{
        marginBottom: tokens.spacing.md,
        backgroundColor: tokens.color.inputBg,
      }}
    >
      <Text
        style={{
          color: tokens.color.textMuted,
          fontFamily: tokens.fontFamily.regular,
          fontSize: tokens.fontSize.sm,
          lineHeight: 20,
        }}
      >
        {children}
      </Text>
    </Card>
  );
}

function Row({
  title,
  subtitle,
  avatarUrl,
  action,
}: {
  title: string;
  subtitle: string;
  avatarUrl?: string | null;
  action: ReactNode;
}) {
  return (
    <Card
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: tokens.spacing.md,
        marginBottom: tokens.spacing.sm,
      }}
    >
      <Avatar url={avatarUrl ?? undefined} name={title} size={44} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          numberOfLines={1}
          style={{
            color: tokens.color.text,
            fontFamily: tokens.fontFamily.semibold,
            fontWeight: tokens.fontWeight.semibold,
            fontSize: tokens.fontSize.md,
          }}
        >
          {title}
        </Text>
        <Text
          numberOfLines={1}
          style={{
            color: tokens.color.textMuted,
            fontFamily: tokens.fontFamily.regular,
            fontSize: tokens.fontSize.sm,
            marginTop: tokens.spacing.xxs,
          }}
        >
          {subtitle}
        </Text>
      </View>
      {action}
    </Card>
  );
}

function UndoButton({
  label,
  onPress,
  testID,
}: {
  label: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Button
      testID={testID}
      label={label}
      variant="secondary"
      onPress={onPress}
      style={{
        flexShrink: 0,
        paddingHorizontal: tokens.spacing.md,
        paddingVertical: tokens.spacing.sm,
        borderRadius: tokens.radius.md,
      }}
    />
  );
}

export default function BlockedScreen() {
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const enabled = Boolean(session);
  const qc = useQueryClient();
  const invalidate = (): void => {
    void qc.invalidateQueries();
  };

  const blocked = useQuery({ queryKey: ['blocked'], enabled, queryFn: () => fetchBlocked(token) });
  const muted = useQuery({ queryKey: ['muted'], enabled, queryFn: () => fetchMuted(token) });
  const unblockM = useMutation({
    mutationFn: (id: string) => unblockUser(token, id),
    onSuccess: invalidate,
  });
  const unmuteM = useMutation({
    mutationFn: (id: string) => unmuteUser(token, id),
    onSuccess: invalidate,
  });

  return (
    <ScreenContainer>
      <Text
        style={{
          color: tokens.color.text,
          fontFamily: tokens.fontFamily.bold,
          fontWeight: tokens.fontWeight.bold,
          fontSize: tokens.fontSize.xxl,
          marginBottom: tokens.spacing.xs,
        }}
      >
        Privacy controls
      </Text>
      <Text
        style={{
          color: tokens.color.textMuted,
          fontFamily: tokens.fontFamily.regular,
          fontSize: tokens.fontSize.md,
          lineHeight: 22,
          marginBottom: tokens.spacing.xl,
        }}
      >
        Review who is muted or blocked from your living ledger.
      </Text>

      <SectionHeader title="Blocked" />
      {(blocked.data ?? []).length === 0 ? (
        <EmptyCard>You have not blocked anyone.</EmptyCard>
      ) : (
        (blocked.data ?? []).map((u) => (
          <Row
            key={u.id}
            title={u.displayName}
            subtitle={`@${u.username}`}
            avatarUrl={u.avatarUrl}
            action={
              <UndoButton
                testID={`unblock-${u.id}`}
                label="Unblock"
                onPress={() => unblockM.mutate(u.id)}
              />
            }
          />
        ))
      )}

      <View style={{ height: tokens.spacing.md }} />
      <SectionHeader title="Muted" />
      {(muted.data ?? []).length === 0 ? (
        <EmptyCard>You have not muted anyone.</EmptyCard>
      ) : (
        (muted.data ?? []).map((u) => (
          <Row
            key={u.id}
            title={u.displayName}
            subtitle={`@${u.username}`}
            avatarUrl={u.avatarUrl}
            action={
              <UndoButton
                testID={`unmute-${u.id}`}
                label="Unmute"
                onPress={() => unmuteM.mutate(u.id)}
              />
            }
          />
        ))
      )}
    </ScreenContainer>
  );
}

import { tokens } from '@legible/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import {
  acceptFriend,
  blockUser,
  deleteFriendship,
  fetchFollowing,
  fetchFriends,
  fetchIncomingRequests,
  fetchSuggestions,
  follow,
  muteUser,
  requestFriend,
} from '../src/api/social';
import { useSession } from '../src/auth/useSession';
import { ConfirmDialog } from '../src/components/ConfirmDialog';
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
  actions,
  avatarUrl,
}: {
  title: string;
  subtitle: string;
  actions: ReactNode;
  avatarUrl?: string | null | undefined;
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
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: tokens.spacing.sm,
          flexShrink: 0,
        }}
      >
        {actions}
      </View>
    </Card>
  );
}

function CompactButton({
  label,
  onPress,
  testID,
  variant = 'secondary',
}: {
  label: string;
  onPress: () => void;
  testID: string;
  variant?: 'primary' | 'secondary';
}) {
  return (
    <Button
      testID={testID}
      label={label}
      variant={variant}
      onPress={onPress}
      style={{
        paddingVertical: tokens.spacing.sm,
        paddingHorizontal: tokens.spacing.md,
        borderRadius: tokens.radius.md,
      }}
    />
  );
}

export default function FriendsScreen() {
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const enabled = Boolean(session);
  const qc = useQueryClient();
  const invalidate = (): void => {
    void qc.invalidateQueries();
  };

  const requests = useQuery({
    queryKey: ['friend-requests'],
    enabled,
    queryFn: () => fetchIncomingRequests(token),
  });
  const friends = useQuery({ queryKey: ['friends'], enabled, queryFn: () => fetchFriends(token) });
  const following = useQuery({
    queryKey: ['following'],
    enabled,
    queryFn: () => fetchFollowing(token),
  });
  const suggestions = useQuery({
    queryKey: ['suggestions'],
    enabled,
    queryFn: () => fetchSuggestions(token),
  });

  const acceptM = useMutation({
    mutationFn: (id: string) => acceptFriend(token, id),
    onSuccess: invalidate,
  });
  const rejectM = useMutation({
    mutationFn: (id: string) => deleteFriendship(token, id),
    onSuccess: invalidate,
  });
  const followM = useMutation({
    mutationFn: (id: string) => follow(token, id),
    onSuccess: invalidate,
  });
  const addM = useMutation({
    mutationFn: (id: string) => requestFriend(token, id),
    onSuccess: invalidate,
  });
  const blockM = useMutation({
    mutationFn: (id: string) => blockUser(token, id),
    onSuccess: invalidate,
  });
  const muteM = useMutation({
    mutationFn: (id: string) => muteUser(token, id),
    onSuccess: invalidate,
  });
  const [blockTarget, setBlockTarget] = useState<{ id: string; name: string } | null>(null);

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
        Friends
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
        Keep your trusted taste circle close.
      </Text>

      <SectionHeader title="Requests" />
      {(requests.data ?? []).length === 0 ? (
        <EmptyCard>No pending requests.</EmptyCard>
      ) : (
        (requests.data ?? []).map((r) => (
          <Row
            key={r.friendshipId}
            title={r.requester.displayName}
            subtitle={`@${r.requester.username}`}
            avatarUrl={r.requester.avatarUrl}
            actions={
              <>
                <CompactButton
                  testID={`accept-${r.friendshipId}`}
                  label="Accept"
                  variant="primary"
                  onPress={() => acceptM.mutate(r.friendshipId)}
                />
                <CompactButton
                  testID={`reject-${r.friendshipId}`}
                  label="Reject"
                  onPress={() => rejectM.mutate(r.friendshipId)}
                />
              </>
            }
          />
        ))
      )}

      <View style={{ height: tokens.spacing.md }} />
      <SectionHeader title="Suggestions" />
      {(suggestions.data ?? []).length === 0 ? (
        <EmptyCard>No suggestions yet.</EmptyCard>
      ) : (
        (suggestions.data ?? []).map((s) => (
          <Row
            key={s.id}
            title={s.displayName}
            subtitle={`@${s.username} - ${s.mutualCount} mutual`}
            avatarUrl={s.avatarUrl}
            actions={
              <>
                <CompactButton
                  testID={`add-${s.id}`}
                  label="Add"
                  variant="primary"
                  onPress={() => addM.mutate(s.id)}
                />
                <CompactButton
                  testID={`follow-${s.id}`}
                  label="Follow"
                  onPress={() => followM.mutate(s.id)}
                />
              </>
            }
          />
        ))
      )}

      <View style={{ height: tokens.spacing.md }} />
      <SectionHeader title="Friends" />
      {(friends.data ?? []).length === 0 ? (
        <EmptyCard>Your friends list is empty for now.</EmptyCard>
      ) : (
        (friends.data ?? []).map((f) => (
          <Row
            key={f.id}
            title={f.displayName}
            subtitle={`@${f.username}`}
            avatarUrl={f.avatarUrl}
            actions={
              <>
                <CompactButton
                  testID={`mute-${f.id}`}
                  label="Mute"
                  onPress={() => muteM.mutate(f.id)}
                />
                <CompactButton
                  testID={`block-${f.id}`}
                  label="Block"
                  onPress={() => setBlockTarget({ id: f.id, name: f.displayName })}
                />
              </>
            }
          />
        ))
      )}

      <View style={{ height: tokens.spacing.md }} />
      <SectionHeader title="Following" />
      {(following.data ?? []).length === 0 ? (
        <EmptyCard>You are not following anyone yet.</EmptyCard>
      ) : (
        (following.data ?? []).map((f) => (
          <Row
            key={f.id}
            title={f.displayName}
            subtitle={`@${f.username}`}
            avatarUrl={f.avatarUrl}
            actions={
              <Text
                style={{
                  color: tokens.color.textMuted,
                  fontFamily: tokens.fontFamily.medium,
                  fontSize: tokens.fontSize.sm,
                }}
              >
                Following
              </Text>
            }
          />
        ))
      )}

      <ConfirmDialog
        visible={blockTarget !== null}
        title="Block this user?"
        message={`${blockTarget?.name ?? 'This person'} won't be able to see your content, and you'll be unfriended.`}
        confirmLabel="Block"
        onConfirm={() => {
          if (blockTarget) blockM.mutate(blockTarget.id);
          setBlockTarget(null);
        }}
        onCancel={() => setBlockTarget(null)}
      />
    </ScreenContainer>
  );
}

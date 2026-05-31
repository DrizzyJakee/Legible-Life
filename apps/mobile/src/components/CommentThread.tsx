// Post-detail comment thread (project G3/G6), re-skinned to the mockup: each row
// has an avatar, name + relative time, body, a Reply link, and an Icon heart with
// its reaction count. One level of replies; a compose box posts a top-level comment
// or a reply. Deleted comments render as a tombstone. testIDs preserved
// (comment-/heart-/reply-/comment-input/comment-send).

import type { CommentNode } from '@legible/types';
import { tokens } from '@legible/ui';
import { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Avatar, Icon } from '../ui';

function timeAgo(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.round(hrs / 24)}d`;
}

function CommentRow({
  comment,
  onToggleHeart,
  onReply,
  isReply,
}: {
  comment: CommentNode;
  onToggleHeart: (c: CommentNode) => void;
  onReply?: (c: CommentNode) => void;
  isReply?: boolean;
}): React.JSX.Element {
  return (
    <View
      testID={`comment-${comment.id}`}
      style={{
        flexDirection: 'row',
        gap: tokens.spacing.sm,
        paddingVertical: tokens.spacing.sm,
        marginLeft: isReply ? tokens.spacing.xl : 0,
      }}
    >
      <Avatar url={comment.author.avatarUrl} name={comment.author.displayName} size={32} />
      <View style={{ flex: 1, gap: tokens.spacing.xxs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm }}>
          <Text
            style={{
              color: tokens.color.text,
              fontSize: tokens.fontSize.sm,
              fontFamily: tokens.fontFamily.semibold,
              fontWeight: tokens.fontWeight.semibold,
            }}
          >
            {comment.author.displayName}
          </Text>
          <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.xs }}>
            {timeAgo(comment.createdAt)}
          </Text>
        </View>
        {comment.deleted ? (
          <Text
            style={{
              color: tokens.color.textMuted,
              fontStyle: 'italic',
              fontSize: tokens.fontSize.sm,
            }}
          >
            [comment removed]
          </Text>
        ) : (
          <Text style={{ color: tokens.color.text, fontSize: tokens.fontSize.sm }}>
            {comment.body}
          </Text>
        )}
        {onReply ? (
          <Pressable
            testID={`reply-${comment.id}`}
            accessibilityRole="button"
            onPress={() => onReply(comment)}
          >
            <Text style={{ fontSize: tokens.fontSize.xs, color: tokens.color.textMuted }}>
              Reply
            </Text>
          </Pressable>
        ) : null}
      </View>
      <Pressable
        testID={`heart-${comment.id}`}
        accessibilityRole="button"
        accessibilityLabel={comment.viewerReacted ? 'Unlike comment' : 'Like comment'}
        accessibilityState={{ selected: comment.viewerReacted }}
        onPress={() => onToggleHeart(comment)}
        hitSlop={8}
        style={{ alignItems: 'center', gap: 2 }}
      >
        <Icon
          name={comment.viewerReacted ? 'heart-filled' : 'heart'}
          size={16}
          color={comment.viewerReacted ? tokens.color.accent : tokens.color.textMuted}
        />
        <Text style={{ fontSize: tokens.fontSize.xs, color: tokens.color.textMuted }}>
          {comment.reactionCount}
        </Text>
      </Pressable>
    </View>
  );
}

export function CommentThread({
  comments,
  onToggleHeart,
  onSubmit,
}: {
  comments: CommentNode[];
  onToggleHeart: (c: CommentNode) => void;
  onSubmit: (body: string, parentCommentId: string | null) => void;
}): React.JSX.Element {
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<CommentNode | null>(null);

  const repliesByParent = useMemo(() => {
    const map = new Map<string, CommentNode[]>();
    for (const c of comments) {
      if (c.parentCommentId) {
        const arr = map.get(c.parentCommentId) ?? [];
        arr.push(c);
        map.set(c.parentCommentId, arr);
      }
    }
    return map;
  }, [comments]);

  const topLevel = comments.filter((c) => c.parentCommentId === null);

  function submit(): void {
    const body = draft.trim();
    if (body.length === 0) return;
    onSubmit(body, replyTo ? replyTo.id : null);
    setDraft('');
    setReplyTo(null);
  }

  return (
    <View style={{ gap: tokens.spacing.xs, marginTop: tokens.spacing.md }}>
      <Text
        style={{
          fontSize: tokens.fontSize.lg,
          fontFamily: tokens.fontFamily.bold,
          fontWeight: tokens.fontWeight.bold,
          color: tokens.color.text,
        }}
      >
        {comments.length} {comments.length === 1 ? 'Comment' : 'Comments'}
      </Text>
      {topLevel.length === 0 ? (
        <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}>
          No comments yet.
        </Text>
      ) : (
        topLevel.map((c) => (
          <View key={c.id}>
            <CommentRow comment={c} onToggleHeart={onToggleHeart} onReply={setReplyTo} />
            {(repliesByParent.get(c.id) ?? []).map((r) => (
              <CommentRow key={r.id} comment={r} onToggleHeart={onToggleHeart} isReply />
            ))}
          </View>
        ))
      )}

      <View
        style={{
          flexDirection: 'row',
          gap: tokens.spacing.sm,
          alignItems: 'center',
          marginTop: tokens.spacing.sm,
        }}
      >
        <TextInput
          testID="comment-input"
          value={draft}
          onChangeText={setDraft}
          placeholder={replyTo ? `Reply to ${replyTo.author.displayName}...` : 'Add a comment...'}
          placeholderTextColor={tokens.color.placeholder}
          style={{
            flex: 1,
            borderWidth: 1,
            borderColor: tokens.color.inputBorder,
            borderRadius: tokens.radius.pill,
            backgroundColor: tokens.color.inputBg,
            color: tokens.color.text,
            fontFamily: tokens.fontFamily.regular,
            paddingHorizontal: tokens.spacing.md,
            paddingVertical: tokens.spacing.sm,
          }}
        />
        <Pressable
          testID="comment-send"
          accessibilityRole="button"
          accessibilityLabel="Send comment"
          onPress={submit}
          style={{
            width: 40,
            height: 40,
            borderRadius: tokens.radius.pill,
            backgroundColor: tokens.color.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="chevron-right" size={20} color={tokens.color.onAccent} />
        </Pressable>
      </View>
    </View>
  );
}

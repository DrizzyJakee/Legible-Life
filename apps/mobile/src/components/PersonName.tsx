// Shared person-identity cluster (signup-identity SI8): the display name (prominent) +
// an `@handle` line (muted), with optional trailing meta like a relative timestamp.
// One place for the "Name + @handle" rendering the mockups use across the feed, post
// detail, comments, profile, and search. Omit `handle` for the most compact rows
// (e.g. who-liked / friend-rating rows) where name-only is intended.

import { tokens } from '@legible/ui';
import { Text, View } from 'react-native';

export interface PersonNameProps {
  displayName: string;
  /** Rendered as `@handle`. Omit for name-only compact rows. */
  handle?: string;
  /** Appended after the handle (or alone) — e.g. "2h ago". */
  meta?: string;
  /** Display-name font size (defaults to the body size). */
  size?: number;
  testID?: string;
}

export function PersonName({
  displayName,
  handle,
  meta,
  size = tokens.fontSize.md,
  testID,
}: PersonNameProps): React.JSX.Element {
  const sub = handle ? `@${handle}${meta ? ` · ${meta}` : ''}` : meta;
  return (
    <View testID={testID}>
      <Text
        numberOfLines={1}
        style={{
          color: tokens.color.text,
          fontFamily: tokens.fontFamily.semibold,
          fontWeight: tokens.fontWeight.semibold,
          fontSize: size,
        }}
      >
        {displayName}
      </Text>
      {sub ? (
        <Text
          testID={testID ? `${testID}-sub` : undefined}
          numberOfLines={1}
          style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.xs }}
        >
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

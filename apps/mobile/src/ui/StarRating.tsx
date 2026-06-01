// Star row primitive (design-refresh U5 + features continuous-rating-scale /
// rating-precise-entry): renders `value` (0..max) as PARTIAL-FILL stars — a
// width-clipped row of filled stars over a base row of empty stars — so 4.82 reads
// as ~96% fill, not a half-step snap. Read-only display by default; pass `showValue`
// to show the number beside the stars (via `formatRating`: ≥1 decimal, a 2nd only
// when non-zero); pass `onRate` to make it a drag/tap input that reports the nearest
// 0.1. Drag math reads ABSOLUTE `pageX` minus the row's measured window-left, so the
// value tracks the finger across the whole row (RN reports `locationX` relative to
// the star glyph under the finger, which made a slow drag undershoot).

import { tokens } from '@legible/ui';
import { useRef } from 'react';
import {
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  Text,
  View,
} from 'react-native';

import { Icon } from './Icon';

const STEP = 0.1;

/** Round to the nearest 0.1, clamped to [0, max]. Float-safe (tenths aren't exact). */
function roundToTenth(n: number, max: number): number {
  const clamped = Math.min(Math.max(n, 0), max);
  return Math.round(clamped * 10) / 10;
}

/**
 * Map a touch x-position within a star row of width `rowWidth` to a 0.1-rounded
 * rating in [0, max]. Exported so the drag math is unit-testable without simulating
 * a native gesture. Returns 0 when the row has not been measured yet.
 */
export function ratingFromX(localX: number, rowWidth: number, max = 5): number {
  if (rowWidth <= 0) return 0;
  return roundToTenth((localX / rowWidth) * max, max);
}

/**
 * Format a rating for display: always ≥1 decimal, and a 2nd decimal only when it is
 * non-zero — so `5 → "5.0"`, `4.8 → "4.8"`, `4.82 → "4.82"`, `0 → "0.0"`. Keeps
 * existing one-decimal renders byte-identical while showing typed 0.01-precision
 * values in full. Exported so call sites and tests share one source of truth.
 */
export function formatRating(n: number): string {
  const r = Math.round(n * 100) / 100;
  return Math.round(r * 100) % 10 === 0 ? r.toFixed(1) : r.toFixed(2);
}

export interface StarRatingProps {
  value: number;
  max?: number;
  size?: number;
  color?: string;
  /** When given, the row is a drag/tap input that reports the nearest-0.1 value. */
  onRate?: (value: number) => void;
  /** Show the formatted value beside the stars (`formatRating`: ≥1 decimal, a 2nd only when non-zero, e.g. "4.82"). */
  showValue?: boolean;
  testID?: string;
}

export function StarRating({
  value,
  max = 5,
  size = 18,
  color,
  onRate,
  showValue,
  testID,
}: StarRatingProps): React.JSX.Element {
  const tint = color ?? tokens.color.accent;
  const clamped = Math.min(Math.max(value, 0), max);
  // Round to 2dp so float error (e.g. 4.7/5*100 = 94.00000000000001) doesn't leak
  // into the width string; 0.1 steps over a 0–5 scale land on clean values.
  const fillPct = Number(((clamped / max) * 100).toFixed(2));
  const display = formatRating(clamped);
  const widthRef = useRef(0);
  const leftRef = useRef(0);
  const viewRef = useRef<View>(null);
  const positions = Array.from({ length: max }, (_, i) => i);

  // Cache the row's window-left so drag math can use absolute `pageX`. `measureInWindow`
  // is a native method (absent under jest) — guard it; tests drive `pageX` with left 0.
  function measureRow(): void {
    const node = viewRef.current;
    if (node && typeof node.measureInWindow === 'function') {
      node.measureInWindow((x) => {
        leftRef.current = x;
      });
    }
  }
  function rateAt(evt: GestureResponderEvent): void {
    if (!onRate) return;
    onRate(ratingFromX(evt.nativeEvent.pageX - leftRef.current, widthRef.current, max));
  }
  function adjust(delta: number): void {
    if (!onRate) return;
    onRate(roundToTenth(clamped + delta, max));
  }

  // Base (empty) row in normal flow; the filled row is overlaid and clipped to a
  // width proportional to the value, so any 0.1 step renders as a partial star.
  const starStack = (
    <View
      ref={viewRef}
      testID={testID ? `${testID}-stars` : undefined}
      accessibilityRole={onRate ? 'adjustable' : 'image'}
      accessibilityLabel={onRate ? 'Your rating' : `${display} of ${max} stars`}
      // Native maps these to integers (long long); a fractional `now` like 4.5 throws
      // "Loss of precision during arithmetic conversion". Scale to tenths so all three
      // are integers; `text` carries the human-readable "4.5 of 5".
      accessibilityValue={{
        min: 0,
        max: max * 10,
        now: Math.round(clamped * 10),
        text: `${display} of ${max}`,
      }}
      accessibilityActions={onRate ? [{ name: 'increment' }, { name: 'decrement' }] : undefined}
      onAccessibilityAction={
        onRate
          ? (e: AccessibilityActionEvent) => {
              if (e.nativeEvent.actionName === 'increment') adjust(STEP);
              else if (e.nativeEvent.actionName === 'decrement') adjust(-STEP);
            }
          : undefined
      }
      onLayout={
        onRate
          ? (e: LayoutChangeEvent) => {
              widthRef.current = e.nativeEvent.layout.width;
              measureRow();
            }
          : undefined
      }
      onStartShouldSetResponder={onRate ? () => true : undefined}
      onMoveShouldSetResponder={onRate ? () => true : undefined}
      onResponderGrant={
        onRate
          ? (evt: GestureResponderEvent) => {
              measureRow(); // refresh window-left in case the sheet repositioned
              rateAt(evt);
            }
          : undefined
      }
      onResponderMove={onRate ? rateAt : undefined}
      style={{ alignSelf: 'flex-start' }}
    >
      <View style={{ flexDirection: 'row', gap: 2 }}>
        {positions.map((i) => (
          <Icon key={i} name="star" size={size} color={tint} />
        ))}
      </View>
      <View
        testID={testID ? `${testID}-fill` : undefined}
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: `${fillPct}%`,
          overflow: 'hidden',
        }}
      >
        <View style={{ flexDirection: 'row', gap: 2 }}>
          {positions.map((i) => (
            <Icon key={i} name="star-filled" size={size} color={tint} />
          ))}
        </View>
      </View>
    </View>
  );

  if (!showValue) {
    return <View testID={testID}>{starStack}</View>;
  }
  return (
    <View
      testID={testID}
      style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.xs }}
    >
      {starStack}
      <Text
        testID={testID ? `${testID}-value` : undefined}
        style={{
          fontSize: Math.round(size * 0.85),
          color: tokens.color.text,
          fontWeight: tokens.fontWeight.semibold,
        }}
      >
        {display}
      </Text>
    </View>
  );
}

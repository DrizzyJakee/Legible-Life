// The Legible Life logo (design-refresh U3): the final brand-board mark (four
// ledger bars + two right quadrants) plus the two-tone "Legible Life" wordmark.
// `mark` renders the glyph alone, `wordmark` renders a horizontal lockup, and
// `stacked` renders the centered app/opening lockup with the dot motif.
// Approximated as react-native-svg from the supplied mockups - no licensed asset.

import { tokens } from '@legible/ui';
import { Text, View } from 'react-native';
import { Path, Rect, Svg } from 'react-native-svg';

export interface LogoProps {
  /** Height of the mark in px (the wordmark scales its text to match). */
  size?: number;
  variant?: 'wordmark' | 'mark' | 'stacked';
  tone?: 'color' | 'mono' | 'reversed';
  showDot?: boolean;
}

function markColors(tone: LogoProps['tone'] = 'color'): {
  bars: string;
  upper: string;
  lower: string;
  dot: string;
} {
  if (tone === 'mono') {
    return {
      bars: tokens.color.text,
      upper: tokens.color.text,
      lower: tokens.color.text,
      dot: tokens.color.text,
    };
  }
  if (tone === 'reversed') {
    return {
      bars: tokens.color.onAccent,
      upper: tokens.color.onAccent,
      lower: tokens.color.onAccent,
      dot: tokens.color.accent,
    };
  }
  return {
    bars: tokens.color.text,
    upper: tokens.color.accent,
    lower: tokens.color.text,
    dot: tokens.color.accent,
  };
}

export function LogoMark({
  size = 32,
  tone = 'color',
}: {
  size?: number;
  tone?: LogoProps['tone'];
}): React.JSX.Element {
  const color = markColors(tone);
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityRole="image">
      <Rect fill={color.bars} x={10} y={13} width={17} height={6} rx={3} />
      <Rect fill={color.bars} x={7} y={25} width={20} height={6} rx={3} />
      <Rect fill={color.bars} x={7} y={37} width={20} height={6} rx={3} />
      <Path fill={color.bars} d="M10 49h17v6H16a6 6 0 01-6-6z" />
      <Path fill={color.upper} d="M34 10h9c11.6 0 21 9.4 21 21v9H34z" />
      <Path fill={color.lower} d="M34 46h30v2c0 8.8-7.2 16-16 16H34z" />
    </Svg>
  );
}

function Dot({ color }: { color: string }): React.JSX.Element {
  return (
    <View
      style={{
        width: 7,
        height: 7,
        borderRadius: tokens.radius.pill,
        backgroundColor: color,
      }}
    />
  );
}

function WordmarkText({
  size,
  tone,
}: {
  size: number;
  tone: LogoProps['tone'];
}): React.JSX.Element {
  const textColor = tone === 'reversed' ? tokens.color.onAccent : tokens.color.text;
  const accentColor = tone === 'mono' || tone === 'reversed' ? textColor : tokens.color.accent;
  return (
    <Text
      style={{
        fontFamily: tokens.fontFamily.semibold,
        fontWeight: tokens.fontWeight.semibold,
        fontSize: size,
        color: textColor,
      }}
    >
      Legible
      <Text style={{ color: accentColor }}> Life</Text>
    </Text>
  );
}

export function Logo({
  size = 32,
  variant = 'wordmark',
  tone = 'color',
  showDot = true,
}: LogoProps): React.JSX.Element {
  if (variant === 'mark') {
    return <LogoMark size={size} tone={tone} />;
  }
  if (variant === 'stacked') {
    return (
      <View
        accessibilityRole="header"
        accessibilityLabel="Legible Life"
        style={{ alignItems: 'center', gap: tokens.spacing.sm }}
      >
        <LogoMark size={size} tone={tone} />
        <WordmarkText size={size * 0.42} tone={tone} />
        {showDot ? <Dot color={markColors(tone).dot} /> : null}
      </View>
    );
  }
  return (
    <View
      accessibilityRole="header"
      accessibilityLabel="Legible Life"
      style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm }}
    >
      <LogoMark size={size} tone={tone} />
      <WordmarkText size={size * 0.72} tone={tone} />
    </View>
  );
}

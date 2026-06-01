// Legible Life brandmarks from the supplied brandmark asset pack. Assets are
// copied into apps/mobile/assets/brandmarks as RN @1x/@2x/@3x image sets so
// Metro can resolve them from inside the app package.

import { tokens } from '@legible/ui';
import { Image } from 'expo-image';
import { View } from 'react-native';

export interface LogoProps {
  /** Height of the mark in px. Lockups derive their rendered size from this. */
  size?: number;
  variant?: 'wordmark' | 'mark' | 'stacked';
  tone?: 'color' | 'mono' | 'reversed';
  showDot?: boolean;
}

const brandmark =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('../../assets/brandmarks/LegibleLifeBrandmark.png') as number;
const logoHorizontal =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('../../assets/brandmarks/LegibleLifeLogoHorizontal.png') as number;
const logoStacked =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('../../assets/brandmarks/LegibleLifeLogoStacked.png') as number;
const logoMonoDark =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('../../assets/brandmarks/LegibleLifeMonoDark.png') as number;
const logoReversed =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('../../assets/brandmarks/LegibleLifeLogoReversed.png') as number;

const ASPECT = {
  mark: 64 / 67,
  horizontal: 180 / 48,
  stacked: 110 / 83,
  mono: 160 / 38,
  reversed: 190 / 59,
} as const;

function Dot(): React.JSX.Element {
  return (
    <View
      testID="brand-logo-dot"
      style={{
        width: 7,
        height: 7,
        borderRadius: tokens.radius.pill,
        backgroundColor: tokens.color.accent,
      }}
    />
  );
}

export function LogoMark({
  size = 32,
}: {
  size?: number;
  tone?: LogoProps['tone'];
}): React.JSX.Element {
  return (
    <Image
      accessibilityLabel="Legible Life"
      accessibilityRole="image"
      contentFit="contain"
      source={brandmark}
      testID="brand-logo-mark"
      style={{ width: size * ASPECT.mark, height: size }}
    />
  );
}

function LockupImage({
  aspect,
  height,
  source,
  testID,
}: {
  aspect: number;
  height: number;
  source: number;
  testID: string;
}): React.JSX.Element {
  return (
    <Image
      contentFit="contain"
      source={source}
      testID={testID}
      style={{ width: height * aspect, height }}
    />
  );
}

function horizontalAsset(tone: LogoProps['tone']): {
  aspect: number;
  source: number;
} {
  if (tone === 'mono') {
    return { aspect: ASPECT.mono, source: logoMonoDark };
  }
  if (tone === 'reversed') {
    return { aspect: ASPECT.reversed, source: logoReversed };
  }
  return { aspect: ASPECT.horizontal, source: logoHorizontal };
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
    const height = size * 1.65;
    return (
      <View
        accessibilityLabel="Legible Life"
        accessibilityRole="header"
        style={{ alignItems: 'center', gap: tokens.spacing.sm }}
      >
        <LockupImage
          aspect={ASPECT.stacked}
          height={height}
          source={logoStacked}
          testID="brand-logo-stacked"
        />
        {showDot ? <Dot /> : null}
      </View>
    );
  }

  const lockup = horizontalAsset(tone);
  return (
    <View accessibilityLabel="Legible Life" accessibilityRole="header">
      <LockupImage
        aspect={lockup.aspect}
        height={size}
        source={lockup.source}
        testID="brand-logo-wordmark"
      />
    </View>
  );
}

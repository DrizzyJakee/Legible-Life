// Brand illustration set based on the supplied brand-board library:
// the landing hero uses the exported artwork pack, while the smaller category
// variants remain lightweight editable SVGs.

import { tokens } from '@legible/ui';
import { Image } from 'expo-image';
import { Circle, Ellipse, G, Line, Path, Rect, Svg } from 'react-native-svg';

export type BrandIllustrationVariant =
  | 'landing'
  | 'feed'
  | 'movies'
  | 'dining'
  | 'books'
  | 'music'
  | 'lists'
  | 'discover'
  | 'accolades'
  | 'profile'
  | 'memories';

export interface BrandIllustrationProps {
  width?: number;
  variant?: BrandIllustrationVariant;
}

const LABELS: Record<BrandIllustrationVariant, string> = {
  landing: 'Two people sharing Legible Life at an outdoor cafe',
  feed: 'A phone feed beside friends in a city cafe',
  movies: 'A movie theater marquee with people out front',
  dining: 'A dinner table on a terrace',
  books: 'Books, an open book, and a mug',
  music: 'A turntable, records, and headphones',
  lists: 'A ranked list on a phone beside a notebook',
  discover: 'A map with location pins and a magnifying glass',
  accolades: 'A trophy with laurel branches',
  profile: 'A profile card with photo tiles',
  memories: 'A camera with printed photos',
};

const landingCafeScene =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('../../assets/illustrations/LLLandingCafeSceneMobile.png') as number;
const LANDING_ASPECT_RATIO = 300 / 390;

type Palette = {
  accent: string;
  ink: string;
  muted: string;
  neutral: string;
  paper: string;
};

function palette(): Palette {
  return {
    accent: tokens.color.brand.terracotta,
    ink: tokens.color.brand.charcoal,
    muted: tokens.color.brand.warmGray,
    neutral: tokens.color.brand.mutedNeutral,
    paper: tokens.color.surface,
  };
}

function Sun({ x, y, r, p }: { x: number; y: number; r: number; p: Palette }): React.JSX.Element {
  return (
    <G>
      <Circle cx={x} cy={y} r={r} fill={p.accent} opacity={0.9} />
      <Path
        d={`M${x - r * 0.7} ${y - r * 0.45}c${r * 0.35} ${-r * 0.16} ${r * 0.8} ${-r * 0.12} ${
          r * 1.4
        } ${-r * 0.22}`}
        stroke={tokens.color.accentDark}
        strokeWidth={1}
        opacity={0.28}
        fill="none"
      />
      <Path
        d={`M${x - r * 0.8} ${y + r * 0.18}c${r * 0.48} ${-r * 0.1} ${r * 1.08} ${-r * 0.06} ${
          r * 1.6
        } ${-r * 0.2}`}
        stroke={tokens.color.accentDark}
        strokeWidth={1}
        opacity={0.22}
        fill="none"
      />
    </G>
  );
}

function Ground({ p }: { p: Palette }): React.JSX.Element {
  return <Line x1={20} y1={172} x2={300} y2={172} stroke={p.muted} strokeWidth={1.2} />;
}

function Plant({ x, y, p }: { x: number; y: number; p: Palette }): React.JSX.Element {
  return (
    <G stroke={p.neutral} strokeWidth={1.3} fill="none" strokeLinecap="round">
      <Path d={`M${x} ${y + 28}c4-18 3-31-4-43`} />
      <Path d={`M${x + 8} ${y + 28}c-2-14 3-27 12-38`} />
      <Path d={`M${x - 6} ${y - 4}c-9-1-14-5-16-11`} />
      <Path d={`M${x + 8} ${y - 12}c8-4 13-9 15-16`} />
      <Path d={`M${x - 4} ${y - 20}c-8-4-13-8-14-14`} />
      <Rect x={x - 10} y={y + 28} width={28} height={12} rx={3} stroke={p.muted} />
    </G>
  );
}

function Skyline({ p }: { p: Palette }): React.JSX.Element {
  return (
    <G stroke={p.muted} strokeWidth={1.1} fill="none">
      <Rect x={204} y={76} width={19} height={94} />
      <Rect x={229} y={54} width={25} height={116} />
      <Rect x={260} y={88} width={18} height={82} />
      <Path d="M229 54l12-15 13 15" />
      <Line x1={209} y1={93} x2={218} y2={93} />
      <Line x1={235} y1={74} x2={248} y2={74} />
      <Line x1={235} y1={94} x2={248} y2={94} />
    </G>
  );
}

function drawLanding(p: Palette): React.JSX.Element {
  return (
    <>
      <Sun x={86} y={38} r={20} p={p} />
      <G stroke={p.muted} strokeWidth={1} fill={tokens.color.surfaceMuted} opacity={0.35}>
        <Rect x={28} y={92} width={32} height={34} />
        <Path d="M32 92c8-22 22-22 26 0" />
        <Rect x={72} y={96} width={20} height={30} />
        <Rect x={120} y={80} width={14} height={46} />
        <Rect x={158} y={90} width={44} height={36} />
        <Path d="M168 90c8-24 24-24 31 0" />
        <Rect x={220} y={88} width={26} height={38} />
        <Line x1={22} y1={126} x2={252} y2={126} />
      </G>

      <G stroke={p.ink} strokeWidth={1.25} fill="none" strokeLinecap="round">
        <Path d="M4 0c14 35 10 74-2 106" strokeWidth={3.5} />
        <Path d="M12 22c18-12 36-15 52-15M8 58c18-6 34-5 50 2" />
        {[16, 30, 44, 58].map((x, index) => (
          <Ellipse
            key={`top-leaf-${x}`}
            cx={x}
            cy={11 + index * 2}
            rx={5}
            ry={2.3}
            fill={p.muted}
            transform={`rotate(${index % 2 === 0 ? -22 : 24} ${x} ${11 + index * 2})`}
          />
        ))}
        {[14, 28, 44, 60].map((x, index) => (
          <Ellipse
            key={`mid-leaf-${x}`}
            cx={x}
            cy={57 + index * 2}
            rx={5.5}
            ry={2.4}
            fill={p.muted}
            transform={`rotate(${index % 2 === 0 ? 24 : -22} ${x} ${57 + index * 2})`}
          />
        ))}
      </G>

      <G fill={p.muted}>
        <Path d="M276 18c10 18 8 54 2 88h-12c-6-34-8-70 10-88z" />
        <Path d="M292 2h28v102h-28z" opacity={0.22} />
        <Rect x={295} y={38} width={22} height={16} opacity={0.35} />
        <Path d="M292 62h28" stroke={p.ink} strokeWidth={1.2} />
      </G>
      <Plant x={298} y={104} p={p} />

      <G stroke={p.ink} strokeWidth={1.2} fill="none" strokeLinecap="round">
        <Path d="M122 42c2-3 5-3 7 0M158 50c3-3 6-3 9 0M194 60c3-3 6-3 9 0" />
      </G>

      <G stroke={p.ink} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Ellipse cx={170} cy={151} rx={93} ry={18} fill={p.paper} />
        <Line x1={104} y1={164} x2={94} y2={180} />
        <Line x1={238} y1={164} x2={250} y2={180} />
        <Path d="M44 141c18-30 52-29 70 2" />
        <Path d="M250 145c18-26 46-25 60 0" />
      </G>

      <G stroke={p.ink} strokeWidth={1.35} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Path d="M75 151c9-32 18-56 44-58 22-2 39 16 44 58" fill={p.paper} />
        <Circle cx={117} cy={76} r={12} fill={tokens.color.accentSoft} />
        <Path d="M96 74c9-16 35-13 42 2 0-16-25-24-43-10-8 6-9 14-9 22" fill={p.ink} />
        <Path d="M128 77c8 3 16 8 20 18" />
        <Path d="M111 104c12 1 26 8 35 18" />
        <Path d="M145 122c10 10 16 18 25 24" />
        <Line x1={154} y1={142} x2={154} y2={164} />
        <Ellipse cx={154} cy={134} rx={5} ry={12} fill={tokens.color.accentSoft} />
      </G>

      <G stroke={p.ink} strokeWidth={1.35} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Path d="M214 150c-10-30-4-65 31-70 35-5 58 25 57 70" fill={p.ink} />
        <Circle cx={238} cy={74} r={12} fill={tokens.color.accentSoft} />
        <Path d="M226 68c8-18 36-13 42 5 0-15-20-25-41-14-9 5-13 12-14 21" fill={p.ink} />
        <Path d="M250 72h14" />
        <Circle cx={258} cy={72} r={4} />
        <Path d="M248 84c-8 14-18 25-30 35" />
        <Path d="M218 120c-8 5-16 11-24 18" />
        <Rect x={183} y={94} width={27} height={44} rx={5} fill={p.paper} />
        <Line x1={189} y1={104} x2={204} y2={104} />
        <Line x1={189} y1={113} x2={201} y2={113} />
        <Line x1={189} y1={122} x2={204} y2={122} />
        <Circle cx={196} cy={132} r={2} fill={p.ink} />
      </G>

      <G stroke={p.ink} strokeWidth={1.25} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Path d="M140 130h11v19h-11z" />
        <Path d="M138 130c0 13 15 13 15 0" fill={tokens.color.accentSoft} />
        <Path d="M149 149h11" />
        <Path d="M122 146h22v9a8 8 0 01-8 8h-6a8 8 0 01-8-8z" fill={p.ink} />
        <Path d="M144 149c8 0 8 10 0 10" />
        <Path d="M170 145l46-6 5 19-46 7z" fill={p.accent} />
        <Line x1={181} y1={152} x2={207} y2={148} stroke={tokens.color.background} />
        <Path d="M160 130h20v14h-20z" fill={tokens.color.surfaceMuted} />
        <Path d="M160 144c8 8 14 8 20 0" />
      </G>
    </>
  );
}

function drawFeed(p: Palette): React.JSX.Element {
  return (
    <>
      <Sun x={72} y={76} r={40} p={p} />
      <Skyline p={p} />
      <G stroke={p.ink} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Rect x={126} y={36} width={56} height={112} rx={13} fill={p.paper} />
        <Circle cx={154} cy={48} r={2.2} fill={p.ink} />
        <Line x1={140} y1={66} x2={168} y2={66} />
        <Circle cx={140} cy={86} r={6} />
        <Line x1={153} y1={82} x2={169} y2={82} />
        <Line x1={153} y1={90} x2={163} y2={90} />
        <Circle cx={140} cy={112} r={6} />
        <Line x1={153} y1={108} x2={169} y2={108} />
        <Line x1={153} y1={116} x2={160} y2={116} />
        <Line x1={138} y1={136} x2={170} y2={136} />
        <Path d="M44 126c9-20 31-20 40 0" />
        <Path d="M60 126v28M69 126v28" />
        <Line x1={40} y1={154} x2={94} y2={154} />
        <Path d="M88 124c9-18 29-18 38 0" />
        <Path d="M104 124v30M113 124v30" />
      </G>
      <Ground p={p} />
    </>
  );
}

function drawMovies(p: Palette): React.JSX.Element {
  return (
    <>
      <Sun x={94} y={70} r={38} p={p} />
      <G stroke={p.ink} strokeWidth={1.5} fill="none" strokeLinejoin="round">
        <Rect x={100} y={52} width={160} height={50} rx={3} fill={p.paper} />
        <Path d="M112 52l14-20h108l14 20" />
        <Line x1={112} y1={70} x2={248} y2={70} />
        <Line x1={128} y1={82} x2={232} y2={82} />
        <Rect x={220} y={108} width={40} height={58} rx={2} />
        <Path d="M226 145c8-16 20-16 28 0" />
        <Path d="M64 138c8-15 23-15 31 0" />
        <Path d="M76 138v26M86 138v26" />
        <Path d="M104 140c8-16 25-16 34 0" />
        <Path d="M118 140v24M128 140v24" />
      </G>
      <Plant x={58} y={120} p={p} />
      <Ground p={p} />
    </>
  );
}

function drawDining(p: Palette): React.JSX.Element {
  return (
    <>
      <Sun x={154} y={72} r={44} p={p} />
      <G stroke={p.muted} strokeWidth={1.1} fill="none">
        <Path d="M42 42c58-18 158-18 236 0" />
        <Circle cx={78} cy={48} r={4} fill={tokens.color.background} />
        <Circle cx={142} cy={38} r={4} fill={tokens.color.background} />
        <Circle cx={210} cy={40} r={4} fill={tokens.color.background} />
        <Circle cx={270} cy={50} r={4} fill={tokens.color.background} />
      </G>
      <G stroke={p.ink} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Ellipse cx={160} cy={134} rx={74} ry={18} fill={p.paper} />
        <Line x1={110} y1={150} x2={98} y2={174} />
        <Line x1={210} y1={150} x2={222} y2={174} />
        <Circle cx={136} cy={128} r={12} />
        <Circle cx={188} cy={128} r={12} />
        <Path d="M78 119c10-21 35-21 45 0" />
        <Path d="M94 119v36M107 119v36" />
        <Path d="M206 118c10-20 34-20 45 0" />
        <Path d="M222 118v36M236 118v36" />
      </G>
      <Plant x={48} y={128} p={p} />
      <Plant x={268} y={128} p={p} />
      <Ground p={p} />
    </>
  );
}

function drawBooks(p: Palette): React.JSX.Element {
  return (
    <>
      <Sun x={112} y={82} r={42} p={p} />
      <G stroke={p.ink} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Rect x={80} y={60} width={22} height={76} rx={2} fill={p.paper} />
        <Rect x={104} y={52} width={24} height={84} rx={2} fill={p.paper} />
        <Rect x={130} y={66} width={26} height={70} rx={2} fill={p.paper} />
        <Line x1={91} y1={72} x2={91} y2={124} />
        <Line x1={116} y1={64} x2={116} y2={124} />
        <Path d="M82 150c34-14 56-14 80 0v-34c-24-12-46-12-80 0z" fill={p.paper} />
        <Path d="M162 150c30-14 52-14 76 0v-34c-24-12-46-12-76 0z" fill={p.paper} />
        <Line x1={162} y1={116} x2={162} y2={150} />
        <Path d="M242 124h26v16a11 11 0 01-11 11h-4a11 11 0 01-11-11z" />
        <Path d="M268 130c9 0 9 14 0 14" />
      </G>
      <Plant x={256} y={70} p={p} />
      <Ground p={p} />
    </>
  );
}

function drawMusic(p: Palette): React.JSX.Element {
  return (
    <>
      <Sun x={92} y={78} r={42} p={p} />
      <G stroke={p.ink} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Rect x={48} y={104} width={118} height={54} rx={5} fill={p.paper} />
        <Circle cx={92} cy={130} r={23} />
        <Circle cx={92} cy={130} r={6} fill={p.ink} />
        <Line x1={136} y1={116} x2={152} y2={146} />
        <Rect x={182} y={72} width={70} height={82} rx={3} />
        <Rect x={196} y={64} width={70} height={82} rx={3} />
        <Path d="M192 146c0-27 44-27 44 0" />
        <Path d="M188 146h11v22h-11zM231 146h11v22h-11z" />
      </G>
      <Plant x={270} y={110} p={p} />
      <Ground p={p} />
    </>
  );
}

function drawLists(p: Palette): React.JSX.Element {
  return (
    <>
      <Sun x={88} y={70} r={38} p={p} />
      <Skyline p={p} />
      <G stroke={p.ink} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Rect x={78} y={44} width={62} height={116} rx={13} fill={p.paper} />
        {[72, 94, 116, 138].map((y) => (
          <G key={y}>
            <Line x1={104} y1={y} x2={126} y2={y} />
            <Circle cx={92} cy={y} r={5} />
            <Path d={`M90 ${y}l2 2 4-5`} />
            <Path d={`M82 ${y - 4}h-9`} stroke={p.accent} />
          </G>
        ))}
        <Path d="M174 102l82-18 18 76-82 18z" fill={p.paper} />
        <Line x1={196} y1={112} x2={252} y2={100} />
        <Line x1={202} y1={134} x2={258} y2={122} />
        <Line x1={208} y1={156} x2={248} y2={148} />
      </G>
      <Ground p={p} />
    </>
  );
}

function drawDiscover(p: Palette): React.JSX.Element {
  return (
    <>
      <Sun x={102} y={72} r={40} p={p} />
      <G stroke={p.ink} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Path d="M70 82l80-22 80 20 38-12v86l-38 12-80-20-80 22z" fill={p.paper} />
        <Line x1={150} y1={60} x2={150} y2={146} />
        <Line x1={230} y1={80} x2={230} y2={166} />
        {[128, 188, 232].map((x, index) => (
          <G key={x}>
            <Path
              d={`M${x} ${96 + index * 14}c0-8 12-8 12 0 0 6-6 13-6 13s-6-7-6-13z`}
              fill={p.accent}
            />
            <Circle cx={x + 6} cy={96 + index * 14} r={2} fill={tokens.color.background} />
          </G>
        ))}
        <Circle cx={74} cy={128} r={25} />
        <Line x1={92} y1={146} x2={52} y2={176} />
      </G>
      <Plant x={274} y={114} p={p} />
      <Ground p={p} />
    </>
  );
}

function drawAccolades(p: Palette): React.JSX.Element {
  return (
    <>
      <Sun x={160} y={80} r={42} p={p} />
      <G stroke={p.ink} strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Path d="M120 64h80v20c0 28-18 46-40 46s-40-18-40-46z" fill={p.paper} />
        <Path d="M120 78h-24c0 22 13 34 31 36M200 78h24c0 22-13 34-31 36" />
        <Line x1={160} y1={130} x2={160} y2={152} />
        <Rect x={132} y={152} width={56} height={16} rx={3} fill={p.paper} />
        <Path d="M96 146c-20-18-26-42-18-66M224 146c20-18 26-42 18-66" stroke={p.neutral} />
        <Path d="M82 104c-11-1-18-6-22-15M238 104c11-1 18-6 22-15" stroke={p.neutral} />
        <Path d="M92 128c-12 2-21-1-28-9M228 128c12 2 21-1 28-9" stroke={p.neutral} />
      </G>
      <Ground p={p} />
    </>
  );
}

function drawProfile(p: Palette): React.JSX.Element {
  return (
    <>
      <Sun x={82} y={76} r={38} p={p} />
      <G stroke={p.ink} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Rect x={62} y={54} width={180} height={104} rx={10} fill={p.paper} />
        <Circle cx={100} cy={86} r={19} />
        <Path d="M82 126c10-16 26-16 36 0" />
        <Line x1={132} y1={76} x2={204} y2={76} />
        <Line x1={132} y1={94} x2={182} y2={94} />
        {[78, 116, 154, 192].map((x) => (
          <Rect
            key={x}
            x={x}
            y={130}
            width={28}
            height={18}
            rx={3}
            fill={tokens.color.background}
          />
        ))}
        <Line x1={78} y1={114} x2={216} y2={114} />
      </G>
      <Plant x={258} y={112} p={p} />
      <Ground p={p} />
    </>
  );
}

function drawMemories(p: Palette): React.JSX.Element {
  return (
    <>
      <Sun x={168} y={76} r={42} p={p} />
      <G stroke={p.ink} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Rect x={56} y={96} width={74} height={50} rx={6} fill={p.paper} />
        <Rect x={72} y={84} width={22} height={12} rx={3} />
        <Circle cx={94} cy={121} r={15} />
        <Circle cx={94} cy={121} r={5} fill={p.ink} />
        <Path d="M148 92l72 20-20 54-72-20z" fill={p.paper} />
        <Path d="M176 86l74 8-8 54-74-8z" fill={p.paper} />
        <Path d="M164 136l18-16 14 18 15-11 20 30" />
        <Path d="M246 90h22v66h-22z" />
        <Path d="M244 90c-10-16 36-16 26 0" />
      </G>
      <Plant x={260} y={98} p={p} />
      <Ground p={p} />
    </>
  );
}

function drawVariant(variant: BrandIllustrationVariant, p: Palette): React.JSX.Element {
  switch (variant) {
    case 'landing':
      return drawLanding(p);
    case 'movies':
      return drawMovies(p);
    case 'dining':
      return drawDining(p);
    case 'books':
      return drawBooks(p);
    case 'music':
      return drawMusic(p);
    case 'lists':
      return drawLists(p);
    case 'discover':
      return drawDiscover(p);
    case 'accolades':
      return drawAccolades(p);
    case 'profile':
      return drawProfile(p);
    case 'memories':
      return drawMemories(p);
    case 'feed':
    default:
      return drawFeed(p);
  }
}

export function BrandIllustration({
  width = 320,
  variant = 'feed',
}: BrandIllustrationProps): React.JSX.Element {
  const isLanding = variant === 'landing';
  if (isLanding) {
    return (
      <Image
        source={landingCafeScene}
        contentFit="contain"
        accessibilityRole="image"
        accessibilityLabel={LABELS.landing}
        testID="brand-illustration-landing"
        style={{ width, height: width * LANDING_ASPECT_RATIO }}
      />
    );
  }

  const height = width * 0.625;
  const p = palette();
  return (
    <Svg
      width={width}
      height={height}
      viewBox="0 0 320 200"
      accessibilityRole="image"
      accessibilityLabel={LABELS[variant]}
    >
      {drawVariant(variant, p)}
    </Svg>
  );
}

// The single icon set for the app (design-refresh U4). Every glyph the mockups
// use is a `react-native-svg` drawing on a 24×24 grid, replacing the emoji/text
// glyphs the Phase 1–10 screens used (♥ ♡ ★ 📋 🏅 🔔 …). Line icons stroke with
// the given color; a few have explicit `-filled` variants. Color/size default to
// the current text color and a comfortable tap glyph.

import { tokens } from '@legible/ui';
import { Circle, Line, Path, Polygon, Polyline, Rect, Svg } from 'react-native-svg';

const HEART_PATH =
  'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z';

export type IconName =
  // tab bar / nav
  | 'home'
  | 'home-filled'
  | 'search'
  | 'plus'
  | 'lists'
  | 'profile'
  | 'profile-filled'
  // header / actions
  | 'bell'
  | 'share'
  | 'settings'
  | 'ellipsis'
  | 'chevron-left'
  | 'chevron-right'
  | 'x'
  | 'edit'
  | 'verified'
  // engagement
  | 'heart'
  | 'heart-filled'
  | 'comment'
  | 'bookmark'
  | 'bookmark-filled'
  | 'star'
  | 'star-filled'
  | 'star-half'
  | 'check'
  | 'clock'
  | 'bar-chart'
  | 'log-out'
  // social / forms
  | 'person'
  | 'person-add'
  | 'users'
  | 'filter'
  | 'eye'
  | 'eye-off'
  | 'lock'
  | 'mail'
  | 'at'
  | 'camera'
  | 'image'
  | 'globe'
  | 'map'
  | 'pin'
  // create-screen categories
  | 'movie'
  | 'tv'
  | 'album'
  | 'book'
  | 'restaurant'
  | 'bar'
  | 'event'
  | 'watch';

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  /** Stroke width for line glyphs. */
  weight?: number;
}

/**
 * Render a named glyph. Returns the inner SVG nodes for `name`, drawn against a
 * 24×24 viewBox so callers only pick `size`. Filled variants fill with `color`;
 * line variants stroke with `color` and leave the body transparent.
 */
function glyph(name: IconName, color: string, sw: number): React.JSX.Element {
  const stroke = {
    stroke: color,
    strokeWidth: sw,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };
  const solid = { fill: color };
  switch (name) {
    case 'home':
      return <Path {...stroke} d="M3 11l9-8 9 8M5 10v10h14V10" />;
    case 'home-filled':
      return <Path {...solid} d="M3 11.3L12 3l9 8.3-2 1.9V21H5v-7.8l-2-1.9z" />;
    case 'search':
      return (
        <>
          <Circle {...stroke} cx={11} cy={11} r={7} />
          <Line {...stroke} x1={16.5} y1={16.5} x2={21} y2={21} />
        </>
      );
    case 'plus':
      return (
        <>
          <Line {...stroke} x1={12} y1={5} x2={12} y2={19} />
          <Line {...stroke} x1={5} y1={12} x2={19} y2={12} />
        </>
      );
    case 'lists':
      return (
        <>
          <Line {...stroke} x1={8} y1={6} x2={20} y2={6} />
          <Line {...stroke} x1={8} y1={12} x2={20} y2={12} />
          <Line {...stroke} x1={8} y1={18} x2={20} y2={18} />
          <Circle {...solid} cx={4} cy={6} r={1.4} />
          <Circle {...solid} cx={4} cy={12} r={1.4} />
          <Circle {...solid} cx={4} cy={18} r={1.4} />
        </>
      );
    case 'profile':
    case 'person':
      return (
        <>
          <Circle {...stroke} cx={12} cy={8} r={4} />
          <Path {...stroke} d="M5 21c0-3.9 3.1-7 7-7s7 3.1 7 7" />
        </>
      );
    case 'profile-filled':
      return (
        <>
          <Circle {...solid} cx={12} cy={8} r={4} />
          <Path {...solid} d="M5 21c0-3.9 3.1-7 7-7s7 3.1 7 7" />
        </>
      );
    case 'person-add':
      return (
        <>
          <Circle {...stroke} cx={9} cy={8} r={4} />
          <Path {...stroke} d="M2 21c0-3.9 3.1-7 7-7 1.6 0 3 .5 4.2 1.4" />
          <Line {...stroke} x1={19} y1={8} x2={19} y2={14} />
          <Line {...stroke} x1={16} y1={11} x2={22} y2={11} />
        </>
      );
    case 'users':
      return (
        <>
          <Circle {...stroke} cx={9} cy={8} r={3.2} />
          <Path {...stroke} d="M3 20c0-3.4 2.7-6 6-6s6 2.6 6 6" />
          <Circle {...stroke} cx={17} cy={9} r={2.6} />
          <Path {...stroke} d="M14.8 15c2.9.2 5.2 2.5 5.2 5" />
        </>
      );
    case 'bell':
      return (
        <>
          <Path {...stroke} d="M6 9a6 6 0 0112 0c0 5 2 6 2 6H4s2-1 2-6z" />
          <Path {...stroke} d="M10.5 19a1.5 1.5 0 003 0" />
        </>
      );
    case 'share':
      return (
        <>
          <Path {...stroke} d="M12 3v12" />
          <Path {...stroke} d="M8 7l4-4 4 4" />
          <Path {...stroke} d="M5 12v7a1 1 0 001 1h12a1 1 0 001-1v-7" />
        </>
      );
    case 'settings':
      return (
        <>
          <Circle {...stroke} cx={12} cy={12} r={3} />
          <Path
            {...stroke}
            d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
          />
        </>
      );
    case 'ellipsis':
      return (
        <>
          <Circle {...solid} cx={5} cy={12} r={1.7} />
          <Circle {...solid} cx={12} cy={12} r={1.7} />
          <Circle {...solid} cx={19} cy={12} r={1.7} />
        </>
      );
    case 'chevron-left':
      return <Polyline {...stroke} points="15,5 8,12 15,19" />;
    case 'chevron-right':
      return <Polyline {...stroke} points="9,5 16,12 9,19" />;
    case 'x':
      return (
        <>
          <Line {...stroke} x1={6} y1={6} x2={18} y2={18} />
          <Line {...stroke} x1={18} y1={6} x2={6} y2={18} />
        </>
      );
    case 'edit':
      return (
        <>
          <Path {...stroke} d="M4 20h4L19 9l-4-4L4 16v4z" />
          <Line {...stroke} x1={14} y1={6} x2={18} y2={10} />
        </>
      );
    case 'verified':
      return (
        <>
          <Circle {...solid} cx={12} cy={12} r={10} />
          <Polyline
            points="8,12.5 11,15.5 16,9"
            stroke={tokens.color.onAccent}
            strokeWidth={sw}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </>
      );
    case 'heart':
      return <Path {...stroke} d={HEART_PATH} />;
    case 'heart-filled':
      return <Path {...solid} d={HEART_PATH} />;
    case 'comment':
      return <Path {...stroke} d="M4 5h16v11H9l-4 3v-3H4V5z" />;
    case 'bookmark':
      return <Path {...stroke} d="M7 4h10v16l-5-3.5L7 20V4z" />;
    case 'bookmark-filled':
      return <Path {...solid} d="M7 4h10v16l-5-3.5L7 20V4z" />;
    case 'star':
      return (
        <Polygon
          {...stroke}
          points="12,3 14.6,9 21,9.5 16,13.8 17.6,20 12,16.6 6.4,20 8,13.8 3,9.5 9.4,9"
        />
      );
    case 'star-filled':
      return (
        <Polygon
          {...solid}
          points="12,3 14.6,9 21,9.5 16,13.8 17.6,20 12,16.6 6.4,20 8,13.8 3,9.5 9.4,9"
        />
      );
    case 'star-half':
      // left half filled, full outline
      return (
        <>
          <Polygon {...solid} points="12,3 12,16.6 6.4,20 8,13.8 3,9.5 9.4,9" />
          <Polygon
            {...stroke}
            points="12,3 14.6,9 21,9.5 16,13.8 17.6,20 12,16.6 6.4,20 8,13.8 3,9.5 9.4,9"
          />
        </>
      );
    case 'check':
      return <Polyline {...stroke} points="5,12.5 10,17.5 19,7" />;
    case 'clock':
      return (
        <>
          <Circle {...stroke} cx={12} cy={12} r={9} />
          <Path {...stroke} d="M12 7v5l3 2" />
        </>
      );
    case 'bar-chart':
      return (
        <>
          <Line {...stroke} x1={7} y1={18} x2={7} y2={12} />
          <Line {...stroke} x1={12} y1={18} x2={12} y2={7} />
          <Line {...stroke} x1={17} y1={18} x2={17} y2={10} />
        </>
      );
    case 'log-out':
      return (
        <>
          <Path {...stroke} d="M9 5H5v14h4" />
          <Path {...stroke} d="M14 8l4 4-4 4" />
          <Line {...stroke} x1={18} y1={12} x2={9} y2={12} />
        </>
      );
    case 'filter':
      return (
        <>
          <Line {...stroke} x1={4} y1={7} x2={20} y2={7} />
          <Line {...stroke} x1={4} y1={12} x2={20} y2={12} />
          <Line {...stroke} x1={4} y1={17} x2={20} y2={17} />
          <Circle {...solid} cx={9} cy={7} r={2.2} />
          <Circle {...solid} cx={15} cy={12} r={2.2} />
          <Circle {...solid} cx={8} cy={17} r={2.2} />
        </>
      );
    case 'eye':
      return (
        <>
          <Path {...stroke} d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z" />
          <Circle {...stroke} cx={12} cy={12} r={3} />
        </>
      );
    case 'eye-off':
      return (
        <>
          <Path {...stroke} d="M4 5l16 14" />
          <Path
            {...stroke}
            d="M9.5 9.6A3 3 0 0014.4 14.5M6.2 7.3C3.8 8.9 2 12 2 12s4 7 10 7c1.6 0 3-.4 4.3-1M10 5.2C10.6 5.1 11.3 5 12 5c6 0 10 7 10 7-.5.9-1.3 2-2.4 3"
          />
        </>
      );
    case 'lock':
      return (
        <>
          <Rect {...stroke} x={5} y={11} width={14} height={9} rx={2} />
          <Path {...stroke} d="M8 11V8a4 4 0 018 0v3" />
        </>
      );
    case 'mail':
      return (
        <>
          <Rect {...stroke} x={3} y={5} width={18} height={14} rx={2} />
          <Path {...stroke} d="M3.5 6.5L12 13l8.5-6.5" />
        </>
      );
    case 'at':
      return (
        <>
          <Circle {...stroke} cx={12} cy={12} r={4} />
          <Path
            {...stroke}
            d="M16 8v5a3 3 0 006 0c0-5.5-4.5-10-10-10S2 6.5 2 12s4.5 10 10 10c2 0 3.5-.5 4.5-1"
          />
        </>
      );
    case 'camera':
      return (
        <>
          <Path {...stroke} d="M4 8h3l1.5-2h7L17 8h3v11H4V8z" />
          <Circle {...stroke} cx={12} cy={13} r={3.2} />
        </>
      );
    case 'image':
      return (
        <>
          <Rect {...stroke} x={4} y={5} width={16} height={14} rx={2} />
          <Circle {...stroke} cx={9} cy={10} r={1.6} />
          <Path {...stroke} d="M5.5 17l4.5-4 3 3 2-2 3.5 3" />
        </>
      );
    case 'globe':
      return (
        <>
          <Circle {...stroke} cx={12} cy={12} r={9} />
          <Path {...stroke} d="M3.5 12h17" />
          <Path {...stroke} d="M12 3c2.4 2.5 3.7 5.5 3.7 9s-1.3 6.5-3.7 9" />
          <Path {...stroke} d="M12 3c-2.4 2.5-3.7 5.5-3.7 9s1.3 6.5 3.7 9" />
        </>
      );
    case 'map':
      return (
        <>
          <Polygon {...stroke} points="3,6 9,4 15,6 21,4 21,18 15,20 9,18 3,20" />
          <Line {...stroke} x1={9} y1={4} x2={9} y2={18} />
          <Line {...stroke} x1={15} y1={6} x2={15} y2={20} />
        </>
      );
    case 'pin':
      return (
        <>
          <Path {...stroke} d="M12 21s7-6.1 7-12a7 7 0 10-14 0c0 5.9 7 12 7 12z" />
          <Circle {...stroke} cx={12} cy={9} r={2.5} />
        </>
      );
    case 'movie':
      return (
        <>
          <Rect {...stroke} x={3} y={6} width={18} height={12} rx={2} />
          <Path {...stroke} d="M3 9.5h18M7 6v12M17 6v12" />
        </>
      );
    case 'tv':
      return (
        <>
          <Rect {...stroke} x={3} y={6} width={18} height={11} rx={2} />
          <Path {...stroke} d="M8 21l4-4 4 4" />
        </>
      );
    case 'album':
      return (
        <>
          <Circle {...stroke} cx={12} cy={12} r={9} />
          <Circle {...solid} cx={12} cy={12} r={2} />
        </>
      );
    case 'book':
      return (
        <>
          <Path {...stroke} d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3V4z" />
          <Path {...stroke} d="M5 17a3 3 0 013-3h11" />
        </>
      );
    case 'restaurant':
      return (
        <>
          <Path {...stroke} d="M7 3v8a2 2 0 01-2 2v8M5 3v6M9 3v6" />
          <Path {...stroke} d="M17 3c-1.7 0-3 2-3 5s1.3 4 3 4v9" />
        </>
      );
    case 'bar':
      return (
        <>
          <Path {...stroke} d="M5 5h14l-7 8-7-8z" />
          <Line {...stroke} x1={12} y1={13} x2={12} y2={20} />
          <Line {...stroke} x1={8} y1={20} x2={16} y2={20} />
        </>
      );
    case 'event':
      return (
        <>
          <Rect {...stroke} x={4} y={5} width={16} height={16} rx={2} />
          <Path {...stroke} d="M4 9h16M8 3v4M16 3v4" />
        </>
      );
    case 'watch':
      return (
        <>
          <Path {...stroke} d="M9 3h6l1 4H8l1-4zM8 17h8l-1 4H9l-1-4z" />
          <Circle {...stroke} cx={12} cy={12} r={5} />
          <Path {...stroke} d="M12 9v3l2 1.5" />
        </>
      );
    default:
      return <Circle {...stroke} cx={12} cy={12} r={9} />;
  }
}

export function Icon({ name, size = 24, color, weight = 2 }: IconProps): React.JSX.Element {
  const resolved = color ?? tokens.color.text;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityRole="image">
      {glyph(name, resolved, weight)}
    </Svg>
  );
}

// Render tests for the design-system primitives (design-refresh U3–U5). Grows
// as each primitive lands. react-native-svg is mocked (jest.setup.ts) so the
// SVG glyphs mount as Views — the root <Svg> gets testID "Svg".

import { fireEvent, render } from '@testing-library/react-native';
import { Text } from 'react-native';

import { PersonName } from '../components/PersonName';
import {
  Avatar,
  BrandIllustration,
  type BrandIllustrationVariant,
  Button,
  Card,
  Chip,
  FAB,
  Icon,
  type IconName,
  IconButton,
  Logo,
  ScoreBadge,
  SectionHeader,
  SegmentedTabs,
  SocialButton,
  StarRating,
  TabBarButton,
  TextField,
  Toggle,
} from '../ui';
import { formatRating, ratingFromX } from '../ui/StarRating';

const ALL_ICONS: IconName[] = [
  'home',
  'search',
  'plus',
  'lists',
  'profile',
  'bell',
  'share',
  'settings',
  'ellipsis',
  'chevron-left',
  'chevron-right',
  'x',
  'edit',
  'verified',
  'heart',
  'heart-filled',
  'comment',
  'bookmark',
  'bookmark-filled',
  'star',
  'star-filled',
  'star-half',
  'check',
  'person',
  'person-add',
  'filter',
  'eye',
  'eye-off',
  'lock',
  'mail',
  'at',
  'camera',
  'map',
  'movie',
  'tv',
  'album',
  'book',
  'restaurant',
  'bar',
  'event',
];

describe('Icon', () => {
  it('renders every IconName without throwing', () => {
    for (const name of ALL_ICONS) {
      const { getByTestId, unmount } = render(<Icon name={name} />);
      expect(getByTestId('Svg')).toBeTruthy();
      unmount();
    }
  });

  it('applies the requested size', () => {
    const { getByTestId } = render(<Icon name="heart" size={32} color="#123456" />);
    expect(getByTestId('Svg').props.width).toBe(32);
  });
});

describe('Logo', () => {
  it('renders the two-tone wordmark with an accessible name', () => {
    const { getByLabelText } = render(<Logo />);
    expect(getByLabelText('Legible Life')).toBeTruthy();
  });

  it('renders the mark alone', () => {
    const { getByTestId } = render(<Logo variant="mark" />);
    expect(getByTestId('Svg')).toBeTruthy();
  });

  it('renders the stacked lockup', () => {
    const { getByLabelText } = render(<Logo variant="stacked" />);
    expect(getByLabelText('Legible Life')).toBeTruthy();
  });
});

describe('BrandIllustration', () => {
  it('renders', () => {
    const { getByTestId } = render(<BrandIllustration width={300} />);
    expect(getByTestId('Svg').props.width).toBe(300);
  });

  it('renders the landing illustration asset', () => {
    const { getByTestId } = render(<BrandIllustration variant="landing" width={390} />);
    expect(getByTestId('brand-illustration-landing').props.style).toMatchObject({
      width: 390,
      height: 300,
    });
  });

  it('renders every supplied SVG illustration category', () => {
    const variants: BrandIllustrationVariant[] = [
      'feed',
      'movies',
      'dining',
      'books',
      'music',
      'lists',
      'discover',
      'accolades',
      'profile',
      'memories',
    ];
    for (const variant of variants) {
      const { getByTestId, unmount } = render(<BrandIllustration variant={variant} />);
      expect(getByTestId('Svg')).toBeTruthy();
      unmount();
    }
  });
});

describe('Card', () => {
  it('renders children and fires onPress', () => {
    const onPress = jest.fn();
    const { getByText, getByTestId } = render(
      <Card testID="card" onPress={onPress}>
        <Text>hello</Text>
      </Card>,
    );
    expect(getByText('hello')).toBeTruthy();
    fireEvent.press(getByTestId('card'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('Avatar', () => {
  it('falls back to the name initial when there is no url', () => {
    const { getByText } = render(<Avatar name="jake" />);
    expect(getByText('J')).toBeTruthy();
  });
});

describe('Chip', () => {
  it('exposes selected state and fires onPress', () => {
    const onPress = jest.fn();
    const { getByTestId } = render(
      <Chip testID="chip" label="Foodie" selected onPress={onPress} />,
    );
    fireEvent.press(getByTestId('chip'));
    expect(onPress).toHaveBeenCalled();
    expect(getByTestId('chip').props.accessibilityState).toMatchObject({ selected: true });
  });
});

describe('ScoreBadge', () => {
  it('renders the value to one decimal + the label', () => {
    const { getByText } = render(<ScoreBadge value={8.7} />);
    expect(getByText('8.7')).toBeTruthy();
    expect(getByText('Legible Score')).toBeTruthy();
  });
});

describe('StarRating', () => {
  it('renders a base + filled overlay row (partial-fill)', () => {
    // base 5 + overlay 5 = 10 mocked <Svg> glyphs
    const { getAllByTestId } = render(<StarRating value={3.5} testID="stars" />);
    expect(getAllByTestId('Svg')).toHaveLength(10);
  });

  it('CR6 — renders a fractional value as partial fill, not a half-step snap', () => {
    const { getByTestId } = render(<StarRating value={4.7} testID="stars" />);
    // 4.7 / 5 = 94% fill width (not 90% for a 4.5 snap, not 100%).
    expect(getByTestId('stars-fill').props.style.width).toBe('94%');
  });

  it('CR7 — shows the one-decimal numeric value when showValue is set', () => {
    const { getByTestId } = render(<StarRating value={4.7} showValue testID="stars" />);
    expect(getByTestId('stars-value').props.children).toBe('4.7');
  });

  it('CR11 — exposes adjustable a11y with "X.X of N" value text', () => {
    const onRate = jest.fn();
    const { getByTestId } = render(<StarRating value={2.3} onRate={onRate} testID="stars" />);
    const stack = getByTestId('stars-stars');
    expect(stack.props.accessibilityRole).toBe('adjustable');
    expect(stack.props.accessibilityValue.text).toBe('2.3 of 5');
  });

  it('CR11 — increment / decrement accessibility actions nudge by 0.1', () => {
    const onRate = jest.fn();
    const { getByTestId } = render(<StarRating value={2.3} onRate={onRate} testID="stars" />);
    const stack = getByTestId('stars-stars');
    fireEvent(stack, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onRate).toHaveBeenLastCalledWith(2.4);
    fireEvent(stack, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(onRate).toHaveBeenLastCalledWith(2.2);
  });

  it('RP1 — a drag/tap maps the ABSOLUTE touch x (pageX) to the nearest 0.1', () => {
    const onRate = jest.fn();
    const { getByTestId } = render(<StarRating value={0} onRate={onRate} testID="stars" />);
    const stack = getByTestId('stars-stars');
    fireEvent(stack, 'layout', { nativeEvent: { layout: { width: 250 } } });
    // measureInWindow is absent under jest, so leftRef stays 0 → localX = pageX.
    fireEvent(stack, 'responderGrant', { nativeEvent: { pageX: 235 } }); // 235/250*5 = 4.7
    expect(onRate).toHaveBeenLastCalledWith(4.7);
  });

  it('RP1 — a slow drag to the right edge reaches 5.0 (the bug: it used to undershoot)', () => {
    const onRate = jest.fn();
    const { getByTestId } = render(<StarRating value={0} onRate={onRate} testID="stars" />);
    const stack = getByTestId('stars-stars');
    fireEvent(stack, 'layout', { nativeEvent: { layout: { width: 250 } } });
    fireEvent(stack, 'responderGrant', { nativeEvent: { pageX: 10 } });
    // Dragging to / past the right edge — pageX is absolute, so it maxes at 5.0.
    fireEvent(stack, 'responderMove', { nativeEvent: { pageX: 250 } });
    expect(onRate).toHaveBeenLastCalledWith(5);
  });
});

describe('formatRating (rating-precise-entry display rule)', () => {
  it.each([
    [5, '5.0'],
    [4.8, '4.8'],
    [4.82, '4.82'],
    [4.5, '4.5'],
    [0, '0.0'],
    [4.829, '4.83'], // >2dp rounds to 2dp before formatting
  ])('formats %p as %p', (value, expected) => {
    expect(formatRating(value)).toBe(expected);
  });
});

describe('ratingFromX (drag math — nearest 0.1)', () => {
  it.each([
    [0, 0],
    [250, 5],
    [235, 4.7],
    [125, 2.5],
    [-20, 0],
    [9999, 5],
  ])('x=%p over width 250 → %p', (x, expected) => {
    expect(ratingFromX(x, 250, 5)).toBe(expected);
  });

  it('returns 0 when the row is unmeasured (width 0)', () => {
    expect(ratingFromX(120, 0, 5)).toBe(0);
  });
});

describe('Button', () => {
  it('fires onPress when enabled', () => {
    const onPress = jest.fn();
    const { getByTestId } = render(<Button testID="btn" label="Sign in" onPress={onPress} />);
    fireEvent.press(getByTestId('btn'));
    expect(onPress).toHaveBeenCalled();
  });

  it('does not fire when disabled', () => {
    const onPress = jest.fn();
    const { getByTestId } = render(
      <Button testID="btn" label="Sign in" onPress={onPress} disabled />,
    );
    fireEvent.press(getByTestId('btn'));
    expect(onPress).not.toHaveBeenCalled();
    expect(getByTestId('btn').props.accessibilityState).toMatchObject({ disabled: true });
  });
});

describe('IconButton', () => {
  it('renders a count + active state and fires onPress', () => {
    const onPress = jest.fn();
    const { getByText, getByTestId } = render(
      <IconButton
        testID="like"
        name="heart-filled"
        accessibilityLabel="Unlike"
        active
        count={24}
        onPress={onPress}
      />,
    );
    expect(getByText('24')).toBeTruthy();
    fireEvent.press(getByTestId('like'));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('FAB', () => {
  it('fires onPress', () => {
    const onPress = jest.fn();
    const { getByTestId } = render(<FAB testID="fab" onPress={onPress} />);
    fireEvent.press(getByTestId('fab'));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('SegmentedTabs', () => {
  it('marks the active segment and reports changes (underline)', () => {
    const onChange = jest.fn();
    const { getByTestId } = render(
      <SegmentedTabs
        segments={[
          { key: 'friends', label: 'Friends' },
          { key: 'fyp', label: 'FYP' },
        ]}
        value="friends"
        onChange={onChange}
        testIDPrefix="tab"
      />,
    );
    expect(getByTestId('tab-friends').props.accessibilityState).toMatchObject({ selected: true });
    fireEvent.press(getByTestId('tab-fyp'));
    expect(onChange).toHaveBeenCalledWith('fyp');
  });
});

describe('SectionHeader', () => {
  it('shows See all only when onSeeAll is given', () => {
    const onSeeAll = jest.fn();
    const withLink = render(<SectionHeader testID="see" title="Top 5s" onSeeAll={onSeeAll} />);
    fireEvent.press(withLink.getByTestId('see'));
    expect(onSeeAll).toHaveBeenCalled();
    const without = render(<SectionHeader title="Top 5s" />);
    expect(without.queryByText('See all')).toBeNull();
  });
});

describe('TabBarButton', () => {
  it('reflects focused state', () => {
    const { getByTestId } = render(
      <TabBarButton testID="tb" name="home" label="Home" focused onPress={jest.fn()} />,
    );
    expect(getByTestId('tb').props.accessibilityState).toMatchObject({ selected: true });
  });
});

describe('TextField', () => {
  it('edits text', () => {
    const onChangeText = jest.fn();
    const { getByTestId } = render(
      <TextField
        testID="email"
        icon="mail"
        placeholder="Email"
        value=""
        onChangeText={onChangeText}
      />,
    );
    fireEvent.changeText(getByTestId('email'), 'a@b.co');
    expect(onChangeText).toHaveBeenCalledWith('a@b.co');
  });

  it('toggles secure entry via the eye button', () => {
    const { getByTestId } = render(
      <TextField
        testID="pw"
        icon="lock"
        placeholder="Password"
        secure
        value="x"
        onChangeText={jest.fn()}
      />,
    );
    expect(getByTestId('pw').props.secureTextEntry).toBe(true);
    fireEvent.press(getByTestId('pw-eye'));
    expect(getByTestId('pw').props.secureTextEntry).toBe(false);
  });
});

describe('SocialButton', () => {
  it('apple/email fire onPress', () => {
    const onPress = jest.fn();
    const { getByTestId } = render(
      <SocialButton testID="apple" provider="apple" onPress={onPress} />,
    );
    fireEvent.press(getByTestId('apple'));
    expect(onPress).toHaveBeenCalled();
  });

  it('renders Google inert (disabled, no press) — U19', () => {
    const onPress = jest.fn();
    const { getByTestId } = render(
      <SocialButton testID="google" provider="google" onPress={onPress} disabled />,
    );
    fireEvent.press(getByTestId('google'));
    expect(onPress).not.toHaveBeenCalled();
    expect(getByTestId('google').props.accessibilityState).toMatchObject({ disabled: true });
  });
});

describe('Toggle', () => {
  it('reports value changes', () => {
    const onValueChange = jest.fn();
    const { getByTestId } = render(
      <Toggle
        testID="t"
        value={false}
        onValueChange={onValueChange}
        accessibilityLabel="Post to Friends"
      />,
    );
    fireEvent(getByTestId('t'), 'valueChange', true);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});

describe('PersonName (signup-identity SI8)', () => {
  it('renders the display name prominent + "@handle · meta"', () => {
    const { getByText } = render(
      <PersonName displayName="Jake Miller" handle="jake" meta="2h ago" />,
    );
    expect(getByText('Jake Miller')).toBeTruthy();
    expect(getByText('@jake · 2h ago')).toBeTruthy();
  });

  it('shows @handle without meta', () => {
    const { getByText } = render(<PersonName displayName="Jake Miller" handle="jake" />);
    expect(getByText('@jake')).toBeTruthy();
  });

  it('renders name-only (no @ line) for compact rows', () => {
    const { getByText, queryByText } = render(<PersonName displayName="Jake Miller" />);
    expect(getByText('Jake Miller')).toBeTruthy();
    expect(queryByText(/^@/)).toBeNull();
  });
});

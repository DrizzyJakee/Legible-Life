import { describe, expect, it } from 'vitest';

import { tokens } from './index';

/**
 * U1 - the `ui-ux-design-refresh` token surface must keep the original keys
 * while mapping them to the final brand board. This test is the regression
 * guard against accidental palette drift.
 */
describe('design tokens', () => {
  it('maps the stable base colors to the final brand board', () => {
    expect(tokens.color.background).toBe('#F6F1EA');
    expect(tokens.color.surface).toBe('#FFFBF5');
    expect(tokens.color.surfaceMuted).toBe('#D9D4CC');
    expect(tokens.color.text).toBe('#1E1E1E');
    expect(tokens.color.textMuted).toBe('#ADA8A1');
    expect(tokens.color.accent).toBe('#E1644A');
    expect(tokens.color.accentDark).toBe('#B85C45');
    expect(tokens.color.border).toBe('#D9D4CC');
    expect(tokens.color.gold).toBe('#B88A3A');
  });

  it('exposes named colors from the brand asset board', () => {
    expect(tokens.color.brand.cream).toBe('#F6F1EA');
    expect(tokens.color.brand.terracotta).toBe('#E1644A');
    expect(tokens.color.brand.charcoal).toBe('#1E1E1E');
    expect(tokens.color.brand.warmGray).toBe('#ADA8A1');
    expect(tokens.color.brand.mutedNeutral).toBe('#D9D4CC');
  });

  it('preserves the original spacing / radius / fontSize / fontWeight scales', () => {
    expect(tokens.spacing).toMatchObject({ xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 });
    expect(tokens.radius).toMatchObject({ sm: 4, md: 8, lg: 12, xl: 16, pill: 999 });
    expect(tokens.fontSize.md).toBe(16);
    expect(tokens.fontSize.display).toBe(34);
    expect(tokens.fontWeight).toMatchObject({
      regular: '400',
      medium: '500',
      semibold: '600',
      bold: '700',
    });
    // fontFamily keys exist (values are repointed to Inter in Step 2).
    expect(tokens.fontFamily).toHaveProperty('body');
    expect(tokens.fontFamily).toHaveProperty('heading');
    expect(tokens.fontFamily).toHaveProperty('mono');
  });

  it('adds the design-refresh semantic colors', () => {
    expect(tokens.color.onAccent).toBeDefined();
    expect(tokens.color.buttonPrimaryBg).toBeDefined();
    expect(tokens.color.buttonPrimaryText).toBeDefined();
    expect(tokens.color.buttonSecondaryBorder).toBeDefined();
    expect(tokens.color.link).toBeDefined();
    expect(tokens.color.inputBg).toBeDefined();
    expect(tokens.color.inputBorder).toBeDefined();
    expect(tokens.color.placeholder).toBeDefined();
    expect(tokens.color.divider).toBeDefined();
    expect(tokens.color.fab).toBeDefined();
    expect(tokens.color.scoreBadgeBg).toBeDefined();
    expect(tokens.color.scoreBadgeText).toBeDefined();
  });

  it('adds an accolade-tier color for each of the six families', () => {
    const families = ['critic', 'bookworm', 'food', 'listmaker', 'reviewer', 'gem'] as const;
    for (const family of families) {
      expect(tokens.color.accoladeTier[family]).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it('adds a notification event-dot color for each category', () => {
    const categories = ['like', 'comment', 'follow', 'accolade', 'list'] as const;
    for (const category of categories) {
      expect(tokens.color.notifDot[category]).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it('adds card + sheet elevation presets', () => {
    expect(tokens.elevation.card).toHaveProperty('shadowOpacity');
    expect(tokens.elevation.card).toHaveProperty('elevation');
    expect(tokens.elevation.sheet).toHaveProperty('shadowRadius');
  });
});

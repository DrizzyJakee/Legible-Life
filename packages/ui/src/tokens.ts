/**
 * Legible Life design tokens.
 *
 * Phase 1 shipped the locked placeholder palette + a system font default. The
 * `ui-ux-design-refresh` feature keeps those token keys stable while mapping
 * their values onto the final brand board: cream, terracotta, charcoal, and warm
 * gray. `fontFamily` is repointed to the Inter brand family loaded at the app
 * root (with a System fallback). These are pure data - `@legible/ui` stays
 * React-Native-free so it is not pulled into the
 * `supabase/functions/_shared` vendor set.
 *
 * Color values come from the May 31 brand asset board.
 */
export const tokens = {
  color: {
    // --- stable app token keys, remapped to the final brand palette ---
    background: '#F6F1EA',
    surface: '#FFFBF5',
    surfaceMuted: '#D9D4CC',
    text: '#1E1E1E',
    textMuted: '#ADA8A1',
    accent: '#E1644A',
    accentDark: '#B85C45',
    border: '#D9D4CC',
    gold: '#B88A3A',

    // --- design-refresh additions ---
    /** White/near-white for content on accent or dark surfaces (replaces inline '#fff'). */
    onAccent: '#F6F1EA',
    /** Accent at ~12% over the cream surface — selected chips / soft highlights. */
    accentSoft: '#F4DED6',
    /** Dark scrim for image overlays (the +N photo overlay, hero gradients). */
    scrim: 'rgba(30,30,30,0.5)',
    /** Primary CTA = dark/near-black with white text (mockup button system). */
    buttonPrimaryBg: '#1E1E1E',
    buttonPrimaryText: '#F6F1EA',
    /** Secondary CTA = outlined light. */
    buttonSecondaryBorder: '#D9D4CC',
    buttonSecondaryText: '#1E1E1E',
    /** Text links + emphasis words ("legible"/"Life") use the accent. */
    link: '#E1644A',
    /** Form fields: light surface, subtle border, muted placeholder. */
    inputBg: '#FFFBF5',
    inputBorder: '#D9D4CC',
    placeholder: '#ADA8A1',
    /** Hairline dividers / "Or continue with" rules. */
    divider: '#D9D4CC',
    /** The center compose FAB. */
    fab: '#E1644A',
    /** "Legible Score" badge. */
    scoreBadgeBg: '#FFFBF5',
    scoreBadgeText: '#1E1E1E',
    scoreBadgeLabel: '#ADA8A1',
    /** Accolade hex-tier colors, keyed by accolade family. */
    accoladeTier: {
      critic: '#E1644A',
      bookworm: '#ADA8A1',
      food: '#B88A3A',
      listmaker: '#1E1E1E',
      reviewer: '#ADA8A1',
      gem: '#D9D4CC',
    },
    /** Notification event-dot colors, keyed by category. */
    notifDot: {
      like: '#E1644A',
      comment: '#ADA8A1',
      follow: '#ADA8A1',
      accolade: '#B88A3A',
      list: '#1E1E1E',
    },
    /** Named brand-board colors plus third-party social colors. */
    brand: {
      apple: '#111111',
      google: '#4285F4',
      cream: '#F6F1EA',
      terracotta: '#E1644A',
      charcoal: '#1E1E1E',
      warmGray: '#ADA8A1',
      mutedNeutral: '#D9D4CC',
    },
  },
  spacing: {
    xxs: 2,
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
    xxxl: 48,
  },
  radius: {
    sm: 4,
    md: 8,
    lg: 12,
    xl: 16,
    pill: 999,
  },
  fontSize: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 22,
    xxl: 28,
    display: 34,
  },
  fontWeight: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },
  /**
   * Inter brand faces, loaded at the app root via `expo-font`
   * (`@expo-google-fonts/inter`). RN selects a weight by FAMILY NAME for custom
   * fonts (not by `fontWeight`), so the design-system `Text`/primitives pick the
   * matching face here. If the font has not loaded yet, RN falls back to System
   * automatically — render is never blocked. `body`/`heading` are kept for any
   * existing consumer; `regular…bold` are the weight-keyed faces.
   */
  fontFamily: {
    body: 'Inter_400Regular',
    heading: 'Inter_700Bold',
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semibold: 'Inter_600SemiBold',
    bold: 'Inter_700Bold',
    mono: 'Menlo',
  },
  /**
   * React Native shadow presets (iOS shadow* + Android elevation). Spread into a
   * style object. Step 2 repoints `fontFamily` to the Inter brand family.
   */
  elevation: {
    card: {
      shadowColor: '#1E1E1E',
      shadowOpacity: 0.06,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
      elevation: 2,
    },
    sheet: {
      shadowColor: '#1E1E1E',
      shadowOpacity: 0.12,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: -2 },
      elevation: 8,
    },
  },
} as const;

export type Tokens = typeof tokens;

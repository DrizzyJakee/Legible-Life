# SPEC: ui-ux-design-refresh

Cross-cutting (non-numbered) feature. Same lifecycle as the edge-function-package-bundling cross-cutter: scope → plan → goal → handoff, all R1–R9 in force.

## Problem

Phases 1–10 shipped the full functional app (auth, media, ratings, social graph, feed, search, lists/rankings, profile identity, accolades, notifications), but the UI was built screen-by-screen against a deliberately minimal Phase-1 placeholder theme. The result is functionally complete but visually flat: a single light palette in `packages/ui/src/tokens.ts`, `fontFamily: 'System'`, no logo, emoji/text glyphs standing in for icons (`♥` `♡` `★` `📋` `🏅`, and word-labels like `"Comment"`/`"Save"`), `★ 8.7` plain-text ratings instead of "Legible Score" badges, and flat bordered `View`s instead of the photo-forward cards in the mockups.

The user has provided two marketing mockups that lock the intended visual + interaction language. This feature refines the entire presentation layer to match them. It is **presentation-only**: no backend, DB, RLS, edge-function, DTO, validator, or API-client behavior changes.

## Goals

- A real design system in `@legible/ui`: the token palette expanded with the semantic colors the mockups need (score badge, accolade tier colors, notification event-dot colors, FAB, segmented underline, elevation/shadow), preserving every existing token key so no current consumer breaks.
- Brand typography loaded via `expo-font` (Inter as the approximation — Regular/Medium/SemiBold/Bold), with `fontFamily` tokens repointed at the loaded family and a `System` fallback; the app never blocks render on a missing font.
- A recreated **Legible Life** wordmark + final four-bar terracotta/charcoal quadrant mark as a `react-native-svg` `Logo` component (approximated from the mockups; no licensed asset).
- A single `Icon` component (`react-native-svg`) supplying every glyph the app uses, replacing all emoji/text-glyph icons.
- A library of shared visual primitives: `Card`, `ScoreBadge`, `StarRating`, `Chip`, `Avatar`, `IconButton`, `SegmentedTabs` (underline style), `SectionHeader` (with "See all"), `TabBarButton`, `FAB`.
- Every mobile screen (the 5 in mockup #1, the 5 in mockup #2, and the auxiliary screens not in the mockups) re-skinned onto the design system, matching the mockups' layout, hierarchy, spacing, and chrome.
- The bottom tab bar re-skinned with line icons + a center orange **+** FAB; the top chrome carries the logo wordmark (Home) and a styled bell-with-unread-badge.
- A branded **landing/welcome** screen (stacked logo without splash dot + two-tone wordmark + hero headline *"Your living ledger of taste."* + support copy + exported cafe illustration asset + Get started / Sign in CTAs) as the entry to the existing auth flow.
- A button system matching the mockups: **primary = dark/near-black, white text**; **secondary = outlined light**; orange reserved for the wordmark accent, emphasis words (*legible*, *Life*), and text links (Terms, Privacy, Forgot password, Create account).
- An input system matching the mockups: rounded fields on a light surface with a subtle border, a **leading line-icon**, placeholder text, a trailing **eye-toggle** on password fields, and helper text.
- All existing behavior preserved: every RNTL `testID`, every interaction (optimistic like/save, mark-on-open, Make My Version, map gating, tab routing, form submits, SIWA + email/password auth) works exactly as before; the full existing test suite stays green.

## Non-goals

- **No backend / data-layer change.** No edits to `packages/types`, `packages/validators`, `packages/providers`, `packages/media`, `packages/analytics`, `supabase/**`, or any `apps/mobile/src/api/*` request/response logic. (Tokens in `@legible/ui` are **not** vendored into `supabase/functions/_shared`, so this feature cannot touch the edge layer.)
- **No dark mode.** The mockups are a single warm-light theme; light-only stays the contract. A `ColorScheme` abstraction is future work.
- **No app icon / splash artwork / App Store assets.** Those stay in Phase 12 per ROADMAP. (The in-app header logo and an optional brand-tinted `expo-splash-screen` background color are in scope; bespoke splash artwork is not.)
- **No new feature screens, routes, or data.** Same route graph and same data — visual/interaction refinement only. The one addition is the **auth landing/welcome screen** the mockups introduce, which is presentation chrome routing into the existing sign-up/sign-in flow (no new feature behind it).
- **No Google OAuth.** The mockups show a "Continue with Google" button; Google sign-in is **not** implemented (Phase 4 shipped Apple + email/password only). Per the user's decision, the Google button is rendered **visually per the mockup but inert** (disabled / "coming soon", no auth call). Wiring real Google OAuth is a separate backend feature, out of scope here.
- **No new copy / IA changes** beyond label↔icon swaps the mockups dictate.
- **No accessibility overhaul** beyond preserving/اadding `accessibilityLabel`/`accessibilityRole` on the new icon-only controls (full a11y audit is Phase 12 polish).

## User stories

- As a user, when I open the app I see the Legible Life brand (logo, type, warm palette) and a polished feed, so the product feels finished and trustworthy.
- As a user, I read a rating's "Legible Score" as a clear badge and a real star row, not a text glyph, so scores are scannable.
- As a user, I navigate via a clean iconed tab bar with a prominent **+** to add, matching what I expect from the mockups.
- As a user, my notifications are grouped Today/Earlier with colored event icons, and my profile shows my stats, Top 5s, taste chips, and accolade hex-badges as designed.
- As the builder, the re-skin reuses one token set and one icon/primitive library, so future screens stay visually consistent for free.

## Scope surface

**Foundation (`@legible/ui` + a new `apps/mobile/src/ui/` primitives dir):**

- Expanded `tokens.ts` with stable keys mapped to the final brand board.
- Brand font loading at the app root (`app/_layout.tsx` / `app/index.tsx`) via `expo-font`.
- `Logo`, `Icon`, and the primitives (`Card`, `ScoreBadge`, `StarRating`, `Chip`, `Avatar`, `IconButton`, `SegmentedTabs`, `SectionHeader`, `TabBarButton`, `FAB`).

**Nav chrome:** `app/(tabs)/_layout.tsx` (iconed tab bar + center FAB), top header (logo + styled `Bell`).

**Screens in the mockups:**

- Mockup #1: Home Feed (`(tabs)/home.tsx` + `FeedCard`/`PhotoGrid`), Post Detail (`posts/[id].tsx` + `CommentThread`), Search/Discover (`(tabs)/search.tsx` + `SearchResults`), Profile (`(tabs)/profile.tsx` + `profiles/[username].tsx` + `ProfileIdentity`/`Top5Cards`/`AccoladesGrid`), Notifications (`notifications.tsx` + `Bell`).
- Mockup #2: Lists Hub (`(tabs)/lists.tsx` + `ListCard`/`CollageCover`), List Detail (`lists/[id]/index.tsx` + `ListMap`), Accolades Overview (`accolades/index.tsx`), Accolade Detail (`accolades/[family].tsx`), Enhanced Profile (same Profile surface as above — Top Genres/Categories percentage chips, Top 5 grid, taste identity).

**Mockup #3 (landing + auth):** a new landing/welcome screen (`app/(auth)/index.tsx` or `welcome.tsx`) and the re-skinned `(auth)/sign-in.tsx`, `(auth)/sign-up.tsx` (Create account), and `(auth)/username.tsx` — landing first viewport = stacked logo, serif "Your living ledger of taste." hero, exported cafe illustration asset, and Get started / Sign in CTAs; auth forms = branded headers (back chevron + title + terracotta dot accent + "Welcome back." / "Create account" heading + subcopy), iconed `TextField`s with eye-toggle and helper text, the dark primary `Button` + outlined secondary, the Apple/Google/Email social row (Google inert), and the Terms/Privacy footer with orange links.

**Mockup #4 (the 5 main pages — Home / Search / Create / Lists / Profile):** confirms and sharpens the above and adds one first-class screen:

- **Bottom tab bar** = exactly Home / Search / **[ + ]** / Lists / Profile, center orange circular FAB, the active tab tinted accent (U6).
- **Feed card** action row = icon **+ count**: ♥ + like count, comment-bubble + comment count, bookmark, share (right-aligned); plus a "···" overflow affordance and a relative "2h ago" timestamp in the actor row (refines U8).
- **Create / Rate screen** (`app/rate.tsx`) — promoted from auxiliary to a first-class mockup screen: an `X` close + "Rate something" title; a horizontal **category selector** (Movie / TV / Album / Book / Restaurant / Bar / Event) as iconed segments; the selected-item card (poster thumbnail + title + year·genre + "Edit"); "Your rating" big orange `StarRating` **input**; "Review (optional)" `TextField`/textarea with a **78/500 char counter**; "Add photos (optional)" thumbnail row + add tile (`PhotoGrid`-style); a "Post to Friends" **toggle**; an "Add to a List → My Favorites" row; and a dark "Share rating" primary `Button`. The existing compose behavior (item search → rate → publish) is preserved.
- **Profile tab set — RESOLVED:** mockup #4 renders Top 5s as a section above a 3-tab bar, but per the user's decision the re-skin **keeps the locked 4-tab order** (`Top 5s / Lists / Activity / Accolades`) from Phase 8 / mockup #2 (U11). The Top 5s "See all" horizontal cards remain inside the Top 5s tab.

**Auxiliary screens (not in the mockups, re-skinned for consistency since scope = "every screen"):** Settings, Friends, Blocked, Edit Profile, Lists Create/Edit (`lists/new.tsx`, `lists/[id]/edit.tsx`), `forms.tsx`, `ConfirmDialog`, `FypExplainer` (dev-only), `PlaceholderScreen`, `RankingItemsEditor`, `SegmentedControl` (replaced by/aliased to `SegmentedTabs`).

## Interface (new shared surface — props are indicative; finalized in PLAN)

Tokens (`@legible/ui` stable keys + final brand-board values):

```ts
// new semantic groups; existing keys (background, surface, accent, gold, …) unchanged
color: {
  scoreBadgeBg, scoreBadgeText,        // "Legible Score" pill
  accoladeTier: { critic, bookworm, food, listmaker, reviewer, gem }, // hex per family
  notifDot: { like, comment, follow, accolade, list },
  buttonPrimaryBg, buttonPrimaryText,  // dark/near-black + white
  buttonSecondaryBorder, link,         // outlined secondary; link = accent
  inputBg, inputBorder, placeholder,
  fab, onAccent, divider,
}
elevation: { card, sheet }             // RN shadow* / elevation presets
```

Primitives (React Native + `react-native-svg`, depend only on `@legible/ui` tokens):

```ts
Logo({ size?, variant?: 'wordmark' | 'mark' })
Icon({ name: IconName, size?, color? })   // IconName is the closed union of app glyphs
ScoreBadge({ value: number, label?: string })           // right-aligned "Legible Score"
StarRating({ value: number, max?: 5, size? })           // full/half/empty row
Card({ children, … })                                   // surface + radius + elevation
Chip({ label, selected?, onPress? })                    // taste-identity / filters
Avatar({ url?, size? })
IconButton({ name, onPress, accessibilityLabel, active? })
SegmentedTabs({ segments, value, onChange, variant?: 'pill' | 'underline' })
SectionHeader({ title, onSeeAll? })
FAB({ onPress, accessibilityLabel })                    // center "+"
TabBarButton({ name, label, focused, onPress })
Button({ label, variant: 'primary' | 'secondary', onPress, disabled? })  // dark / outlined
TextField({ icon, placeholder, secure?, value, onChangeText, helperText? })  // leading icon + eye-toggle
SocialButton({ provider: 'apple' | 'google' | 'email', onPress, disabled? })  // Google inert for now
```

No public function/HTTP/DB interface changes.

## Dependencies

- Libraries (new): a brand font package, default `@expo-google-fonts/inter` (Inter Regular/Medium/SemiBold/Bold). `expo-font` (already installed) loads it. `react-native-svg` (already installed) backs `Logo`/`Icon`/`StarRating`/hex badges. No other runtime deps expected.
- Services: none. No new env vars, secrets, or network calls. Font is bundled locally.

## Observability

- No new analytics events (presentation only; the existing `@legible/analytics` emits are untouched).
- Logs/metrics/alerts: none added.

## Deployment

- Feature flag: none.
- Migration: none (no DB change).
- Rollback plan: revert the `apps/mobile/**` + `packages/ui/**` diff. Nothing persistent changes; no data or schema touched.

## Out of scope / future work

- Dark mode / theming abstraction.
- App icon, bespoke splash artwork, App Store screenshots (Phase 12).
- Full accessibility audit, Dynamic Type scaling, RTL (Phase 12 polish).
- Reusing the primitives in `apps/web` (web scaffold lands in Phase 11; these are RN components).
- Animation/motion polish (transitions, skeleton loaders) beyond what the mockups imply.
- Licensed brand fonts, app icon exports, and additional final marketing artwork beyond the supplied landing illustration pack.
- **Google OAuth** — the visible-but-inert Google button is wired to real sign-in in a separate backend feature.

## Sequencing note (R6 — 20-turn brake)

Re-skinning ~24 screens + ~17 components plus the foundation will very likely exceed the 20-turn brake in a single `/goal` run. This is expected and not a failure: the `/goal` loop records progress in `NEXT_SESSION.md` and resumes deterministically, so the feature is designed to span multiple `/loop /goal` runs. PLAN.md must order the work as **foundation → nav chrome → mockup-#1 screens → mockup-#2 screens → auxiliary screens → consistency sweep**, so each turn lands an independently reviewable slice and the diff-reviewer can gate per-cluster.

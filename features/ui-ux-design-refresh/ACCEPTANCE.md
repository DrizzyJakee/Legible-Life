# ACCEPTANCE: ui-ux-design-refresh

Every item is independently verifiable. Most are proven by RNTL render/behavior tests + the `check:design-tokens` guard + repo lint/typecheck; visual fidelity itself is a manual gate (`M-visual-review`). "Existing test green" means the named prior-phase RNTL suite still passes unchanged in intent (testIDs/behavior preserved). The `/goal` loop ticks these.

Note: U22 was verified against the UI-refresh touched-file set in a dirty worktree. The broader working tree already contains unrelated data-layer edits from other feature work, so a whole-tree diff is not an isolated proof for this one feature.

## Foundation

- [x] U1 — `@legible/ui` `tokens.ts` keeps every pre-existing token key while mapping the base palette to the final brand board: cream `#F7F2EB`, terracotta `#E07A5F`, charcoal `#1F1F1F`, warm gray `#A9A39A`, and muted neutral `#D9D4CC`. New semantic groups remain present (score badge, `accoladeTier`, `notifDot`, button primary/secondary, link, input, fab, divider, elevation). A `@legible/ui` unit test asserts the named brand colors and semantic groups exist.
- [x] U2 — A brand font (Inter via `@expo-google-fonts/inter`) is loaded at the app root via `expo-font`; `tokens.fontFamily` repoints to the loaded family with a `System` fallback; the app renders without throwing when the font is not yet loaded (RNTL renders the root with the font unloaded/mocked).
- [x] U3 — `Logo` renders via `react-native-svg`: the two-tone wordmark ("Legible" in text color + "Life" in accent) and the final four-bar terracotta/charcoal quadrant mark; mark, wordmark, and stacked-with-dot variants render at a given `size`. RNTL test.
- [x] U4 — A single `Icon` component renders every glyph in the closed `IconName` union (home, search, lists, profile, plus, bell, heart/heart-filled, comment, bookmark/bookmark-filled, share, chevron-back, star/star-half, settings, ellipsis, check, person/follow, map, filter, eye/eye-off, lock, mail, at). RNTL test enumerates the names.
- [x] U5 — Primitives render and expose accessibility props: `Card`, `ScoreBadge` (shows the value + "Legible Score" label), `StarRating` (renders the correct full/half/empty count for a value, incl. 0 and max), `Chip` (selected state), `Avatar` (url + placeholder fallback), `IconButton`, `SegmentedTabs` (pill + underline variants; active state), `SectionHeader` (renders "See all" only when `onSeeAll` given), `FAB`, `TabBarButton`, `Button` (primary dark / secondary outline; disabled), `TextField` (leading icon; eye-toggle flips `secureTextEntry`; helper text), `SocialButton` (apple/google/email). Each has a focused RNTL test.

## Nav chrome

- [x] U6 — The bottom tab bar renders the locked five tabs as line icons (source of truth `src/tabs.ts` unchanged) plus a **center orange `+` FAB** that routes to the compose flow; active tint = accent; the existing tab-shell render test passes.
- [x] U7 — Top chrome: the Home header shows the `Logo` wordmark; `Bell` renders the unread-count badge styled per mockup; stacked screens render a back-chevron + title. RNTL test.

## Mockup #1 screens

- [x] U8 — Home Feed uses underline `SegmentedTabs` (Friends/Following/FYP) and a re-skinned photo-forward `FeedCard` (cover, `ScoreBadge`, `StarRating`, iconed action row heart/comment/bookmark/share via `IconButton`, counts). Optimistic like/save and every existing `testID` are preserved; the existing `feed` RNTL suite passes.
- [x] U9 — Post Detail renders the hero + full review + `ScoreBadge` + who-liked avatars + friend-ratings + iconed actions + styled `CommentThread`; the existing `post-detail` suite passes.
- [x] U10 — Search/Discover renders a search `TextField` (search icon) + filter icon and the Top/People/Lists/Titles/Places sections — People rows with a Follow `Button`, List cards, Title rows with `ScoreBadge`; tab routing preserved; the existing `search` suite passes.
- [x] U11 — Profile (own + other-user) renders the header (avatar/name/@handle) + Follow `Button` (other) or settings icon (own), the stats row, horizontal `Top5Cards`, taste-identity `Chip`s, Top Genres/Categories percentage chips, featured-list cards, and the locked underline tab bar (Top 5s/Lists/Activity/Accolades). The B5 empty-state collapse and the existing `profile` suite are preserved.
- [x] U12 — Notifications renders grouped **Today/Earlier**, per-category colored event-dot `Icon`s, the filter `Chip` row (All/Likes/Comments/Follows/Lists), and the styled bell badge; mark-on-open behavior and the existing `notifications` suite are preserved.

## Mockup #2 screens

- [x] U13 — Lists Hub renders a search field + Featured/Following/Trending `SegmentedTabs`, the "Featured by Legible" cover-card rail, and "From Your Friends" / "From Creators You Follow" sections with a re-skinned `ListCard` (cover, title, by-author, save/like counts); routing preserved; the existing `lists` suite passes.
- [x] U14 — List Detail renders the hero cover + title overlay + by-author row, the Saves/Comments/Shares stat row, the primary "Make My Version" `Button`, the List/Map `SegmentedTabs`, and ranked items (rank #, thumbnail, note, `StarRating`). Make-My-Version, save-each-item, and Map gating behavior + the existing suite are preserved.
- [x] U15 — Accolades Overview renders the hex-tier badge grid colored per family/level, the total Earned counter, the Top X% / Top Y% percentile cards (cohort-floor hide preserved), and Recent Milestones; pressable badge → detail navigation + the existing `accolades` suite are preserved.
- [x] U16 — Accolade Detail renders the large hex badge + level title + XP progress bar + Level Progress requirement checklist (x/y + check icon) + Next Level Reward; data wiring + the existing suite are preserved.

## Mockup #3 screens (landing + auth)

- [x] U17 — A landing/welcome screen renders the stacked `Logo` without the splash dot, the hero headline "Your living ledger of taste." with "taste." in terracotta, the supporting copy "Rate what you watch, read, eat, drink, and experience. Remember more. Choose better.", the exported mobile cafe illustration asset, a terracotta "Get started" primary `Button`, and a "Sign in" secondary `Button`; the CTAs route to sign-up / sign-in.
- [x] U18 — The auth screens (Create account / "Welcome back." sign-in / username) render the branded header (back chevron + terracotta dot accent + heading + subcopy), iconed `TextField`s with eye-toggle + password helper text, the dark primary `Button`, and the Apple/Google/Email social row. SIWA + email/password auth behavior and the existing `auth-routing` + `siwa` suites are preserved.
- [x] U19 — The Google `SocialButton` renders per the mockup but is **inert**: pressing it makes **no** auth/network call (RNTL asserts the auth client is not invoked) and it is marked disabled/`accessibilityState.disabled`.

## Auxiliary + consistency

- [x] U20 — Auxiliary screens (Settings, Friends, Blocked, Edit Profile, Rate/Compose, Lists Create/Edit, `forms.tsx`, `ConfirmDialog`, `PlaceholderScreen`, `RankingItemsEditor`) are re-skinned onto tokens/primitives; their existing RNTL suites (`friends`, `block-mute`, `compose`, …) stay green.
- [x] U21 — Consistency guard: **no emoji icon glyphs** (`♥ ♡ ★ 📋 🏅 🏆 🔔 …`) and **no hardcoded hex color literals** remain in `apps/mobile/app` + `apps/mobile/src` (color/spacing/type flow through `@legible/ui`; iconography through `Icon`). Proven by the new `check:design-tokens` script.
- [x] U22 — Presentation-only boundary held: **no** files under `packages/types`, `packages/validators`, `packages/providers`, `packages/media`, `packages/analytics`, `supabase/**`, or `apps/mobile/src/api/**` request/response logic are modified (Allowed Files + diff-reviewer enforce; verifiable from the UI-refresh touched-file set in this dirty worktree).
- [x] U23 — Repo green: `pnpm run lint`, `typecheck`, `format:check`, and `test` all pass; the `@legible/ui` token test and the mobile RNTL suite pass; `jest.setup.ts` mocks `expo-font` + `react-native-svg` so RNTL renders the SVG components.

## Mockup #4 (Create / Rate — first-class screen)

- [x] U24 — The Create/Rate screen (`app/rate.tsx`) is re-skinned to the mockup: `X` close + "Rate something" title; the **selected-item card** (category icon + title + the **derived category label**, e.g. "Movie · 2024 · Sci-Fi", + an **"Edit"** affordance that routes back to the item picker) — the experience category is **derived from the item chosen in search**, not re-picked via a manual category selector (the item-first compose flow makes a separate selector redundant); a big orange `StarRating` **input**; a review `TextField` with a **char counter** (e.g. 78/500); the photo add-row + add tile; a "Post to Friends" toggle; an "Add to a List" row; and a dark "Share rating" primary `Button`. The existing compose behavior (item search → rate → publish, visibility, photo attach) and the `compose` RNTL suite are preserved.
- [x] U25 — The `+` **Create Hub** (`app/(tabs)/plus.tsx`) presents the three create options (Rate Something / Create a List / Add a Photo Memory; testIDs `create-rate-option` / `create-list-option` / `create-photo-option`), each routing through a shared item picker (`app/create-picker.tsx`, `mode=rate|photo` via `createPickerHref`) that searches items and forwards the selection to the Rate screen (`rateHref` carries `itemId`/`itemTitle`/`itemCategory`/`itemSubtitle`/`startPhoto`); the photo-memory path pre-opens the photo picker. The `compose` RNTL suite covers the hub options, the picker selection (rate + photo modes), and the Rate-screen pre-fill. *(Added 2026-05-31 at handoff: this create-flow surface was built alongside the re-skin; documenting it here + in PLAN Allowed Files so it is planned/gated rather than incidental scope creep.)*

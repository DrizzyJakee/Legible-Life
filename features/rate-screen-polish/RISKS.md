# RISKS: rate-screen-polish

- **Gesture regression.** Custom RN responders can report child-relative `locationX`, so keep page-coordinate math and refresh measurement before the first update.
- **Display regression.** Changing star rendering affects all `StarRating` call sites; keep the public props stable and test partial fills.
- **Semantic visibility copy.** `Visibility` supports `private`, `friends`, and `public`; the UI must not call `private` "Following".
- **Scope creep.** Do not touch backend rating precision or feed visibility behavior.

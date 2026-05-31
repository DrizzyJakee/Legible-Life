# Legible Life Landing Illustration Asset Pack

This pack saves the café illustration as real iOS-ready assets so the app can **pull the image from the asset catalog** instead of trying to recreate it.

## What to import into Xcode

Drag this folder into your Xcode project:

`LegibleLifeLandingIllustrationAssets.xcassets`

Make sure **Copy items if needed** is checked.

## Main image to use

Use this in SwiftUI:

```swift
Image("LLLandingCafeSceneMobile")
    .resizable()
    .scaledToFit()
```

Recommended assets:

- `LLLandingCafeSceneMobile` — best default for the iOS landing page.
- `LLLandingCafeSceneWide` — best for wide layouts or web hero usage.
- `LLLandingCafeSceneTall` — includes cream space above the illustration; useful if you want the illustration to sit lower on the page.
- `LLLandingCafeSceneBottom` — tighter crop focused on the people/table scene.
- `LLLandingCafeSceneOriginal` — full source illustration.

## Included code

`code/LegibleLifeLandingView.swift` is a SwiftUI landing screen that references the image asset directly.

## Important implementation note

The illustration should be treated as a raster design asset, not a code-generated drawing. The app should load it from the asset catalog just like a logo, app icon, or onboarding illustration.

## Files

- `LegibleLifeLandingIllustrationAssets.xcassets/`
- `standalone-assets/`
- `code/LegibleLifeLandingView.swift`
- `code/LegibleLifeLandingScreen.tsx`
- `asset-manifest.json`

## Reference mockup

The full generated landing screen is included for visual reference at:

`reference/landing-page-reference-mockup.png`

Use the image assets in `.xcassets` for implementation, not the reference mockup.

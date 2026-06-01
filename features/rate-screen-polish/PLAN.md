# PLAN: rate-screen-polish

## Allowed Files

| File | Why it may change |
| --- | --- |
| `apps/mobile/app/rate.tsx` | Slider responder, audience selector layout, copy, and typography polish |
| `apps/mobile/src/ui/StarRating.tsx` | Per-star fill rendering and first-touch measurement robustness |
| `apps/mobile/src/__tests__/compose.test.tsx` | Focused Rate screen behavior assertions |
| `apps/mobile/src/__tests__/ui.test.tsx` | Star fill and gesture math assertions |
| `features/rate-screen-polish/*` | Feature scope, plan, verification, and handoff notes |

## Steps

1. Update `StarRating` to render per-star partial fills and measure before first gesture update.
2. Update `RateSlider` to measure before first gesture update, expand hit area, and keep page-coordinate math.
3. Change Rate screen stars to outlined empty stars, tighten typography, and lay out audience controls in a full-width row.
4. Update focused tests.
5. Run focused verification and record results.

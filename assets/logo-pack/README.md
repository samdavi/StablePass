# StablePass Logo Pack

This package contains the updated **StablePass** Extra-Bold lock-and-key logo assets in circular badge and bare vector formats.

## Included Files

1. `favicon.svg` — Primary browser favicon: pure white (`#FFFFFF`) emblem inside a solid teal (`#005865`) circle.
2. `stablepass-logo-circle.svg` — Primary navbar/header logo: pure white emblem inside a solid `#005865` circle.
3. `stablepass-logo-circle-white.svg` — Inverted circular badge (`#005865` emblem inside a `#FFFFFF` circle) for dark backgrounds.
4. `stablepass-logo-bare-white.svg` — Pure white emblem without background circle.
5. `stablepass-logo-bare-teal.svg` — Teal (`#005865`) emblem without background circle.
6. `stablepass-logo-bare-currentColor.svg` — Monochrome emblem using `currentColor` for dynamic CSS tinting.

## Instructions for AI Coding Agent

Replace the existing StablePass navbar logo and favicon with these assets:

1. **Favicon:** Copy `favicon.svg` to the app's public/static directory (e.g., `public/favicon.svg` or `app/icon.svg` in Next.js) and ensure `<head>` references it:
   ```html
   <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
   ```
2. **Navbar Logo:** Replace the existing inline `<svg>` (which previously used `id="stablepass-nav-lock-key-mask"`) with `stablepass-logo-circle.svg` (keeping `class="size-9 shrink-0"` or matching the existing header sizing).
3. **Unique Mask IDs:** If rendering the inline SVG more than once on the same page, ensure each `<mask id="...">` is unique to avoid rendering conflicts.

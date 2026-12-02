---
inclusion: fileMatch
fileMatchPattern: ["web/**", "apps/screen-helper/src/pages/**"]
---

# Design: "Studio"

The live link should look like a product a careful team spent weeks on: calm, warm, human. Accessibility rules (`accessibility.md`) always win over looks.

## Colour
- Page: warm off-white `#f4f1ea`. Panels: white. Text: ink `#1d1d1b`. Quiet text: `#5b5a54` or darker (4.5:1 minimum on the page colour).
- One accent: forest green `#2f5d4a`, used sparingly (last words of the job name, the lit job, passed dots, primary action).
- STOP: refined red `#b3261e` with white text. A normal rounded button, never a cartoon.
- No glow, no decorative gradients, no glass blur, no purple, no stock icon set, no cartoon faces.

## Type
- Newsreader (serif) for big headings and job names, set light or regular, never bold.
- Hanken Grotesk (sans) for small text. Never Inter Tight.
- Tabular numbers (`font-variant-numeric: tabular-nums`) for times and counts.
- Section names are small tracked uppercase labels: "RUNNING NOW · STEP 3 OF 4", "JOBS · 8 TAUGHT", "CHECKS".
- Fonts come from the local `@fontsource` packages, never a CDN.

## Shape and space
- Hairline 1px low-contrast rules, not thick boxes. Lots of space.
- Corners 10 to 16px, only on the main surfaces. No pill chips everywhere.
- Marks are our own inline SVG line drawings: 32px grid, one 1.5px stroke, round caps.

## Accessibility still applies
- Targets 48px or more (64px on menu items). Visible focus ring, never removed.
- The lit job keeps a 3px ring, so it is not colour only.
- `prefers-reduced-motion`: no animations, show text instead (for example "next in 2.0 s").
- Space and Escape reach the menu from every state. Changes go through the live region.
- Text on the lit green card and on menu items meets AAA (7:1).

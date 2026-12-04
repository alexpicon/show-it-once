# Accessibility

Non-negotiable across all apps and pages.

## Switch scanning rules
- One-switch scanning: menu items highlight one at a time; each label is spoken as it lights up; press the switch to pick.
- Selection is **by timing, not long press** (long press is hard with tremor or fatigue). Scan speed is adjustable by the user.
- A second switch is a global STOP that works from anywhere, any time.
- Fully keyboard usable: space bar acts as the switch; Escape acts as STOP.

## Speech
- Every menu label is read aloud via speechSynthesis. Speech can be toggled and its rate adjusted.

## Visuals
- High contrast (WCAG AA minimum, aim for AAA on menu text).
- Big targets: interactive elements at least 44×44 px (aim 64×64 on menu items).
- Visible, high-contrast focus ring; never remove it.
- The highlighted scan item must be obvious without color alone (outline + size/bold, not just a tint).

## Screen readers
- All interactive elements are reachable and operable with a screen reader (proper roles, labels, states).
- Announce scan position and selection results via `aria-live` regions.
- One live region per document; an iframe is its own document.
- No keyboard traps. Focus order follows visual order.
- Respect `prefers-reduced-motion`.

## Checks (run on every UI change)
- Contrast, target size, focus visibility, keyboard operability, aria announcements, reduced motion.

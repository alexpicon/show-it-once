# Live link: requirements

Package `web/`: the deployed site judges use with no hardware and no setup. It uses the skeleton and both apps. Deploy itself is out of scope for this spec.

## 1. Home and menu
- 1.1 When the page loads, the site shall show the skeleton switch menu with the demo skills and shall start scanning on the first Space press.
- 1.2 Space shall act as the switch and Escape as STOP, with on-screen buttons for both.
- 1.3 The menu shall list screen skills and arm skills together, labeled by kind.
- 1.4 The site shall show the honest line near the menu and speak it on first start.

## 2. Screen helper demo
- 2.1 The site shall embed the three demo pages and let the visitor teach a task (record, name, save) and see it on the menu.
- 2.2 When a screen skill is selected, the site shall replay it through the skeleton engine on the demo page.
- 2.3 If a check fails (for example the visitor removes a button), then the site shall speak and show the reason.
- 2.4 The site shall include a control that hides a demo-page button, so judges can trigger a failed check.

## 3. Arm skills as recordings
- 3.1 The site shall ship arm skills (press the clock, press the call button, hand over a pen) in the shared skill format, each with a recorded clip and a step and check log.
- 3.2 Until real clips exist, the site shall use placeholder clips clearly labeled "Placeholder clip".
- 3.3 When an arm skill is selected, the site shall run a `RecordedArmAdapter` through the skeleton engine: each check reads the log, `run` plays the matching clip segment, and the log shows each step and check.
- 3.4 One arm skill shall include a recorded failed check ("The clock isn't on its spot.") that stops the playback and speaks the reason.
- 3.5 The site shall say plainly that arm skills are recordings.

## 4. Quality
- 4.1 The site shall meet the accessibility rules: AA contrast, 44px targets (64px menu), visible focus, aria-live announcements, reduced motion, and clips with captions or a text log.
- 4.2 The site shall make no network calls other than loading its own assets, and shall contain no keys.
- 4.3 `npm run build` shall produce a static `dist/` that works from any static host.

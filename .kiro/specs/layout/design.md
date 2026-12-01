# Layout: design

- `index.html`: header (sentence + keys), `.layout` grid with `.col-menu` (menu, teach details, setup button and panel) and `.col-stage` (status, banner, stage with demo view or clip view, log), then About. CSS grid 2fr/3fr, one column under 800px, `min-width:0` so nothing scrolls sideways. Iframe height 560px.
- `DemoFrame` takes the view root (page select and iframe) and a teach root (start, hide tools) and a banner root. It counts steps by listening for clicks in the page while teaching, and has `cancel()`.
- `app.ts` toggles `#demo-view` / `#clip-view` hidden around arm steps through a small wrapper adapter that shows the clip in `check`/`run` of arm steps, and always returns to the page in `finally`. `LogView` is the only step output.
- `Menu.setScanTime(ms)` is the only skeleton change: moves the slider and the scanner. `web/src/switch-setup.ts` holds the setup flow with an injected clock, random and cue function, so tests run on a fake clock. Escape during setup cancels the flow (the menu still gets STOP).
- Scan time key `sio.scantime.v1` in localStorage, applied at mount.
- After save, `menu.highlight` is not available, so the new job is announced and spoken, and its option gets the highlight class once (cleared on next scan step or STOP).

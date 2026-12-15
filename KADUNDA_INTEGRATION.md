# KADUNDA Integration Notes

## What this is

This document records how the **KADUNDA** idea (see `/data/data/com.termux/files/home/downloads/STARTER.md` and `kadunda.md`) is landed into the existing `ussd-flow-mock` phone UI in this repository.

KADUNDA is a **feature-phone-inspired entertainment environment** that runs inside the existing phone shell. It is not a replacement for the M-PESA USSD mock; it is a second application/mode that reuses the same interaction engine.

## Existing setup (inspected)

- `src/index.html` — baseline M-PESA mock (`data-app-mode="baseline"`), loads `assets/main.js` + `assets/mpesa_flow.js`.
- `src/enhanced_index.html` — enhanced M-PESA mock (`data-app-mode="enhanced"`), loads `assets/main.js` + `assets/enhanced_flow.js`.
- `src/demo.html` — side-by-side baseline/enhanced demo.
- `src/assets/main.js` — shared phone engine: rendering, input buffer, keypad/keyboard bindings, menu selection, breadcrumbs, nav stack (`EnhancementEngine`), pause/resume token, accessibility, toast/hints, screen routing (`window.SCREEN_MAP`).
- `src/assets/enhanced_flow.js` — M-PESA enhanced flow (screen functions + shortcut handlers).
- `src/assets/mpesa_flow.js` — M-PESA baseline flow.
- `src/assets/style.css` — shared phone styling.
- Legacy/reference files present but not used by the main pages: `assets/index.js`, `assets/sample_flow.js`, `assets/enhanced_engine.js`.

### Engine contract (what a flow must provide)

The engine boots on `DOMContentLoaded` and calls `displayHomeMenu()` if present. A flow drives the UI by calling:

- `render({ content, dataset, status })` where `dataset` is a menu array (`[null, {title, confirm}, ...]`) or an input handler function.
- `pushScreen(id, label, params, shortcuts)` / `refresh(displayFn)` pattern (used by enhanced flow) for nav stack/breadcrumbs.
- `EnhancementEngine` for stack, prefs, accessibility, pause/resume.
- Optional globals used by shortcuts/routing: functions named in `window.SCREEN_MAP`, and shortcut entry points (`startFuliza`, `startPaybill`, `startTill`, `repeatLastPayment`).

The engine owns the keypad, input buffer, back/home/help actions, breadcrumbs, and rendering. Flows own screen content and business logic.

## Landing decision

### 1. Keep existing M-PESA modes intact
No behavioural change to `index.html` / `mpesa_flow.js` baseline path. `enhanced_index.html` keeps loading the M-PESA enhanced flow. The only M-PESA change is a small menu entry that links to KADUNDA (additive, no flow logic change).

### 2. Add KADUNDA as a separate mode/entry point
- New entry point: `src/kadunda.html` (`data-app-mode="kadunda"`), same phone frame/CSS/engine, loads `assets/kadunda_flow.js`.
- New flow: `src/assets/kadunda_flow.js` implements the KADUNDA app using the existing engine contract.
- This avoids a risky runtime flow-loader and keeps CSP simple/static.

### 3. Minimal engine generalisation
`main.js` is generalised only where M-PESA-specific assumptions leak into the shell:

- Treat `kadunda` as an enhanced-style mode for breadcrumbs/nav stack (but not M-PESA payment shortcuts).
- Make home/breadcrumb default label mode-aware (`M-PESA` vs `KADUNDA`).
- Make hint/help/shortcut text mode-aware.
- Gate M-PESA payment shortcut dispatch (`*1-*4` Fuliza/PayBill/Till/Repeat) to M-PESA-enhanced mode; KADUNDA defines its own shortcuts.
- Expose a small mode hook (`window.APP_HOME_LABEL`, `window.APP_SHORTCUTS`) so flows can own their identity without forking the engine.
- Keep all existing enhanced M-PESA behaviour unchanged when `APP_MODE === 'enhanced'`.

### 4. Local-first, safe prototype scope (this slice)

KADUNDA ships as a **local-first browser prototype**:

- **Music Corner**: user-selected audio files via `<input type="file">` (no silent filesystem scan), in-browser playback via blob URLs, playlist/queue/favourites stored in `localStorage`, recent/recommendation records local.
- **Movie Bucket**: add/list/watch/want/watch/rate/note/random-pick, stored in `localStorage`, export/import JSON.
- **File Exchange**: deliberate send/receive UI, file selection, pairing code, transfer manifest, local inbox/history records, checksum (Web Crypto when available) for selected file. Actual device-to-device LAN transfer is **stubbed behind a clear boundary** because this mode runs under `connect-src 'none'` and no Node backend is present yet. The UI/records are real; network transport is the next milestone.

No real money/payment integration. No arbitrary shell/command execution. No remote file paths.

### 5. CSP / platform notes

`kadunda.html` uses a strict CSP like the existing pages but allows `media-src blob: data:` and `img-src ... blob:` so user-selected local audio can play. It keeps `connect-src 'none'` for the static prototype. The Node/LAN milestone will use a served version with explicit connect rules.

### 6. File map added/changed

Added:
- `src/kadunda.html` — KADUNDA phone entry point.
- `src/assets/kadunda_flow.js` — KADUNDA flow/app.
- `src/assets/kadunda_panels.js` — boot, lock, home and rich per-app panels (loaded after the flow).
- `src/assets/kadunda.css` — retro shell (status bar, launcher, stages, saver, themes).
- `src/assets/kadunda_panels.css` — boot/lock/home widgets and panel components.
- `src/assets/img/*.jpg` — nine original local images (wallpapers, logo, cassette, posters).
- `tools/gen_kadunda_art.py` — reproducible Pillow generator for the images.
- `KADUNDA_INTEGRATION.md` — this document.
- `KADUNDA_100_ATTRIBUTES.md` — feature reference list.
- `docs/kadunda/` — before/after notes, test plan, user manual.
- `tests/kadunda.test.js` — retro-layer test suite.

Changed (minimal):
- `src/assets/main.js` — mode-aware labels/hints/shortcuts; KADUNDA treated as enhanced-style nav.
- `src/enhanced_index.html` — no flow changes; (optional) not required.
- `src/assets/enhanced_flow.js` — additive KADUNDA menu entry that navigates to `kadunda.html`.
- `src/demo.html` — adds KADUNDA entry link.
- `README.md` — documents KADUNDA mode.

### 7. Retro layer (second milestone)

The first KADUNDA slice was three text-based activities. This milestone wraps
them in the interaction language of a 1999 button phone:

- **Persistent shell** — status bar (signal, carrier, unread, battery, clock)
  and a rotating ticker above the breadcrumb. Both live in `kadunda.html` and
  are painted from `kadunda_flow.js`.
- **Launcher** — nine app tiles in a 3×3 grid, overlaid on `.content`. Cardinal
  keys move, OK/`1`–`9`/tap opens. This replaces the old numbered text home menu
  without removing it: `displayHomeMenu()` still renders through the engine.
- **Stage overlay** — a second overlay for real-time apps: Snake II (canvas),
  stopwatch, call screen (including fake incoming calls) and the torch. Each
  stage handles its own keys and tears down timers on close.
- **Screensaver** — idle overlay with a large clock; any key wakes it.
- **Themes and wallpapers** — five palettes applied through CSS custom properties
  on `<body>` (later passes replaced the CSS-only wallpapers with photos).
- **Sound, vibration, profiles** — WebAudio key beeps and ringtones, optional
  vibration, and the four classic profiles.
- **More phone features** — SMS inbox/reply/compose, contacts, call log,
  calendar, alarm, calculator, ringtones and secret codes.
- **Personality** — Konami-style launcher easter egg, fake firmware codes,
  "solar charge" and a deadpan tailnet test card.

All of it stays local-first and CSP-safe: no network, no `eval`, no inline
scripts or styles, no third-party assets, and no changes to the M-PESA flows.
The engine still owns input, back navigation and breadcrumbs; the retro layer
only decorates and adds overlays.

Documentation for this milestone lives in `docs/kadunda/`:
`BEFORE_EDITS.md`, `AFTER_EDITS.md`, `TEST_PLAN.md`, `USER_MANUAL.md`.

### 8. Phone-feel milestone (third pass)

The second milestone still relied on USSD-style numbered menus for most apps.
This pass makes KADUNDA feel like logging into a real feature phone:

- **Boot → PIN → home** — `kadunda_panels.js` overlays an animated boot screen
  (logo, progress, rotating log lines, any-key skip), then a PIN lock (demo PIN
  `1234`, four dots, wrong-PIN shake, hint after three tries), then home. Lock,
  restart, power off and PIN change are exposed in Settings.
- **Distinct app interfaces** — Music (hero art, tabs, transport), Movies
  (poster grid, detail with star rating), Files (action cards), Games (cards and
  score panel), Tools (tool grid, calculator keypad, month calendar, alarm face,
  ringtones), Messages (inbox rows, chat bubbles, composer), Contacts (rows and
  contact hero), Profiles, Settings (swatch rows and switches), Secret codes,
  Tailnet, About, plus a dialer and call log.
- **Panel framework** — `K.panels` stack with `kPanelOpen/kPanelBack/kPanelHome`,
  `kPanelBody`, per-panel key handler and delegated `data-pact` clicks. The engine
  still renders forms (compose, name, PIN change, pairing code) and keeps the
  breadcrumb and nav stack. `displayHomeMenu()` clears the panel stack.
- **Original image assets** — four JPEG wallpapers (Sunset default, City, LCD,
  Paper), three JPEG posters, a PNG logo and a PNG cassette, generated locally
  with Pillow. Unknown/retired wallpaper names migrate to Sunset.
- **Tests** — `tests/kadunda.test.js` concatenates the three scripts (to mirror
  the browser's shared global lexical scope in jsdom), walks boot and PIN unlock,
  and exercises every panel, the dialer and the image files (99 assertions by the
  fourth pass).

Strict CSP and the M-PESA flows remain untouched. The Clipboard API is not used;
the tailnet card shows its URL in a toast instead.

### 9. Home Page, five-second boot and global themes (fourth pass)

The phone-feel pass landed the flow, but unlocking jumped straight to the app
grid and the boot flash was too short. This pass tightens the illusion:

- **~5 s boot** — the progress bar runs for 4.7 s, eight log lines rotate, the
  logo pulses, a scanline sweeps the screen and a short ascending tone plays
  (silent when key beeps are off). Any key still skips it.
- **Home Page before apps** — unlocking lands on `#kHomePage`: greeting, large
  clock, featured poster/current-track photo, quick actions, and an Apps / Theme
  / Settings / Lock navigation row. `displayHomeMenu()` now resolves to this page;
  **Apps**, OK or ☰ opens the 3×3 grid. Home from anywhere returns here.
- **Global themes** — the five themes now also drive the boot screen, lock dots,
  Home Page, screensaver and power-off state, not just the shell and panels.
- **Visible photography** — wallpapers and posters are JPEG/PNG for maximum
  browser support; the Home Page and launcher scrims were lightened so the photo
  backdrop is clearly visible. The bright graph-paper "Grid" wallpaper is retired
  and stored values migrate to Sunset.
- **Navigation buttons** — the Home Page carries visible Apps / Theme / Settings /
  Lock buttons, the app grid carries a **‹ Home** button, and the soft-key pad maps
  Menu to Apps on the Home Page and Back to the Home Page on the grid.
- **Tests and docs** — `kadunda.test.js` now walks Home Page → Apps and asserts the
  retired wallpaper is gone; docs and manuals describe the new sequence.

## Next milestones

1. **Engine extraction**: formalise `registerApp()`/app interface so modes are registered, not hard-coded.
2. **Node service (Termux)**: static serve + JSON stores + transfer endpoints; bind localhost by default.
3. **Real LAN file exchange**: pairing token, receiver approval, chunked upload/stream download, checksum verification, transfer resume/cancel.
4. **Music import persistence**: IndexedDB handles/metadata where browser support allows; explicit directory import flow.
5. **Movie sharing**: export/import bucket as file; later LAN share.
6. **Termux:API adapter**: allowlisted notify/vibrate/tts/clipboard endpoints, no shell passthrough.
7. **Tests**: retro-layer suite (`tests/kadunda.test.js`) landed; extend it with
   alarm ringing, call timers and profile persistence.

## Security boundaries (must hold)

- No arbitrary command execution.
- No server-side path traversal; accept only uploaded bytes / generated IDs.
- Receiver approval before accepting transfers.
- Default bind `127.0.0.1`; explicit opt-in for LAN.
- No secrets/tokens in frontend source.
- PIN/sensitive payment data rules remain isolated to M-PESA mock; KADUNDA stores no payment secrets.

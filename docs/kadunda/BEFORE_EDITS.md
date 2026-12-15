# KADUNDA — baseline audit before the retro layer

Date: 2026-12-15
Scope: `src/kadunda.html`, `src/assets/kadunda_flow.js`, shared shell
`src/assets/main.js`, `src/assets/style.css`.

## What already exists

KADUNDA is a second application mode inside the existing feature-phone shell.
It is not a separate project and it does not replace the M-PESA flows.

- `src/kadunda.html` sets `data-app-mode="kadunda"`, loads the shared engine
  and `assets/kadunda_flow.js`.
- `src/assets/main.js` already treats `kadunda` as an enhanced-style mode:
  breadcrumbs, navigation stack, pause/resume and mode-aware labels.
- `src/assets/kadunda_flow.js` already implements:
  - Music Corner (local file picker, playback, playlists, favourites, recents).
  - Movie Bucket (watchlist, watched list, rating, random pick, export/import).
  - File Exchange (deliberate file selection, pairing code, checksum, local
    transfer/inbox records; network transport is explicitly stubbed).
  - Recommendations and settings.
- `src/assets/style.css` supplies the phone frame, keypad, display, overlay and
  toast. It is shared with the M-PESA pages.

## What is missing against the brief

The current mode is functionally capable but visually and behaviourally close
to the M-PESA shell. It does not yet feel like a "kadunda".

Missing pieces:

1. **Wallpapers and screen identity.** One green LCD palette for every screen;
   no selectable wallpapers or phone-body themes.
2. **Screensaver.** No idle screen, clock, or wake-on-key behaviour.
3. **Persistent components.** No always-on status bar (signal, operator,
   battery, clock, unread count), no ticker, no soft-key labels.
4. **Cardinal navigation.** Up/down only. No left/right movement, no icon-grid
   launcher, no directional selection model.
5. **Fun features.** No Snake, no ringtones, no torch, no calculator, calendar,
   alarm, stopwatch, SMS inbox, contacts, profiles, fake call or Easter eggs.
6. **Tailnet test surface.** The deployment path exists (Tailscale Funnel on
   port 443 serving port 8080) but the KADUNDA page has no test card and the
   test plan is not documented.
7. **Documentation split.** Integration notes exist, but there is no explicit
   before/after record, user manual or test plan for the retro layer.

## Baseline verification

Commands run before editing:

```bash
cd tests && npm test
```

Observed:

- Interaction suite: 48 passed, 0 failed.
- Security suite: 31 passed, 2 failed (pre-existing; see below).
- Smoke suite: completed without a crash.

The two security failures are unrelated to this work and are recorded here so
they are not mistaken for regressions:

- `favourite amounts are integers only`
- `tampered contact name is escaped on render`

They concern M-PESA preference sanitisation in `enhanced_flow.js`, not KADUNDA.

## Design constraints for this edit

- Keep M-PESA baseline and enhanced pages unchanged.
- Keep KADUNDA local-first and CSP-safe: no network calls, no inline scripts,
  no third-party assets, no `eval`, no `Function`.
- Do not claim real telephony, real file transfer or real battery telemetry.
- Keep all new state under a KADUNDA-specific storage key.
- Prefer plain JavaScript and CSS; no build step, no framework.
- Every new feature must degrade gracefully when a browser API is unavailable.

## Planned implementation

1. Add `src/assets/kadunda.css`, loaded only by `kadunda.html`.
2. Extend `kadunda.html` with a status bar, ticker and left/right nav keys.
3. Extend `kadunda_flow.js` with:
   - UI state, themes, wallpapers, screensaver and key tones.
   - A cardinal launcher grid for the home screen.
   - Mini-apps: Snake, Guess the Number, Calculator, Calendar, Alarm,
     Stopwatch, Torch, Ringtones, SMS inbox, Contacts, Profiles, Fake Call.
   - Settings for theme, screensaver, beeps, vibration, status bar and ringtone.
   - Easter eggs and a Tailnet test card.
4. Add tests and a Tailnet test plan.
5. Record the after-state in `docs/kadunda/AFTER_EDITS.md`.

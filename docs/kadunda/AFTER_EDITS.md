# KADUNDA retro layer — after edits

This document records what was actually built on top of the existing KADUNDA
mode. The baseline audit is in `BEFORE_EDITS.md`; the reference list is
`KADUNDA_100_ATTRIBUTES.md` at the repository root.

The work landed in two passes:

1. **Retro shell** — status bar, ticker, launcher, screensaver, themes,
   wallpapers, games and tools.
2. **Phone feel** — a real boot → PIN lock → home flow, original image
   wallpapers and posters, and a rich per-app interface layer instead of
   numbered USSD menus everywhere.

---

## 1. What changed, in one paragraph

The KADUNDA page is still the same engine-driven prototype (`src/kadunda.html`
loading `assets/main.js`, `assets/kadunda_flow.js` and
`assets/kadunda_panels.js`). The engine still owns text entry, the input buffer,
keypad, back behaviour and breadcrumbs. Around and above it, KADUNDA now behaves
like a phone: it boots with its own logo, progress bar and sound motif, asks for
a four-digit PIN, then lands on a greeting/clock **Home Page** with a featured
photo and quick actions. The 3×3 app grid and dock are one deliberate tap (or
OK on **Apps**) further in. Each app opens a purpose-built panel — lists, poster grids, switches, a
calculator pad, a month calendar, chat bubbles, a dialer — rather than a numbered
menu. The M-PESA pages and their payment flows were not touched.

## 2. Files

| File | Change |
| --- | --- |
| `src/assets/kadunda.css` | Retro shell: themes, status bar, ticker, launcher, stage overlays, screensaver, torch, high-contrast and compact layouts. |
| `src/assets/kadunda_panels.css` | New. Boot, lock, home widgets, dock, rich panels, chat, poster grid, calculator, calendar, dialer and image wallpaper backgrounds. |
| `src/assets/kadunda_flow.js` | Core retro state and engine hooks; UI defaults (`pin`, `build`), image wallpaper names, demo movie posters, panel key/click hooks, launcher reset on home. |
| `src/assets/kadunda_panels.js` | New. Boot sequence, PIN lock, redesigned home, every rich app panel, dialer/call log, power off, PIN change and test hooks. |
| `src/assets/img/` | New. Nine original assets: four JPEG wallpapers, three JPEG posters, a PNG logo and a PNG cassette (~300 KB total). JPEG/PNG are used for the widest browser support. |
| `tools/gen_kadunda_art.py` | New. Reproducible Pillow generator for the wallpapers, posters and logo. Images are original, so there are no third-party credits. |
| `src/kadunda.html` | Links the panel stylesheet and script; strict CSP unchanged. |
| `tests/kadunda.test.js` | Now loads all three scripts, walks boot → wrong PIN → unlock → Home Page → Apps, and covers every panel, the dialer and the image assets. 125 assertions. |
| `tests/security.test.js` | Tamper fixture corrected so the contact-name render check exercises the field the recent-contacts screen displays; all 33 checks pass. |
| `~/.shortcuts/kadunda` (outside repo) | Termux:Widget starter that brings up the local server and Tailscale Funnel in the background; `status`/`stop`/`log` subcommands. |
| `tests/package.json` | `npm test` still runs all four suites; `test:kadunda` remains available. |
| `KADUNDA_100_ATTRIBUTES.md` | The 100-attribute reference list, with notes on what a browser can and cannot reproduce. |
| `docs/kadunda/*` | Before/after notes, test plan and user manual. |
| `KADUNDA_INTEGRATION.md`, `README.md` | Updated for the phone-feel milestone. |

No changes to `src/index.html`, `src/enhanced_index.html`, `assets/mpesa_flow.js`
or `assets/enhanced_flow.js` in this pass. `main.js` and `style.css` keep the
mode-aware changes made when KADUNDA was first integrated.

## 3. Rendering surfaces

1. **Engine screens** — normal `render()` calls. Used for text-entry forms:
   compose, names, PIN change, pairing codes, and the old fallback menus.
2. **Home Page** (`#kHomePage`) — the post-unlock landing state inside `.content`:
   greeting, large clock, featured movie/track photo, quick actions and navigation
   (Apps, Theme, Settings, Lock).
3. **Launcher overlay** (`#kLauncher`) — the app grid, reached from Home Page via
   **Apps** / OK / ☰, with a clock widget, unread/battery chips, a 3×3 app grid and
   a four-button dock.
4. **Panel layer** (`.content.kPanel`) — rich HTML rendered after an empty
   engine `render()`. The engine still owns the breadcrumb and nav stack; the
   panel layer owns its own `K.panels` stack and key/click handlers.
5. **Stage overlay** (`#kStage`, `#kTorch`) — real-time apps such as Snake,
   stopwatch and calls.
6. **Modal overlays** (`#kBoot`, `#kLock`, `#kSaver`, `#kPower`) — full-display
   states that sit above everything and take the keyboard first.

This keeps the engine contract intact while allowing the phone to look and behave
like a device rather than a menu tree.

## 4. Boot, lock and power

- **Boot** — theme-aware boot screen with the generated logo, `OS 1.1-retro`,
  a pulsing glow, a sweeping scanline, a ~5 s progress bar, eight rotating log
  lines and a short ascending power-on tone (silent when key beeps are off).
  Any key or tap skips it.
- **Lock** — PIN screen over the current wallpaper, with a large clock, date,
  four PIN dots, a wrong-PIN shake and a hint after three failures. The dots and
  accent follow the active theme. The demo PIN is `1234`. Digits type, OK/`#`
  submits, backspace/`*` deletes.
- **Home Page** — unlock lands on a distinct greeting page (avatar, Habari
  greeting, large clock, featured poster/photo, four quick actions and an Apps /
  Theme / Settings / Lock navigation row). **Apps**, OK or ☰ opens the app grid.
- **Home from anywhere** — Home / ☰ / red back returns to the Home Page; the app
  grid also carries a visible **‹ Home** button in its footer. The grid is always
  the deliberate next step.
- **Lock/restart/power off** — all three live in Settings. Power off shows a
  dimmed screen and OK powers the phone back on; restart replays the boot
  sequence.
- **PIN change** — Settings → Change PIN uses the engine's text form and stores
  the new four-digit value defensively.

## 5. Rich app panels

| App | Interface |
| --- | --- |
| Music | Now-playing hero with cassette art and equaliser, tabs (Library / Playlists / Recent), transport controls, track rows. |
| Movies | Two-column poster grid using the generated poster art, watchlist badges, detail view with star rating, watch toggle, random pick. |
| Files | Four action cards (send/receive/history/inbox), transfer history and the explicit transport-boundary note. |
| Games | Illustrated game cards, dedicated high-score panel, Snake stage unchanged. |
| Tools | Tool grid; calculator with an on-screen keypad; month calendar with today highlighted and month paging; alarm face and switch; ringtone list. |
| Messages | Inbox rows with avatars, previews and unread dots; chat view with bubbles, reply composer, send/call/delete. |
| Contacts | Sorted contact rows, contact hero with call/message actions, call log. |
| Profiles | Four sound profiles with check marks and descriptions. |
| Settings | Visual theme swatches, image wallpaper thumbnails, switches, PIN/lock/restart/power rows, info links. |
| Secret codes | Tappable code grid; codes still answer through the engine. |
| Tailnet | Card with URL, host, mode, build and online state; **Show URL** toast. |
| About | Logo, OS, IMEI, battery and local-first disclaimer. |
| Dialer | Full 3×4 keypad, display, call/clear/delete, call log and contacts shortcuts. |

Panels support cardinal navigation (`↑`/`↓` highlight, OK activates), direct
taps, `*` back and `End` home. The hint line is overridden per panel.

## 6. Images and wallpapers

Wallpapers are image-backed and default to **Sunset**:

| Name | Asset | Look |
| --- | --- | --- |
| Sunset | `wall-sunset.jpg` | Warm horizon with a low sun |
| City | `wall-city.jpg` | Night skyline with lit windows |
| LCD | `wall-lcd.jpg` | Circuit traces and segmented display |
| Paper | `wall-paper.jpg` | Grainy cream paper |

The bright graph-paper **Grid** wallpaper is retired. Unknown or retired
wallpaper names (`grid`, `plain`, `stars`, `waves`) migrate to `sunset` on load.
Wallpapers, posters, the Home Page featured image, the boot logo and the cassette
art are all local JPEG/PNG files; nothing is fetched from the network. The Home
Page and launcher use a light scrim so the photo backdrop stays visible.

Themes are global: the five built-in themes (Nokia green, Amber, Ice, Paper and
Night) drive the shell, keypad, status bar, boot screen, lock screen, Home Page,
app grid, panels, stages, screensaver and power-off state through CSS variables.
`tools/gen_kadunda_art.py` regenerates all assets with Pillow if they ever need
to change.

## 7. State and persistence

| Key | Contents |
| --- | --- |
| `kadunda_v1` | Profile name, playlists, favourites, recent, movie bucket, transfers, inbox, recommendations, messages, sent, contacts, calls. |
| `kadunda_ui_v1` | Theme, wallpaper, screensaver delay, beeps, vibration, status bar, ringtone, profile, high scores, alarm, battery, IMEI, build label, PIN. |

Both are versioned and defensive: unknown or malformed shapes fall back to
seeded defaults. A state blob with an unknown wallpaper is migrated to `sunset`;
a missing PIN becomes `1234`. Nothing leaves the device; `connect-src 'none'`
still holds.

## 8. Safety and compatibility

- No `eval`, no network calls, no remote assets, no inline styles or scripts —
  the existing strict CSP is unchanged.
- All user-entered text that reaches `innerHTML` is escaped with `kHtmlEsc`.
- The Clipboard API is deliberately not used; the tailnet card shows the URL in
  a toast instead of requesting a permission the demo does not need.
- Canvas access is wrapped in `try/catch` so environments without 2D canvas
  (such as jsdom) degrade instead of throwing.
- M-PESA payment shortcuts stay gated to the enhanced M-PESA mode. KADUNDA
  keeps its own `*1`/`*2`/`*3` shortcuts.
- Timers and audio nodes are stopped when a stage closes, so leaving Snake or
  the stopwatch does not keep a loop running.

## 9. Test results (current)

Ran from `tests/`:

```bash
node interaction.test.js   # 48 passed, 0 failed
node security.test.js      # 33 passed, 0 failed
node smoke.test.js         # 19 branches, crash=false
node kadunda.test.js       # 125 passed, 0 failed
```

The KADUNDA suite now checks the boot overlay and skip key, wrong-PIN shake and
retry state, unlock, the Home Page → Apps transition, the clock/dock, the retired
Grid wallpaper, image wallpaper selection, every rich panel,
chat reply storage, the calculator pad, the dialer and call log, and the presence
of all nine image assets.

The two former security failures are fixed in this pass:
`favourite amounts are integers only` (the loader now keeps integers only,
matching the check) and `tampered contact name is escaped on render` (the
tamper fixture now puts the payload in the recent-contacts name the screen
actually renders; `decorateMenu` escapes it, so it shows as inert text).

## 9a. Latest adjustments (middle Apps key, photos, boot, sizing)

- **Middle Apps key.** A rounded-square `▦` button (`#kAppsKey`,
  `data-key="apps"`) now sits in the centre of the nav pad between Left and
  Right, under Up/Down. It toggles the app grid: from the Home Page or a panel
  it opens the launcher; with the launcher already open it returns Home. The
  keyboard `ContextMenu`/`AppMenu` key does the same. Handling lives in
  `kAppsToggle()` (`kadunda_panels.js`) because the capture-phase panel router
  runs before the button's own listener.
- **Real photos everywhere.** The boot logo shows the currently selected
  wallpaper photo; the screensaver fills its background with the selected
  wallpaper (`wall-sunset|city|lcd|paper`, via `.kSaverBg.wall-*` classes so
  the strict CSP needs no inline styles); Home Page, app grid and lock keep
  their photo wallpapers.
- **Boot animation.** The power-on show now runs ~6.2 s: the progress bar uses
  four easing stops over 6000 ms, the 14-line log cycles a longer sequence,
  two extra ascending tones join the motif, the logo pulse deepened and a
  second glow animation was added, and the scan sweep slowed to 3000 ms.
  Any key still skips straight to the lock screen.
- **UI sizing.** Compact tiers were audited for short and narrow screens:
  `@media (max-height: 800px)` trims paddings and shrinks the middle key to
  27 px; a new `(max-height: 640px)` tier hides secondary Home Page text and
  shrinks the boot logo/clock; a new `(max-width: 340px)` tier tightens
  Home Page, launcher and panel paddings/gaps. A dead duplicate `.kHomeClock`
  rule in the short-screen tier was removed.

## 9b. Layers, standby minimalism, KDN plate, tailnet honesty

- **Three distinct layers.** The screen now reads as hardware → OS chrome →
  content: the bezel is recessed with a deep inset shadow, the lit screen
  carries a hairline accent ring, the header/footer bands are solid themed
  strips (`.kHead` at z-index 6 over `.kFoot`), and `.content` is a bordered
  well with its own inset shadow. A fixed stacking scale (content 3–5,
  bands 6, saver 9, torch 10, lock 30, boot 40, power 45) is documented at
  the top of `kadunda.css`.
- **Persistent header/footer.** Status bar + ticker (`.kHead`) and input
  echo + soft keys (`.kFoot`) are wrapped bands that frame every content
  screen; boot/lock/power remain full-screen OS takeovers above them.
- **Minimal standby.** The pre-app Home Page no longer shows the feature
  card, quick-action grid or Theme/Settings/Lock row. It is: greeting +
  date + unread chip, big clock, one slim now/tonight strip with poster
  thumb, a four-action dock (Apps / Messages / Dial / Lock), and the
  selected-action label.
- **KDN plate; helper strip removed.** The `#keyHints` navigation-helper
  strip is gone from `kadunda.html`; in its place the phone body carries an
  engraved **KDN** brand plate (short for KADUNDA). The page `<title>`
  matches. `*0` help remains the in-phone reference.
- **Tailnet.** Mode detection now distinguishes loopback / LAN / Funnel /
  opened-as-file, the ticker carries the mode, and the Tailnet test card
  prints mode-specific next steps. Still honest: no sync, no probing —
  see `docs/kadunda/STATUS.md` for the full honest-state record.

## 9c. Landing pass: cleanup, chiptunes, Snake touch, PWA (committed)

Checkpoint first: the whole milestone was committed (`e53cf98`), tagged
`kadunda-v1` and pushed to `fork/develop`. Then, deliberately small:

- **Cleanup.** Deleted the superseded text-menu `displayTailnet()` in
  `kadunda_flow.js` (rich card in `kadunda_panels.js` is now the only one),
  removed the kadunda `APP_HINTS` override (no `#keyHints` element exists;
  engine no-ops), and made Home Page/launcher clock/date/unread widgets
  class-based (`__kadunda()` snapshot gained snake direction + tune name
  for tests).
- **Synthesised music.** Three looping chiptunes (`K_TUNES`: Sunrise Loop,
  Market Day, Night Drive) play via WebAudio with no audio files — in the
  Music panel (built-in tune rows, transport play/pause/stop) and as the
  text-menu player's fallback when no local file is loaded. `kTone` now
  returns its oscillator so tunes can be stopped cleanly.
- **Snake touch.** Swipe on the canvas steers (dominant axis, 24 px
  threshold, reverse rejected as before); tap pauses, tap-when-dead
  restarts. Listeners live on the canvas and die with the stage.
- **Offline PWA.** `src/sw.js` (cache `kdn-v1`, cache-first, navigation
  fallback) + `src/manifest.webmanifest` (KDN, standalone) +
  `assets/kadunda_pwa.js` registration. CSP gained `manifest-src 'self'`
  and `worker-src 'self'`; `connect-src 'none'` unchanged. Because the site
  is served statically from `src/` (port 8080 + Funnel), landing is simply
  committing the files — verified live: `/sw.js`, `/manifest.webmanifest`
  and the updated shell all return 200 locally and via the Funnel.
- **Deferred, honestly:** screenshot QA (no headless browser available —
  stays manual in `TEST_PLAN.md`), user-photo wallpaper (needs a CSP-safe
  `<img>` layer; bigger than this pass), and deleting the unwired legacy
  engine files (`index.js`, `sample_flow.js`, `enhanced_engine.js`) — they
  are not referenced by live pages but belong to the non-KADUNDA history.

Suites after the pass: interaction 48/48 · security 33/33 · smoke 19
branches crash=false · kadunda **123/123**.

## 9e. KADUNDA Settings redesign + localhost restart (2026-12-18)

- **Problem:** the Settings panel read as noisy/mismatched (long sub-head,
  placeholder chevrons, uneven text sizing, busy background).
- **Change:** `kSettingsPanel()` now uses a short header and grouped
  Display/Sound/Phone/Info sections inside a `.kpScrollArea` card; status bar
  sits under Display; no placeholder chevrons on valueless rows; `Change PIN`
  retained. `kadunda_panels.css` tunes head/section/row/field/pill sizes and
  gives the card a single theme-driven surface with transparent rows inside.
- **Restart:** added `restart` to `~/.shortcuts/kadunda` (outside repo) so
  `~/.shortcuts/kadunda restart` stops the running `python3 -m http.server`
  and relaunches it, serving the newest `~/ussd-flow-mock/src`.
- **Cache/tests:** `sw.js` `kdn-v8` → `kdn-v9`; kadunda suite asserts short
  header/no chevrons/card surface. Full suite green: 48/33/19/162/50.

## 9d. User's newest photos integrated (replace + add)

Six photos the owner dropped into `src/assets/` were inspected, resized
(max 900 px on the long edge for walls, EXIF stripped) and landed in
`src/assets/img/`; the loose originals were removed from `src/assets/`
(avoiding ~2.8 MB of duplicates and camera metadata in the repo).

- **Replaced:** generated `wall-lcd` (LCD texture) → `wall-lakeside`
  (sunny lakeside road), `wall-paper` (paper grain) → `wall-rain`
  (Android-umbrella rain), and `poster-static` → `poster-map`
  (world-map sticker; seed film retitled "Atlas in Colour", same id/rating).
- **Added:** `wall-heli` (helicopter), `wall-guard` (soldier portrait),
  `wall-mono` (B&W portrait). Wallpaper set is now seven:
  sunset, city, lakeside, rain, heli, guard, mono.
- Wiring updated everywhere a wallpaper id is named: `K_WALLS` + labels,
  `.display`/`.kLock` CSS, saver `.wall-*` classes + JS map, boot logo
  lookup, Settings picker (row now wraps), service-worker cache
  (`kdn-v1` → `kdn-v2`). Stored `lcd`/`paper`/`grid` settings migrate to
  Sunset via the existing `K_WALLS.includes` guard.
  `tools/gen_kadunda_art.py` no longer emits the retired files.
- Suites: interaction 48/48 · security 33/33 · smoke 19 · kadunda **125/125**
  (new checks: retired ids gone from Settings, heli selectable, twelve
  images present, new saver classes styled).

## 10. Known limitations

- The boot animation, battery, signal strength and carrier are simulated. Mobile
  browsers may mute the boot tone until the first tap because of autoplay policy.
- `navigator.getBattery()` is unavailable in some browsers; the status bar then
  keeps the simulated value.
- Calls, SMS and file transport are staged for a later Node/Termux service;
  nothing leaves the browser.
- The tailnet card reports the URL and mode from `location`, but live
  multi-device testing still has to be done by a person (see `TEST_PLAN.md`).
- Snake touch is swipe/tap on the canvas (no on-screen D-pad).
- Offline works via the service worker after a successful first load; a
  failed first precache may need a reload. The page still needs the local
  server (or Funnel) for that first load.

## 11. How to run

```bash
cd ~/ussd-flow-mock
./start.sh                     # http://127.0.0.1:8080
# or
python3 -m http.server 8080
```

Then open `http://127.0.0.1:8080/kadunda.html`. Enter PIN `1234`. For the public
path use `funnel.sh` (see `DEPLOYMENT_TAILSCALE_FUNNEL.md`).

On this phone, the Termux:Widget shortcut `~/.shortcuts/kadunda` does all of it
in the background (server + Funnel, idempotent, with a toast on completion):

```bash
~/.shortcuts/kadunda          # start server + funnel in the background
~/.shortcuts/kadunda status   # show server/funnel state
~/.shortcuts/kadunda stop     # stop both
~/.shortcuts/kadunda log      # tail ~/.kadunda-start.log
```


---

## 12. 2026-12-18 — wallpaper-first standby, compact tiles, real torch, phone imports

**Before this pass:** the standby Home Page painted a dark semi-transparent
gradient over the photo wallpaper; launcher icons were large and cramped; tiny
panel text was hard to read; Torch was a plain white screen; Contacts/Messages
were local demo lists with no import path; no device/sensor surface existed.

**After this pass:**

| Area | Change |
| --- | --- |
| `src/assets/kadunda_panels.css` | `.kHomePage` background is now `transparent`; readability comes from small blurred chips (greet, clock, now-playing, dock). Caption/sub/footnote and small row text sizes were raised. |
| `src/assets/kadunda.css` | `.content.kWallClear` drops its inset shadow; `.kTile` icons shrink to 16px with 8px/4px/6px padding, larger gaps and rounded 8px tiles; `.kTorch` becomes a warm animated beam with a 🔦 state and status lines; `.lcd.torch-on` adds a bright halo. |
| `src/assets/kadunda_flow.js` | Torch now attempts the rear-camera torch constraint (`applyConstraints({ advanced: [{ torch: true }] })`) on secure contexts, releases the track on close, and honestly falls back to a screen torch. |
| `src/assets/kadunda_panels.js` | Contacts: Contact Picker API or a local `.vcf` file, duplicates skipped. Messages: local JSON/text import with an explicit "real SMS inbox is not web-readable" boundary. Tools: new **Device import** tile with read-only facts plus Motion / Location sensor reads behind permission. Added icons and abbreviated button labels. |
| `src/sw.js` | Cache bumped `kdn-v4` → `kdn-v5` for changed shell assets. |
| `tests/kadunda.test.js` | New static and runtime assertions for the wallpaper scrim, tile sizing, text sizes, torch graphic/real-torch attempt, Contacts/Messages import surfaces and Device panel. Suite now **149/149**. |
| `docs/kadunda/TEST_PLAN.md`, `STATUS.md`, `CHANGES.md` | New manual matrix rows and honest status/limits for the new features; test counts updated. |

No CSP relaxation: still `connect-src 'none'`, no inline style/script, no
clipboard, no network calls. Contact Picker, camera torch, Motion and Location
are user-gesture/permission APIs only. Termux:API hardware control was
deliberately not added: it would need a local bridge endpoint, which conflicts
with the no-network design.

Current suites: interaction 48/48 · security 33/33 · smoke 19 branches
`crash=false` · kadunda **149/149**.

---

## 13. 2026-12-18 — dual keyboard (legacy multi-tap + QWERTY)

**Before this pass:** every page had one fixed numeric keypad. Free-text entry
meant pressing digits repeatedly without a visible mode choice, and KADUNDA's
chat composer had its own key handler outside the shared engine.

**After this pass:**

| Area | Change |
| --- | --- |
| `src/index.html`, `src/enhanced_index.html`, `src/kadunda.html` | Added a `123 T9 / ABC QWERTY` toggle above the keypad and an empty `#qwertyPad` inside the same keypad area. No inline scripts or styles. |
| `src/assets/main.js` | Shared mode state and routing: `handleLegacyDigit()` cycles `5` = j → k → l only in free text/composer; `kbInsert()/kbBackspace()/kbClear()/kbSend()` target either the USSD buffer or the KADUNDA composer; `applyKeyboardMode()` swaps `.numPad` and `#qwertyPad`; QWERTY is built with DOM APIs and has shift, `#123`, backspace, space and send. Mode is saved in `ussd_access_v1.keyboardMode`. |
| `src/assets/style.css` | Styled the toggle and QWERTY keys, high-contrast states, and compact-screen rules. Hidden pad uses `display: none !important` so the swap is unambiguous. |
| `src/assets/kadunda.css` | Extended the LED/PCB keypad treatment and theme variables to the new toggle and QWERTY keys. |
| `src/assets/kadunda_panels.js` | Exposed composer hooks (`__kadundaComposerActive/Text/Set/Insert/Backspace/Send`) and stored the chat source so `↵` sends through the shared router. Legacy digits in the composer use the same multi-tap state machine. |
| `src/sw.js` | Cache bumped `kdn-v5` → `kdn-v6` for the changed shell assets. |
| `tests/keyboard.test.js`, `tests/package.json` | New suite: 50 assertions covering markup on all pages, keypad swap, multi-tap, literal numeric fields, QWERTY typing, persistence, physical keys and the composer; `npm test` now runs it as the fifth suite. |
| `docs/kadunda/TEST_PLAN.md`, `STATUS.md`, `CHANGES.md` | Added keyboard rows to the automated/manual/Tailnet matrices and updated honest status/test counts. |

Menus, PIN, amount, phone and account fields deliberately keep single-press
digits; physical letters remain direct typing in both modes. CSP is unchanged:
no network calls, no `eval`, no inline style/script, `connect-src 'none'`.
Mode is per-device local state, so two tailnet users can test independently
without sync. Suites: interaction 48/48 · security 33/33 · smoke 19 branches
`crash=false` · kadunda 149/149 · keyboard **50/50**.

---

## 14. 2026-12-18 — contextual OK and hold-to-speak

**Before this pass:** the middle nav-pad key always said just `OK`, so its
meaning changed silently between Skip, Unlock, Open, Select and Send. There was
no hands-free way to hear a screen, and no link to Android's speech or Termux
APIs.

**After this pass:**

| Area | Change |
| --- | --- |
| `src/kadunda.html` | The OK key now has an `OK` word plus a live `#kOkHint` label and a title/aria-label explaining tap vs hold. |
| `src/assets/kadunda.css` | Two-line OK key layout, compact-screen sizing, high-contrast hint, and a pulse while speech is active. |
| `src/assets/kadunda_panels.js` | `kOkActionLabel()`/`kPaintOk()` name the current action on boot, lock, power wake, launcher, home, panels, stages and USSD screens; `kSpeechText()` builds a short deterministic script; `kSpeakScreen()` reads it with browser `speechSynthesis` or an optional `window.__termuxTts` bridge for `termux-tts-speak`. Exposed as `window.__kadundaSpeak` and `__kadundaPanels.{okLabel,speak,speechText,stopSpeech}`. |
| `src/assets/kadunda_flow.js` | `kPaintOk()` is repainted from the status tick and immediately on stage/saver transitions; held OK clicks are swallowed so they do not also confirm. |
| `src/assets/main.js` | Long-press OK is bound to the speak hook and `consumeHold` is exposed through `window.__keyboard` so KADUNDA's capture handlers can suppress the follow-up click. |
| `src/sw.js` | Cache bumped `kdn-v6` → `kdn-v7` for the changed shell assets (then to `kdn-v8` for the launcher sizing pass). |
| `tests/kadunda.test.js` | Ten new assertions for the hint states, speech text and the Termux TTS bridge; suite is now **159/159**. |

Browser speech needs no permission and no network, so strict CSP still holds:
no inline script/style, no `eval`, `connect-src 'none'`. A Termux wrapper can
provide `window.__termuxTts(text)` to call `termux-tts-speak` without changing
the page. Suites: interaction 48/48 · security 33/33 · smoke 19 branches
`crash=false` · kadunda 159/159 · keyboard 50/50.

## Pass 4 — 2026-12-20 (input + legibility)

**Before:** on the PIN screen a tap on the keyboard switch was intercepted by
the retro layer, so the user was stuck on whichever keypad was active and
could not switch to the numbers pad to type the password. The two mode buttons
were large, the QWERTY/numpad keys tall, several glows were wide and saturated,
and small written text was hard to read on the LCD.

**After:**

| Area | Change |
| --- | --- |
| Lock screen | The KB slider stays live; QWERTY `#123` digits, legacy numpad digits and physical digits all fill the PIN. `End` re-locks for a quick second test. |
| Shared engine | `main.js` asks `__kadundaLocked()` first and forwards keys through `__kadundaLockKey()` so the two layers never both consume a keystroke. |
| Slider | A thin pill-shaped `KB` control replaces the two wide buttons on all three pages; height and shadow kept minimal. |
| Keys | Numpad `4px 0 3px` and QWERTY `4px 0` padding (was 7px) with tighter row gaps reclaim keypad height. |
| Shadows | Display inset glow 46px → 12px; header/brand/soft-key accent blooms and LED/torch spreads reduced or removed, leaving hairline neutral edges. |
| Text | `.content` 1.6rem/600/1.6 line-height; KADUNDA menu lines clamp(12px,1.8vh,14px)/700; panel body text 600 — all still local CSS, no inline styles. |
| Settings | Launcher Settings now opens the grouped rich panel; groups stay intact after a theme change and the selected swatch updates in place. |
| Launcher | 3 equal stretching columns with `overflow-y:auto` and `grid-auto-rows`, so tiles spread across the screen and more apps can be added. |
| SW | `kdn-v11` so installed clients fetch the new shell on next load. |

CSP is unchanged: no network calls, no `eval`, no inline script/style,
`connect-src 'none'`. Tests: interaction 48/48 · security 33/33 · smoke 19
`crash=false` · kadunda 163/163 · keyboard 63/63.

## Pass 5 — 2026-12-20 (platform scale: preferences + responsive shell)

**Before:** personalisation existed but screen size was fixed, landscape kept
the portrait keypad stack, and the nav pad carried duplicate/never-used keys
(`call`, `back`, `apps`) plus an always-visible symbol row.

**After:**

| Area | Change |
| --- | --- |
| Preferences | Settings groups remain isolated (Display/Sound/Phone/Info) and now include Screen size; every choice persists locally — PIN, wallpaper, ringtone, profile, playlists, theme and screen size. |
| Screen size | `compact`/`normal`/`large`/`xlarge` presets change `.display` height, persist in `K.ui.screen`, and are selectable in Settings or the text menu. |
| Landscape | `.controls` wrapper + media query split the phone into a `"screen controls"` grid so buttons sit beside the screen. |
| Keys | Removed `call`, `back`, `apps` and the symbol row; six-key nav pad; Apps via Home tile. Symbols still available via QWERTY `#123`. |
| SW | `kdn-v13` so installed clients fetch the new shell. |

CSP unchanged: no network calls, no `eval`, no inline script/style,
`connect-src 'none'`. Tests: interaction 48/48 · security 33/33 · smoke 19
`crash=false` · kadunda 172/172 · keyboard 63/63.

## Pass 6 — 2026-12-20 (security hardening)

**Before:** plaintext PIN in preferences, unlimited guesses with a visible PIN
hint, unsanitised localStorage objects on render, always-on debug hooks, no
idle lock.

**After:** salted PIN hash + one-time migration; cooldown persisted across
reload; all persisted fields shape-checked and length-bounded; image URLs
allowlisted; ratings clamped; debug hooks local-only; 3-minute idle and
tab-hide auto-lock; PIN/OTP digits not spoken; referrer/robots hardening;
loopback-only server behind Funnel. SW `kdn-v14`.

CSP unchanged: no network calls, no `eval`, no inline script/style,
`connect-src 'none'`. Tests: interaction 48/48 · security 33/33 · smoke 19
`crash=false` · kadunda 184/184 · keyboard 63/63.

## Pass 7 — 2026-12-20 (settings legibility pass)

**Before:** settings options were thin, low-contrast rows; long values shared
the label's space and could stretch or fade; the scroll area had no visible
edge treatment.

**After:** each option is a full themed bar with its own background from the
active theme, a full-strength label/value split, ellipsis truncation, larger
type and roomier padding. Enabled toggles and selected chips get an accent
inset. The scroll area fades only at real edges, shows a "more below" cue, and
arrow keys scroll inside it while the header stays put. High-contrast and
short-screen variants are preserved. SW `kdn-v15`.

CSP unchanged: no network calls, no `eval`, no inline script/style,
`connect-src 'none'`. Tests: interaction 48/48 · security 33/33 · smoke 19
`crash=false` · kadunda 189/189 · keyboard 63/63.

## Pass 8 — 2026-12-20 (test stability)

**Before:** a security assertion searched the entire serialised session store
for the demo PIN digits; timestamp digits caused intermittent failures.

**After:** the assertion inspects stored field values only. Negative cases were
verified (PIN as string field, inside a message, or as a number) and five full
suite runs pass. No application code changed in this pass.

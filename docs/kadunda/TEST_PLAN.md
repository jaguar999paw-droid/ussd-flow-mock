# KADUNDA test plan

Two layers: automated jsdom tests that guard the code, and a manual matrix that
covers what jsdom cannot see (layout, sound, canvas, multiple devices on the
tailnet).

---

## 1. Automated

From `tests/`:

```bash
npm test                 # interaction + security + smoke + kadunda + keyboard
npm run test:interaction # M-PESA baseline/enhanced flows
npm run test:security    # escaping and input-hardening checks
npm run test:smoke       # branch walk, crash detection
npm run test:kadunda     # retro layer
npm run test:keyboard    # legacy multi-tap, QWERTY, persistence, composer
```

Expected at the time of writing:

| Suite | Result |
| --- | --- |
| interaction | 48 passed, 0 failed |
| security | 33 passed, 0 failed |
| smoke | 19 branches, crash=false |
| kadunda | 163 passed, 0 failed |
| keyboard | 63 passed, 0 failed |

The two former security failures (`favourite amounts are integers only` and
`tampered contact name is escaped on render`) are fixed: the stored-favourites
loader keeps integers only, and the tamper fixture now exercises the contact
name that the recent-contacts screen actually renders (escaped by
`decorateMenu`).

`kadunda.test.js` stubs `HTMLCanvasElement.prototype.getContext` to `null`, so
the Snake stage is opened, driven and closed without jsdom logging a missing
canvas implementation. It also concatenates the three KADUNDA scripts into one
`window.eval` so they share the browser's global lexical scope, then walks
boot → wrong PIN → unlock → Home Page → Apps before exercising the panels. The
twelve local JPEG/PNG assets are checked for existence and non-trivial size.

`keyboard.test.js` checks the mode switch and `#qwertyPad` markup on all three
pages, the keypad swap, `5` cycling j → k → l in free text, literal digits in
PIN/amount/phone fields, QWERTY letters/shift/layout/backspace/send, local
persistence, and KADUNDA composer integration (on-screen and physical keys).

The kadunda suite also checks the contextual OK label on the lock screen, app
grid and panels, verifies the short speech script for each state, and stubs a
`window.__termuxTts` bridge to confirm hold-to-speak reaches Termux:API without
a network call. Real device voices remain a manual item below.

## 2. Manual — single device

Open `http://127.0.0.1:8080/kadunda.html`. Use a laptop browser first, then the
Android phone browser.

### Boot, lock and shell

| # | Step | Expected |
| --- | --- | --- |
| 1 | Load the page | Theme-aware boot screen with wallpaper logo, `OS 1.1-retro`, glow, scanline, ~6 s progress bar, rotating log lines and a power-on tone; KDN plate visible on the phone body below the screen |
| 2 | Press any key during boot | Boot is skipped; PIN lock appears |
| 3 | Wait for boot instead | Boot finishes on its own after ~6 s, then PIN lock |
| 4 | Type `12` | Two of four PIN dots fill |
| 5 | Type `99` (wrong PIN) | Lock shakes, dots clear, message asks to retry |
| 6 | Type `1234` | Minimal standby Home Page: greeting + date, large clock, one now/tonight strip, and four dock actions (Apps / Messages / Dial / Lock) inside the persistent header/footer bands |
| 6a | Look below the screen | No navigation-helper strip; the KDN brand plate sits between screen and keypad |
| 7 | Reload, skip boot, wait for three wrong PINs | A hint reveals the demo PIN |
| 8 | Settings → Lock phone | PIN lock returns |
| 9 | Settings → Restart | Boot replays, then PIN lock |
| 9b | `~/.shortcuts/kadunda restart` | Server restarts; `status` shows server+Funnel up; localhost serves newest `src/` (check `sw.js` cache name / changed CSS) |
| 10 | Settings → Power off, then OK | Dimmed screen; OK boots the phone again |
| 11 | Settings → Change PIN, set a new PIN, lock and unlock | New PIN works; old PIN is refused |

### Launcher and cardinal keys

| # | Step | Expected |
| --- | --- | --- |
| 12 | Tap **Apps** (or OK / ☰) | App grid opens with clock, unread/battery chips, 3×3 tiles and dock |
| 13 | Arrow keys | Selection moves one tile / one row, wraps around |
| 14 | OK | Opens the highlighted app |
| 15 | `1`–`9` | Opens that tile directly (1 = Music … 9 = Settings) |
| 16 | Tap a tile | Opens that app |
| 17 | Dock: Dialer / Messages / Snake / Torch | Each opens without leaving the launcher swallowing keys |
| 18 | `end` from an app | Returns to the Home Page, with the panel stack cleared |
| 19 | `*1`, `*2`, `*3` | Music, Movies, Files |
| 20 | Wait 20 s | Screensaver fades in with the clock |
| 21 | Press any key | Screensaver disappears, previous screen intact |

### Mini-apps

| # | Step | Expected |
| --- | --- | --- |
| 22 | Games → Snake II | Canvas appears; arrows or 2/4/6/8 turn; 5/OK pauses; score increments |
| 23 | Quit Snake, wait | No leftover movement, no console errors |
| 24 | Games → Guess | Number accepted, too high/low feedback, win screen, best score kept |
| 25 | Tools → Calculator | Keypad and keyboard both work: `(250+50)/3` = 100, `2/0` rejected, `*` types multiplication |
| 26 | Tools → Calendar | Current month, today highlighted, `←`/`→` page months |
| 27 | Tools → Alarm | Set 2 minutes ahead, leave the page open, alarm rings; 1 stops, 2 snoozes |
| 28 | Tools → Torch | White overlay; tap, `*` or `end` turns it off |
| 29 | Tools → Fake call | Incoming screen, answer starts a timer, hang up clears it |
| 30 | Music | Hero art, tabs switch between Library / Playlists / Recent |
| 31 | Movies | Three poster cards with real art; detail shows stars and watch toggle |
| 32 | Files | Four action cards and the "deliberate transfers only" note |
| 33 | Messages | Open an unread message → counter drops; reply appends to Sent |
| 34 | Compose | Recipient then body; empty body is rejected |
| 35 | Contacts | Add, view, call, SMS, delete |
| 36 | Dialer | Keypad echoes digits; Call opens the call stage; ending writes to the call log |
| 37 | Secret codes | `*#06#`, `*#3310#`, `*#9999#`, `*#0000#` each answer; unknown code errors |

### Settings

| # | Step | Expected |
| --- | --- | --- |
| 38 | Theme swatches (try all five) | Whole phone recolours: boot, lock, Home Page, app grid, panels, stages and saver |
| 39 | Wallpaper thumbnails | Sunset / City / LCD / Paper photos render behind the Home Page, app grid and lock screen (Grid is retired) |
| 40 | Screensaver → Off / 10 / 20 / 60 | Delay respected; Off never blanks |
| 41 | Beeps off, vibration off | Keypresses silent, no haptic |
| 42 | Status bar off | Bar and ticker hidden; turning it back on restores them |
| 43 | Tailnet test card | URL, host, mode and build shown; **Show URL** shows the address without asking for clipboard permission |
| 44 | Clear KADUNDA data | Seeds return; messages unread again; name back to `Friend` |
| 45 | Open M-PESA mock | Navigates to the M-PESA page without losing KADUNDA data |

### Sound and haptics

| # | Step | Expected |
| --- | --- | --- |
| 46 | First tap after load | Silent until the first user gesture (browser autoplay policy) |
| 47 | Ringtone menu | Each ringtone plays and stops |
| 48 | Android with vibration | Short buzz on keypress when enabled |
| 49 | Resize the window narrow/short | Home and panels shrink without clipping or overlap |

### Wallpaper-first standby, tiles, torch and phone imports

| # | Step | Expected |
| --- | --- | --- |
| 50 | Unlock and look at the standby Home Page | The chosen photo wallpaper is clearly visible; there is no full-screen translucent plate. Date, time, unread count and now-playing strip stay readable on small chips |
| 51 | Open the app grid | Icons are noticeably smaller, each tile has generous padding and its label is not cramped |
| 52 | Settings / Contacts / Messages text | Tiny captions and secondary text are larger and legible; section headings and action cards carry icons |
| 53 | Tools → Torch on Android HTTPS/localhost | Warm torch graphic appears; when the browser supports the camera torch constraint and permission is granted, status reads "real phone torch is ON" and the icon becomes a torch. Otherwise it honestly says screen torch only |
| 54 | Tap / `*` / `End` while torch is on | Overlay closes and any real camera torch is released |
| 55 | Contacts → ⬇ Import, on a supported Android browser | Contact Picker opens with user permission; selected names/numbers are added, duplicates skipped. If unsupported, a local `.vcf` file picker opens; nothing is uploaded |
| 56 | Messages → ⬇ Import | A notice states the real SMS inbox is not web-readable. Picking a local JSON/text export adds the messages; no other files are read |
| 57 | Tools → Device import | Read-only device facts (network, battery, memory, CPU, screen, touch, language) are shown; buttons for Contacts, Messages, Motion and Location are present |
| 58 | Device → Motion / Location | Permission prompt appears where required; a live reading or an explicit "unavailable / denied" message follows. No value is sent over the network |

### Keyboard modes (classic, enhanced and KADUNDA)

| # | Step | Expected |
| --- | --- | --- |
| 59 | On each page, tap **123 T9** then **ABC QWERTY** | The numeric pad is replaced in place by the QWERTY pad; the active button is pressed and a toast names the mode |
| 60 | In a free-text prompt (for example a name), press `5` once, twice, thrice, then pause | The same position cycles j → k → l; after the pause, another press starts a fresh `j` |
| 61 | In a PIN, amount, phone or account field, press `5` once | A literal `5` is inserted; it never cycles to k/l |
| 62 | In QWERTY, type letters, tap `⇧`, `#123`, `⌫`, `space` and `↵` | Text appears as typed, shift uppercases the next letter, digits are literal, and send submits the field |
| 63 | Reload the page | The chosen keyboard mode is remembered on that device/browser |
| 64 | KADUNDA → Messages → open a thread → **Reply** | T9 digits multi-tap into the composer; switching to QWERTY types directly; `↵` sends the composed text |
| 65 | Use a physical keyboard | Digits multi-tap only in legacy free text/composer; in QWERTY they are literal; letters are always typed directly |

### Contextual OK and hold-to-speak (KADUNDA)

| # | Step | Expected |
| --- | --- | --- |
| 66 | Watch the word under the middle nav key while booting, unlocking, opening Apps, entering a panel and typing a USSD value | It reads Skip → Unlock → Open → Select → Send; Enter/physical OK performs the named action |
| 67 | Press and hold OK for about a second on the Home Page | A toast says the screen is being read and the hint switches to Stop; device speech synthesis voices the visible text |
| 68 | Hold OK again (or press OK once while it is speaking) | Speech stops, the pulse ends and the hint returns to the current action; no menu item is chosen by the release |
| 69 | In a Termux wrapper that defines `window.__termuxTts(text)` | The toast says "Speaking via Termux:API" and `termux-tts-speak` voices the same short script |
| 70 | With speech off, hold OK on the lock screen and on a panel | The spoken script matches that screen (PIN prompt or panel label) and is short, not the whole DOM |

## 3. Tailnet / multi-device

Requires the server plus Tailscale Funnel (see `DEPLOYMENT_TAILSCALE_FUNNEL.md`).

1. On the host: `./start.sh` then `bash funnel.sh`.
2. On device A (Android, tailnet): open
   `https://ubuntu-proot.euplectes-tegus.ts.net/kadunda.html`.
3. On device B (laptop, tailnet): open the same URL.
4. Boot both phones, skip or wait for boot, and unlock with `1234`.
5. In Settings → Tailnet test card on both: confirm `Mode: Tailscale Funnel`
   and the same build label.
6. Compare independently: clock matches local time, theme change on A does not
   affect B (state is per-device), both home screens and panels fit the screen,
   and both lock screens show their chosen wallpaper.
7. Run Snake on A and the stopwatch on B at the same time; confirm no lag or
   cross-talk.
8. Send an SMS on A; confirm B's inbox is unchanged (no shared backend).
9. Toggle the keyboard mode on A only; reload both devices and confirm A keeps
   its choice while B keeps its own (mode lives in per-device `localStorage`).
10. Hold OK on A: a voice reads A's screen. Confirm B is silent and unaffected;
    speech runs entirely in the browser and nothing is sent over the Funnel.
11. Record results:

| Field | A | B |
| --- | --- | --- |
| Device / OS / browser | | |
| URL and mode | | |
| Launcher fits | | |
| Sound works | | |
| Vibration works | | |
| Snake playable | | |
| Keyboard mode remembered | | |
| OK label matches screen | | |
| Hold-to-speak voice (if supported) | | |
| Notes | | |

Expected: both devices are independent, local-only copies of the same build.
Nothing is synchronised — that is by design for this prototype.

## 4. Regression checklist before handing over

- [ ] `npm test` shows the same numbers as section 1.
- [ ] `index.html` and `enhanced_index.html` still complete a payment flow.
- [ ] `kadunda.html` loads with no console errors on a real browser.
- [ ] Boot → PIN `1234` → Home Page → Apps works on a fresh profile.
- [ ] Wrong PIN shakes and clears; the hint appears after three tries.
- [ ] All nine image assets render locally (no network requests), including the Home Page feature and lock wallpaper.
- [ ] Reloading keeps state; "Clear KADUNDA data" resets it.
- [ ] Torch, screensaver and Snake can all be exited without a stuck overlay.
- [ ] Keyboard-only operation is possible end to end.
- [ ] The mode switch swaps the keypad area on all three pages; T9 `5` cycles j/k/l in free text only.
- [ ] OK's hint matches the current screen and a held OK does not double-confirm.
- [ ] Hold-to-speak either voices the screen or reports plainly that speech is unavailable.
- [ ] On the PIN lock screen the KB slider still switches 123 ⇄ ABC; digits are accepted from the legacy numpad, the QWERTY `#123` layout and a physical keyboard.
- [ ] Launcher tiles fill the grid evenly (3 columns, stretch, scroll) instead of clustering in the middle.
- [ ] Settings opens the grouped rich panel; changing a theme there updates the selection in place.
- [ ] Screen text is bold/readable; key glows stay tight and neutral rather than wide and coloured.

## Additional manual security checks (post-hardening)

- Wrong PIN four times: hints never show `1234`; a cooldown appears and
  survives a reload of the same tab.
- Correct PIN after cooldown unlocks and clears the stored attempt counter.
- Leave the phone untouched for 3 minutes (or switch tabs and return): it
  returns to the lock screen.
- Open the public Funnel URL in DevTools: `window.__kadundaPanels` is undefined.
- Paste `<img src=x onerror=...>` into contacts/messages/chat: it renders as
  text, never executes.
- Inspect `kadunda_ui_v1`: no `pin` field; only `pinHash` and `pinSalt`.

## Additional manual checks (settings bars)

- Open Settings in each of the five themes: every option bar changes colour
  with the theme; no bar keeps a fixed green/grey background.
- Set a very long name in **My name**: it ends in `…`, does not push the bar
  wider, and the full value is available on hover/long press.
- Scroll with the arrow keys: the "Settings" header stays fixed, the top and
  bottom edges fade only when there is more content, and "↕ more below"
  disappears at the end.
- Toggle Status bar / Key beeps / Vibration: the whole bar gains an accent
  stripe in addition to the switch state.
- Enable high contrast: bars become black with bright green borders and text.

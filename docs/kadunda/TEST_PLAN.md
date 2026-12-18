# KADUNDA test plan

Two layers: automated jsdom tests that guard the code, and a manual matrix that
covers what jsdom cannot see (layout, sound, canvas, multiple devices on the
tailnet).

---

## 1. Automated

From `tests/`:

```bash
npm test                 # interaction + security + smoke + kadunda
npm run test:interaction # M-PESA baseline/enhanced flows
npm run test:security    # escaping and input-hardening checks
npm run test:smoke       # branch walk, crash detection
npm run test:kadunda     # retro layer
```

Expected at the time of writing:

| Suite | Result |
| --- | --- |
| interaction | 48 passed, 0 failed |
| security | 33 passed, 0 failed |
| smoke | 19 branches, crash=false |
| kadunda | 149 passed, 0 failed |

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
9. Record results:

| Field | A | B |
| --- | --- | --- |
| Device / OS / browser | | |
| URL and mode | | |
| Launcher fits | | |
| Sound works | | |
| Vibration works | | |
| Snake playable | | |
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

# KADUNDA — UI polish pass: LEDs, brand, keypad, contrast + effect ideas

_Follow-up to `BOOT_AND_UI_2026-12-16.md` (same day). Boot sequence is unchanged._

## 1. What changed

### KDN title is larger
- `.kBrand` on the phone body went from **15 px → 23 px** (`font-weight: 900`,
  wider padding), with the `K A D U N D A` micro-etch bumped from 5 px → 6 px.
  The engraved/backlit pill stays compact enough for narrow screens.

### Three glowing LEDs moved above the screen
- The green (power), blue (network) and red (notifications) lamps were removed
  from the brand plate and now live in a new `.kTopBezel` before
  `.displayFrame`, i.e. on the top bezel **above the display**, beside a
  decorative earpiece slot and grip line.
- `#kLedNotify` keeps its id, so `kLedSync()` still lights red only when
  unread messages exist. The server/boot animation is untouched.

### Navigation pad layout — first nine keys
The nine nav buttons are now a proper **3 × 3 panel** in `kadunda.html` /
`kadunda.css` (previously three mixed columns):

| call | ⌃ up | end |
| --- | --- | --- |
| ‹ left | **OK** | › right |
| ‹ back | ⌄ down | ▦ apps |

- OK sits at the centre and spans the middle column/row with a 33 px label;
  all nine keys stretch to equal grid cells (the old fixed 32/27/24 px width on
  the Apps key was removed).
- Every key keeps its original `data-key` (`call`, `up`, `end`, `left`, `ok`,
  `right`, `back`, `down`, `apps`) so keyboard/click routing and the lock
  screen PIN flow are unchanged.
- `call` is green-tinted, `OK` green, `back`/`end` red, arrows/apps blue.

### Button animation: calm glow, press-only motion
- Removed the 3.6 s `kKeyBreathe` ambient animation that pulsed every
  navigation and numpad key. That constant motion across the keypad was
  unsettling.
- Every key now has a **static coloured LED box-shadow glow** (blue nav, green
  OK/call, red back/end, green-blue numpad, blue-green symbols) with a thin
  coloured rim. No looping animation runs on the buttons.
- Only the key you actually press animates: a 250 ms `kKeyTap` flare
  (`box-shadow` bloom + slight press/scale) is applied via the `.kPressed`
  class from `kadunda_panels.js`, plus a persistent `:active` bright state.
  Physical keyboard presses flash the matching on-screen key
  (Enter → OK, Esc → back, arrows → arrows, digits → numpad keys).
- `prefers-reduced-motion` still collapses this animation for vestibular
  safety; the colored static glow remains as visual feedback.

### All options have a surface/border + light-conscious colours
- Added two theme-derived tokens so option surfaces always contrast with the
  active screen ink:
  - `--k-option-bg`: 86 % screen background + 14 % screen ink (light themes
    become tinted paper cards; dark themes become lifted dark cards)
  - `--k-option-line`: accent/ink border
  - `--k-option-bg-hi`: selected/active surface
- Applied to **every tappable option**: soft keys (`.actionsPad .act`), menu
  lines, launcher tiles, launcher dock/back keys, home dock quick keys,
  now-playing strip, transport/tab/pill/theme/wallpaper controls, settings
  rows (`kpRow`, `kpRowBtn`, `kpToggleRow`), messages/tracks/ringtones/
  profiles, poster cards, tool/action cards, dialer keys, calculator keys,
  secret-code cards, chat call/composer/bubbles, cards and global `kBtn`s.
- Fixed the default **Nokia** theme: it previously inherited dark ink
  (`#10240f`) on a dark `#0d1a12` screen, making panels nearly unreadable.
  Nokia is now a coherent light green LCD (`#dcebcf` / `#c3d8b4` screen,
  `#10240f` ink, dark keypad), matching its light `--k-tile-ink`. Amber, Ice,
  Paper and Night keep their existing palettes but now get the derived
  surfaces. Pastel launcher icons are darkened on Nokia/Paper so they do not
  wash out on light tiles.
- Strengthened launcher/panel scrims (62 % / 90 %) so wallpaper photos remain
  visible while text stays readable.

### No more text camouflaged by wallpaper photos
- **Home Page** (transparent over the photo): greeting, date, unread chip,
  clock, carrier line, now-playing strip, four quick keys and footer now sit
  on translucent dark plates with borders + subtle blur; the page gradient
  scrim was strengthened at the top and bottom. Paper theme gets matching
  light plates with dark ink. The wallpaper still shows around and between
  the plates.
- **Lock screen**: added a dark readability scrim (`.kLock::before`) above the
  photo and below all text, plus translucent plates around the top status
  pill, clock/PIN block and footer brand.
- **Screensaver**: added a gradient overlay pseudo-element on `.kSaverBg` so
  the big clock stays legible over any wallpaper photo.

## 2. Files touched in this pass

- `src/kadunda.html` — `.kTopBezel` with three LEDs; KDN brand row without
  LEDs; nine-button 3×3 nav pad.
- `src/assets/kadunda.css` — 23 px KDN plate, LED/bezel styles, option tokens,
  Nokia palette fix, opt-in key glow + `kKeyTap`, soft-key surfaces, home /
  lock / saver legibility rules, paper overrides.
- `src/assets/kadunda_panels.css` — 3×3 nav tweaks, home plates/scrims,
  lock/saver scrims, option surfaces across all app panels, launcher/panel
  contrast, auto-width Apps key in compact tiers.
- `src/assets/kadunda_panels.js` — `kPulseControl()` + capture listeners for
  pointerdown / keyboard activation / physical keys; only pressed key gets
  `.kPressed`.
- `src/sw.js` — PWA cache bumped `kdn-v3` → `kdn-v4` (hard-refresh/reload once
  for installed copies).
- `tests/kadunda.test.js` — 7 new checks for LED placement, KDN size, grid
  nav, press-only animation, Nokia ink/option tokens and wallpaper plates
  (132 passing locally).

## 3. What more effects could you add to KADUNDA?

These are **ideas**, not implemented in this pass. Grouped by effort/impact
and chosen to stay feature-phone-authentic (no heavy 60 fps loops on idle).

### Small, high-impact
1. **Key-press click sound + vibration** — already have `kBeep`/`kVibrate`;
   route the new `.kPressed` hook through a short 1800 Hz tick and a 5 ms
   vibration for every soft/nav key. (Low effort.)
2. **LED chase on boot** — while `.kBootBar` fills, light the top-bezel green →
   blue → red LEDs in sequence (pure CSS animation on `.kLed`, 6 s once).
3. **Animated wallpaper Ken Burns** — slow 20 s scale/drift on `.display`
   background or a pseudo-element, disabled under reduced-motion. Adds life
   without touching text contrast because the scrims stay on top.
4. **Clock colon blink** — make the `:` in the home/lock clock pulse every
   second while the digits stay static (tabular-nums prevents jitter).
5. **Soft-key press ripple** — a quick inset highlight sweep on the footer
   action key that was pressed, matching the keypad flare.
6. **Menu highlight slide** — transition the selection bar (`menu-line.hl` /
   `.kpSel`) with a 120 ms accent underline instead of jumping.
7. **Signal bars animation** — when the ticker says searching/SMS sent, briefly
   animate the `▂▄▆█` signal glyph.

### Medium
8. **Fake CRT power-off/on** — on power-off, collapse the display to a bright
   horizontal line then a dot (classic CRT effect using `transform: scaleY` and
   opacity); reverse on boot. Keep it skippable.
9. **Boot logo light sweep** — a diagonal shimmer across `art-logo.png` during
   the bloom (masked gradient), one pass only.
10. **Notification LED pattern language** — green breathing = charging,
    blue double-blink = network activity, red slow pulse = unread; add a
    demo trigger in Settings so users can preview the LED patterns.
11. **Home screen ambient glow** — a very slow accent radial glow behind the
    clock plate that follows the playing state (still/soft pulse when music
    plays), not on the buttons.
12. **App-open transition** — panels scale/fade in from the selected launcher
    tile position (FLIP-style transform, 180 ms) instead of appearing
    instantly.
13. **Snake juice** — food pop particle, screen-edge flash on death, and a
    subtle scanline overlay inside `#kSnake` only.
14. **Weather/time-of-day tint** — shift home scrim and greeting icon subtly
    for morning/afternoon/evening (already have the greeting function).
15. **Poster hover/press tilt** — a 1–2° scale tilt on the selected movie
    poster in the 2-column grid using transform; no continuous motion.

### Worth doing carefully / later
16. **Theme transition cross-fade** — 240 ms color cross-fade when switching
    themes/wallpapers (CSS variables themselves don't transition, so overlay a
    temporary fading copy or use `@property` for a few accent tokens).
17. **Haptic patterns on long-press** — distinct 2-pulse pattern for Delete-all
    and help, using the existing `bindHold` hooks.
18. **Optional "all keys glow" mode** — a Settings toggle that turns the static
    colored glow brighter (no animation) for users who want the LED look
    stronger; keep the idle breathing animation off by default.
19. **Reduced-data / battery saver mode** — automatically drop animations,
    backdrop filters and LED glow when `prefers-reduced-motion` or battery
    saver is on.

**Deliberately avoided:** looping/breathing animations across all keys (the
unsettling effect removed here), parallax that slides text over wallpapers, and
color-only selection states (selection always pairs a border/outline with
background/ink changes for accessibility).

# Kadunda UI Customisations – Changes Applied

## Overview
This document summarises the CSS changes made to `~/ussd-flow-mock/src/assets/kadunda.css` (appended after line 617) and the rationale behind each set of rules.

---

## 1️⃣ App tiles as individual components
**Selector(s):** `.kTile`, `.kTile .kIcon`, `.kTile .kName`

| Rule | Effect |
|------|--------|
| `display: flex; flex-direction: column; align-items: center; justify-content: center;` | Guarantees each tile is laid out as a self‑contained component rather than a plain block. |
| `background: var(--k-tile); border: 1px solid var(--k-status-line); border-radius: 5px; box-shadow: inset 0 1px 3px rgba(0,0,0,0.2); padding: 4px; gap: 2px;` | Adds a subtle background, border, inner shadow and spacing so tiles look distinct, like real phone app icons. |
| `.kTile .kName` now uses `font-size: calc(7px * var(--font-mult)); font-weight: 600; margin-top: 2px;` | Bolder, slightly larger label underneath the icon. |
| Icon slot (`<div class="kIcon">`) now has explicit `width/height: 20px; background-size: contain; background-repeat: no-repeat; margin: auto;` | Provides a fixed‑size background‑image box for SVG/PNG icons you place in `src/assets/img/`. |

**Result:** Apps now appear as separate “tiles” with their own background, border, and spacing – matching the look of a basic feature‑phone grid.

---

## 2️⃣ Keyboard under‑glow & shimmer
**Selector(s):** `.kKeyboard .navPad .btn`, `.navPad .btn`, `@keyframes keyboardShimmer`, `.navPad .btn:focus-visible`

| Rule | Effect |
|------|--------|
| `box-shadow: inset 0 0 10px var(--k-hl);` | “Motherboard” under‑glow: a soft coloured glow rising from beneath each button, using the same `--k-hl` variable that powers the status‑bar highlight. |
| `border-radius: 9px;` | Keeps the button corners rounded, typical of a physical keypad. |
| `font-size: calc(9px * var(--font-mult)); font-weight: 600;` | Slightly larger, bolder font for the numerals. |
| `@keyframes keyboardShimmer` + `animation: keyboardShimmer 2s ease-in-out infinite;` | Makes the glow pulse gently (brighten → dim) as if the internal LED is shimmering. |
| `.navPad .btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }` | Provides a clear focus outline for keyboard / accessibility users. |

**Result:** Every navigation‑pad button now has a subtle, pulsing under‑glow that reacts to the theme’s accent colour, giving the keyboard a realistic “lit from within” feel.

---

## 3️⃣ Emphasised phone name **KDN**
**Selector(s):** `.kCarrier`

| Rule | Effect |
|------|--------|
| `font-weight: 700; color: var(--accent); text-shadow: 0 0 6px var(--k-hl); letter-spacing: 0.04em;` | The carrier line now reads **KDN** (set via a tiny JS snippet; see below) in the theme’s accent colour with a faint LED‑like inner glow, making the phone name stand out. |

**JavaScript note (one‑time addition, not CSS):**  
```js
// Somewhere after the page loads (e.g. inside the Kadunda init function)
document.querySelector('.kCarrier').textContent = 'KDN';
```
This overwrites whatever operator text the UI originally shows, ensuring the short name **KDN** is always displayed.

---

## 4️⃣ Persistence recap
| Setting | Stored in `localStorage`? | Survives reboot? |
|---------|---------------------------|-----------------|
| Theme (`data‑ktheme`) | ✅ | ✅ |
| Wallpaper (which `wall‑*` class is active) | ✅ | ✅ |
| Font‑multiplier (`--font‑mult`) | ✅ | ✅ |
| Screensaver on/off | ❌ (reset on start) | ❌ |
| Keyboard under‑glow / shimmer | ❌ (hard‑coded CSS) | ❌ |
| Settings panel open/close | ❌ (toggled each session) | ❌ |

Only the three “theme‑related” values survive a restart; the visual tweaks (under‑glow, tile styling, carrier emphasis) are re‑applied from the CSS file each time the page loads.

---

## How to test the changes
1. **Restart the local server** so the new stylesheet is loaded:  
   ```bash
   /data/data/com.termux/files/home/.shortcuts/kadunda stop
   /data/data/com.termux/files/home/.shortcuts/kadunda
   ```
2. Open `http://127.0.0.1:8080/kadunda.html` (or the Tailscale URL from `kadunda status`).  
3. You should see:  
   * Grid tiles with distinct backgrounds and icons.  
   * Navigation‑pad buttons glowing with a pulsing under‑glow.  
   * The status bar showing **KDN** in bold, accent‑coloured text.  
4. Reload the page (`F5`) – the theme, wallpaper and font size persist; the under‑glow and tile styling restart from CSS.

---

*All CSS rules are additive – the original Kadunda styles remain untouched. If you later add more icons or change the theme, the new rules will continue to work without conflict.*


---

## 5️⃣ 2026-12-18 update — before / after

**Before:** the Home Page sat on a full-screen semi-transparent plate; app icons
were large with tight padding; some panel captions were 6–7 px; Torch was a flat
white overlay; Contacts and Messages had no import; no sensor/device surface.

**After:**

- `kadunda_panels.css`: `.kHomePage` is `transparent`; only small chips shade
  the date/time/now-playing intel over the photo wallpaper. Tiny text bumped.
- `kadunda.css`: `.content.kWallClear` has no inset shadow; `.kTile` uses 16px
  icons, `8px 4px 6px` padding and 6px grid gaps; Torch has a warm animated
  beam, torch icon and status lines, plus a brighter `.lcd.torch-on` halo.
- `kadunda_flow.js`: real torch attempt via rear camera + torch constraint with
  permission, graceful screen-torch fallback, track released on close.
- `kadunda_panels.js`: Contacts import (Contact Picker or local `.vcf`),
  Messages import (local JSON/text, explicit SMS-inbox boundary), and a Tools →
  Device import panel with read-only device facts plus Motion / Location reads.
- `sw.js`: `kdn-v4` → `kdn-v5`; `tests/kadunda.test.js`: 149 assertions.
- CSP unchanged: no network, no inline style/script; imports are user-picked
  local files or permission-gated browser APIs.

---

## 6️⃣ 2026-12-18 update — dual keyboard before / after

**Before:** all three pages shared one fixed numeric keypad. There was no
visible way to switch input styles, and free-text multi-tap was implicit at best;
KADUNDA's chat composer typed outside the engine's buffer and hooks.

**After:**

- `index.html`, `enhanced_index.html`, `kadunda.html`: a `123 T9 / ABC QWERTY`
  toggle and an empty `#qwertyPad` sit in the keypad area on every page.
- `main.js`: `keyboardMode` is persisted in `ussd_access_v1`; legacy mode cycles
  `5` = j/k/l in free text and the chat composer while numeric fields stay
  literal; QWERTY swaps into the keypad area with shift, `#123`, backspace,
  space and send. Physical digits follow the active mode; letters stay direct.
- `kadunda_panels.js`: shared composer hooks replace the private text path, and
  the message source is retained so the send key works after a mode switch.
- `style.css` / `kadunda.css`: toggle and QWERTY keys use the same themed,
  high-contrast and compact-screen rules as the rest of the keypad.
- `sw.js`: `kdn-v5` → `kdn-v6`; new `tests/keyboard.test.js` (50 checks) joins
  `npm test`.
- CSP remains strict (`connect-src 'none'`), with no inline style/script and no
  network calls. Keyboard mode is local per-device state, suitable for
  independent two-device tailnet testing.

---

## 7️⃣ 2026-12-18 update — OK button + Android/Termux speech

**Before:** the centre nav key was a fixed `OK` legend; its action changed by
screen without warning, and there was no accessible audio output.

**After:**

- `kadunda.html` / `kadunda.css`: OK is now a two-line key — `OK` plus a live
  action word (`Skip`, `Unlock`, `Open`, `Select`, `Send`, `Choose`, `Answer`,
  `Stop`, …) — with a discoverable hold hint and a pulse while speaking.
- `kadunda_panels.js`: `kPaintOk()` follows every screen change; `kSpeechText()`
  extracts a short script from the visible screen; `kSpeakScreen()` reads it via
  browser `speechSynthesis` and accepts an optional `window.__termuxTts(text)`
  bridge that can call `termux-tts-speak`.
- `main.js` / `kadunda_flow.js`: long-press OK triggers speech and the resulting
  click is suppressed so a read does not also confirm/send.
- `sw.js`: `kdn-v6` → `kdn-v7`. `tests/kadunda.test.js` gains ten assertions
  (159 total). Still offline, still `connect-src 'none'`, no new permissions.

---

## 8️⃣ 2026-12-18 update — smaller app tiles

- `kadunda_panels.css`: each launcher tile is now a compact centred component
  (12px icon, 7px name, 5px 4px padding) instead of a stretched screen-filling
  box. The grid itself is capped at 236px and centred with `margin: auto`, with
  larger gaps (10px), grid padding (10px 8px) and launcher padding
  (12px 14px 10px). Short-screen tiers shrink the icon further.
- `sw.js`: `kdn-v7` → `kdn-v8`; the launcher sizing assertion in
  `tests/kadunda.test.js` now checks the small tile / roomy spacing rules.

---

## 9️⃣ 2026-12-18 update — KADUNDA Settings redesign + localhost restart

**Before:** Settings was a long mixed list with a noisy profile/build sub-head,
placeholder chevrons on rows with no value, and a surface that read as a
mismatched background.

**After:**

- `kadunda_panels.js` (`kSettingsPanel`): short `Settings` header; grouped
  sections (Display, Sound, Phone, Info); status bar under Display; ringtone and
  screensaver kept as compact pill rows; no placeholder chevrons; `Change PIN`
  retained; focus-scroll targets the content area.
- `kadunda_panels.css`: tuned head/section/row/field/pill sizes for readability
  and added a `.kpScrollArea` card surface with transparent rows inside for a
  consistent theme-driven background.
- `~/.shortcuts/kadunda` (outside repo): new `restart` command stops the running
  `python3 -m http.server $PORT` and starts a fresh one serving
  `~/ussd-flow-mock/src`, so localhost/Tailnet serve the newest files on disk.
  `status`/`stop`/`log` unchanged; script is `bash -n` clean.
- `sw.js`: `kdn-v8` → `kdn-v9`. `tests/kadunda.test.js` now asserts the short
  header, no placeholder chevrons, and the card surface (162 checks total).
- CSP unchanged (`connect-src 'none'`, no inline script/style, no network).

---

## 2026-12-20 — lock-screen input, compact slider, calmer shadows, readable text

| File | Change |
| --- | --- |
| `src/assets/kadunda_panels.js` | Lock-screen click capture lets `.kbModeBtn` and layout/shift keys through, and maps QWERTY `data-qchar`/`data-qaction` keys to the PIN buffer. Exposes `__kadundaLocked()` and `__kadundaLockKey(k)`. Launcher Settings routes to `kSettingsPanel()`. Rich settings body text is bolded. |
| `src/assets/main.js` | Physical keydown defers to the lock screen and forwards digits/Backspace/Enter/Escape to `__kadundaLockKey` instead of the USSD buffer. |
| `src/index.html`, `src/enhanced_index.html`, `src/kadunda.html` | Replaced the wide mode buttons with a slender `KB` segmented slider (`123` / `ABC`). |
| `src/assets/style.css` | Slider track/buttons restyled thin; numpad and QWERTY key padding reduced; display backlight glow tightened; `.content` larger, 600 weight, 1.6 line-height. |
| `src/assets/kadunda_panels.css` | Launcher grid stretches to 3 even, scrollable columns; settings isolated into `.kpGroup` cards; last-applied overrides for bolder screen text and restrained shadows. |
| `src/sw.js` | `kdn-v10` → `kdn-v11`. |
| `tests/keyboard.test.js` | 13 new assertions: slider markup, compact CSS, mode switching and PIN entry on the lock screen (QWERTY numbers, legacy, physical). |
| `tests/kadunda.test.js` | Grid/group assertions and the `kdn-v11` cache check. |

Result: the phone can be unlocked with any of the three keyboards, the mode
switch is a small slider, keys take less vertical space, shadows are subdued,
and written content is easier to read — with strict CSP/local-first intact.

---

## 2026-12-20 — personal preferences, enumerated screen sizes, landscape, key cleanup

| File | Change |
| --- | --- |
| `src/assets/kadunda_flow.js` | Added `K.ui.screen` (`compact|normal|large|xlarge`) with validation/default, `kApplyUi()` sets `data-kscreen`, new `kSetScreen()`/`kCycleScreen()`, classic settings menu gains a Screen size row. |
| `src/assets/kadunda_panels.js` | Settings panel adds a Screen size pill group (`sz:*`) and action; `__kadundaPanels` exposes `setScreen`/`screen`; removed the dedicated apps-key capture branch. |
| `src/index.html`, `src/enhanced_index.html`, `src/kadunda.html` | Removed duplicate `call`/`back` nav keys and the always-on symbol row; KADUNDA nav is a compact six-key pad; all pages wrap keypad controls in `.controls`. |
| `src/assets/style.css` | `.controls` base + landscape two-column grid (`screen`/`controls`) and four screen-size presets. |
| `src/assets/kadunda.css` | Compact 3×3 nav layout without call/back/apps, spacer styling, removed call/cancel-specific rules. |
| `src/sw.js` | Cache `kdn-v13`. |
| `tests/kadunda.test.js` | 8 new assertions for screen-size presets, settings group, landscape CSS and removed keys; updated apps-key assertions. |
| `tests/interaction.test.js` | `sym()` falls back to physical-key injection now that the symbol strip is gone. |

Result: preferences (PIN, wallpaper, ringtone, playlists, theme, now screen
size) remain local and personal; the shell adapts to four screen sizes and a
side-by-side landscape layout; duplicate keys are gone. Strict CSP/local-first
intact.

---

## 2026-12-20 — attack-surface reduction

| File | Change |
| --- | --- |
| `src/assets/kadunda_flow.js` | Added bounded sanitizers for all localStorage-backed state, manual contact entry and Contact Picker/vCard imports; salted PIN hash with legacy migration; safe image URL allowlist; clamped ratings and phone numbers. |
| `src/assets/kadunda_panels.js` | Hashed PIN verification, rate-limited unlock with reload-persistent cooldown, no PIN hints, idle/tab-hide auto-lock, speech redaction, local-only debug hooks. |
| `src/index.html`, `src/enhanced_index.html`, `src/kadunda.html` | `referrer: no-referrer` and `noindex,nofollow` meta tags. |
| `src/sw.js` | Cache `kdn-v14`. |
| `tests/kadunda.test.js` | 12 new hardening assertions (PIN storage, migration, cooldown, public-hook gating, tampered-state sanitisation, XSS). |
| `~/.shortcuts/kadunda` (outside repo) | Server binds to loopback only. |

Result: strict CSP/local-first intact; casual storage inspection, brute-force,
stored XSS, oversized-value DoS, public debug access and tab-hide leaks closed.
A four-digit demo PIN still cannot resist a determined offline attacker — real
accounts need a server-side verifier.

---

## 2026-12-20 — KADUNDA-feel settings bars

| File | Change |
| --- | --- |
| `src/assets/kadunda_panels.js` | `kpSection(title, cls)` optional class; settings markup uses `.kpSetBar` rows with `.kpBarLabel` / `.kpBarValue`, enabled-state classes, a scroll cue, inner scroll listener and `kSettingsScrollFx()`; `scrollContent()` scrolls the settings area when present. |
| `src/assets/kadunda_panels.css` | New "Settings: one themed bar per option" block: theme-token gradients, alternating bars, accent inset for selected bars, 10px labels/values, 8px inner padding, 32px minimum bar height, ellipsis truncation, high-contrast support, compact-screen tier, edge-fade mask and scroll cue styling. |
| `src/sw.js` | Cache `kdn-v15`. |
| `tests/kadunda.test.js` | Five new assertions: themed bars exist, long values truncate, text keeps full strength, scroll fade/cue present, bar colours come from theme tokens. |

Non-goals: no new fonts, no network assets, no inline styles, no change to the
strict CSP. Classic text-menu settings remain as the fallback path.

## 2026-12-20 — Flaky PIN-persistence assertion made deterministic

The security suite's `PIN not in sessionStorage` check searched the raw
serialised store for the substring `9182`. The resume token legitimately holds
millisecond timestamps, and a 4-digit PIN occurs inside such timestamps by
chance (11 matches in a 10-second window), so the assertion failed
intermittently. It now parses each stored value and checks actual field values
(string, number, array or object), still catching a real PIN field, a PIN inside
a message, or a numeric PIN while ignoring digits inside timestamps. Verified
with five consecutive full-suite runs: 48/48, 33/33, smoke 19, 189/189, 63/63.

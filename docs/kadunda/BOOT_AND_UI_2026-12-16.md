# KDN — boot animation research + UI pass (2026-12-16)

This pass rebuilt the KADUNDA boot animation, formalised the layer model,
made the shell more inclusive, strengthened the KDN brand and gave the
keyboard a neon "live motherboard" treatment.

## 1. Boot animation — what the genre actually does

Research notes on the feature-phone / KaiOS boot grammar that shipped on
millions of devices:

| Technique | Where it comes from | How KDN uses it |
| --- | --- | --- |
| First-frame hardware/BIOS line on black | MediaTek/Qualcomm splash before the OEM logo (KaiOS devices show the MediaTek mark first) | `.kBootBios` — `KDN BIOS v2.1 · 512 MB · OK` in the top corners |
| Static brand splash that blooms/pulses | Nokia "Connecting People" handshake splash, KaiOS logo | `art-logo.png` blooms from black (`kBootBloom`) then breathes (`kBootPulse`) |
| Wordmark + tagline revealed letter by letter | Nokia/Siemens splash typography | `KADUNDA` + `connected, simply` fade in with collapsing letter-spacing (`kBootType`) |
| Boot sound motif | Nokia tune (Tárrega's *Gran Valse*), later startup chimes | existing ascending four-note WebAudio motif, unchanged and skippable |
| Segmented progress / LED bar | `bootanimation.zip` part0/part1 loops; feature-phone charging bars | `.kBootBar` fill uses a repeating gradient so it reads as discrete LEDs, 6 s `kBootLoad` |
| Rolling boot log | Android `init` logs, KaiOS boot text | `.kBootLog` cycles POST → SIM → radio → UI lines every 560 ms |
| Any-key skip | Universal on feature phones | unchanged: any key calls `kBootDone()` |
| CRT/backlight texture | LCD-era boot screens | `.kBoot::after` adds scanlines + vignette; `.kBootScan` keeps the light sweep |

Sources consulted: XDA boot-animation guides (`desc.txt` part0/part1 model),
KaiOS developer notes on `system/media/bootanimation.zip`, Nokia startup
history (Audiovisual Identity Database), and Nokia/KaiOS splash breakdowns.

## 2. Layering model (formalised)

`body[data-app-mode="kadunda"]` now exposes the stacking scale as custom
properties so no component hard-codes a magic number:

```
--kz-content:3  --kz-stage:4   --kz-error:5   --kz-band:6
--kz-saver:9    --kz-torch:10  --kz-lock:30   --kz-boot:40
--kz-power:45   --kz-toast:50
```

`.display` gets `isolation: isolate`, so the OS screen is its own stacking
context. The three design layers stay explicit: hardware (shell, bezel,
keypad, brand plate), OS chrome (header/footer bands, wallpaper, boot, lock),
content (home page, launcher, panels, stages).

## 3. Inclusiveness

- `prefers-reduced-motion: reduce` collapses every animation/transition in
  the KDN layer (boot bloom, LED breathing, EQ bars, key glow).
- `prefers-contrast: more` thickens band borders and outlines interactive
  keys; `forced-colors: active` keeps the LEDs and boot bar visible.
- Focus-visible outlines on every tappable key/tile/quick action.
- Boot overlay announces itself (`role="status"`, `aria-label`); the
  progress bar has `role="progressbar"`; decorative layers are
  `aria-hidden`; the now-playing strip and dock buttons carry `aria-label`s.
- Touch targets: soft keys ≥ 32 px tall, dock keys padded, OK key enlarged.

## 4. KDN brand

- The body plate is now an engraved, backlit pill: metal gradient, inset
  cut, accent glow, `KDN` at 15 px/800 with a `K A D U N D A` micro-etch
  underneath.
- A three-LED cluster sits beside the plate: green = power (breathing),
  blue = network (double blink), red = notifications (lit only when
  unread messages exist — wired in `kLedSync()`).
- Boot, lock foot (`KDN · digits to type`), ticker and status bar all keep
  the short brand visible.

## 5. Keyboard — neon "live motherboard"

- Every key carries a colour-coded via glow: blue = navigation, green =
  OK, red = back/end, teal = numpad/symbols.
- A 3.6 s breathing animation makes the glow feel powered, not painted;
  presses flare the LED.
- `.btnSet`/`.symbolPad` sit on a faint PCB layer: copper-trace diagonals
  plus green/blue/red via dots.
- The OK key now sits **between ⌃ and ⌄** (centre column: up / ‹ OK › /
  down) and is ~2.2× the width of the arrow keys, with a 30 px label.

## 6. Home screen — no sticky container

- The standby screen is no longer an opaque boxed panel. `kHomePageShow()`
  adds `kWallClear` to the content well, so the live wallpaper shows through;
  only a soft bottom shade protects legibility.
- On screen: greeting + avatar, unread chip, **large clock**, **date**,
  carrier line (`KDN · SAFARICOM · NOW PLAYING` or `FM 98.4 · KDN FM`),
  now-playing strip with an animated equaliser when audio is playing,
  four dock actions, selection footer.
- The clock block is centred in the free space — the old `margin-top: auto`
  "stuck to the bottom" behaviour is gone.

## 7. Header / footer sizing + lighting

- `.kHead`/`.kFoot` use `clamp()` type, ≥ 34 px bands, and mirror-image
  gradients (lit from the outside edge inward).
- Each band carries an accent hairline "LED strip" (`::after`/`::before`)
  plus a 14 px glow cast onto the content, so the chrome reads as lit
  hardware instead of flat rectangles.
- Soft keys are 32 px tall with 12 px labels.

## Files touched

- `src/kadunda.html` — brand plate + LED cluster, nav pad restructure
  (OK between up/down).
- `src/assets/kadunda.css` — layer tokens, band lighting/sizing, brand
  plate, keyboard neon + PCB, focus/reduced-motion/contrast rules,
  `kWallClear`.
- `src/assets/kadunda_panels.css` — new boot stage design, transparent
  home screen, clock/now-playing styling, lock brand mark, z-index vars.
- `src/assets/kadunda_panels.js` — boot markup/log lines, home markup,
  `kLedSync()`, `kWallClear` toggling, lock foot brand.
- `src/assets/main.js` — engine renders clear `kWallClear`.
- `src/sw.js` — cache bumped to `kdn-v3` so installed PWAs get the new shell.
- `tests/kadunda.test.js` — boot logo assertion now expects the KDN mark.

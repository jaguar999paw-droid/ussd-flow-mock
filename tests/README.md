# Prototype Test Harness

Automated interaction tests for the USSD prototype, using **jsdom** to load the
real HTML/JS and simulate a user pressing keypad buttons and typing on a
physical keyboard.

## What is covered

`interaction.test.js` (48 assertions):
- Menu rendering and single-key menu selection
- Free-text input (phone, amount, PIN) with live formatting
- **Backspace deletion** and **Clear**
- Input editing (clear → retype)
- Sending valid input → next screen
- **PIN masking**
- Transition → success
- **Error handling** (invalid phone shows overlay, then returns to the field)
- Enhanced mode: breadcrumbs, **Back button**, single `*` = back
- Streamlined send: phone → amount → combined confirm + PIN
- Shortcuts: `*1` Fuliza, `*2` PayBill, `*3` Till, `*4` repeat last payment, `**` pause
- Symbol strip (`+`, `/`, …), delete one, clear all, copy key removed
- Tappable menu rows and arrow-key + Enter selection

`security.test.js` (33 checks):
- No `eval`/`Function`/`document.write`/network/clipboard APIs
- Strict CSP, no inline scripts, no third-party resources
- XSS payloads in menus/prompts/input remain inert
- PIN absent from localStorage/sessionStorage/resume token
- Copy control/API removed
- Tampered storage is sanitised (prototype pollution and PIN fields dropped,
  favourite amounts kept to integers, hostile contact names escaped on render)

`smoke.test.js` (19 branches):
- Withdraw, Airtime (self/other), Pay Bill, Buy Goods (Till)
- Balance, Change PIN, Recent Contacts, invalid menu option
- Physical-keyboard typing + Backspace
- Settings toggles (language, font, contrast, voice)
- Enhanced withdraw, airtime, PayBill and Till flows
- Fuliza shortcut and repeat-last-payment
- Pause → resume-token round trip

`kadunda.test.js` (125 assertions):
- Boot overlay, skip key, wrong PIN and unlock; boot logo uses a wallpaper photo
- Home Page → Apps transition, Home Page greeting and feature image
- Middle nav-pad Apps key toggles the app grid; keyboard AppMenu key too
- App grid clock/dock, cardinal navigation, five themes and seven photo wallpapers
- Screensaver shows the selected wallpaper photo
- Retired Grid wallpaper absent from Settings
- Compact sizing tiers (short and narrow screens) present in the stylesheets
- Every rich panel: music, movies, files, games, calculator, calendar, alarm,
  ringtones, messages/chat, contacts, profiles, settings, secret codes, tailnet
- Dialer, demo call and call log
- Presence of the twelve local JPEG/PNG assets

## Run

```bash
cd tests
npm install        # installs jsdom
npm test           # interaction + security + smoke + kadunda
```

Expected output ends with:
```
=== RESULT: 48 passed, 0 failed ===
=== SECURITY RESULT: 33 passed, 0 failed ===
SMOKE: 19 branches exercised, crash=false
=== KADUNDA RESULT: 125 passed, 0 failed ===
```

## Notes

- Tests load the **actual** `../src/index.html` / `enhanced_index.html` and the
  real `assets/main.js` + flow files. No mocks of the app logic.
- `window.__ussd()` (exposed by `main.js`) lets tests inspect status, buffer,
  field kind and navigation stack.
- jsdom fires its own `DOMContentLoaded`; the engine has a one-shot boot guard so
  initialisation is idempotent (also protects the real page if scripts are
  included twice).

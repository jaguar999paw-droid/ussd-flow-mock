# Interaction Engine — What Was Broken & How It Was Fixed

**Project:** USSD UX Enhancement Prototype — ACSC 477  
**Date:** December 2026  
**Scope:** Replaced the original `index.js` input layer with a realistic USSD client engine (`assets/main.js`).

---

## 1. Reported Problems (from user testing)

> "The site works nothing like the actual M-PESA. The key functionalities, the
> error handling, keyboard keys type and number, deletion and number editing is
> almost impossible."

These were accurate. The original `ussd-flow-mock` was a **visual mock**, not a
functional keypad client.

---

## 2. Root-Cause Analysis

| # | Symptom | Root cause in original code |
|---|---------|-----------------------------|
| 1 | Action buttons did nothing | `index.js` only bound `.numPad` and the nav green/red keys. The `actionsPad` buttons (`Back`, `Clear`, `Send`, `Quit`) had **no event listeners at all**. |
| 2 | Couldn't delete / edit digits | There was **no input buffer** and **no backspace**. Digits only accumulated into an overlay string; the only way to fix a typo was to cancel the whole screen. |
| 3 | Menu selection felt wrong | Required *type number → press Send*. Real USSD menus select on a **single keypress**. |
| 4 | Physical keyboard did nothing | No `keydown` handling; only mouse/touch clicks on rendered buttons. |
| 5 | Errors vanished instantly | `displayError()` rendered an `error` screen and resolved immediately, so the flow's `.then()` raced past it. |
| 6 | Enhanced features never worked | `enhanced_engine.js` monkey-patched `window.render` / `window.answer`, but `index.js` declared them as module-local `const`s, so the patches were **no-ops**. |
| 7 | **Fatal:** baseline page blank | `mpesa_flow.js` re-declared `const session`, colliding with `main.js` → `SyntaxError: Identifier 'session' has already been declared`. |
| 8 | **Fatal:** undefined functions | Flow files referenced display functions as immediate values (`confirm: displayWithdrawATM`, `confirm: displayHomeMenu` in the engine) before they existed → `ReferenceError`. |
| 9 | Double handling | Initialisation was not idempotent; a second `DOMContentLoaded` double-bound every key (each press fired twice). |

Discovery method: a **jsdom test harness** (`tests/`) that loads the real pages
and simulates clicks/typing. It surfaced bugs 7–9 immediately.

---

## 3. Fixes Implemented

### 3.1 New engine: `src/assets/main.js`
Replaces `index.js` and `enhanced_engine.js` with one coherent client.

- **Input buffer** (`inputBuffer`) with append, **backspace**, clear, edit.
- **Live formatting**: phone `0712 345 678`, amount `5,000`, PIN `••••`.
- **Field inference** (`inferKind`): pin / phone / amount / number / account / text,
  with per-field max length and digit-only rules.
- **Menu selection on a single keypress** (authentic), plus arrow-key highlight hints.
- **Physical keyboard**: `0–9`, `*`, `#`, `Backspace`, `Delete`, `Enter`, `Esc`, arrows;
  letters allowed in account/text fields.
- **Real error handling**: `showError()` overlay is visible ~2 s, blocks input,
  then the caller returns to the field.
- **Boot guard**: initialisation runs exactly once.
- **Lazy references**: engine never evaluates a flow function at load time.

### 3.2 Button wiring (finally functional)

| Control | Standard mode | Enhanced mode |
|---------|---------------|---------------|
| Green **OK** / **Send** | Submit input / select | same |
| Red **‹** | End session → Home | **Back one screen** |
| Action **‹ Back** | End session → Home | **Back one screen** |
| Action **⌫ Del** | **Delete last character** | Delete last character |
| Action **Clear** | **Clear field** | Clear field |
| Action **?** | (help) | Context help |
| Action **☰** | Home | Home |
| Keypad `*` | literal (inactive) | **Back** (single), shortcut prefix |
| Keypad `#` | Submit | Submit |

### 3.3 Enhanced shortcuts (now actually fire)
- `*1` last recipient → jumps to amount entry
- `*2` favourite amount → fills / cycles amounts
- `**` pause → shows resume token (24 h)
- `*0` help, `*9` home
- Single `*` → back (550 ms resolve window so `*1`/`*2` work)

### 3.4 Navigation-stack correctness
Back no longer duplicates history: it pops the current screen **and** the target,
then re-invokes the target's display function (which re-pushes once), keeping the
breadcrumb and stack clean.

### 3.5 Receipt correctness
Shared success screen no longer prints `sent to ()` for withdrawals/airtime; it
renders "completed successfully" when there is no recipient.

---

## 4. Behavioural Spec (what a user can now do)

```
Menu screen:      press 1–9            → immediately selects that option
Input screen:     press 0–9            → appends to field (live-formatted)
                  Backspace / ⌫ Del    → deletes last character
                  Clear                → empties the field
                  Green OK / Send      → validates & submits
                  Red ‹ / Back         → back (enhanced) or home (standard)
Invalid input:    inline error overlay ~2 s → returns to the same field
Enhanced only:    * = back, *1/*2 shortcuts, ** pause/resume, *0 help, *9 home
Physical keyboard: 0-9 * # Backspace Delete Enter Esc ↑ ↓ all supported
```

---

## 5. Verification (automated)

Run:

```bash
cd tests && npm install && npm test
```

Results:

```
interaction.test.js ....... 27 passed, 0 failed
smoke.test.js ............. 13 branches exercised, crash=false
```

Coverage includes typing, deletion, clearing, formatting, PIN masking, error
recovery, breadcrumbs, back navigation, `*1`/`*2`/`**` shortcuts, withdraw,
airtime (self/other), pay bill, buy goods (till), balance, change PIN, recent
contacts, settings toggles, and pause→resume round-trip.

---

## 6. Files Changed

| File | Change |
|------|--------|
| `src/assets/main.js` | **New** unified engine (supersedes `index.js` + `enhanced_engine.js`) |
| `src/assets/style.css` | Rewritten for input bar, action pad, breadcrumbs, toast, error box, high-contrast |
| `src/index.html` | New markup (`data-key`, wired action pad), loads `main.js` + `mpesa_flow.js` (APP_MODE=baseline) |
| `src/enhanced_index.html` | Same markup, APP_MODE=enhanced, loads `enhanced_flow.js` |
| `src/assets/mpesa_flow.js` | Removed duplicate `const session`; `displayError`→`showError`; added `displayWithdrawATM`; fixed receipt |
| `src/assets/enhanced_flow.js` | `displayError`→`showError`; fixed `popScreen`-then-navigate; fixed receipt |
| `tests/` | **New** jsdom harness, package.json, README |
| `INTERACTION_ENGINE_NOTES.md` | **This document** |

> Legacy `src/assets/index.js`, `enhanced_engine.js`, `sample_flow.js` are kept
> for reference but are **no longer loaded** by any page.

---

## 7. Demo Script (for presentation)

1. Open **`enhanced_index.html`**.
2. Type `0712345678` — show live formatting.
3. Press **⌫ Del** twice, then **Clear**, retype — show editing.
4. Press **Send** — show amount screen, type `5,000` — show comma formatting.
5. Send → Confirm → PIN `••••` → Success (breadcrumb visible throughout).
6. Press **‹ Back** from a screen — show back navigation.
7. From home: `*1` (last recipient), `*2` (favourite amount), `**` (pause + code).
8. Open **`index.html`** side-by-side to contrast: no back, no shortcuts.

---

**End of Notes**  
*Test harness lives in `tests/`; run `npm test` to reproduce all results.*

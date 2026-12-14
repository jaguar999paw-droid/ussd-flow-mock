# USSD Flow Mock — Enhanced M-PESA Payment Prototype

A dependency-free JavaScript/HTML/CSS simulator for **realistic USSD payment flows**. It runs in a browser, uses an on-screen feature-phone keypad, and mimics the prompt-by-prompt rhythm of Safaricom M-PESA (`*123#` / `*334#`) without calling any real API.

This fork adds a **streamlined payment methodology**: fewer levels, payment shortcuts, and a keypad that behaves like the real thing (delete one, delete all, back, copy, symbols).

> This is a teaching/demo prototype. No real money moves and no real PIN is verified.

---

## Quick start

There is no build step and no npm install required for the app itself.

```bash
# from the project root
cd src
python3 -m http.server 8080
```

Open:

| Page | Purpose |
| --- | --- |
| `http://localhost:8080/enhanced_index.html` | **Enhanced flow** (this fork's new payment methodology) |
| `http://localhost:8080/index.html` | Baseline flow, kept intact for comparison |
| `http://localhost:8080/demo.html` | Side-by-side presentation view |

Or use the helper scripts:

```bash
./start.sh     # starts the server on :8080 and prints the URLs
./stop.sh      # stops it
```

Serving over HTTP matters: `file://` works for most screens, but `sessionStorage`/`localStorage` behaviour is more reliable from a server.

---

## What changed in this fork

| Area | Baseline (`index.html`) | Enhanced (`enhanced_index.html`) |
| --- | --- | --- |
| Confirm step | Separate “Confirm Transaction” menu | Confirmation folded into the PIN prompt |
| Send Money entry | Home → Send menu → phone | Home → phone (recent contacts inline) |
| PayBill | Lipa menu → business → account → amount → confirm → PIN | Business → account → amount → confirm+PIN |
| Buy Goods | Lipa menu → till → amount → confirm → PIN | Till → amount → confirm+PIN |
| Shortcuts | None | `*1` Fuliza, `*2` PayBill, `*3` Till, `*4` Repeat |
| Keypad editing | Del / Clear / Back | Del one, CLR all, Back, Copy, symbol strip |
| Menus | Number key + Send | Number key, tap a row, or arrows + OK |

The baseline is deliberately untouched so you can demonstrate the UX gap.

---

## Payment shortcuts

Type the shortcut at the main menu (or any screen — it starts a clean session).

| Shortcut | Opens | Fields collected |
| --- | --- | --- |
| `*1` | Fuliza | Borrow/Repay → amount → PIN |
| `*2` | Pay Bill | Business → account → amount → PIN |
| `*3` | Buy Goods / Till | Till → amount → PIN |
| `*4` | Repeat last payment | PIN only (restores recipient/till/bill + amount) |
| `*0` | Contextual help | — |
| `*9` | Main menu | — |
| `**` | Pause session + resume code | — |
| `*` (single) | Back one screen | — |

`*4` only stores non-sensitive payment details: recipient/till/bill, account and amount. The PIN is never saved.

---

## The streamlined payment methodology

### Before (baseline)

```
Home
 └─ 1 Send Money
     └─ 1 To New Number
         ├─ Enter phone
         ├─ Enter amount
         ├─ Confirm Transaction   ← extra level
         │   └─ 1 Accept
         ├─ Enter PIN
         ├─ Processing
         └─ Success
```

### After (enhanced)

```
Home
 └─ 1 Send Money
     ├─ Enter phone  (0 = recent contacts)
     ├─ Enter amount
     ├─ Confirm + Enter PIN  ← summary shown once, no extra menu
     ├─ Processing (1.5 s)
     └─ Success
```

Principles applied:

1. **Ask only for what the transaction needs.**
   - P2P: recipient + amount + PIN.
   - PayBill: business + account + amount + PIN.
   - Till: till + amount + PIN.
   - Airtime: number (optional) + amount + PIN.
   - Withdraw: agent + amount + PIN.
   - Fuliza: amount + PIN.
2. **Confirmation is a prompt, not a screen.** “Send KES 1,000 to …? Enter M-PESA PIN” is how a real USSD confirmation reads. There is no separate Accept menu.
3. **Shortcuts replace navigation levels.** `*2` goes straight to PayBill; `*4` repeats the last payment and skips recipient + amount entirely.
4. **Recent contacts live inside the phone prompt.** Press `0` + Send instead of adding a “Recent / Favourites / QR” submenu.
5. **Errors return to the same field** after a short overlay, not to the start of the flow.

Prompts per payment:

| Payment | Baseline prompts | Enhanced prompts |
| --- | --- | --- |
| Send to new number | 8 | 6 |
| Repeat last payment | 8 | 4 |
| PayBill | 8 | 6 |
| Buy Goods | 7 | 5 |
| Airtime | 6 | 5 |

(Prompts include processing and result; processing is 1.5 s instead of 2.5 s.)

---

## Keypad and interactivity

The enhanced screen has a realistic soft-key layout plus a symbol strip:

| Control | What it does |
| --- | --- |
| `⌫ Del` | Deletes **one** character. Long-press deletes all. |
| `CLR` | Deletes **all** characters in the current field. |
| `‹ Back` | Previous screen (restores the previous inputs). |
| `⧉ Copy` | Copies the current screen, including transaction reference. |
| `Send ▸` / `#` | Submit input; in a menu, activates the highlighted row. |
| `?` / `*0` | Contextual help for the current screen. |
| `☰` / `*9` | Main menu. |
| `OK` (green) | Same as Send. |
| `‹` (red) | Back (enhanced) / end session (baseline). |
| `↑` `↓` | Move the menu highlight; `OK`/Enter activates it. |
| Symbol strip | `+ − . / @ _ * #` for account numbers and `+254` phone numbers. |
| Long-press `0` | Types `+` (international format). |
| Long-press `*` | Opens help. |

Input behaviour:

- **Phone:** digits and a leading `+`; live formatting (`0712 345 678`, `+254 712 345 678`).
- **Amount:** digits only, thousands separators shown while typing (`5,000`).
- **PIN:** masked (`••••`), capped at 4 digits, never stored or copied.
- **Account:** letters, digits and `+ - . / @ _ * #`.
- **Menu:** one keypress selects immediately (no Send), rows are tappable, or use arrows + OK.
- **Physical keyboard:** `0–9`, `*`, `#`, `+`, letters in account/text fields, `Backspace` (delete one), `Delete` (clear), `Enter` (send), `Esc` (back), arrow keys (menu).
- **Haptics:** short vibration on key press where supported.

---

## Data minimisation and privacy

- Only the fields required by the chosen payment are requested.
- The PIN is held in memory for one submission and then set to `null`; it is never written to `localStorage`, `sessionStorage`, the resume token, or the clipboard.
- `*4` stores only: type of payment, recipient/till/bill, account number and amount.
- Recent contacts and favourite amounts are local browser preferences only.
- “My Account → Manage” or **Settings → Clear Saved Data** erases everything.
- Copy intentionally includes the screen text (including the reference) but never the PIN field.

---

## Project structure

```
src/
├── enhanced_index.html   # enhanced phone UI + keypad
├── index.html            # baseline phone UI (unchanged flow)
├── demo.html             # side-by-side presentation page
└── assets/
    ├── main.js           # shared engine: input buffer, actions, copy, hints,
    │                     # navigation stack, shortcuts, accessibility, prefs
    ├── enhanced_flow.js  # streamlined M-PESA flow (this fork)
    ├── mpesa_flow.js     # baseline M-PESA flow
    └── style.css         # phone chrome, screen, keypad, symbol strip
tests/
├── interaction.test.js   # jsdom assertions for typing, shortcuts, copy, menus
└── smoke.test.js         # exercises every branch of both flows
```

### How a screen works

A display function pushes a screen and calls `render`:

```javascript
function displayEnterAmount() {
  pushScreen('enter_amount', 'Enter Amount');
  return render({
    content: `Send Money
To: ${name}
Enter amount (KES)`,
    dataset: handleAmountInput,   // function = free-text input
    status: 'answerStandby'
  });
}
```

- `dataset` as an **array** = menu; as a **function** = input handler called with `getLastUserInput()`.
- `status`: `options` (menu), `answerStandby` (input), `final` (receipt), `transition` (processing).
- `pushScreen` feeds the breadcrumb and the back stack (`window.SCREEN_MAP` maps IDs to functions).

### Adding a payment shortcut

1. Add the display function in `enhanced_flow.js`.
2. Add an entry to `window.SCREEN_MAP` in `main.js` if Back must restore it.
3. Add a `case '*N'` in `handleStarShortcut` (or call `jumpToShortcut('startMyPayment')`).
4. Update the hint bar in `renderHints` and the help text in `defaultHelpText`.

Build the transaction summary with a builder (`buildPayBillTx`, etc.), set `session.tx`, then call `displayReviewPIN()`. `completeTransaction()` handles processing, the reference, the receipt and the `*4` snapshot.

---

## Tests

```bash
cd tests
npm install
npm test
```

Coverage includes:

- Baseline typing, formatting, delete/clear, error overlay.
- Enhanced: direct phone entry, combined confirm + PIN, receipt with reference.
- `*1` Fuliza, `*2` PayBill, `*3` Till, `*4` repeat.
- Symbol `+` and `+254` formatting, account letters/symbols, copy button.
- Tappable menu rows and arrow + Enter selection.
- Pause/resume token round-trip.

---

## Demo view

Open `demo.html` for a presentation layout with the baseline and enhanced phones side by side, metrics and a shortcuts legend.

---

## Credits

Built on [`ussd-flow-mock`](https://github.com/Jaxolotl/ussd-flow-mock) by Javier Valderrama (MIT). Enhanced payment flow, shortcuts, keypad and documentation developed in this fork: [`jaguar999paw-droid/ussd-flow-mock`](https://github.com/jaguar999paw-droid/ussd-flow-mock).

MIT licensed. See [LICENSE](LICENSE).

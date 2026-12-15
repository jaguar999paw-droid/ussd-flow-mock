# Security notes — USSD Flow Mock (enhanced)

This document records the threat model, controls and verification for the
enhanced USSD prototype. It is written to be verifiable: every claim below has a
command or a test you can run.

> **Scope:** a static, client-side teaching demo. It does not connect to M-PESA,
> does not move money and does not verify a real PIN. It must never be used with
> a real PIN.

---

## 1. Assets and data flow

The only data the app handles:

| Data | Where it lives | Lifetime |
| --- | --- | --- |
| Phone / till / bill / account | `session.inputs` (memory) | Current transaction |
| Amount | `session.inputs` (memory) | Current transaction |
| PIN | `session.inputs.pin` (memory) | Cleared immediately after submission |
| Last payment (for `*4`) | `localStorage` → `ussd_prefs_v1` | Until cleared by the user |
| Recent contacts / favourites | `localStorage` → `ussd_prefs_v1` | Until cleared by the user |
| Navigation stack | `sessionStorage` → `ussd_enhanced_session_v1` | Tab session |
| Resume token | `sessionStorage` → `ussd_resume_token_v1` | 24 h |

```
keypad / physical keyboard
        │
        ▼
inputBuffer (memory) ──allowedChars()──► session.inputs
        │                                      │
        │                                      ├─► summary / receipt (render)
        │                                      └─► PIN cleared after processing
        ▼
escapeHtml() ──► innerHTML (screens, menus, errors, echo)
```

There is **no** `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon` or any
third-party request. The app works offline.

---

## 2. Threats considered

| Threat | Result | Control |
| --- | --- | --- |
| Stored/reflected XSS through prompts or menu labels | Blocked | `escapeHtml()` at every `innerHTML` sink; strict CSP |
| XSS through typed input | Blocked | `allowedChars()` allow-list; echo is escaped too |
| Script injection via inline `<script>` or CDN | Blocked | No inline scripts; CSP `script-src 'self'`; CDN removed |
| Exfiltration of PIN/amounts | Blocked in the model | No network APIs; PIN never persisted; `connect-src 'none'` |
| Clipboard leakage | Removed | Copy action deleted; no `navigator.clipboard`/`execCommand` |
| Reading PIN from `localStorage` | Blocked | PIN only in memory, set to `null` after submit |
| Sensitive data in resume token | Blocked | Token carries screen labels only, no amounts/recipients/PIN |
| Third-party supply-chain script | Removed | No external scripts/styles; all assets local |
| `eval` / string-to-code | Absent | No `eval`, `new Function`, `setTimeout(string)` |
| Clickjacking | Not applicable | No privileged action; demo intentionally iframes pages |
| Malicious browser extension / compromised OS | Out of scope | Cannot be mitigated by page code |

### Why CSP matters here

Both phone pages declare:

```html
<meta http-equiv="Content-Security-Policy"
      content="default-src 'none'; script-src 'self'; style-src 'self';
               img-src 'self' data:; connect-src 'none'; object-src 'none';
               base-uri 'none'; form-action 'none'">
```

This blocks inline script execution, remote script loading, plugin objects,
form posts and outbound connections. `window.APP_MODE` is read from
`<body data-app-mode="…">`, so the pages do not need `'unsafe-inline'`.

`frame-ancestors` is intentionally omitted: `demo.html` embeds the phone pages
on the same origin for the side-by-side presentation, and there is no privileged
action to clickjack.

---

## 3. Verification

### Automated

```bash
cd tests
npm run test:security
```

The suite performs 25 checks:

```
=== STATIC: dangerous APIs ===
  PASS no eval()
  PASS no new Function()
  PASS no document.write()
  PASS no fetch / XHR / WebSocket
  PASS no clipboard or execCommand
  PASS no network URLs in app logic

=== STATIC: page hardening ===
  PASS index.html: strict CSP meta
  PASS index.html: no inline scripts
  PASS index.html: no third-party resources
  PASS enhanced_index.html: strict CSP meta
  PASS enhanced_index.html: no inline scripts
  PASS enhanced_index.html: no third-party resources

=== RUNTIME: XSS is escaped, not executed ===
  PASS menu payload renders as text
  PASS menu payload did not execute
  PASS final-screen payload renders as text
  PASS final-screen payload did not execute
  PASS input rejects markup characters

=== RUNTIME: PIN is never persisted or exposed ===
  PASS PIN not in localStorage
  PASS PIN not in sessionStorage
  PASS PIN cleared from memory
  PASS no pin field in stored preferences
  PASS localStorage only uses known preference keys
  PASS resume token contains no PIN field

=== RUNTIME: copy removed ===
  PASS no copy control in DOM
  PASS no copyScreen API exposed

=== SECURITY RESULT: 25 passed, 0 failed ===
```

The runtime checks load the real `enhanced_index.html` + `main.js` +
`enhanced_flow.js` in jsdom, submit a real 4-digit PIN through the flow, then
inspect memory and storage.

### Manual / static

```bash
# No dangerous APIs in shipped JS
grep -rnE "eval\(|new Function|document\.write|fetch\(|XMLHttpRequest|WebSocket|clipboard|execCommand" src/assets

# No external resources
grep -rn "https\?://" src/*.html src/assets/*.js

# No inline scripts (empty output)
grep -rnE "<script(>| [^>]*>)" src/index.html src/enhanced_index.html | grep -v 'src='
```

All three commands return no matches.

---

## 4. Residual risks and non-goals

- **Same-origin script execution:** if an attacker can run JavaScript in the page,
  they could read the in-memory PIN while it is being typed. CSP + output encoding
  are the mitigations; there is no server-side isolation in a static demo.
- **Local preferences:** `localStorage` is readable by same-origin code and by a
  user with device access. It contains recipient/till/bill, account and amount —
  never the PIN. Use **Settings → Clear Saved Data** to erase it.
- **Resume token:** base64 JSON, not encrypted or signed. It is a UX convenience,
  not an authentication or authorization token.
- **Input validation:** client-side validation is for UX, not security. There is
  no server to enforce business rules.
- **Non-goals:** compromised device/browser, malicious extensions, screen capture,
  network interception, social engineering, and real mobile-money integration.

---

## 5. Reporting

If you find a flaw in the demo, open an issue at
<https://github.com/jaguar999paw-droid/ussd-flow-mock/issues> with the page,
browser and reproduction steps.

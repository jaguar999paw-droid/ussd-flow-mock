# KADUNDA — System Requirements Analysis

_Document control: compiled 2026-12-20 from the owner's original briefs, all
subsequent session requests, repository documentation and commit history.
This is a requirements record, not an implementation log. Where an older
requirement was later superseded, both are listed in §11._

---

## 0. Source map

| Key | Source |
| --- | --- |
| **S1** | `~/downloads/STARTER.md` — *KADUNDA: Product Context, Design Intent & Integration Starter* (original product brief) |
| **S2** | `~/downloads/kadunda.md` — *KADUNDA: Autonomous Engineering Brief and Implementation Mandate* (original engineering brief) |
| README | `README.md` |
| K100 | `KADUNDA_100_ATTRIBUTES.md` |
| RESEARCH | `RESEARCH_USSD_DEEP_DIVE.md` |
| STUDENT | `STUDENT_APPROACH.md` |
| ENGINE | `INTERACTION_ENGINE_NOTES.md` |
| INTEG | `KADUNDA_INTEGRATION.md` |
| SEC | `SECURITY.md` |
| USSDCHAR | `USSD_CHARACTERISTICS_ANALYSIS.md` |
| DEPLOY | `DEPLOYMENT_TAILSCALE_FUNNEL.md` |
| STATUS / CHANGES / AFTER / TESTPLAN / MANUAL | `docs/kadunda/STATUS.md`, `CHANGES.md`, `AFTER_EDITS.md`, `TEST_PLAN.md`, `USER_MANUAL.md` |
| BOOTUI / UIPOLISH | `docs/kadunda/BOOT_AND_UI_2026-12-16.md`, `UI_POLISH_AND_EFFECTS_2026-12-16.md` |
| BUSINESS | `docs/kadunda/BUSINESS_MODEL_RESEARCH.md` |
| CODE / TESTS | `src/`, `src/assets/`, `tests/` |
| **OWNER** | Explicit requests stated in the build sessions, including the latest settings-bars request |

---

## 1. Purpose, scope and product identity

1. **FR-1.1** KADUNDA is a *feature-phone-inspired entertainment environment inside
   an existing mobile-first web application*. Runtime target: Android browser +
   Node.js in Termux. (S1, S2)
2. **FR-1.2** The smartphone is the **host, not the product identity**. Its screen,
   storage, network, camera, audio and processing power may be used when useful,
   but KADUNDA must not adopt every modern-smartphone convention. (S1, S2)
3. **FR-1.3** Central design principle, verbatim: **"modern capability underneath,
   feature-phone simplicity on the surface."** (S1)
4. **FR-1.4** This is a web application — not an Android replacement, custom ROM,
   launcher, or attempt to disable the host phone's features. (S1, S2, INTEG, K100)
5. **FR-1.5** Deliberately constrained: a "small phone-within-a-phone" for a few
   social and entertainment activities. It must not become a generic collection
   of unrelated mini-apps. (S1)
6. **FR-1.6** Humour supports utility; it must never make a file transfer
   confusing or put data at risk. (S1)
7. **FR-1.7** Primary activities: **Music Corner, Movie Bucket, File Exchange**.
   (S1, S2, README)
8. **FR-1.8** Success criteria: understandable almost immediately; find/play a
   selected local track; add a film and mark it watched; pair and exchange a
   permitted file; understand confirmations/errors/navigation; no need to
   understand Node, HTTP or Termux. (S1, S2)

---

## 2. Architecture and integration requirements

1. **FR-2.1** KADUNDA is a second application/mode reusing the same interaction
   engine; it must not replace the M-PESA prototype or discard the existing
   `index.html` / `main.js` / `style.css` foundation. (S1, S2, INTEG)
2. **FR-2.2** Payment prototype and KADUNDA keep **separate state, data and
   service routes**. Only an additive menu entry links to KADUNDA. (S1, INTEG)
3. **FR-2.3** Keep the existing USSD/M-PESA simulation functional throughout
   development; a break must be corrected before proceeding. (S2)
4. **FR-2.4** M-PESA shortcuts `*1`–`*4` are gated to enhanced M-PESA mode;
   KADUNDA owns its own shortcuts. (INTEG, AFTER, commits `f054983`, `e53cf98`)
5. **FR-2.5** Engine owns rendering, keypad input, directional navigation, soft
   keys, back/exit, menu transitions, app switching and shared visual
   conventions. KADUNDA owns its state, menus, business logic and panels. (S2, INTEG)
6. **FR-2.6** Engine contract: `render({ content, dataset, status })`,
   `pushScreen()`, `refresh()`, `window.SCREEN_MAP`, shortcut globals. Suggested
   app interface: `start()`, `render()`, `handleKey(key)`, `back()`, `destroy()`.
   (INTEG, S1, S2)
7. **FR-2.7** Panel framework: `K.panels` stack with `kPanelOpen()` /
   `kPanelBack()` / `kPanelHome()` / `kPanelBody()` and delegated `data-pact`
   clicks; the shared engine still renders forms and the breadcrumb. (INTEG, CODE)
8. **FR-2.8** Architecture should eventually support additional mini-apps
   without duplicating the whole phone interface. (S2, INTEG)

---

## 3. Functional requirements

### 3.1 Music Corner
- **FR-3.1** Browse an explicitly selected local music collection; play selected
  audio; named playlists and queues; recommendations; share playlist/track info;
  recent history. (S1, S2)
- **FR-3.2** Do not assume a browser can silently index Android folders — file
  selection must go through a picker/user authorisation. (S1, S2)
- **FR-3.3** No unauthorised downloading, scraping or distribution of copyrighted
  music; send audio through File Exchange only when rights permit. (S2)
- **FR-3.4** Built-in chiptunes synthesised in code (Sunrise Loop, Market Day,
  Night Drive) using WebAudio oscillators; no shipped audio files. (STATUS, AFTER,
  commit `d86d971`)

### 3.2 Movie Bucket
- **FR-3.5** Add title/year/genre/note; Want-to-watch and Watched lists; ratings
  and reactions; recommender; sharing; random pick; simple change history. (S1, S2)
- **FR-3.6** Initial version stores **metadata only**; must not host or
  distribute commercial movies. (S2)

### 3.3 File Exchange
- **FR-3.7** User-selected file, deliberate pairing, recipient/file shown,
  receiver approval, progress/completion/failure, received-files area and
  history; checksums later. (S1, S2)
- **FR-3.8** Pairing code/QR, cancellation, transfer history (name, size, sender,
  receiver), interrupted/failed handling, no accidental overwrite, configurable
  limits. (S2)
- **FR-3.9** "A user should never receive an unexpected file without an explicit
  acceptance mechanism." (S2)
- **FR-3.10** Must not expose arbitrary filesystem paths or a general-purpose
  remote shell. (S1, S2)
- **FR-3.11** In the browser prototype the transport is stubbed; the UI shows the
  transfer boundary honestly. (INTEG, STATUS)

### 3.4 Device integrations
- **FR-3.12** Torch attempts the rear-camera torch constraint
  `applyConstraints({ advanced: [{ torch: true }] })` on secure contexts; only
  claim "real phone torch on" when accepted, otherwise say screen torch. (STATUS,
  AFTER, commit `e9d15cf`)
- **FR-3.13** Contacts import via Contact Picker API or user-picked `.vcf`;
  duplicates skipped. Messages import from user-picked local JSON/text with an
  explicit note that a real SMS inbox is not web-readable. (STATUS, AFTER, CODE)
- **FR-3.14** Device tool exposes read-only facts plus Motion/Location sensors
  with permission. No file is read silently; nothing uploaded. (STATUS, AFTER)
- **FR-3.15** Optional Termux capabilities (notifications, TTS, vibration,
  clipboard, battery, camera, QR, media volume, Termux:Boot) go through a named
  allowlisted adapter: Browser → explicit request → Node API → allowlisted
  operation → Termux:API. No general shell execution. Missing capability must
  not break core features. (S1, S2)

### 3.5 Realistic USSD interaction engine
- **FR-3.16** Action pad buttons actually work: Back, Del, Clear, Send, Help,
  Menu. Real input buffer with append, backspace, clear and edit. (ENGINE, commit
  `f054983`)
- **FR-3.17** Live formatting: phone `0712 345 678`, amount `5,000`, PIN `••••`.
  (ENGINE)
- **FR-3.18** Menu selection on a single keypress; tappable rows; arrow + OK.
  Visible error overlay for ~2s then return to the same field. (ENGINE)
- **FR-3.19** Physical keyboard: `0-9`, `*`, `#`, Backspace, Delete, Enter, Esc,
  arrows. Green OK/Send, red Back/End, on-screen Del/Clear. (ENGINE)
- **FR-3.20** Back pops current and target screens then re-invokes the target to
  avoid duplicate history. Receipts must not print `sent to ()` for non-recipient
  flows. (ENGINE)

### 3.6 Enhanced payment methodology
- **FR-3.21** "Ask only for what the transaction needs." Confirmation is a
  prompt, not a screen: "Send KES 1,000 to …? Enter M-PESA PIN". (README)
- **FR-3.22** Shortcuts: `*1` Fuliza, `*2` PayBill, `*3` Till, `*4` Repeat,
  `*0` help, `*9` main menu, `**` pause/resume, `*` back. (README, RESEARCH)
- **FR-3.23** `*4` stores only non-sensitive fields; the PIN is never saved.
  Recent contacts live inside the phone prompt via `0 + Send`. (README, SEC)

### 3.7 Phone-feel flow
- **FR-3.24** Boot → PIN lock → minimal standby Home Page → app grid → purpose-
  built panels. Demo PIN `1234`; wrong-PIN shake; lock/restart/power/PIN change
  in Settings. (AFTER, STATUS, INTEG, MANUAL)
- **FR-3.25** Home Page before apps: greeting, clock, one now/tonight strip, dock
  `Apps / Messages / Dial / Lock`; Home from anywhere returns here. (INTEG, STATUS)
- **FR-3.26** Launcher: 3×3 app tiles opened by cardinal keys, OK, `1`–`9` or tap.
  Apps are real interfaces, not numbered menus. (INTEG, AFTER, MANUAL)
- **FR-3.27** Panels: Music, Movies, Files, Games, Tools, Messages, Contacts,
  Profiles, Settings, secret codes, Tailnet card, About, dialer/call log. (AFTER, MANUAL)

---

## 4. UI/UX requirements

1. **UX-1** Feature-phone language: a small number of clear options, numbered
   menus, deliberate navigation, physical-feeling keys, soft-key actions, short
   prompts, simple feedback, device personality, predictable back, simple lists
   instead of infinite scrolling. (S1, S2)
2. **UX-2** Reuse the existing keypad-oriented interaction model rather than a
   second inconsistent navigation system; support touch, keyboard and simulated
   keypad — no mouse-only controls. (S1, S2)
3. **UX-3** Three visual layers: hardware shell, KADUNDA OS chrome (header/footer,
   wallpaper, screensaver, boot/lock), and the content well. Fixed z-order:
   content 3–5, bands 6, saver 9, torch 10, lock 30, boot 40, power-off 45,
   toast 50. No navigation-helper strip on the phone; KDN brand plate instead.
   (STATUS, AFTER)
4. **UX-4** Boot: logo, `OS 1.1-retro`, pulsing glow, sweep line, ~5–6s progress,
   rotating startup lines, power-on tone, any key/tap skips. Lock: large clock,
   date, four dots, digits type, OK/`#` submits, `*`/backspace deletes, wrong PIN
   shakes. (STATUS, MANUAL, AFTER)
5. **UX-5** Wallpaper-first standby: no semi-transparent plate over the photo;
   date/time/unread/now-playing stay readable on small chips. (STATUS, AFTER)
6. **UX-6** Launcher tiles evenly spaced, three equal stretching columns, scroll
   for additional apps instead of centring nine tiles. (STATUS, AFTER, CHANGES, OWNER)
7. **UX-7** Five themes — `nokia`, `amber`, `ice`, `paper`, `night` — applied
   globally to boot, lock, Home, grid, panels, saver and power-off. Seven
   wallpapers — `sunset`, `city`, `lakeside`, `rain`, `heli`, `guard`, `mono` —
   all local original assets; `lcd`, `paper`, `grid` retired and migrated to
   `sunset`. (STATUS, CODE, commit `04ae160`)
8. **UX-8** Screensaver delays `0,10,20,60`; ringtones `nokia`, `beep`,
   `mosquito`, `ascend`; profiles `general`, `silent`, `meeting`, `outdoor`;
   beeps, vibration and status bar individually switchable. (CODE, MANUAL)
9. **UX-9** Screen sizes exactly `compact | normal | large | xlarge`; stored in
   `K.ui.screen`, applied via `body[data-kscreen]`, persisted in
   `kadunda_ui_v1`; classic menu row, rich-settings pills and hooks
   `__kadundaPanels.setScreen()` / `.screen()`; CSS presets `32/42/52/62vh`
   with min/max heights. (OWNER, STATUS, CHANGES, CODE, TESTS)
10. **UX-10** Landscape: `.controls` wrapper; in landscape with `max-height:560px`
    a two-column `"screen controls"` grid — screen one side, buttons the other.
    (OWNER, STATUS, CODE)
11. **UX-11** Two text-input systems on all pages — legacy multi-tap (`123 T9`)
    and QWERTY (`ABC`) swapped into the keypad area; slender `KB` slider;
    persistence in `ussd_access_v1.keyboardMode`. Only free-text fields use
    multi-tap; menus, PIN, amount, phone and account fields keep literal
    single-press digits. Lock screen keeps the slider live and all three input
    routes feed the four-digit PIN. (OWNER, CHANGES, AFTER, CODE, commit `026ba94`)
12. **UX-12** Keyboard cleanup: remove duplicate `call`, `back`, `apps` keys and
    the always-on symbol row; symbols reachable through QWERTY `#123`; compact
    six-key nav `[left, up, right, end, ok, down]`; `end` is the single
    back/lock key. (OWNER, STATUS, CHANGES, CODE)
13. **UX-13** OK key shows a live action label (`Skip`, `Unlock`, `Open`, `Select`,
    `Send`, `Choose`, `Answer`, `Stop`, `Power`, `Wake`). Holding reads the screen
    aloud and suppresses the follow-up click; speech is short, visible-screen
    only, uses `speechSynthesis` or `window.__termuxTts`, and redacts PIN/OTP
    digit runs. (OWNER, STATUS, AFTER, CODE, commit `bed8f8c`)
14. **UX-14** Settings — rich grouped `kSettingsPanel()` is preferred, classic
    text menu only fallback. Groups: Display (theme, wallpaper, screen size,
    screensaver, status bar), Sound (beeps, vibration, ringtone), Phone (name,
    Change PIN, lock, restart, power), Info (Tailnet card, About, secret codes,
    Clear data, M-PESA mock). Short header; no placeholder chevrons; groups
    isolated. (OWNER, STATUS, CHANGES, commit `b3f5130`)
15. **UX-15** Settings option bars — **latest request**: every option is a
    bar-like row whose background comes from the active theme tokens, never a
    fixed colour; label/value are separate spans so long text truncates with an
    ellipsis and a `title` tooltip, never stretches or "marquees"; text keeps
    full foreground strength, never fades against the bar; proper padding
    between and inside options; legible font sizes with a short-screen tier;
    hidden content shows edge fades only at real boundaries plus a "more below"
    cue, and arrow keys scroll the inner area while the header stays visible.
    (OWNER, STATUS, CHANGES, AFTER, TESTPLAN, CODE)
16. **UX-16** Responsive tiers for short (`≤800px`, `≤640px`) and narrow
    (`≤340px`) screens; high-contrast mode remains supported. (STATUS, AFTER, CODE)

---

## 5. Platform, preference and storage requirements

1. **PLAT-1** No build step and no npm install for the app itself; serve `src/`
   with `python3 -m http.server 8080`. JavaScript is the primary language;
   prefer native platform capabilities and Node built-ins before dependencies.
   (S2, README)
2. **PLAT-2** No React, Vue, Angular, Electron or other substantial frameworks
   without demonstrated architectural benefit; lightweight modular JavaScript,
   semantic HTML and organised CSS. (S2)
3. **PLAT-3** Project lives at `~/ussd-flow-mock` (relocated from shared storage).
   (commit `0376a74`)
4. **PLAT-4** PWA: manifest (`KDN — KADUNDA Feature Phone`, short name `KDN`,
   `start_url ./kadunda.html`, `scope ./`, `display standalone`, theme/background
   colours, local icon) and a cache-first service worker with navigation
   fallback and precached shell/assets. Registration is an external script
   because CSP forbids inline scripts; no-ops on `file://`, jsdom and browsers
   without service workers. Bump the cache version on incompatible shell edits.
   (CODE, README, STATUS, commit `d86d971`)
5. **PLAT-5** Local preferences behave "like a real phone": PIN, wallpaper,
   tones/ringtones, playlists, themes, name and profiles. `kadunda_v1` holds
   profile, playlists, favourites, recent, movie bucket, transfers, inbox,
   recommendations, messages, sent, contacts and calls; `kadunda_ui_v1` holds
   theme, wallpaper, saver, beeps, vibration, status bar, ringtone, profile,
   high scores, alarm, battery, IMEI, build, PIN hash/salt and screen size.
   Keyboard mode is separate in `ussd_access_v1.keyboardMode`. (OWNER, AFTER, CODE)
6. **PLAT-6** Hosts are not synced: two devices on the same URL keep independent
   messages, contacts, scores and settings; no account, backend or shared
   storage. (STATUS, TESTPLAN)
7. **PLAT-7** Local server binds `127.0.0.1` by default; LAN only by explicit
   opt-in; no public exposure by default. Tailscale Funnel (`443 → 127.0.0.1:8080`)
   is an explicit, authenticated-less publication layer — HTTPS but no auth.
   Public tunnels require explicit approval; device must stay online; re-running
   `funnel.sh` is idempotent. (S1, S2, INTEG, DEPLOY, STATUS)
8. **PLAT-8** Ops path: `start.sh` / `stop.sh` / `funnel.sh` and
   `~/.shortcuts/kadunda` with `restart`, `status`, `stop`, `log`; restart is
   needed so localhost serves the newest `src/` files. (README, DEPLOY, STATUS,
   CHANGES, commit `b3f5130`)
9. **PLAT-9** Tooling preference: Context7 MCP configured globally in OpenCode
   at `https://mcp.context7.com/mcp` (`oauth: false`, optional API key) so
   library docs are checked before code is written. (OWNER)

---

## 6. Security and privacy requirements

1. **SEC-1** Strict local-first CSP on all three pages: `default-src 'none'`,
   `connect-src 'none'`, `script-src/style-src/img-src 'self'`, no `eval`, no
   inline script/style, no third-party assets, `base-uri 'none'`, `form-action
   'none'`. KADUNDA additionally allows local `blob:`/`data:` media,
   `manifest-src` and `worker-src` while keeping `connect-src 'none'`. (S1, README,
   SEC, STATUS, CODE)
2. **SEC-2** No `eval`, `new Function`, `document.write`, `fetch`, XHR, WebSocket,
   clipboard or `execCommand`; no network calls or telemetry. (README, SEC, TESTS)
3. **SEC-3** No real money moves and no real PIN is verified. "Do not use this
   mock with a real M-PESA PIN." Any real integration needs a licence/partner
   and a server-side verifier; the client records but never authorises money.
   (README, SEC, BUSINESS)
4. **SEC-4** In the USSD demo the PIN is held in memory only, cleared after one
   submission, never stored in `localStorage`/`sessionStorage` or a resume token.
   `*4` stores only type, recipient/till/bill, account and amount. Resume tokens
   contain screen labels only. (README, SEC)
5. **SEC-5** KADUNDA PIN hardening: no plaintext in `kadunda_ui_v1`; salted hash;
   legacy value migrated once then dropped; no hints; failed attempts rate
   limited `10s → 30s → 60s → 5 min` and persisted in `sessionStorage` across
   reload; auto-lock after 3 minutes idle and on tab hide; speech redacts
   `\b\d{4,6}\b` when the screen mentions PIN/OTP/code. (OWNER, STATUS, CHANGES,
   AFTER, TESTPLAN, CODE)
6. **SEC-6** Storage sanitisation: anything read back from `localStorage` or
   injected into `innerHTML` is reduced to a known shape, bounded length and
   safe URL scheme — `kStr`, `kNum`, `kInt`, `kBool`, `kPhone`, `kAttr`, `kImg`,
   `kCleanList`; ratings clamped; contact/vCard imports sanitised;
   prototype-polluting and oversized values dropped. (OWNER, STATUS, CHANGES, CODE)
7. **SEC-7** Escape every untrusted value at `innerHTML` sinks; hostile text must
   render inert. All three pages carry `referrer: no-referrer` and
   `noindex,nofollow`. (README, SEC, AFTER, CODE)
8. **SEC-8** Debug/automation hooks only on local origins (`localhost`,
   `127.0.0.1`, `::1`, `file:`), never on the public Funnel host. (OWNER, STATUS, CODE)
9. **SEC-9** File/network trust boundaries: no silent filesystem scan; only
   user-selected files; receiver approval before transfer; deliberate pairing
   with unpredictable, expiring tokens; upload size limits, sanitised names,
   path-traversal prevention, no execution of uploads, checksums; limit repeated
   pairing attempts; no reusable frontend secrets. (S1, S2, STATUS)
10. **SEC-10** Funnel URL is public with no auth — no real data behind it.
    (DEPLOY)
11. **SEC-11** Research privacy principles: no personal data processed by an
    enhancement layer; only session state for UX, no analytics; store only
    stack/language/accessibility prefs; auto-expiry 24h resume / session
    `sessionStorage`; signed and encrypted resume tokens; no input logging.
    (RESEARCH, USSDCHAR)
12. **SEC-12** Shared-device reality: auto-lock, shoulder-surfing and spoken
    balances are real leaks; permissions are least-privilege with explicit
    consent and clear revocation. (OWNER, BUSINESS)

---

## 7. Non-functional and testing requirements

1. **NFR-1** "Testing is mandatory." Do not claim something works merely because
   code was written — state how it was tested and the actual result. Run relevant
   tests after each meaningful stage; fix root causes, never bypass tests. (S2)
2. **NFR-2** Test suites and current targets: interaction **48/48**, security
   **33/33**, smoke **19 branches, `crash=false`**, kadunda **189/189**, keyboard
   **63/63**. Scripts: `test`, `test:interaction`, `test:security`, `test:smoke`,
   `test:kadunda`, `test:keyboard`. (CODE, TESTS, STATUS, CHANGES)
3. **NFR-3** Coverage: typing/delete/clear/formatting/PIN masking/error recovery/
   breadcrumbs/shortcuts/payment/pause-resume; dangerous APIs/CSP/XSS/PIN absence/
   tampered storage; smoke across all payment flows; kadunda boot/lock/launcher/
   panels/imports/screen sizes/settings hardening and option bars; keyboard
   markup, swap, T9, literal numeric fields, QWERTY, persistence, lock-screen PIN.
   (ENGINE, SEC, TESTPLAN, TESTS)
4. **NFR-4** Manual matrices: single-device (boot, lock, shell, launcher, apps,
   settings, sound, wallpaper, imports, keyboard, OK, speech) and two-device
   Tailnet (same URL, independent state, speech local, no sync). jsdom cannot
   verify pixels, real multi-device behaviour or Funnel uptime. (TESTPLAN, STATUS)
5. **NFR-5** Regression checklist before handoff: payment flows still complete,
   no console errors, fresh boot→PIN→Home→Apps, wrong PIN behaviour, all image
   assets, state reload/reset, overlay exit, keyboard-only operation, OK hold no
   double-confirm, lock-screen `KB` slider, launcher tile fill, grouped settings,
   readable text. (TESTPLAN)
6. **NFR-6** Resource conscious: minimal dependencies, no polling/background
   scanning, avoid large in-memory media, stream files, lazy load, bounded DOM
   and logs, graceful storage errors, sub-200ms response for routine interactions.
   (S1, S2, STUDENT)
7. **NFR-7** Research NFRs (target design, not implemented browser requirements):
   gateway `<2s p95`, P2P `<90s`, 99.9% monthly, 1M+ concurrent sessions,
   AES-256 at rest, PCI-DSS Level 1, WCAG 2.1 AA, 10+ languages, 180s default
   timeout, 2G feature-phone compatibility. Benchmarks: task completion 65%→90%,
   keystrokes 18→6, time 75s→40s, wrong-recipient 3%→0.5%, back success 0%→95%,
   resume 0%→80%, SUS 45→75. (RESEARCH)
8. **NFR-8** Reproducible original assets generated locally by
   `tools/gen_kadunda_art.py` (Pillow); no downloaded third-party media. (README, AFTER)
9. **NFR-9** Release discipline: commit/push only on owner confirmation; never
   tag unless explicitly requested. (OWNER)
10. **NFR-10** "Back up important files before risky changes"; ask approval for
    deleting files, replacing the original app, removing functionality, global
    dependencies, Termux startup changes, Android permissions, LAN/public
    exposure, tunnels, firewall/routing, persistent user data or irreversible
    operations. (S2)

---

## 8. Documentation and reporting requirements

1. **DOC-1** Maintain `README.md`, `KADUNDA_100_ATTRIBUTES.md`,
   `RESEARCH_USSD_DEEP_DIVE.md`, `STUDENT_APPROACH.md`,
   `USSD_CHARACTERISTICS_ANALYSIS.md`, `SECURITY.md`, `KADUNDA_INTEGRATION.md`,
   `DEPLOYMENT_TAILSCALE_FUNNEL.md`, `INTERACTION_ENGINE_NOTES.md`, and the
   `docs/kadunda/` set (BEFORE/AFTER, STATUS, CHANGES, TEST_PLAN, USER_MANUAL,
   BOOT_AND_UI, UI_POLISH_AND_EFFECTS, BUSINESS_MODEL_RESEARCH, this SRA).
   (S2, README, STATUS)
2. **DOC-2** Document architecture, installation, startup, configuration, API,
   storage, security decisions, limitations, testing and troubleshooting. (S2)
3. **DOC-3** End-of-stage report must state: what was inspected, what was
   implemented, files modified, dependencies, commands, tests and actual results,
   known problems, security implications and recommended next action. Distinguish
   implemented features from planned features and prototypes. (S2)
4. **DOC-4** Recorded decision commits: `f054983` (payment shortcuts + realistic
   keypad), `e53cf98` (full prototype checkpoint), `d86d971` (chiptunes, Snake
   touch, offline PWA), `04ae160` (new owner photos), `2b5b428` (bezel/nav polish),
   `0376a74` (relocation), `e9d15cf` (wallpaper-first home, real torch, imports),
   `026ba94` (dual keyboard), `bed8f8c` (contextual OK + speech), `572eac3`
   (compact tiles), `b3f5130` (settings panel + localhost restart).
5. **DOC-5** Deployment: `start.sh` starts on 8080 with `.server_pid`; `stop.sh`
   stops by PID and port; `funnel.sh` manages the proot Tailscale daemon and
   `tailscale funnel --bg 8080`, with `status`/`off`; Funnel config persists but
   daemon and server need restarting after reboot. (DEPLOY)

---

## 9. Research and product requirements

1. **RES-1** USSD enhancement research (Must): structured branching surveys,
   multi-language switching, input validation, consent capture with timestamp,
   P2P transfer, merchant payment, agent cash-in/out, bill payment,
   balance/mini-statement, PIN management. (Should): progress save/resume,
   airtime incentive, history export, recipient directory. (Could): offline
   queueing, scheduled/recurring payments, QR payment. These are research
   requirements for an enhancement layer, **not** committed prototype features.
   (RESEARCH)
2. **RES-2** Primary research prototype focus: problems P1–P5 (deep hierarchies,
   no back, 180s timeout, no visual hierarchy, no input preview/validation).
   Core enhancements: breadcrumbs, persistent back stack, shortcuts,
   pause/resume, input preview/validation, progress indicator. (STUDENT, RESEARCH)
3. **RES-3** MoSCoW: Must — back nav, breadcrumbs, preview, shortcuts,
   pause/resume, fee upfront; Should — progressive disclosure, inline
   validation, auto-format, quit confirm, language switch; Could — voice toggle,
   icon mode, recipient directory, scheduled payments, QR pay; Won't Have v1 —
   SS7 security, offline sync, ML fraud, biometric PIN. (RESEARCH)
4. **RES-4** Personas: Mama Mboga, university student, elderly user, agent/
   intermediary. Evaluation: 5 users × 15 min, task targets `<90s`, `<30s`,
   `<45s`, `<20s`, `<15s`. (STUDENT)
5. **RES-5** KADUNDA 100 attributes are "a product vocabulary, not a
   specification". Reproduced: monochrome language, numbered menus, soft keys,
   cardinal navigation, keypad tones, status bar, wallpapers, saver, Snake,
   calculator, calendar, alarm, stopwatch, torch, SMS inbox, contacts, profiles,
   ringtones, fake call, easter eggs, local persistence. Simulated: signal,
   battery, operator, incoming messages/calls, FM radio, removable-battery joke.
   Out of scope: radio hardware, SIM toolkit, physical key travel, removable
   battery, infrared, real telephony/payment. (K100)
6. **RES-6** Business diagnosis: KADUNDA is an excellent simulator, but "users
   do not adopt a *fake phone*"; adoption requires a tool that removes a
   repeated, high-stakes cost. Evidence: Kenya 25–30m feature phones, M-PESA
   ~40m MAU, 46.4bn FY26 transactions, 36.8% kadogo, ~30m manual USSD users.
   "Do not try to replace M-PESA. Build on top of its receipts and habits."
   (BUSINESS)
7. **RES-7** Recommended wedge — **Chama Ledger / Receipt Vault**: "Every
   shilling you send, remembered — on any phone, with no data." Save structured
   receipts, tag person/group, SMS summary export, group join by phone number,
   offline balance. Reuse chat → group thread, contacts → members, calculator →
   settlement, M-PESA mock → receipt capture, PIN/settings → trust. (BUSINESS)
8. **RES-8** Business model: freemium individual vault; KES 200–500/month per
   group; MNO/SMS revenue share; white-label licences to SACCOs, schools,
   employers and county programs; distribute through agents and institutions,
   not app stores. "USSD Studio as the cash engine, Chama Ledger as the growth
   engine, entertainment as the sticky layer." (BUSINESS)
9. **RES-9** 90-day MVP: freeze new themes/apps; five screens (Home, Receipts,
   Groups, Settle, Settings); group object, ledger, SMS receipt parse, offline
   search, SMS export; one chama/SACCO, ~30 users, four weeks. Targets: ≥3
   receipts week 1, ≥60% WAU week 4, ≥5 members/group, ≥1 settlement/month,
   measured drop in reconciliation time. (BUSINESS)
10. **RES-10** Honest limits: browser PWA will not run on a KES 2,000 handset —
    reaching the real audience needs KaiOS or an SMS/USSD companion with
    explicitly opt-in sync; no real PINs or money without licence/partner;
    "Kaduda/Kadunda" collides with Telkom's handset brand — trademark check
    before commercial use; any product bridge must be a separate service
    outside the strict CSP. (BUSINESS)

---

## 10. Explicitly deferred or rejected

| Item | Status |
| --- | --- |
| Native APK / WebView / Capacitor / TWA / native rewrite | Discussed; **keep for another day** (OWNER) |
| Real M-PESA PIN handling or money movement | Rejected until licence/partner and server verifier (README, SEC, BUSINESS) |
| Replacing M-PESA | Rejected; build on its receipts/habits (BUSINESS) |
| Real telephony, SMS transport, file network transport | Out of scope / simulated / stubbed in browser (K100, STATUS, INTEG) |
| Public internet exposure by default | Rejected; explicit approval and tunnel required (S2, DEPLOY) |
| Network calls / analytics / telemetry | Rejected under strict CSP (README, SEC, RESEARCH) |
| Silent filesystem scan or indexing | Rejected; user-picked files only (S1, S2, STATUS) |
| General shell / command execution | Rejected (S1, S2, INTEG) |
| Always-on symbol row and duplicate `call`/`back`/`apps` keys | Removed, not toggleable (OWNER, STATUS, CHANGES) |
| More themes/apps as growth strategy | Frozen during the 90-day MVP (BUSINESS) |
| Pick-your-own-photo wallpaper | Deferred; needs a CSP-safe `<img>` layer (STATUS) |
| Deleting legacy unwired `index.js`, `sample_flow.js`, `enhanced_engine.js` | Deliberately deferred (STATUS, AFTER) |
| Real multi-device sync | Deferred; hosts not synced (STATUS, TESTPLAN) |
| Full visual / headless-browser QA | Manual; no headless browser available (STATUS) |

---

## 11. Superseded requirements and source-of-truth conflicts

_These are recorded because older documents still contain them. The right-hand
column is the current authority._

| Older statement | Current authority |
| --- | --- |
| STATUS header "Last updated 2026-12-18"; top table kadunda 159, keyboard 50, SW `kdn-v9` | 2026-12-20; kadunda 189/189, keyboard 63/63, SW `kdn-v15` (STATUS later sections, CODE, TESTS) |
| TESTPLAN "kadunda 163 passed" | 189/189 |
| README "kadunda.test.js, 125 assertions" and four wallpapers (Sunset, City, LCD, Paper) | 189 assertions, seven photo wallpapers; LCD/Paper/Grid retired |
| SECURITY.md "25 checks" | 33/33 |
| USER_MANUAL old nav pad with `call`, symbol strip, middle `▦` Apps key, four wallpapers | Six-key nav, no symbol row, no apps key, seven wallpapers |
| TESTPLAN "a hint reveals the demo PIN" after three wrong PINs | No hints; rate-limited cooldown with no disclosure |
| Avoid fade-opacity on setting text (`kpSub` 8px, `kpFootNote` 8.5px retained) | Settings bars use full-strength label/value with ellipsis (UX-15) |
| `.kpScrollArea` with transparent rows (commit `b3f5130`) | Themed bar backgrounds per option (UX-15) |
| Middle Apps key toggles launcher (`AFTER`, MANUAL) | Removed; launcher opened from Home tile/OK hints |
| Cached version `kdn-v14` in a test assertion | `kdn-v15` in `src/sw.js` and tests |
| Research NFRs/FRs treated as implementation commitments | Research layer only; browser prototype scope is explicitly narrower |

---

## 12. Traceability summary

| Requirement cluster | Primary owner sources | Implemented evidence |
| --- | --- | --- |
| Product identity, three activities, engine reuse | S1, S2, INTEG | README, KADUNDA_INTEGRATION, CODE |
| Payment shortcuts and methodology | README, RESEARCH, S2, commit `f054983` | `mpesa_flow.js`, `enhanced_flow.js`, interaction/smoke tests |
| Boot/lock/home/launcher/themes/wallpapers | S1, OWNER, BOOTUI, UIPOLISH | `kadunda_flow.js`, `kadunda_panels.js`, CSS, kadunda tests |
| Keyboard, OK key, screen sizes, landscape | OWNER, commits `026ba94`/`bed8f8c` | `main.js`, `kadunda_panels.js`, `style.css`, keyboard tests |
| Settings groups and themed option bars | OWNER, commit `b3f5130` | `kSettingsPanel()`, `kadunda_panels.css`, kadunda tests |
| Security hardening | OWNER, SEC, S1, S2 | `kadunda_flow.js`, `kadunda_panels.js`, HTML heads, security/kadunda tests |
| Local-first PWA and ops | S2, DEPLOY, OWNER, commit `d86d971` | `manifest.webmanifest`, `sw.js`, `kadunda_pwa.js`, `~/.shortcuts/kadunda` |
| Research and business model | RESEARCH, STUDENT, USSDCHAR, K100, BUSINESS | research docs, BUSINESS_MODEL_RESEARCH.md |

---

_This file records requirements. Implementation history is in `CHANGES.md` and
`AFTER_EDITS.md`; verification procedures are in `TEST_PLAN.md`; user-facing
behaviour is in `USER_MANUAL.md`._

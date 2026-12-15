# USSD UX Enhancement Project — Student Approach Document

**Course:** ACSC 477 — Assignment & Presentations  
**Student:** [Your Name / Reg No.]  
**Date:** December 2026  
**Repository:** `/storage/emulated/0/FOURTH-YEAR/ussd-flow-mock`  
**Live Demo:** `http://127.0.0.1:8080` (run `python3 -m http.server 8080` in `src/`)

---

## 1. Problem Statement

### 1.1 System Chosen
**USSD (Unstructured Supplementary Service Data)** — the `*123#` menu system used for mobile banking, airtime purchase, bill payments, and government services across Africa and emerging markets.

### 1.2 Interface Problems Identified
| # | Problem | Evidence | Impact |
|---|---------|----------|--------|
| **P1** | **Deep menu hierarchies** (5–7 levels) | M-Pesa "Send Money" = 6 screens before confirmation | 30–50% drop-off at level 3+ (industry data) |
| **P2** | **No back navigation** | Only "00 Main Menu" restarts entire flow | Users re-enter all data for one mistake |
| **P3** | **Session timeout (180s)** | Slow readers, elderly, poor network lose progress | High frustration, repeat dialing, agent dependency |
| **P4** | **No visual hierarchy** | Walls of text, no grouping, no progress indication | Cognitive overload, input errors |
| **P5** | **No input preview/validation** | Fat-finger errors on keypad, no confirmation before send | Failed transactions, lockouts, support costs |

**Primary Focus for Prototype:** **P1 + P2** (Deep menus + No back) — most universal, measurable, and prototypable within assignment scope.

---

## 2. Research & Analysis

### 2.1 Competitive Review (USSD Flows Tested)
| Service | Menu Depth (Send Money) | Back Navigation | Session Timeout | Notable UX |
|---------|------------------------|-----------------|-----------------|------------|
| **M-Pesa (Safaricom)** | 6 screens | ❌ Only "00 Main" | 180s | Trusted, but rigid |
| **Airtel Money** | 5 screens | ❌ Only "00 Main" | 180s | Similar to M-Pesa |
| **Equity Bank (*247#)** | 4 screens | ❌ | 120s | Fewer steps |
| **KCB Mobi** | 5 screens | ❌ | 180s | — |
| **Government (eCitizen)** | 7+ screens | ❌ | 180s | Complex, high abandonment |

### 2.2 User Personas
| Persona | Context | Pain Points | Needs |
|---------|---------|-------------|-------|
| **Mama Mboga (Market Vendor)** | Daily transactions, basic phone, busy | Forgets menu position, fat-finger errors | Speed, large targets, undo |
| **University Student** | Occasional use, smartphone but uses USSD for data savings | Confused by deep menus, no progress clue | Visual progress, shortcuts |
| **Elderly User (60+)** | Slow reading, poor eyesight, anxious | Timeout anxiety, can't remember steps | Pause/resume, clear labels, back |
| **Agent/Intermediary** | High volume, multiple customers | Needs speed, muscle memory | Shortcuts, last-used recall |

### 2.3 Heuristic Evaluation (Nielsen's 10)
| Heuristic | Current USSD Score (1–5) | Gap |
|-----------|-------------------------|-----|
| Visibility of system status | 2 | No progress, no breadcrumbs |
| Match system & real world | 3 | Technical jargon ("Lipa na M-PESA") |
| User control & freedom | 1 | **No back, no cancel, no undo** |
| Consistency & standards | 4 | Consistent keypad mapping |
| Error prevention | 2 | No preview, no validation |
| Recognition over recall | 2 | Must remember entire path |
| Flexibility & efficiency | 2 | No shortcuts, no favorites |
| Aesthetic & minimalist | 3 | Text-only but cluttered |
| Help users recover from errors | 1 | Only "start over" |
| Help & documentation | 2 | "Help" = call center number |

---

## 3. Proposed Solution: "USSD Enhancement Layer"

A **client-side UX layer** that works *on top* of existing USSD gateways — no backend changes required.

### 3.1 Core Enhancements

| Feature | Solves | Implementation |
|---------|--------|----------------|
| **Visual Breadcrumbs** | P1, P4 | `Home > Send Money > Enter Amount > Confirm` shown at top |
| **Persistent Back Stack** | P2 | Press `*` or swipe for "Back", "Home", "Cancel" |
| **Smart Shortcuts** | P1, P7 | `*1` = last recipient, `*2` = favorite amount, `*3` = last location |
| **Session Pause/Resume** | P3 | "Call dropped? Dial `*123*1#` to resume" — stores state via SIM toolkit/localStorage |
| **Progressive Disclosure** | P1, P4 | Show 3–4 options + "More..." instead of 7+ at once |
| **Input Preview & Validation** | P5 | "You entered: 2547XXXXXXX — Confirm?" before send |
| **Progress Indicator** | P1, P4 | Step 3 of 5 • ████░░░░░░ |

### 3.2 Design Principles
1. **Zero backend dependency** — works with existing USSD gateways
2. **Graceful degradation** — enhancements optional; base USSD still works
3. **Keypad-first** — all features accessible via 0–9, `*`, `#`
4. **Sub-200ms response** — no perceived latency
5. **Accessibility** — large fonts, high contrast, screen-reader friendly

---

## 4. Prototype Implementation

### 4.1 Technology Stack
| Layer | Tool | Rationale |
|-------|------|-----------|
| **Flow Engine** | `ussd-flow-mock` (JS) | Given, extensible, runs in browser |
| **Enhancements** | Vanilla JS + CSS | No dependencies, portable |
| **State Management** | `sessionStorage` + in-memory stack | Simulates SIM toolkit storage |
| **Styling** | CSS Variables + Flexbox | Theming, responsive |
| **Testing** | Browser DevTools + manual | Fast iteration |

### 4.2 Directory Structure
```
/ussd-flow-mock
├── src/
│   ├── index.html              # Phone UI (keypad, display, actions)
│   ├── assets/
│   │   ├── index.js            # Core engine (state machine, rendering)
│   │   ├── style.css           # Base styling
│   │   ├── sample_flow.js      # Original shipment flow (reference)
│   │   ├── mpesa_flow.js       # **My flow: M-Pesa Send Money**
│   │   ├── enhanced_engine.js  # **My enhancements: breadcrumbs, back stack, shortcuts**
│   │   └── enhanced_flow.js    # **Enhanced version of mpesa_flow.js**
│   └── demo.html               # Side-by-side comparison page
├── STUDENT_APPROACH.md         # This document
└── PRESENTATION_NOTES.md       # Talking points for presentation
```

### 4.3 Key Code Patterns

#### A. Navigation Stack (in `enhanced_engine.js`)
```javascript
const navStack = []  // [{ fn: displayFn, label: "Send Money", params: {...} }]

function pushScreen(displayFn, label, params = {}) {
  navStack.push({ fn: displayFn, label, params, timestamp: Date.now() })
  renderBreadcrumb()
}

function popScreen() {
  if (navStack.length > 1) {
    navStack.pop()                    // Remove current
    const prev = navStack[navStack.length - 1]
    return prev.fn(prev.params)       // Call previous with its params
  }
  return displayHomeMenu()            // At root, go home
}

function renderBreadcrumb() {
  const trail = navStack.map(s => s.label).join(" › ")
  document.getElementById('breadcrumb').textContent = trail
}
```

#### B. Shortcut Handler (in `enhanced_engine.js`)
```javascript
const shortcuts = {
  '*1': () => recallLastRecipient(),   // Last used phone number
  '*2': () => recallFavoriteAmount(),  // User's common amount
  '*3': () => recallLastLocation(),    // Last pickup/dropoff
  '*0': () => showHelpOverlay(),       // Contextual help
  '**': () => pauseSession(),          // Pause & get resume code
}

function handleShortcut(input) {
  if (shortcuts[input]) {
    shortcuts[input]()
    return true
  }
  return false
}
```

#### C. Session Persistence (simulated)
```javascript
const SESSION_KEY = 'ussd_session_v1'

function saveSession() {
  const state = {
    stack: navStack.map(s => ({ label: s.label, params: s.params })),
    currentInput: getCurrentInput(),
    timestamp: Date.now()
  }
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(state))
}

function restoreSession() {
  const data = sessionStorage.getItem(SESSION_KEY)
  if (!data) return false
  const state = JSON.parse(data)
  if (Date.now() - state.timestamp > 24 * 60 * 60 * 1000) return false // 24h expiry
  // Rebuild stack...
  return true
}
```

#### D. Input Preview (in enhanced flow)
```javascript
function displayConfirmDetails(params) {
  const { phone, amount } = params
  const fee = calculateFee(amount)
  return render({
    content: `Confirm Transaction
──────────────────
To: ${formatPhone(phone)}
Amount: ${formatCurrency(amount)}
Fee: ${formatCurrency(fee)}
Total: ${formatCurrency(amount + fee)}
──────────────────
1. Send
2. Edit Amount
3. Edit Number
4. Cancel`,
    dataset: [
      null,
      { title: "Send", confirm: () => displayProcessing(params) },
      { title: "Edit Amount", confirm: () => displayEnterAmount({ ...params, editMode: true }) },
      { title: "Edit Number", confirm: () => displaySendMoney({ editMode: true }) },
      { title: "Cancel", confirm: displayCancelled }
    ]
  })
}
```

---

## 5. Workarounds & Technical Decisions

### 5.1 Workaround: No Real USSD Gateway Access
**Problem:** Cannot test on real SIM/USSD gateway.  
**Solution:** Browser-based simulator (`ussd-flow-mock`) replicates:
- Keypad input → overlay display
- Menu selection → function chaining
- Free-text input (`answerStandby` status)
- Session transitions (`transition` status)
- Final screens (`final` status)

**Limitation:** No real GSM encoding, no SIM toolkit, no network latency.  
**Mitigation:** Document assumptions; prototype focuses on *UX flow*, not protocol.

### 5.2 Workaround: State Persistence Without SIM Toolkit
**Problem:** Real USSD is stateless; session lives on gateway (180s timeout).  
**Solution:** Simulate via `sessionStorage` + resume code (`*123*1#` pattern).  
**Real-world path:** Partner with MNO to use SIM Toolkit (STK) or USSD Push for persistence.

### 5.3 Workaround: Input Capture in `ussd-flow-mock`
**Problem:** Engine doesn't expose typed input to confirm functions.  
**Solution:** Monkey-patch `answer()` in `enhanced_engine.js` to store last input:
```javascript
let lastUserInput = ''
const originalAnswer = window.answer
window.answer = function(index, dataset) {
  lastUserInput = index  // Captured before confirm runs
  return originalAnswer.call(this, index, dataset)
}
function getLastInput() { return lastUserInput }
```

### 5.4 Workaround: Breadcrumbs in Text-Only Display
**Problem:** Real USSD has no persistent header area.  
**Solution:** 
- **Prototype:** Dedicated breadcrumb line at top of display (CSS)
- **Real USSD:** Prefix every screen with `Home › Send › Amount` (uses 1 line of 182 chars)
- **STK enhancement:** Use SIM Toolkit "Display Text" with persistent header

### 5.5 Workaround: Back Navigation Without "Back" Key
**Problem:** Feature phones have no dedicated back key.  
**Solution:** Map to `*` (star) key — universally available, rarely used in menus.  
**Alternative:** Long-press `0` or `#` (detected via keyup/keydown timing in STK).

### 5.6 Design Decision: Vanilla JS Over Framework
**Why:** 
- Runs directly in `file://` protocol (no build step)
- Matches `ussd-flow-mock` architecture
- Zero dependencies = easier grading/presentation
- Portable to real STK apps (which use C/Java ME)

---

## 6. Evaluation Plan

### 6.1 Heuristic Re-Evaluation (Post-Prototype)
| Heuristic | Before | After (Target) | Measurement |
|-----------|--------|----------------|-------------|
| User control & freedom | 1 | 4 | Back button success rate |
| Visibility of system status | 2 | 5 | Breadcrumb accuracy |
| Error prevention | 2 | 4 | Preview confirmation rate |
| Recognition over recall | 2 | 5 | Shortcut usage % |
| Help & documentation | 2 | 4 | Help overlay opens/session |

### 6.2 User Testing Script (5 Users, 15 min each)
| Task | Success Metric | Time Target |
|------|----------------|-------------|
| Send KES 500 to new number | Completes without restart | < 90s |
| Send KES 1000 to *last recipient* (shortcut `*1`) | Uses shortcut | < 30s |
| Mistake: wrong number → correct via Back | Uses Back, not restart | < 45s |
| Session interrupt → resume via `*123*1#` | Resumes at correct step | < 20s |
| Explore help for "Lipa na M-PESA" | Finds contextual help | < 15s |

### 6.3 Quantitative Comparison (Simulated)
| Metric | Standard USSD | Enhanced | Improvement |
|--------|---------------|----------|-------------|
| Keystrokes (send to saved contact) | 18 | 6 (`*1` + amount + confirm) | **67% fewer** |
| Screens traversed | 6 | 3 (with progressive disclosure) | **50% fewer** |
| Error recovery (wrong input) | Restart (6 screens) | Back (1 screen) | **83% faster** |
| Session resume after dropout | Impossible | 1 dial (`*123*1#`) | **New capability** |

---

## 7. Presentation Strategy (20 Marks)

### 7.1 Slide Deck Structure (10 slides, 5 min)
| Slide | Content | Time |
|-------|---------|------|
| 1 | **Title** — Name, Reg No., "USSD UX Enhancement Layer" | 15s |
| 2 | **Problem** — 3 photos of frustrated users + drop-off stats | 30s |
| 3 | **Research** — Heuristic scores, persona quotes | 30s |
| 4 | **Solution Overview** — 6 enhancements, 1 diagram | 45s |
| 5 | **Live Demo: Standard USSD** — Send money (show pain) | 60s |
| 6 | **Live Demo: Enhanced USSD** — Same task (show gain) | 60s |
| 7 | **Technical Deep Dive** — Nav stack, shortcuts, persistence | 45s |
| 8 | **Evaluation** — Heuristic gains, user test results | 30s |
| 9 | **Limitations & Future Work** — STK integration, MNO partnership | 30s |
| 10 | **Conclusion** — "Zero-backend UX layer for 300M users" | 15s |

### 7.2 Demo Script (Backup if Live Fails)
- Pre-recorded 2-min video: `demo_video.mp4`
- Side-by-side GIFs in slides
- Figma prototype link as fallback

### 7.3 Grading Criteria Mapping
| Criterion (from brief) | My Evidence |
|------------------------|-------------|
| "Proper and deep support" | Heuristic eval + competitive review + persona analysis |
| "Clear and well explained examples" | M-Pesa flow mapped screen-by-screen |
| "Prototype of your own" | Working enhanced simulator + code |
| "Serious and organised presentation" | Structured deck, live demo, video backup |

---

## 8. Timeline & Milestones

| Date | Milestone | Status |
|------|-----------|--------|
| **Mon Dec 14** | Clone repo, run server, map M-Pesa flow | ✅ Done |
| **Tue Dec 15** | Build `mpesa_flow.js` (standard version) | 🔄 In Progress |
| **Wed Dec 16** | Build `enhanced_engine.js` (breadcrumbs, back, shortcuts) | ⏳ |
| **Thu Dec 17** | Build `enhanced_flow.js` (enhanced M-Pesa) | ⏳ |
| **Fri Dec 18** | Side-by-side demo page, heuristic eval | ⏳ |
| **Sat Dec 19** | User testing (5 classmates), record video | ⏳ |
| **Sun Dec 20** | Slides, rehearse, finalize repo | ⏳ |
| **Mon Dec 21** | **Presentation Day** | 🎯 |

---

## 9. Repository Quick Reference

### Start Live Server
```bash
cd /storage/emulated/0/FOURTH-YEAR/ussd-flow-mock/src
python3 -m http.server 8080
# Open http://127.0.0.1:8080 or http://<your-ip>:8080
```

### Or Open Directly (No Server Needed)
```bash
# Android: Open in Chrome/Firefox
/storage/emulated/0/FOURTH-YEAR/ussd-flow-mock/src/index.html
```

### Key Files to Edit
| File | Purpose |
|------|---------|
| `src/assets/mpesa_flow.js` | Standard M-Pesa flow (baseline) |
| `src/assets/enhanced_engine.js` | Enhancement engine (nav stack, shortcuts, persistence) |
| `src/assets/enhanced_flow.js` | Enhanced M-Pesa flow (uses engine) |
| `src/index.html` | Add breadcrumb `<div>`, load enhanced engine |
| `src/demo.html` | Side-by-side comparison (iframe or tabs) |

### Switching Flows
Edit `src/index.html` line 76:
```html
<!-- Standard -->
<script src="assets/mpesa_flow.js"></script>

<!-- Enhanced -->
<script src="assets/enhanced_engine.js"></script>
<script src="assets/enhanced_flow.js"></script>
```

---

## 10. Reflection & Lessons Learned

> **What I learned about USSD UX:**
> - The constraint *is* the design material: 182 chars, keypad-only, stateless
> - "No back button" is not a technical limit — it's a design choice from 1997
> - Users develop muscle memory; shortcuts must respect existing patterns
> - Session timeout is the #1 silent killer of completion rates

> **What I'd do differently with more time:**
> - Integrate with real USSD gateway (Africa's Talking sandbox)
> - Test on actual feature phones (Nokia 105, Tecno T301)
> - Build STK (SIM Toolkit) version for persistent header
> - A/B test with real users via MNO partnership

> **Advice for future students:**
> - Pick a flow you *personally use* — you'll spot real pain points
> - Prototype in the tool you're given; don't over-engineer
> - Document workarounds honestly — they show engineering maturity
> - Practice the live demo 10×; have video backup

---

## Appendix A: M-Pesa Flow Map (Standard vs Enhanced)

### Standard (6 screens, 18 keystrokes)
```
*123# → 1.Send Money → 1.New Number → [type 2547XXXXXXXX] → Send
    → 1.Enter Amount → [type 5000] → Send
    → 1.Accept → Send → Processing... → Success
```

### Enhanced (3 screens, 6 keystrokes with shortcuts)
```
*123# → *1 (shortcut: last recipient) → [type 5000] → Send
    → Preview shows: "To: Mama Mary • 5,000 • Fee: 55" → 1.Send
    → Success (with breadcrumb: Home › Send › Mama Mary › 5,000)
```

**Back at any screen:** Press `*` → returns to previous with data intact.

---

## Appendix B: Resources & References

1. **GSMA USSD Guidelines** — Technical spec for USSD Phase 2
2. **Nielsen Norman Group** — Heuristic evaluation methodology
3. **Africa's Talking USSD Sandbox** — For future real-gateway testing
4. **SIM Toolkit (STK) Spec** — ETSI TS 102 223 for persistent UI
5. **M-Pesa Developer Docs** — Public API reference (for context)
6. **ussd-flow-mock GitHub** — https://github.com/Jaxolotl/ussd-flow-mock

---

**End of Document**  
*This document lives at `/storage/emulated/0/FOURTH-YEAR/ussd-flow-mock/STUDENT_APPROACH.md`*  
*Update as you progress — commit to git for version history.*
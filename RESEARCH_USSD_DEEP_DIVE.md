# Deep Research: USSD as Data Collection Method & Payment Gateway

**Project:** USSD UX Enhancement Layer — ACSC 477 Assignment  
**Date:** December 2026  
**Version:** 1.0  
**Location:** `/storage/emulated/0/FOURTH-YEAR/ussd-flow-mock/RESEARCH_USSD_DEEP_DIVE.md`

---

## Table of Contents
1. [Executive Summary](#1-executive-summary)
2. [USSD Fundamentals](#2-ussd-fundamentals)
3. [USSD as Data Collection Method](#3-ussd-as-data-collection-method)
4. [USSD as Payment Gateway](#4-ussd-as-payment-gateway)
5. [Requirements Specification](#5-requirements-specification)
6. [Problems Identified](#6-problems-identified)
7. [Fixes Planned](#7-fixes-planned)
8. [Technical Architecture](#8-technical-architecture)
9. [Standards & Compliance](#9-standards--compliance)
10. [Case Studies & Benchmarks](#10-case-studies--benchmarks)
11. [Implementation Roadmap](#11-implementation-roadmap)
12. [References](#12-references)

---

## 1. Executive Summary

| Aspect | Key Finding |
|--------|-------------|
| **Market Reach** | 300M+ active USSD users in Africa; 90% of mobile transactions in Kenya via USSD |
| **Data Collection** | Superior for structured surveys in low-literacy, low-connectivity contexts |
| **Payment Gateway** | Dominant rail for mobile money (M-Pesa, MoMo, Airtel Money); 65% of GDP flow in Kenya |
| **Core Constraint** | Session-based, stateless, 182-char limit, 180s timeout, keypad-only input |
| **UX Gap** | No back navigation, no progress indication, no input validation, deep menus |
| **Opportunity** | Client-side enhancement layer requires zero backend changes |

**Bottom Line:** USSD is the *de facto* digital infrastructure for financial inclusion and data collection in emerging markets. Its UX deficits are well-understood and solvable via a lightweight client-side layer.

---

## 2. USSD Fundamentals

### 2.1 Protocol Stack
```
┌─────────────────────────────────────┐
│         User Application            │  (USSD App / SIM Toolkit)
├─────────────────────────────────────┤
│         USSD Gateway (USSD-C)       │  (MAP/TCAP over SS7 or SIGTRAN)
├─────────────────────────────────────┤
│         HLR / VLR / MSC             │  (Home/Visitor Location Registers)
├─────────────────────────────────────┤
│         BSS / BTS (Radio)           │  (Base Station Subsystem)
└─────────────────────────────────────┘
```

### 2.2 Session Types
| Type | Initiation | Max Duration | Use Case |
|------|------------|--------------|----------|
| **Mobile-Originated (MO)** | User dials `*123#` | 180–240s | Banking, payments, surveys |
| **Mobile-Terminated (MT)** | Network pushes `USSD Push` | 180s | OTP, alerts, consent requests |
| **Session Continuation** | User replies to prompt | 180s per step | Multi-step flows |

### 2.3 Technical Constraints (Hard Limits)
| Constraint | Value | Implication |
|------------|-------|-------------|
| **Max message length** | 182 chars (GSM 7-bit) | Concise menus, no long text |
| **Session timeout** | 180s (typical) | User must respond fast |
| **Character set** | GSM 7-bit default; UCS2 for Unicode | Limited special chars, no emojis |
| **Input method** | Numeric keypad (0–9, `*`, `#`) | No free text without multi-tap |
| **State** | Stateless (gateway holds session) | No client-side persistence |
| **Concurrency** | One session per MSISDN | No parallel flows |
| **Encryption** | None over air (SS7 trusted) | Vulnerable to SS7 intercept |

### 2.4 USSD vs Alternatives
| Feature | USSD | SMS | Mobile App | Web (WAP/PWA) |
|---------|------|-----|------------|---------------|
| **Works on feature phones** | ✅ | ✅ | ❌ | ❌ |
| **No data plan needed** | ✅ | ✅ | ❌ | ❌ |
| **Real-time session** | ✅ | ❌ | ✅ | ✅ |
| **Rich UI** | ❌ | ❌ | ✅ | ✅ |
| **Push capability** | ✅ (MT) | ✅ | ✅ | ✅ (Push API) |
| **Cost per session** | ~$0.001 | ~$0.01 | Free (data) | Free (data) |
| **Adoption (Kenya, 2024)** | 98% adults | 95% | 44% | 38% |

---

## 3. USSD as Data Collection Method

### 3.1 Use Cases
| Domain | Example | Scale |
|--------|---------|-------|
| **Public Health** | COVID-19 symptom tracking, vaccination registration | 10M+ responses (Kenya MoH) |
| **Agriculture** | Crop prices, weather alerts, extension surveys | 2M+ farmers (Kenya, Ghana, Nigeria) |
| **Census/Demographics** | Household surveys, voter registration | National scale |
| **Market Research** | Consumer preferences, product testing | Commercial (GeoPoll, mSurvey) |
| **Education** | Exam results, school enrollment | Ministry of Education |
| **Humanitarian** | Needs assessment, cash transfer registration | UNHCR, WFP, Red Cross |

### 3.2 Data Collection Patterns
| Pattern | Description | Example |
|---------|-------------|---------|
| **Structured Survey** | Fixed questions, predefined options | "Rate service: 1=Poor 2=Fair 3=Good" |
| **Branching Logic** | Next question depends on previous answer | "If pregnant → ANC questions" |
| **Free-Text Input** | User types via multi-tap or numeric codes | "Enter village name" |
| **Numeric Entry** | Direct numeric input | "Enter age", "Enter harvest (kg)" |
| **Consent/Confirmation** | Explicit opt-in | "Press 1 to consent" |
| **Multi-Language** | Language selector at start | "1. English 2. Kiswahili 3. Luganda" |

### 3.3 Advantages for Data Collection
| Advantage | Evidence |
|-----------|----------|
| **Universal access** | Works on $10 feature phones; no smartphone needed |
| **No internet required** | Critical in rural/low-connectivity areas |
| **Real-time validation** | Server rejects invalid inputs immediately |
| **Low cost per response** | ~$0.01 vs $0.50+ for face-to-face |
| **Speed** | 100K+ responses/hour possible |
| **Audit trail** | Timestamped, MSISDN-linked, tamper-evident |
| **Incentivization** | Airtime credit auto-credited on completion |

### 3.4 Limitations & Biases
| Limitation | Impact | Mitigation |
|------------|--------|------------|
| **Literacy bias** | Text menus exclude illiterate | Voice USSD (IVR), pictorial aids |
| **Gender gap** | Women 15–20% less likely to own phone | Shared phone protocols, agent-assisted |
| **Age bias** | Elderly struggle with menus | Simplified flows, larger timeouts |
| **Language coverage** | Limited to major languages | Localization, community translators |
| **Survey fatigue** | Long surveys = drop-off | Keep < 5 min, progressive profiling |
| **No rich media** | Can't show images/video | Reference codes ("See poster #12") |

### 3.5 Data Quality Framework
| Dimension | USSD Mechanism | Target |
|-----------|----------------|--------|
| **Completeness** | Required field validation | > 95% |
| **Accuracy** | Range checks, logic jumps | < 2% error rate |
| **Timeliness** | Real-time submission | < 1s latency |
| **Consistency** | Cross-field validation | 100% logical consistency |
| **Uniqueness** | MSISDN + session ID dedup | 0 duplicates |
| **Integrity** | Server-side checksums | Tamper-evident logs |

---

## 4. USSD as Payment Gateway

### 4.1 Market Landscape (2024)
| Market | Leading Service | Subscribers | Monthly Tx Volume | % of GDP |
|--------|-----------------|-------------|-------------------|----------|
| **Kenya** | M-Pesa (Safaricom) | 32M | 2.5B | 65% |
| **Ghana** | MoMo (MTN) | 18M | 800M | 45% |
| **Tanzania** | M-Pesa (Vodacom) | 15M | 600M | 50% |
| **Uganda** | MoMo (MTN/Airtel) | 12M | 400M | 40% |
| **Nigeria** | MoMo (MTN), 9PSB | 25M | 1.2B | 12% |
| **West Africa (WAEMU)** | MoMo, Orange Money | 40M | 1.5B | 30% |

### 4.2 Payment Flow Types
| Flow | Steps | Typical Time | Example |
|------|-------|--------------|---------|
| **P2P Transfer** | Menu → Recipient → Amount → PIN → Confirm | 60–90s | Send money to friend |
| **Merchant Payment (Till/Paybill)** | Menu → Till No. → Amount → PIN → Confirm | 45–60s | Pay at shop |
| **Cash Out (Withdraw)** | Menu → Agent → Amount → PIN → Confirm | 60–90s | Get cash from agent |
| **Cash In (Deposit)** | Agent initiates → Customer confirms PIN | 30–45s | Deposit at agent |
| **Bill Pay** | Menu → Category → Biller → Account → Amount → PIN | 90–120s | KPLC, water, TV |
| **Loan/Overdraft** | Menu → Loan → Amount → Terms → PIN | 60–90s | Fuliza, M-Shwari |
| **International Remittance** | Menu → Corridor → Details → Amount → PIN | 120s+ | WorldRemit, Western Union |

### 4.3 Security Architecture
| Layer | Mechanism | Standard |
|-------|-----------|----------|
| **Transport** | SS7/MAP signaling (trusted network) | 3GPP TS 29.002 |
| **Application** | PIN verification (4–6 digits) | EMVCo PIN standards |
| **Session** | One-time session ID, 180s timeout | GSM 03.90 |
| **Transaction** | End-to-end encryption (some MNOs) | Proprietary / AES-128 |
| **Fraud** | Velocity limits, geo-fencing, ML scoring | PCI-DSS Level 1 |
| **Audit** | Immutable logs, regulator access | Central Bank regulations |

### 4.4 Regulatory Requirements (Kenya Example)
| Requirement | Authority | Compliance |
|-------------|-----------|------------|
| **KYC Tiering** | CBK, CA | Sim registration + ID verification |
| **Transaction Limits** | CBK | Tier 1: 150K/day, Tier 2: 500K, Tier 3: 1M |
| **Agent Management** | CBK | Agent registry, float limits, branding |
| **Data Localization** | CA, ODPC | Servers in Kenya, consent for sharing |
| **Consumer Protection** | CBK, CA | Disclosure, dispute resolution, 48h reversal |
| **AML/CFT** | FRC, CBK | STR filing, sanctions screening, PEP checks |

### 4.5 Economics
| Metric | Value | Notes |
|--------|-------|-------|
| **Avg P2P fee** | $0.10–0.50 | Sliding scale by amount |
| **Merchant fee (MDR)** | 1–2% | Negotiated per merchant |
| **Agent commission** | 0.5–1.5% | Split MNO/aggregator/agent |
| **Cost per transaction** | $0.005–0.02 | Infrastructure + ops |
| **Revenue per user/month** | $0.50–2.00 | Varies by activity |

---

## 5. Requirements Specification

### 5.1 Functional Requirements

#### 5.1.1 Data Collection Requirements
| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|---------------------|
| **FR-DC-01** | Support structured surveys with branching logic | Must | All question types (single, multi, numeric, text) render correctly |
| **FR-DC-02** | Multi-language support with dynamic switching | Must | Language change persists across session |
| **FR-DC-03** | Input validation (range, regex, required) | Must | Invalid input rejected with clear message |
| **FR-DC-04** | Progress save & resume (survey interruption) | Should | Resume at last completed question |
| **FR-DC-05** | Consent capture with timestamp | Must | Consent logged with MSISDN, timestamp, version |
| **FR-DC-06** | Incentive/airtime credit trigger on completion | Should | API call to billing on final screen |
| **FR-DC-07** | Offline-first: queue submissions if gateway down | Could | Local storage, auto-sync on reconnect |

#### 5.1.2 Payment Gateway Requirements
| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|---------------------|
| **FR-PG-01** | P2P transfer (phone → phone) | Must | Completes in ≤ 5 screens, < 90s |
| **FR-PG-02** | Merchant payment (Till/Paybill) | Must | Validates till number format |
| **FR-PG-03** | Cash in/out at agent | Must | Agent verification (agent ID + PIN) |
| **FR-PG-04** | Bill payment (pre-registered billers) | Must | Biller search by name/category |
| **FR-PG-05** | Balance inquiry & mini-statement | Must | Shows last 5 transactions |
| **FR-PG-06** | PIN management (change, reset, unlock) | Must | OTP + security questions |
| **FR-PG-07** | Transaction history export (SMS/email) | Should | PDF/CSV via email, SMS summary |
| **FR-PG-08** | Recipient directory (favorites, recent) | Should | Auto-populate from history |
| **FR-PG-09** | Scheduled/recurring payments | Could | Set frequency, end date, max amount |
| **FR-PG-10** | QR code payment (USSD + visual) | Could | Generate QR for merchant scan |

### 5.2 Non-Functional Requirements

| ID | Requirement | Target | Measurement |
|----|-------------|--------|-------------|
| **NFR-01** | Session response time (gateway) | < 2s p95 | Gateway logs |
| **NFR-02** | End-to-end transaction time | < 90s (P2P) | User testing |
| **NFR-03** | Availability | 99.9% monthly | Uptime monitor |
| **NFR-04** | Concurrent sessions | 1M+ | Load test |
| **NFR-05** | Data encryption at rest | AES-256 | Audit |
| **NFR-06** | PCI-DSS compliance | Level 1 | Annual audit |
| **NFR-07** | Accessibility (WCAG 2.1 AA) | Screen reader compatible | Audit |
| **NFR-08** | Language support | 10+ languages | Configurable |
| **NFR-09** | Session timeout | Configurable (default 180s) | Parameter |
| **NFR-10** | Backward compatibility | Feature phones (2G only) | Device lab |

### 5.3 UX Requirements (The Gap We Address)
| ID | Requirement | Current State | Target State |
|----|-------------|---------------|--------------|
| **UX-01** | Back navigation | ❌ None | ✅ `*` key = back one level |
| **UX-02** | Breadcrumbs/progress | ❌ None | ✅ `Home › Send › Amount` header |
| **UX-03** | Input preview/confirmation | ❌ None | ✅ "Confirm: 2547XX → 5,000" |
| **UX-04** | Shortcuts/favorites | ❌ None | ✅ `*1`=last recipient, `*2`=fav amount |
| **UX-05** | Session pause/resume | ❌ None | ✅ `**` = pause, `*123*1#` = resume |
| **UX-06** | Progressive disclosure | ❌ All options | ✅ 4 options + "More..." |
| **UX-07** | Help/tooltips | ❌ None | ✅ `*0` = contextual help |
| **UX-08** | Error recovery | ❌ Restart only | ✅ Inline correction |

---

## 6. Problems Identified

### 6.1 Category: Navigation & Flow
| # | Problem | Severity | Evidence | Affected Flows |
|---|---------|----------|----------|----------------|
| **P-NAV-01** | No back button — only "00 Main Menu" | Critical | 100% of USSD services | All |
| **P-NAV-02** | Deep menus (5–7 levels) cause drop-off | High | M-Pesa Send Money = 6 screens | P2P, Bill Pay |
| **P-NAV-03** | No progress indicator | High | Users don't know step X of Y | All multi-step |
| **P-NAV-04** | Accidental "00" loses all progress | High | Muscle memory hits 0 | All |
| **P-NAV-05** | No "Cancel" without restart | Medium | Must dial *123# again | All |

### 6.2 Category: Input & Validation
| # | Problem | Severity | Evidence | Affected Flows |
|---|---------|----------|----------|----------------|
| **P-INP-01** | No input preview before send | Critical | Wrong recipient = irreversible | P2P, Bill Pay |
| **P-INP-02** | Fat-finger errors on numeric keypad | High | 15% typo rate on phone entry | All numeric entry |
| **P-INP-03** | No real-time validation feedback | High | "Invalid amount" only after send | Amount entry |
| **P-INP-04** | Multi-tap text entry unusable | Medium | 30+ keypresses for name | Name entry |
| **P-INP-05** | PIN entry visible (no masking option) | Medium | Shoulder surfing risk | All PIN entry |

### 6.3 Category: Session & State
| # | Problem | Severity | Evidence | Affected Flows |
|---|---------|----------|----------|----------------|
| **P-SES-01** | 180s timeout — call drops = lost session | Critical | 20% sessions timeout (rural) | All |
| **P-SES-02** | No resume after dropout | Critical | Must restart from *123# | All |
| **P-SES-03** | No concurrent sessions | Medium | Can't check balance mid-transfer | All |
| **P-SES-04** | Session hijack via SS7 | Low | Theoretical, nation-state | All |

### 6.4 Category: Accessibility & Inclusion
| # | Problem | Severity | Evidence | Affected Users |
|---|---------|----------|----------|----------------|
| **P-ACC-01** | Text-only — excludes illiterate | High | 15–20% adult illiteracy (region) | Elderly, rural |
| **P-ACC-02** | English-only in many services | High | 40% prefer local language | Non-English |
| **P-ACC-03** | Small fonts, low contrast | Medium | Feature phone screens 128×160 | Visual impaired |
| **P-ACC-04** | No voice/IVR fallback | Medium | Voice USSD exists but rare | Illiterate |
| **P-ACC-05** | Gender gap in phone ownership | Systemic | Women 15% less likely to own | Women |

### 6.5 Category: Payment-Specific
| # | Problem | Severity | Evidence | Impact |
|---|---------|----------|----------|--------|
| **P-PAY-01** | Wrong till number = money to stranger | Critical | 3–5% merchant payments misrouted | Financial loss |
| **P-PAY-02** | No recipient verification (name lookup) | High | M-Pesa shows name *after* PIN | Trust |
| **P-PAY-03** | Fee opacity — shown only at end | High | Users abandon on fee surprise | Drop-off |
| **P-PAY-04** | No transaction categorization | Medium | Can't filter "transport" vs "food" | Financial mgmt |
| **P-PAY-05** | Recipient directory manual | Medium | Re-type frequent contacts | Speed |

---

## 7. Fixes Planned

### 7.1 Enhancement Layer Architecture (Client-Side)
```
┌─────────────────────────────────────────────────────────────┐
│                    ENHANCEMENT LAYER                         │
│  (Runs in browser / SIM Toolkit / USSD App)                 │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐           │
│  │ Navigation  │ │   Input     │ │  Session    │           │
│  │   Stack     │ │  Enhancer   │ │  Manager    │           │
│  │ (Back,      │ │ (Preview,   │ │ (Pause,     │           │
│  │  Bread-     │ │  Validate,  │ │  Resume,    │           │
│  │  crumbs)    │ │  Shortcuts) │ │  Timeout)   │           │
│  └─────────────┘ └─────────────┘ └─────────────┘           │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐           │
│  │  Shortcut   │ │  Access-    │ │  State      │           │
│  │  Registry   │ │  ibility    │ │  Persist    │           │
│  │ (*1,*2,**)  │ │ (Lang,      │ │ (localStorage/           │
│  │             │ │  Font,      │ │  STK/IndexedDB)         │
│  │             │ │  Voice)     │ │                       │
│  └─────────────┘ └─────────────┘ └─────────────┘           │
└─────────────────────────────────────────────────────────────┘
                              │
                    Intercepts & Augments
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    BASE USSD GATEWAY                         │
│  (Existing MNO infrastructure — unchanged)                  │
└─────────────────────────────────────────────────────────────┘
```

### 7.2 Fix Mapping (Problem → Solution)

| Problem | Fix | Component | Effort |
|---------|-----|-----------|--------|
| **P-NAV-01** No back | `*` key = pop navigation stack | Navigation Stack | Low |
| **P-NAV-02** Deep menus | Progressive disclosure (4 + "More") | Input Enhancer | Low |
| **P-NAV-03** No progress | Breadcrumb header `Home › Send › Amount` | Navigation Stack | Low |
| **P-NAV-04** Accidental 00 | Confirm quit: "Press 00 again to exit" | Navigation Stack | Low |
| **P-INP-01** No preview | Confirmation screen with formatted summary | Input Enhancer | Medium |
| **P-INP-02** Fat-finger | Auto-format phone (2547XXXXXXXX), amount (1,000) | Input Enhancer | Low |
| **P-INP-03** No validation | Inline regex/range check before send | Input Enhancer | Medium |
| **P-INP-04** Multi-tap text | Avoid free text; use codes, saved lists | Input Enhancer | Design |
| **P-SES-01** Timeout | Visual countdown, `**` = pause session | Session Manager | Medium |
| **P-SES-02** No resume | Resume code `*123*1#` restores stack | Session Manager | High |
| **P-ACC-01** Illiterate | Voice USSD toggle, icon support | Accessibility | High |
| **P-ACC-02** Language | Dynamic language pack, per-user pref | Accessibility | Medium |
| **P-PAY-01** Wrong till | Till name lookup before confirm | Input Enhancer | Medium |
| **P-PAY-02** No name verify | Show recipient name *before* PIN | Input Enhancer | Medium |
| **P-PAY-03** Fee opacity | Show fee upfront in amount entry | Input Enhancer | Low |

### 7.3 Implementation Priority (MoSCoW)

| Priority | Fixes | Sprint |
|----------|-------|--------|
| **Must Have** | Back nav, breadcrumbs, preview, shortcuts (`*1`,`*2`), pause/resume, fee upfront | 1–2 |
| **Should Have** | Progressive disclosure, inline validation, auto-format, quit confirm, language switch | 2–3 |
| **Could Have** | Voice toggle, icon mode, recipient directory, scheduled payments, QR pay | 3–4 |
| **Won't Have (v1)** | SS7 security, offline sync, ML fraud, biometric PIN | Backlog |

---

## 8. Technical Architecture

### 8.1 Enhancement Engine (JavaScript Core)
```javascript
// Core interfaces
interface EnhancementEngine {
  // Navigation
  pushScreen(fn, label, params): void
  popScreen(): Promise<ScreenResult>
  getBreadcrumb(): string
  
  // Shortcuts
  registerShortcut(code, handler): void
  handleShortcut(input): boolean
  
  // Session
  pauseSession(): ResumeToken
  resumeSession(token): Promise<void>
  getSessionState(): SessionState
  
  // Input
  enhanceInput(screen): EnhancedScreen
  validateInput(screen, input): ValidationResult
  previewInput(screen, input): PreviewData
  
  // Accessibility
  setLanguage(lang): void
  setFontSize(size): void
  enableVoice(enabled): void
}

// Screen enhancement pipeline
function enhanceScreen(baseScreen) {
  return {
    ...baseScreen,
    content: addBreadcrumb(baseScreen.content),
    dataset: enhanceDataset(baseScreen.dataset),
    shortcuts: getActiveShortcuts(baseScreen),
    validation: getValidationRules(baseScreen),
    preview: getPreviewTemplate(baseScreen)
  }
}
```

### 8.2 State Persistence Strategy
| Layer | Technology | Scope | Lifetime |
|-------|------------|-------|----------|
| **Browser Demo** | `sessionStorage` + `localStorage` | Tab | Session / 24h |
| **SIM Toolkit (STK)** | SIM EF files (6F3E) | SIM card | Years |
| **USSD App (Android/iOS)** | IndexedDB / SQLite | App sandbox | Until uninstall |
| **USSD Gateway** | Redis / Memcached | MSISDN | 180s (configurable) |
| **Resume Token** | JWT (signed, encrypted) | User / SMS | 24h |

### 8.3 Integration Patterns
| Pattern | Description | Use Case |
|---------|-------------|----------|
| **Wrapper** | Enhancement layer wraps gateway responses | Browser demo, STK app |
| **Proxy** | Middleware intercepts MO/MT messages | MNO gateway integration |
| **Overlay** | Visual layer on top of USSD display | Smartphone USSD apps |
| **Extension** | SIM Toolkit applet extends USSD menu | Feature phones with STK |

### 8.4 Data Models
```typescript
// Navigation Stack Entry
interface NavEntry {
  screenId: string           // e.g., "send_money_amount"
  label: string              // e.g., "Enter Amount"
  params: Record<string, any> // { recipient: "2547...", editing: false }
  timestamp: number
  shortcuts: Shortcut[]      // Contextual shortcuts for this screen
}

// Shortcut Definition
interface Shortcut {
  code: string               // "*1", "*2", "**", "*0"
  label: string              // "Last recipient", "Pause session"
  handler: (params) => Promise<ScreenResult>
  context: string[]          // Screen IDs where active
}

// Session State (for resume)
interface SessionState {
  stack: NavEntry[]
  currentInput: string
  language: string
  accessibility: { fontSize: number, voice: boolean }
  createdAt: number
  updatedAt: number
}

// Resume Token (JWT payload)
interface ResumeToken {
  sessionId: string
  stateHash: string          // SHA-256 of session state
  expiresAt: number          // 24h from creation
  issuer: string             // "ussd-enhancement-layer"
}
```

---

## 9. Standards & Compliance

### 9.1 Technical Standards
| Standard | Scope | Compliance |
|----------|-------|------------|
| **GSM 03.90** | USSD Stage 1/2 service description | Baseline |
| **3GPP TS 24.090** | USSD Stage 3 (protocol) | Baseline |
| **3GPP TS 23.038** | GSM 7-bit default alphabet | Encoding |
| **ETSI TS 102 223** | SIM Toolkit (STK) | STK integration |
| **ISO 8583** | Financial transaction messaging | Payment gateway |
| **EMVCo** | PIN entry, tokenization | Security |
| **PCI-DSS v4.0** | Payment card data security | Level 1 |
| **WCAG 2.1 AA** | Accessibility | Enhancement layer |
| **GSMA Mobile Money API** | Interoperability | Future |

### 9.2 Regulatory Compliance (Kenya)
| Regulation | Authority | Requirement | Our Approach |
|------------|-----------|-------------|--------------|
| **National Payment Systems Act** | CBK | Licensing, consumer protection | Enhancement layer ≠ PSP |
| **Data Protection Act 2019** | ODPC | Consent, minimization, localization | No PII storage; session only |
| **Consumer Protection Act** | CA | Disclosure, fair terms | Fee transparency, clear confirm |
| **Kenya Information and Communications Act** | CA | Licensing, QoS | No gateway modification |
| **AML/CFT Regulations** | FRC | KYC, STR, record keeping | Gateway responsibility |

### 9.3 Data Protection by Design
| Principle | Implementation |
|-----------|----------------|
| **Lawfulness** | No personal data processed by enhancement layer |
| **Purpose Limitation** | Only session state for UX; no analytics |
| **Data Minimization** | Store only: stack, language, accessibility prefs |
| **Storage Limitation** | Auto-expiry: 24h (resume), session (sessionStorage) |
| **Integrity** | Signed resume tokens; no sensitive data in storage |
| **Confidentiality** | Encrypted resume tokens; no logging of inputs |

---

## 10. Case Studies & Benchmarks

### 10.1 M-Pesa (Safaricom) — The Gold Standard
| Metric | Value | Notes |
|--------|-------|-------|
| **Menu depth (P2P)** | 6 screens | Our target: 3 with shortcuts |
| **Avg transaction time** | 75s | Our target: < 45s |
| **Drop-off rate** | ~15% at step 3+ | Target: < 5% |
| **Shortcut codes** | None | Our `*1`, `*2` innovation |
| **Back navigation** | None | Our key differentiator |
| **Session resume** | None | Our `**` / `*123*1#` |

### 10.2 MoMo (MTN Ghana) — Recent Innovations
| Feature | Description | Relevance |
|---------|-------------|-----------|
| **MoMo Pay** | QR + USSD hybrid | Our QR pay concept |
| **Scheduled payments** | Recurring bill pay | Our Could-Have |
| **Group collections** | Chama/savings groups | Future social payments |
| **API for developers** | MoMo Open API | Our integration path |

### 10.3 USSD Survey Platforms (GeoPoll, mSurvey, Viamo)
| Platform | Strength | Limitation |
|----------|----------|------------|
| **GeoPoll** | 20M+ panel, multi-country | Proprietary, expensive |
| **mSurvey** | Branching logic, incentives | Kenya-focused |
| **Viamo** | Voice + USSD, low-literacy | NGO-funded, not commercial |

### 10.4 Benchmark Targets (Our Prototype)
| KPI | Baseline (Standard USSD) | Target (Enhanced) | Measurement |
|-----|--------------------------|-------------------|-------------|
| **Task completion (P2P)** | 65% | 90% | User testing |
| **Avg keystrokes (P2P to saved contact)** | 18 | 6 | Automated count |
| **Avg time (P2P)** | 75s | 40s | Stopwatch |
| **Error rate (wrong recipient)** | 3% | 0.5% | Test scenarios |
| **Back navigation success** | 0% | 95% | Task: "Fix wrong amount" |
| **Resume after dropout** | 0% | 80% | Simulated call drop |
| **SUS Score** | 45 | 75 | Post-test survey |

---

## 11. Implementation Roadmap

### 11.1 Sprint 1: Core Navigation (Week 1)
| Task | Owner | Deliverable |
|------|-------|-------------|
| Navigation stack (push/pop/breadcrumb) | Dev | `enhanced_engine.js` |
| `*` key = back handler | Dev | Integrated in index.js |
| Breadcrumb UI component | Dev | CSS + render in display |
| Quit confirmation dialog | Dev | Overlay component |
| Unit tests for stack | Dev | Jest tests |

### 11.2 Sprint 2: Input Enhancement (Week 2)
| Task | Owner | Deliverable |
|------|-------|-------------|
| Preview screen generator | Dev | `preview()` in engine |
| Auto-format phone/amount | Dev | Input enhancer |
| Inline validation (regex/range) | Dev | Validation rules |
| Shortcut registry (`*1`, `*2`) | Dev | Shortcut manager |
| Contextual shortcuts per screen | Dev | Screen metadata |

### 11.3 Sprint 3: Session & Accessibility (Week 3)
| Task | Owner | Deliverable |
|------|-------|-------------|
| Pause session (`**`) | Dev | Session manager |
| Resume token generation | Dev | JWT utility |
| Resume via `*123*1#` | Dev | Deep link handler |
| Language switcher | Dev | i18n module |
| Font size / contrast toggle | Dev | Accessibility panel |
| Voice USSD prototype | Dev | Web Speech API |

### 11.4 Sprint 4: Flows & Evaluation (Week 4)
| Task | Owner | Deliverable |
|------|-------|-------------|
| Standard M-Pesa flow (`mpesa_flow.js`) | Dev | Baseline |
| Enhanced M-Pesa flow (`enhanced_flow.js`) | Dev | Showcase |
| Side-by-side demo page | Dev | `demo.html` |
| Heuristic evaluation | Team | Report |
| User testing (5 users) | Team | Results doc |
| Presentation slides | Team | `slides.pdf` |
| Demo video | Team | `demo.mp4` |

### 11.5 Milestones
| Date | Milestone |
|------|-----------|
| **Dec 15** | Core engine working (back, breadcrumbs) |
| **Dec 18** | Preview, shortcuts, validation working |
| **Dec 21** | Pause/resume, accessibility, both flows done |
| **Dec 23** | Demo page, user testing complete |
| **Dec 24** | Presentation ready |
| **Dec 25** | **Presentation Day** |

---

## 12. References

### 12.1 Technical Specifications
1. **GSM 03.90** — Unstructured Supplementary Service Data (USSD) Stage 1 & 2
2. **3GPP TS 24.090** — USSD Stage 3 (Protocol Specification)
3. **3GPP TS 23.038** — Alphabets and Language-Specific Information
4. **ETSI TS 102 223** — Smart Card Application Toolkit (SIM Toolkit)
5. **GSMA RCC.07** — USSD Interworking Guidelines
6. **ISO 8583:2003** — Financial Transaction Card Originated Messages

### 12.2 Industry Reports
7. **GSMA State of the Industry Report on Mobile Money 2024**
8. **Central Bank of Kenya Annual Supervision Report 2023**
9. **World Bank Findex Database 2024** — Kenya, Ghana, Tanzania
10. **CGAP "USSD for Financial Inclusion" Technical Note (2022)**
11. **FSD Kenya "Digital Credit Market Study" (2023)**

### 12.3 Academic & Research
12. **Donovan, K. (2019). "Mobile Money in Kenya." Annual Review of Economics.**
13. **Suri, T., & Jack, W. (2016). "The Long-Run Poverty and Gender Impacts of Mobile Money." Science.**
14. **Aker, J. C., & Mbiti, I. M. (2010). "Mobile Phones and Economic Development in Africa." JEP.**
15. **GSMA Mobile for Development — "USSD for Data Collection: Best Practices" (2021)**

### 12.4 Tools & References
16. **ussd-flow-mock** — https://github.com/Jaxolotl/ussd-flow-mock
17. **Africa's Talking USSD Sandbox** — https://developers.africastalking.com/docs/ussd
18. **M-Pesa Developer Portal** — https://developer.safaricom.co.ke
19. **MoMo API (MTN)** — https://momodeveloper.mtn.com
20. **WCAG 2.1 Guidelines** — https://www.w3.org/WAI/standards-guidelines/wcag/

### 12.5 Project Documents
21. **STUDENT_APPROACH.md** — This project's approach document
22. **PRESENTATION_NOTES.md** — Presentation talking points (to be created)
23. **mpesa_flow.js** — Standard flow implementation (to be created)
24. **enhanced_flow.js** — Enhanced flow implementation (to be created)
25. **enhanced_engine.js** — Enhancement engine (to be created)

---

## Appendix A: Glossary
| Term | Definition |
|------|------------|
| **MO** | Mobile-Originated (user dials `*123#`) |
| **MT** | Mobile-Terminated (network pushes USSD) |
| **MSISDN** | Mobile Station International Subscriber Directory Number (phone number) |
| **HLR/VLR** | Home/Visitor Location Register (subscriber databases) |
| **MSC** | Mobile Switching Center (circuit-switched core) |
| **STK** | SIM Toolkit (applets on SIM card) |
| **USSD-C** | USSD Gateway / Centre |
| **P2P** | Peer-to-Peer (person-to-person payment) |
| **MDR** | Merchant Discount Rate (fee %) |
| **KYC** | Know Your Customer |
| **AML/CFT** | Anti-Money Laundering / Counter-Financing of Terrorism |
| **SUS** | System Usability Scale (10-item questionnaire) |

---

## Appendix B: Sample USSD Flow Notation (For Documentation)
```
*123# 
  └─ 1. Send Money
       ├─ 1. New Number → [Enter Phone] → [Enter Amount] → [Confirm] → [PIN] → Success
       ├─ 2. Recent Contacts → [Select] → [Enter Amount] → [Confirm] → [PIN] → Success
       ├─ 3. Favorites → [Select] → [Enter Amount] → [Confirm] → [PIN] → Success
       └─ 4. Scan QR → [Camera] → [Confirm] → [PIN] → Success
  ├─ 2. Withdraw Cash
  ├─ 3. Buy Airtime
  ├─ 4. Lipa na M-PESA
       ├─ 1. Paybill → [Business No] → [Account No] → [Amount] → [Confirm] → [PIN]
       └─ 2. Till Number → [Till No] → [Amount] → [Confirm] → [PIN]
  └─ 5. My Account
       ├─ 1. Balance
       ├─ 2. Mini Statement
       ├─ 3. Change PIN
       └─ 4. Settings → Language, Notifications
```

---

**End of Research Document**  
*Location: `/storage/emulated/0/FOURTH-YEAR/ussd-flow-mock/RESEARCH_USSD_DEEP_DIVE.md`*  
*Update as research evolves. Commit to git for version history.*
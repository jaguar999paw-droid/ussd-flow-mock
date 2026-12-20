# KADUNDA — business-model & "big factor" research brief

_Research date: 2026-12-20. Sources are linked inline. This is a strategy brief,
not a commitment to build._

## 1. What the evidence says

| Signal | Finding | Why it matters |
| --- | --- | --- |
| Device base | Kenya still has roughly **25–30 million feature phones** in use (feature-phone penetration ~56–57%) alongside ~53 million smartphones. ([Communications Authority of Kenya](https://ca.go.ke/demand-high-speed-internet-and-mobile-money-drives-kenyas-ict-growth-cyber-threats-rise)) | The "basic phone" user is not a niche. But the base is shrinking, so the product must serve a job, not nostalgia. |
| Payment behaviour | M-PESA has ~40m monthly active users; FY26 processed **46.4bn transactions**, of which **36.8% were kadogo micro-transactions**. Fewer than 10m users are primarily app-based — roughly **30m still rely on manual USSD**. ([Flux WP44](https://kenruto.fluximpact.org/blog/the-interface-tax), [Safaricom reporting](https://techweez.com/2026/05/07/safaricom-fy26-results/)) | The biggest addressable group is precisely the one your interface emulates. |
| Why USSD wins | Any GSM handset, zero data, resilient on patchy networks; the moat is the **agent network** and predictable fees, not pretty UI. ([FintechMarker](https://fintechmarker.com/m-pesa-why-old-school-ussd-still-wins-in-african-mobile-money)) | Do not try to "replace M-PESA". Build on top of its receipts and habits. |
| Hidden pain | A single M-PESA rail costs Kenya an estimated **~338m hours/year** in menu time, learning, typos and timeouts; the paper names learning/compliance/psychological costs. ([Flux WP44](https://kenruto.fluximpact.org/blog/the-interface-tax)) | The valuable product is the one that removes repeated menu/record-keeping burden. |
| Proven model | Brastorne reached **5m+ households** using SMS/USSD/IVR for agri-info, jobs and health, monetised via **MNO revenue share + small subscriptions**. ([Silicon Africa](https://siliconafrica.org/brastorne-turning-simple-feature-phones-into-tools)) | Basic-phone distribution works through telcos and institutions, not app stores. |
| Proven B2B2C | Kaduka lets SMEs record sales/stock "on any phone" and turns the record into bank credit (100+ SMEs, 3 bank pilots). ([Kaduka](https://kaduka.africa/)) | A locally kept record with trusted settlement is a monetisable wedge. |
| Name recognition | "Kaduda/Kadunda" is already a Kenyan word for a low-end phone — Telkom sold a KaiOS **Kaduda 4G** around KES 3,100. ([TechTrends KE](https://techtrendske.co.ke/2020/09/08/telkom-kenya-launches-a-4g-kaduda-smart-feature-phone-running-kaios)) | Free category recognition, but check trademark before commercial use. |

## 2. Diagnosis

KADUNDA today is an excellent **simulator**: boot animation, PIN, themes,
wallpapers, ringtones, chat, music, movies, file exchange, M-PESA flows, games.
But users do not adopt a *fake phone*. They adopt a tool that removes a real,
repeated, high-stakes cost. More themes and apps will improve the demo, not the
retention curve.

The "big factor" must be **one job done dramatically better than the status
quo for one identifiable group**, with a reason to come back tomorrow.

## 3. Recommended wedge: KADUNDA as the basic-phone money-record app

**Positioning:** *"Every shilling you send, remembered — on any phone, with no data."*

Turn the existing shell into a **Chama Ledger / Receipt Vault** that works
*with* M-PESA instead of pretending to be it:

1. User completes or rehearses a payment in the familiar KADUNDA flow.
2. The app auto-saves a structured receipt (who, amount, purpose, date, group).
3. Receipts are tagged to a person or group ("Chama", "Landlord", "School fees").
4. A single SMS summary can be exported to members or an institution.
5. Group members join by phone number; the running balance is visible offline.

**Why this wins:**

- It targets the 30m manual-USSD majority and their kadogo-frequency reality.
- It attacks the measured "interface tax" — specifically the compliance cost of
  re-entering details and the anxiety of lost proof.
- It fits the existing code: chat bubbles → group thread, contacts → members,
  calculator → settlement, M-PESA mock → receipt capture, settings/PIN → trust.
- It has a natural network effect: one member invites the rest of the chama by
  SMS; the group's record gets more valuable with every member.
- Local-first is a feature, not a constraint: the ledger survives no-data days.

**Business model:** freemium individual vault; **KES 200–500/month per group**
(or per SACCO/chama), MNO/SMS-gateway revenue share, and white-label licences to
SACCOs, schools, employers and county programs. Distribute through **agents and
institutions**, not the Play Store.

## 4. Alternative bets

| Bet | Strength | Weakness |
| --- | --- | --- |
| **USSD Studio** — sell this simulator as a flow-design/QA/training tool to banks, fintechs, telcos and agencies | Fastest path to revenue; your repo already compares baseline vs enhanced payment flows | Small market; no mass-user story |
| **KaiOS/PWA launcher preload** — license the shell to device vendors/telcos | Mass distribution; "Kadunda" name already means basic phone | Slow partnerships; needs real hardware/brand deals |
| **Offline entertainment hub** — music, games, wallpapers, radio | Sticky, shareable, cheap to build on current code | Weak willingness to pay; entertainment alone rarely drives daily utility |

Recommendation: use **USSD Studio as the cash engine** while the **Chama Ledger
is the growth engine**. Entertainment stays as the sticky layer inside the shell.

## 5. 90-day MVP

- Freeze new themes/apps. Cut to five screens: Home, Receipts, Groups, Settle,
  Settings.
- Add a `group` object, contribution ledger, SMS paste/parse of M-PESA receipts,
  offline search, and "export summary" via SMS.
- Keep PIN lock, status bar and local persistence — they already build trust.
- Pilot with **one chama/SACCO, ~30 users**, measured for four weeks.

**Validation targets:** ≥3 receipts saved in week 1; ≥60% weekly active in week
4; ≥5 members per group; ≥1 settlement/month; measured drop in time-to-reconcile.

## 6. Risks / honesty

- This is a **browser PWA**. It will not run on a KES 2,000 handset. To reach the
  real target you need a KaiOS build or an SMS/USSD companion service; keep the
  local-first core and make sync explicitly opt-in.
- Do not handle real M-PESA PINs or move money without a licence/partnership.
  Start with receipts and rehearsal only.
- "Kadunda/Kaduda" is associated with Telkom's handset brand — legal check before
  commercial use.
- Strict CSP (`connect-src 'none'`, no `eval`, no inline script/style) is a
  development guarantee; any product bridge must be a separate, explicit service.

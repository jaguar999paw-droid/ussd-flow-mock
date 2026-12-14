/**
 * MPESA FLOW — Standard USSD Simulation (Baseline)
 * 
 * Maps the actual *123# menu structure for Safaricom M-Pesa Kenya.
 * Based on public USSD flow observation (no proprietary APIs).
 * 
 * This is the BASELINE — no enhancements, no back navigation, no breadcrumbs.
 * Used to demonstrate current UX pain points before enhancement layer.
 * 
 * Author: [Your Name] — ACSC 477 Assignment
 * Date: December 2026
 */

// ============================================
// GLOBAL STATE
// ============================================
// NOTE: `session` is declared once in main.js and shared with the flow.
// Declaring it again here would throw "Identifier 'session' has already
// been declared" and break the whole page, so we deliberately do NOT
// re-declare it. In real USSD the gateway holds this state for ~180s.

// ============================================
// UTILITY FUNCTIONS
// ============================================

/**
 * Format phone number for display: 2547XXXXXXXX → 07XX XXX XXX
 */
function formatPhoneDisplay(phone) {
  if (!phone) return '';
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('254') && cleaned.length === 12) {
    return `0${cleaned.slice(3, 6)} ${cleaned.slice(6, 9)} ${cleaned.slice(9)}`;
  }
  if (cleaned.startsWith('07') && cleaned.length === 10) {
    return `${cleaned.slice(0, 4)} ${cleaned.slice(4, 7)} ${cleaned.slice(7)}`;
  }
  return phone;
}

/**
 * Format amount with commas: 5000 → 5,000
 */
function formatAmount(amount) {
  if (!amount) return '0';
  return amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * Calculate M-Pesa transaction fee (simplified 2024 rates)
 * Actual rates are tiered; this is approximate for demo
 */
function calculateFee(amount) {
  const amt = parseInt(amount) || 0;
  if (amt < 10) return 0;
  if (amt <= 100) return 0;
  if (amt <= 500) return 7;
  if (amt <= 1000) return 12;
  if (amt <= 1500) return 23;
  if (amt <= 2500) return 33;
  if (amt <= 3500) return 43;
  if (amt <= 5000) return 55;
  if (amt <= 7500) return 76;
  if (amt <= 10000) return 92;
  if (amt <= 15000) return 105;
  if (amt <= 20000) return 110;
  if (amt <= 35000) return 115;
  if (amt <= 50000) return 120;
  if (amt <= 150000) return 125; // Max per transaction
  return 125;
}

/**
 * Get recipient name from "directory" (simulated)
 * Real USSD: Gateway queries internal directory after phone entry
 */
function lookupRecipientName(phone) {
  const directory = {
    '254712345678': 'Mama Mary',
    '254722333444': 'John Kamau',
    '254733444555': 'Sarah Otieno',
    '254700111222': 'Peter Njoroge',
  };
  return directory[phone] || null;
}

/**
 * Validate Kenyan phone number formats
 */
function validatePhone(phone) {
  const cleaned = phone.replace(/\D/g, '');
  // 2547XXXXXXXX (12 digits) or 07XXXXXXXX (10 digits)
  return /^(2547\d{8}|07\d{8})$/.test(cleaned);
}

/**
 * Normalize phone to 2547XXXXXXXX format
 */
function normalizePhone(phone) {
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('07') && cleaned.length === 10) {
    return '254' + cleaned.slice(1);
  }
  if (cleaned.startsWith('2547') && cleaned.length === 12) {
    return cleaned;
  }
  return null;
}

// ============================================
// SCREEN 1: HOME MENU (*123#)
// ============================================
function displayHomeMenu() {
  session.currentScreen = 'home';
  return render({
    content: `M-PESA
${datasetToList(homeMenu)}`,
    dataset: homeMenu
  });
}

var homeMenu = [
  null, // Index 0 unused (menus start at 1)
  { title: "Send Money", confirm: displaySendMoneyMenu },
  { title: "Withdraw Cash", confirm: displayWithdrawCashMenu },
  { title: "Buy Airtime", confirm: displayBuyAirtimeMenu },
  { title: "Lipa na M-PESA", confirm: displayLipaNaMpesaMenu },
  { title: "My Account", confirm: displayMyAccountMenu },
  { title: "Loans & Savings", confirm: displayLoansSavingsMenu },
];

// ============================================
// SCREEN 2: SEND MONEY SUB-MENU
// ============================================
function displaySendMoneyMenu() {
  session.currentScreen = 'send_money_menu';
  return render({
    content: `Send Money
${datasetToList(sendMoneyMenu)}`,
    dataset: sendMoneyMenu
  });
}

var sendMoneyMenu = [
  null,
  { title: "To New Number", confirm: displayEnterRecipientPhone },
  { title: "To Recent Contacts", confirm: displayRecentContacts },
  { title: "To Favorites", confirm: displayFavorites },
  { title: "Scan QR Code", confirm: displayScanQR }, // Placeholder
];

// ============================================
// SCREEN 3: ENTER RECIPIENT PHONE (Free text input)
// ============================================
function displayEnterRecipientPhone() {
  session.currentScreen = 'enter_recipient_phone';
  return render({
    content: `Send Money
Enter phone number
(Format: 07XXXXXXXX or 2547XXXXXXXX)`,
    dataset: handleRecipientPhoneInput, // FUNCTION = free text input
    status: "answerStandby"
  });
}

/**
 * Handler for recipient phone input
 * In real USSD: Gateway captures input, validates, then calls next screen
 */
function handleRecipientPhoneInput() {
  // The engine calls this after user types digits and presses Send
  // Input is captured via the overlay; we retrieve it via global hook
  const rawInput = getLastUserInput(); // Defined in enhanced_engine.js (monkey-patch)
  const phone = normalizePhone(rawInput);
  
  if (!phone || !validatePhone(phone)) {
    return displayError("Invalid number. Use 07XXXXXXXX or 2547XXXXXXXX")
      .then(() => displayEnterRecipientPhone());
  }
  
  session.inputs.recipientPhone = phone;
  session.inputs.recipientName = lookupRecipientName(phone);
  
  return displayEnterAmount();
}

// ============================================
// SCREEN 4: ENTER AMOUNT (Free text input)
// ============================================
function displayEnterAmount() {
  session.currentScreen = 'enter_amount';
  const name = session.inputs.recipientName 
    ? `To: ${session.inputs.recipientName} (${formatPhoneDisplay(session.inputs.recipientPhone)})`
    : `To: ${formatPhoneDisplay(session.inputs.recipientPhone)}`;
  
  return render({
    content: `Send Money
${name}
Enter amount (KES)
Min: 10  Max: 150,000`,
    dataset: handleAmountInput,
    status: "answerStandby"
  });
}

function handleAmountInput() {
  const rawInput = getLastUserInput();
  const amount = parseInt(rawInput.replace(/\D/g, '')) || 0;
  
  if (amount < 10 || amount > 150000) {
    return displayError("Amount must be 10 - 150,000")
      .then(() => displayEnterAmount());
  }
  
  session.inputs.amount = amount;
  return displayConfirmDetails();
}

// ============================================
// SCREEN 5: CONFIRM DETAILS (Menu with options)
// ============================================
function displayConfirmDetails() {
  session.currentScreen = 'confirm_details';
  const { recipientPhone, recipientName, amount } = session.inputs;
  const fee = calculateFee(amount);
  const total = amount + fee;
  const name = recipientName 
    ? `${recipientName} (${formatPhoneDisplay(recipientPhone)})`
    : formatPhoneDisplay(recipientPhone);
  
  return render({
    content: `Confirm Transaction
──────────────────
To: ${name}
Amount: KES ${formatAmount(amount)}
Fee: KES ${formatAmount(fee)}
Total: KES ${formatAmount(total)}
──────────────────
${datasetToList(confirmOptions)}`,
    dataset: confirmOptions
  });
}

var confirmOptions = [
  null,
  { title: "Accept", confirm: displayEnterPIN },
  { title: "Change Amount", confirm: displayEnterAmount },
  { title: "Change Number", confirm: displayEnterRecipientPhone },
  { title: "Cancel", confirm: displayCancelled },
];

// ============================================
// SCREEN 6: ENTER PIN (Free text input - masked in real USSD)
// ============================================
function displayEnterPIN() {
  session.currentScreen = 'enter_pin';
  return render({
    content: `Enter M-PESA PIN
to confirm transaction`,
    dataset: handlePINInput,
    status: "answerStandby"
  });
}

function handlePINInput() {
  const rawInput = getLastUserInput();
  const pin = rawInput.replace(/\D/g, '');
  
  if (pin.length !== 4) {
    return displayError("PIN must be 4 digits")
      .then(() => displayEnterPIN());
  }
  
  session.inputs.pin = pin; // In real USSD: never stored, sent encrypted to HSM
  return displayProcessing();
}

// ============================================
// SCREEN 7: PROCESSING (Transition status)
// ============================================
function displayProcessing() {
  session.currentScreen = 'processing';
  return render({
    content: "Processing...\nPlease wait",
    status: "transition" // Shows spinner/overlay
  }).then(() => {
    // Simulate network latency (2-3 seconds typical)
    return new Promise(resolve => setTimeout(resolve, 2500));
  }).then(() => displaySuccess());
}

// ============================================
// SCREEN 8: SUCCESS (Final status)
// ============================================
function displaySuccess() {
  session.currentScreen = 'success';
  const { recipientPhone, recipientName, amount } = session.inputs;
  const fee = calculateFee(amount);
  const ref = generateRef();
  const bal = 42300 - amount - fee; // Mock balance

  const hasRecipient = recipientPhone && recipientPhone !== 'SELF';
  const destination = hasRecipient
    ? (recipientName ? `${recipientName} (${formatPhoneDisplay(recipientPhone)})` : formatPhoneDisplay(recipientPhone))
    : null;

  const body = destination
    ? `KES ${formatAmount(amount)} sent to\n${destination}`
    : `KES ${formatAmount(amount)} completed successfully`;

  return render({
    content: `Success!
${body}
Fee: KES ${formatAmount(fee)}
New Bal: KES ${formatAmount(bal)}
Ref: ${ref}
──────────────────
Thank you for using M-PESA`,
    status: "final"
  });
}

// ============================================
// OTHER MENU FLOWS (Placeholders - minimal implementation)
// ============================================

// --- WITHDRAW CASH ---
function displayWithdrawCashMenu() {
  session.currentScreen = 'withdraw_cash_menu';
  return render({
    content: `Withdraw Cash
${datasetToList(withdrawCashMenu)}`,
    dataset: withdrawCashMenu
  });
}

var withdrawCashMenu = [
  null,
  { title: "From Agent", confirm: displayWithdrawAgent },
  { title: "From ATM", confirm: displayWithdrawATM }, // Placeholder
];

function displayWithdrawATM() {
  session.currentScreen = 'withdraw_atm';
  return render({ content: "ATM Withdrawal\nComing soon", status: "final" });
}

function displayWithdrawAgent() {
  session.currentScreen = 'withdraw_agent';
  return render({
    content: `Withdraw from Agent
Enter Agent Number`,
    dataset: handleAgentNumberInput,
    status: "answerStandby"
  });
}

function handleAgentNumberInput() {
  const raw = getLastUserInput();
  session.inputs.agentNumber = raw.replace(/\D/g, '');
  return displayWithdrawAmount();
}

function displayWithdrawAmount() {
  return render({
    content: `Withdraw from Agent
Enter amount (KES)`,
    dataset: handleWithdrawAmountInput,
    status: "answerStandby"
  });
}

function handleWithdrawAmountInput() {
  const raw = getLastUserInput();
  const amt = parseInt(raw.replace(/\D/g, '')) || 0;
  if (amt < 50 || amt > 70000) {
    return displayError("Amount 50 - 70,000")
      .then(() => displayWithdrawAmount());
  }
  session.inputs.amount = amt;
  return displayWithdrawConfirm();
}

function displayWithdrawConfirm() {
  const fee = calculateFee(session.inputs.amount); // Simplified
  return render({
    content: `Withdraw KES ${formatAmount(session.inputs.amount)}
Agent: ${session.inputs.agentNumber}
Fee: KES ${formatAmount(fee)}
Total: KES ${formatAmount(session.inputs.amount + fee)}
${datasetToList(withdrawConfirmOptions)}`,
    dataset: withdrawConfirmOptions
  });
}

var withdrawConfirmOptions = [
  null,
  { title: "Accept", confirm: displayEnterPIN }, // Reuses PIN screen
  { title: "Cancel", confirm: displayCancelled },
];

// --- BUY AIRTIME ---
function displayBuyAirtimeMenu() {
  session.currentScreen = 'buy_airtime_menu';
  return render({
    content: `Buy Airtime
${datasetToList(buyAirtimeMenu)}`,
    dataset: buyAirtimeMenu
  });
}

var buyAirtimeMenu = [
  null,
  { title: "For My Number", confirm: displayAirtimeAmount },
  { title: "For Other Number", confirm: displayAirtimeOtherNumber },
];

function displayAirtimeAmount() {
  session.inputs.recipientPhone = 'SELF'; // Special marker
  return render({
    content: `Buy Airtime
Enter amount (KES)`,
    dataset: handleAirtimeAmountInput,
    status: "answerStandby"
  });
}

function handleAirtimeAmountInput() {
  const raw = getLastUserInput();
  const amt = parseInt(raw.replace(/\D/g, '')) || 0;
  if (amt < 10 || amt > 20000) {
    return displayError("Amount 10 - 20,000")
      .then(() => displayAirtimeAmount());
  }
  session.inputs.amount = amt;
  return displayAirtimeConfirm();
}

function displayAirtimeConfirm() {
  return render({
    content: `Buy Airtime KES ${formatAmount(session.inputs.amount)}
For: ${session.inputs.recipientPhone === 'SELF' ? 'My Number' : formatPhoneDisplay(session.inputs.recipientPhone)}
${datasetToList(airtimeConfirmOptions)}`,
    dataset: airtimeConfirmOptions
  });
}

var airtimeConfirmOptions = [
  null,
  { title: "Accept", confirm: displayEnterPIN },
  { title: "Cancel", confirm: displayCancelled },
];

function displayAirtimeOtherNumber() {
  return render({
    content: `Buy Airtime for Other
Enter phone number`,
    dataset: handleAirtimePhoneInput,
    status: "answerStandby"
  });
}

function handleAirtimePhoneInput() {
  const raw = getLastUserInput();
  const phone = normalizePhone(raw);
  if (!phone || !validatePhone(phone)) {
    return displayError("Invalid number")
      .then(() => displayAirtimeOtherNumber());
  }
  session.inputs.recipientPhone = phone;
  return displayAirtimeAmount();
}

// --- LIPA NA M-PESA ---
function displayLipaNaMpesaMenu() {
  session.currentScreen = 'lipa_menu';
  return render({
    content: `Lipa na M-PESA
${datasetToList(lipaMenu)}`,
    dataset: lipaMenu
  });
}

var lipaMenu = [
  null,
  { title: "Pay Bill", confirm: displayPayBillBusiness },
  { title: "Buy Goods", confirm: displayBuyGoodsTill },
];

function displayPayBillBusiness() {
  return render({
    content: `Pay Bill
Enter Business Number`,
    dataset: handleBusinessNumberInput,
    status: "answerStandby"
  });
}

function handleBusinessNumberInput() {
  const raw = getLastUserInput();
  session.inputs.businessNumber = raw.replace(/\D/g, '');
  return displayPayBillAccount();
}

function displayPayBillAccount() {
  return render({
    content: `Pay Bill
Business: ${session.inputs.businessNumber}
Enter Account Number`,
    dataset: handleAccountNumberInput,
    status: "answerStandby"
  });
}

function handleAccountNumberInput() {
  const raw = getLastUserInput();
  session.inputs.accountNumber = raw;
  return displayPayBillAmount();
}

function displayPayBillAmount() {
  return render({
    content: `Pay Bill
Business: ${session.inputs.businessNumber}
Account: ${session.inputs.accountNumber}
Enter amount (KES)`,
    dataset: handlePayBillAmountInput,
    status: "answerStandby"
  });
}

function handlePayBillAmountInput() {
  const raw = getLastUserInput();
  const amt = parseInt(raw.replace(/\D/g, '')) || 0;
  if (amt < 10) {
    return displayError("Min amount 10")
      .then(() => displayPayBillAmount());
  }
  session.inputs.amount = amt;
  return displayPayBillConfirm();
}

function displayPayBillConfirm() {
  const fee = calculateFee(session.inputs.amount);
  return render({
    content: `Pay Bill KES ${formatAmount(session.inputs.amount)}
To: ${session.inputs.businessNumber}
Acc: ${session.inputs.accountNumber}
Fee: KES ${formatAmount(fee)}
${datasetToList(payBillConfirmOptions)}`,
    dataset: payBillConfirmOptions
  });
}

var payBillConfirmOptions = [
  null,
  { title: "Accept", confirm: displayEnterPIN },
  { title: "Cancel", confirm: displayCancelled },
];

function displayBuyGoodsTill() {
  return render({
    content: `Buy Goods (Till)
Enter Till Number`,
    dataset: handleTillNumberInput,
    status: "answerStandby"
  });
}

function handleTillNumberInput() {
  const raw = getLastUserInput();
  session.inputs.tillNumber = raw.replace(/\D/g, '');
  return displayTillAmount();
}

function displayTillAmount() {
  return render({
    content: `Buy Goods
Till: ${session.inputs.tillNumber}
Enter amount (KES)`,
    dataset: handleTillAmountInput,
    status: "answerStandby"
  });
}

function handleTillAmountInput() {
  const raw = getLastUserInput();
  const amt = parseInt(raw.replace(/\D/g, '')) || 0;
  if (amt < 10) {
    return displayError("Min amount 10")
      .then(() => displayTillAmount());
  }
  session.inputs.amount = amt;
  return displayTillConfirm();
}

function displayTillConfirm() {
  const fee = calculateFee(session.inputs.amount);
  return render({
    content: `Pay Till KES ${formatAmount(session.inputs.amount)}
Till: ${session.inputs.tillNumber}
Fee: KES ${formatAmount(fee)}
${datasetToList(tillConfirmOptions)}`,
    dataset: tillConfirmOptions
  });
}

var tillConfirmOptions = [
  null,
  { title: "Accept", confirm: displayEnterPIN },
  { title: "Cancel", confirm: displayCancelled },
];

// --- MY ACCOUNT ---
function displayMyAccountMenu() {
  session.currentScreen = 'my_account_menu';
  return render({
    content: `My Account
${datasetToList(myAccountMenu)}`,
    dataset: myAccountMenu
  });
}

var myAccountMenu = [
  null,
  { title: "Check Balance", confirm: displayBalance },
  { title: "Mini Statement", confirm: displayMiniStatement },
  { title: "Change PIN", confirm: displayChangePINMenu },
  { title: "Manage M-PESA", confirm: displayManageMpesa },
];

function displayBalance() {
  return render({
    content: `M-PESA Balance
KES 42,300.00
${datasetToList(backOnlyOptions)}`,
    status: "final"
  });
}

function displayMiniStatement() {
  return render({
    content: `Mini Statement
1. KES 5,000 Sent to 0712...
   Ref: NLK123 | Bal: 42,300
2. KES 1,200 Pay Bill KPLC
   Ref: NLK122 | Bal: 47,300
3. KES 500 Airtime
   Ref: NLK121 | Bal: 48,500
${datasetToList(backOnlyOptions)}`,
    status: "final"
  });
}

function displayChangePINMenu() {
  return render({
    content: `Change PIN
${datasetToList(changePINOptions)}`,
    dataset: changePINOptions
  });
}

var changePINOptions = [
  null,
  { title: "Old PIN → New PIN", confirm: displayChangePINOld },
  { title: "Forgot PIN", confirm: displayForgotPIN },
];

function displayChangePINOld() {
  return render({
    content: `Enter Old PIN`,
    dataset: handleOldPINInput,
    status: "answerStandby"
  });
}

function handleOldPINInput() {
  const raw = getLastUserInput();
  if (raw.length !== 4) {
    return displayError("PIN must be 4 digits")
      .then(() => displayChangePINOld());
  }
  return displayChangePINNew();
}

function displayChangePINNew() {
  return render({
    content: `Enter New PIN`,
    dataset: handleNewPINInput,
    status: "answerStandby"
  });
}

function handleNewPINInput() {
  const raw = getLastUserInput();
  if (raw.length !== 4) {
    return displayError("PIN must be 4 digits")
      .then(() => displayChangePINNew());
  }
  return displayConfirmNewPIN();
}

function displayConfirmNewPIN() {
  return render({
    content: `Confirm New PIN`,
    dataset: handleConfirmPINInput,
    status: "answerStandby"
  });
}

function handleConfirmPINInput() {
  const raw = getLastUserInput();
  if (raw.length !== 4) {
    return displayError("PIN must be 4 digits")
      .then(() => displayConfirmNewPIN());
  }
  return render({
    content: `PIN Changed Successfully`,
    status: "final"
  });
}

function displayForgotPIN() {
  return render({
    content: `Forgot PIN
Contact Customer Care
Dial 100 (Prepay) or 200 (Postpay)`,
    status: "final"
  });
}

function displayManageMpesa() {
  return render({
    content: `Manage M-PESA
1. Update Customer Info
2. M-PESA Settings
3. Unregister
${datasetToList(backOnlyOptions)}`,
    status: "final"
  });
}

// --- LOANS & SAVINGS ---
function displayLoansSavingsMenu() {
  session.currentScreen = 'loans_savings_menu';
  return render({
    content: `Loans & Savings
${datasetToList(loansSavingsMenu)}`,
    dataset: loansSavingsMenu
  });
}

var loansSavingsMenu = [
  null,
  { title: "Fuliza M-PESA", confirm: displayFuliza },
  { title: "M-Shwari", confirm: displayMShwari },
  { title: "KCB M-PESA", confirm: displayKCB },
];

function displayFuliza() {
  return render({ content: "Fuliza: Overdraft service\nLimit: KES 5,000\nDial *234# for details", status: "final" });
}
function displayMShwari() {
  return render({ content: "M-Shwari: Save & Borrow\nWith NCBA Bank\nDial *234# for details", status: "final" });
}
function displayKCB() {
  return render({ content: "KCB M-PESA: Save & Borrow\nWith KCB Bank\nDial *234# for details", status: "final" });
}

// --- RECENT CONTACTS & FAVORITES (Placeholders) ---
function displayRecentContacts() {
  return render({
    content: `Recent Contacts
1. Mama Mary - 0712 345 678
2. John Kamau - 0722 333 444
3. Sarah Otieno - 0733 444 555
${datasetToList(recentContactOptions)}`,
    dataset: recentContactOptions
  });
}

var recentContactOptions = [
  null,
  { title: "1. Mama Mary", confirm: () => { session.inputs.recipientPhone = '254712345678'; session.inputs.recipientName = 'Mama Mary'; return displayEnterAmount(); }},
  { title: "2. John Kamau", confirm: () => { session.inputs.recipientPhone = '254722333444'; session.inputs.recipientName = 'John Kamau'; return displayEnterAmount(); }},
  { title: "3. Sarah Otieno", confirm: () => { session.inputs.recipientPhone = '254733444555'; session.inputs.recipientName = 'Sarah Otieno'; return displayEnterAmount(); }},
  { title: "Back", confirm: displaySendMoneyMenu },
];

function displayFavorites() {
  return render({
    content: `Favorites
1. Peter Njoroge - 0700 111 222
${datasetToList(favoritesOptions)}`,
    dataset: favoritesOptions
  });
}

var favoritesOptions = [
  null,
  { title: "1. Peter Njoroge", confirm: () => { session.inputs.recipientPhone = '254700111222'; session.inputs.recipientName = 'Peter Njoroge'; return displayEnterAmount(); }},
  { title: "Add Favorite", confirm: displayEnterRecipientPhone },
  { title: "Back", confirm: displaySendMoneyMenu },
];

function displayScanQR() {
  return render({ content: "Scan QR Code\nFeature coming soon", status: "final" });
}

// --- UTILITY SCREENS ---
function displayCancelled() {
  return render({
    content: "Transaction cancelled",
    status: "final"
  });
}

function displayError(message) {
  // Route through the engine's proper error overlay (shown ~2s, then caller re-renders)
  return showError(message);
}

// Back-only option for final screens
var backOnlyOptions = [
  null,
  { title: "Back to Menu", confirm: displayHomeMenu },
];

// ============================================
// HELPER: Generate mock transaction reference
// ============================================
function generateRef() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let ref = 'NLK';
  for (let i = 0; i < 7; i++) {
    ref += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return ref;
}

/**
 * ============================================
 * USSD CHARACTERISTICS DOCUMENTATION
 * (Observed during flow implementation)
 * ============================================
 * 
 * MEMORY MANAGEMENT:
 * - Gateway holds session state per MSISDN for ~180 seconds
 * - State includes: current menu, user inputs, timeout timer
 * - NO client-side persistence - session dies on timeout/call drop
 * - Our simulation: `session` object in memory (lost on page refresh)
 * - Real USSD: SS7/MAP signaling - state in HLR/VLR/MSC
 * - Capacity: ~1M concurrent sessions per gateway node
 * 
 * PRIVACY:
 * - Transport: SS7 (trusted network, no encryption over air)
 * - Vulnerable to SS7 interception (nation-state actors)
 * - PIN: Never stored, sent to HSM for verification
 * - MSISDN exposed to every service provider
 * - Transaction logs retained 7+ years (regulatory)
 * - No end-to-end encryption in standard USSD
 * - Enhancement layer: Can add client-side encryption for resume tokens
 * 
 * EFFICIENCY:
 * - 182 chars max per message (GSM 7-bit encoding)
 * - ~2-3 seconds round-trip per screen (radio + core + app)
 * - Keypad-only input: 1 char per keypress (multi-tap for text)
 * - Menu navigation: 1 keypress per level
 * - Typical P2P: 6 screens × 2s = 12s network + 30s user = 42s total
 * - Bandwidth: Minimal (signaling channel, not voice/data)
 * - Battery: Negligible (no data radio, only signaling)
 * 
 * INTERACTIVITY:
 * - Request-response only (no push without MT USSD)
 * - No rich UI: text only, monospace, no images
 * - No back navigation (critical UX gap)
 * - No progress indication
 * - No input preview/validation
 * - Session timeout = hard stop (no warning)
 * - Single-threaded: one flow at a time per MSISDN
 * - Error recovery: restart from *123#
 * 
 * SPEED:
 * - Network latency: 1-3s per request (2G/3G signaling)
 * - Gateway processing: <100ms per screen
 * - User think time: 10-30s per screen (dominant factor)
 * - Total transaction: 60-120s typical
 * - Timeout: 180s absolute (configurable per MNO)
 * - Optimization: Pre-load menus, cache directory lookups
 * - MT USSD (push): <1s delivery for OTP/alerts
 */

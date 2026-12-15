/**
 * MPESA FLOW — Enhanced (streamlined payment methodology)
 * ==========================================================
 * Design goals
 *  - Mimic the real *123# / *334# prompt rhythm: one prompt at a time,
 *    one keypress per menu choice, no decorative steps.
 *  - Collect the minimum needed to complete a payment:
 *      P2P        : recipient + amount + PIN
 *      PayBill    : business + account + amount + PIN
 *      Buy Goods  : till + amount + PIN
 *      Airtime    : number (optional) + amount + PIN
 *      Withdraw   : agent + amount + PIN
 *      Fuliza     : amount + PIN
 *    The old separate "Confirm Transaction" menu is gone: the confirmation
 *    is folded into the PIN prompt, exactly like a real USSD push.
 *  - Payment shortcuts replace whole menu levels:
 *      *1 Fuliza   *2 PayBill   *3 Till   *4 Repeat last payment
 *  - Only non-sensitive fields are remembered. The PIN lives in memory for
 *    one render cycle and is never written to storage or copied.
 *
 * Depends on main.js (render, session, EnhancementEngine, helpers).
 */

var DIV = '──────────────────';
var BASE_BALANCE = 42300;

function pushScreen(id, label, params, shortcuts) {
  EnhancementEngine.pushScreen(id, label, params || {}, shortcuts || []);
}

function refresh(displayFn) {
  try { EnhancementEngine.popScreen(); } catch (e) { /* first screen */ }
  return displayFn();
}

function mockBalance(debited) {
  return Math.max(0, BASE_BALANCE - (parseInt(debited, 10) || 0));
}

// ============================================
// HOME MENU + PAYMENT SHORTCUTS
// ============================================
function displayHomeMenu() {
  pushScreen('home', 'M-PESA');
  return render({
    content: `M-PESA
${datasetToList(homeMenu)}

Shortcuts
*1 Fuliza   *2 PayBill   *3 Till
*4 Repeat last payment`,
    dataset: homeMenu
  });
}

var homeMenu = [
  null,
  { title: "Send Money", confirm: displayEnterRecipientPhone },
  { title: "Withdraw Cash", confirm: displayWithdrawCashMenu },
  { title: "Buy Airtime", confirm: displayBuyAirtimeMenu },
  { title: "Lipa na M-PESA", confirm: displayLipaNaMpesaMenu },
  { title: "My Account", confirm: displayMyAccountMenu },
  { title: "Loans & Savings", confirm: displayLoansSavingsMenu },
  { title: "Settings", confirm: displaySettingsMenu },
  { title: "KADUNDA (extras)", confirm: openKadundaMode },
];

function openKadundaMode() {
  window.location.href = 'kadunda.html';
}

// ============================================
// SETTINGS (accessibility + data)
// ============================================
function displaySettingsMenu() {
  pushScreen('settings', 'Settings');
  const acc = EnhancementEngine.getAccessibility();
  return render({
    content: `Settings
${DIV}
Language: ${acc.language === 'en' ? 'English' : 'Kiswahili'}
Font: ${acc.fontSize}
Contrast: ${acc.highContrast ? 'On' : 'Off'}
Voice: ${acc.voiceEnabled ? 'On' : 'Off'}
${DIV}
${datasetToList(settingsMenu)}`,
    dataset: settingsMenu
  });
}

var settingsMenu = [
  null,
  { title: "Toggle Language", confirm: toggleLanguage },
  { title: "Cycle Font Size", confirm: cycleFontSize },
  { title: "Toggle High Contrast", confirm: toggleHighContrast },
  { title: "Toggle Voice", confirm: toggleVoice },
  { title: "Clear Saved Data", confirm: confirmClearData },
];

function toggleLanguage() {
  const acc = EnhancementEngine.getAccessibility();
  EnhancementEngine.setLanguage(acc.language === 'en' ? 'sw' : 'en');
  displaySettingsMenu();
}

function cycleFontSize() {
  const acc = EnhancementEngine.getAccessibility();
  const sizes = ['small', 'normal', 'large'];
  const next = sizes[(sizes.indexOf(acc.fontSize) + 1) % sizes.length];
  EnhancementEngine.setFontSize(next);
  displaySettingsMenu();
}

function toggleHighContrast() {
  EnhancementEngine.toggleHighContrast();
  displaySettingsMenu();
}

function toggleVoice() {
  EnhancementEngine.toggleVoice();
  displaySettingsMenu();
}

function confirmClearData() {
  pushScreen('clear_data', 'Clear Data');
  render({
    content: `Clear saved data?
${DIV}
Recent contacts, favourite amounts,
last payment and accessibility
settings will be erased.
${DIV}
${datasetToList(clearDataOptions)}`,
    dataset: clearDataOptions
  });
}

var clearDataOptions = [
  null,
  { title: "Yes, clear", confirm: clearAllData },
  { title: "Cancel", confirm: () => refresh(displaySettingsMenu) },
];

function clearAllData() {
  const prefs = EnhancementEngine.getUserPrefs();
  prefs.lastRecipient = null;
  prefs.recentContacts = [];
  prefs.favoriteAmounts = [];
  prefs.lastTransaction = null;
  try {
    sessionStorage.clear();
    localStorage.removeItem('ussd_prefs_v1');
    localStorage.removeItem('ussd_access_v1');
  } catch (e) { /* ignore */ }
  showToast('Saved data cleared');
  EnhancementEngine.clearStack();
  displayHomeMenu();
}

// ============================================
// SEND MONEY — 3 inputs, no confirm level
// ============================================
function displayEnterRecipientPhone() {
  pushScreen('enter_recipient_phone', 'Enter Phone', {}, ['*4']);
  const last = EnhancementEngine.getLastRecipient();
  const hint = last ? `\n*4: repeat last payment` : '';
  return render({
    content: `Send Money
Enter phone number
0: Recent contacts
(07XXXXXXXX / +2547XXXXXXXX)${hint}`,
    dataset: handleRecipientPhoneInput,
    status: "answerStandby"
  });
}

function handleRecipientPhoneInput() {
  const raw = String(getLastUserInput() || '').trim();

  if (raw === '0') {
    return displayRecentContacts();
  }

  const phone = EnhancementEngine.enhanceInput('enter_recipient_phone', raw);
  const validation = EnhancementEngine.validateInput('enter_recipient_phone', phone);
  if (!validation.valid) {
    return displayError(validation.errors[0]).then(() => refresh(displayEnterRecipientPhone));
  }

  session.inputs.recipientPhone = phone;
  session.inputs.recipientName = lookupRecipientName(phone);
  return displayEnterAmount();
}

function displayRecentContacts() {
  pushScreen('recent_contacts', 'Recent Contacts');
  const recent = EnhancementEngine.getUserPrefs().recentContacts || [];
  const menu = [null];

  recent.slice(0, 5).forEach((c) => {
    menu.push({
      title: `${c.name || 'Contact'} · ${formatPhoneDisplay(c.phone)}`,
      confirm: () => {
        session.inputs.recipientPhone = c.phone;
        session.inputs.recipientName = c.name || lookupRecipientName(c.phone);
        return displayEnterAmount();
      },
    });
  });

  if (!recent.length) {
    menu.push({ title: "No saved contacts yet", confirm: () => refresh(displayEnterRecipientPhone) });
  }

  menu.push({ title: "Enter a new number", confirm: () => refresh(displayEnterRecipientPhone) });

  return render({
    content: `Recent Contacts
${datasetToList(menu)}`,
    dataset: menu
  });
}

function displayEnterAmount() {
  pushScreen('enter_amount', 'Enter Amount', {}, ['*4']);
  const { recipientPhone, recipientName } = session.inputs;
  const name = recipientName
    ? `${recipientName} (${formatPhoneDisplay(recipientPhone)})`
    : formatPhoneDisplay(recipientPhone);

  return render({
    content: `Send Money
To: ${name}
Enter amount (KES)
Min 10 · Max 150,000`,
    dataset: handleAmountInput,
    status: "answerStandby"
  });
}

function handleAmountInput() {
  const rawInput = getLastUserInput();
  const amount = EnhancementEngine.enhanceInput('enter_amount', rawInput);
  const validation = EnhancementEngine.validateInput('enter_amount', amount);
  if (!validation.valid) {
    return displayError(validation.errors[0]).then(() => refresh(displayEnterAmount));
  }

  session.inputs.amount = parseInt(amount, 10);
  session.tx = buildSendTx(session.inputs.amount);
  return displayReviewPIN();
}

// ============================================
// WITHDRAW CASH
// ============================================
function displayWithdrawCashMenu() {
  pushScreen('withdraw_cash_menu', 'Withdraw Cash');
  return render({
    content: `Withdraw Cash
${datasetToList(withdrawCashMenu)}`,
    dataset: withdrawCashMenu
  });
}

var withdrawCashMenu = [
  null,
  { title: "From Agent", confirm: displayWithdrawAgent },
  { title: "From ATM", confirm: displayWithdrawATM },
];

function displayWithdrawATM() {
  pushScreen('withdraw_atm', 'ATM');
  return render({ content: "ATM Withdrawal\nNot available in this demo\n*9: Main menu", status: "final" });
}

function displayWithdrawAgent() {
  pushScreen('withdraw_agent', 'Agent Number');
  return render({
    content: `Withdraw from Agent
Enter Agent Number
(5–7 digits)`,
    dataset: handleAgentNumberInput,
    status: "answerStandby"
  });
}

function handleAgentNumberInput() {
  const raw = String(getLastUserInput() || '').replace(/\D/g, '');
  if (raw.length < 5 || raw.length > 7) {
    return displayError('Enter a valid agent number').then(() => refresh(displayWithdrawAgent));
  }
  session.inputs.agentNumber = raw;
  return displayWithdrawAmount();
}

function displayWithdrawAmount() {
  pushScreen('enter_amount_withdraw', 'Enter Amount');
  return render({
    content: `Withdraw from Agent
Agent: ${session.inputs.agentNumber}
Enter amount (KES)
Min 50 · Max 70,000`,
    dataset: handleWithdrawAmountInput,
    status: "answerStandby"
  });
}

function handleWithdrawAmountInput() {
  const raw = getLastUserInput();
  const amount = EnhancementEngine.enhanceInput('enter_amount_withdraw', raw);
  const amt = parseInt(amount, 10) || 0;
  if (amt < 50 || amt > 70000) {
    return displayError('Amount must be 50 - 70,000').then(() => refresh(displayWithdrawAmount));
  }
  session.inputs.amount = amt;
  session.tx = buildWithdrawTx(amt);
  return displayReviewPIN();
}

// ============================================
// BUY AIRTIME
// ============================================
function displayBuyAirtimeMenu() {
  pushScreen('buy_airtime_menu', 'Buy Airtime');
  return render({
    content: `Buy Airtime
${datasetToList(buyAirtimeMenu)}`,
    dataset: buyAirtimeMenu
  });
}

var buyAirtimeMenu = [
  null,
  { title: "For My Number", confirm: () => { session.inputs.recipientPhone = 'SELF'; session.inputs.recipientName = null; return displayAirtimeAmount(); } },
  { title: "For Other Number", confirm: displayAirtimeOtherNumber },
];

function displayAirtimeAmount() {
  if (!session.inputs.recipientPhone) session.inputs.recipientPhone = 'SELF';
  pushScreen('enter_amount_airtime', 'Enter Amount');
  const target = session.inputs.recipientPhone === 'SELF'
    ? 'My number'
    : formatPhoneDisplay(session.inputs.recipientPhone);
  return render({
    content: `Buy Airtime
For: ${target}
Enter amount (KES)
Min 10 · Max 20,000`,
    dataset: handleAirtimeAmountInput,
    status: "answerStandby"
  });
}

function handleAirtimeAmountInput() {
  const raw = getLastUserInput();
  const amount = EnhancementEngine.enhanceInput('enter_amount_airtime', raw);
  const amt = parseInt(amount, 10) || 0;
  if (amt < 10 || amt > 20000) {
    return displayError('Amount must be 10 - 20,000').then(() => refresh(displayAirtimeAmount));
  }
  session.inputs.amount = amt;
  session.tx = buildAirtimeTx(amt);
  return displayReviewPIN();
}

function displayAirtimeOtherNumber() {
  pushScreen('enter_recipient_phone_airtime', 'Enter Phone');
  return render({
    content: `Buy Airtime
Enter phone number
(07XXXXXXXX / 2547XXXXXXXX)`,
    dataset: handleAirtimePhoneInput,
    status: "answerStandby"
  });
}

function handleAirtimePhoneInput() {
  const raw = getLastUserInput();
  const phone = EnhancementEngine.enhanceInput('enter_recipient_phone_airtime', raw);
  const validation = EnhancementEngine.validateInput('enter_recipient_phone_airtime', phone);
  if (!validation.valid) {
    return displayError(validation.errors[0]).then(() => refresh(displayAirtimeOtherNumber));
  }
  session.inputs.recipientPhone = phone;
  session.inputs.recipientName = lookupRecipientName(phone);
  return displayAirtimeAmount();
}

// ============================================
// LIPA NA M-PESA (PayBill + Till)
// ============================================
function displayLipaNaMpesaMenu() {
  pushScreen('lipa_menu', 'Lipa na M-PESA');
  return render({
    content: `Lipa na M-PESA
${datasetToList(lipaMenu)}`,
    dataset: lipaMenu
  });
}

var lipaMenu = [
  null,
  { title: "Pay Bill", confirm: displayPayBillBusiness },
  { title: "Buy Goods (Till)", confirm: displayBuyGoodsTill },
];

// --- PayBill: business → account → amount → PIN ---
function displayPayBillBusiness() {
  pushScreen('paybill_business', 'Business Number');
  return render({
    content: `Pay Bill
Enter Business Number
(e.g. 888880 KPLC)`,
    dataset: handleBusinessNumberInput,
    status: "answerStandby"
  });
}

function handleBusinessNumberInput() {
  const raw = String(getLastUserInput() || '').replace(/\D/g, '');
  if (raw.length < 5 || raw.length > 7) {
    return displayError('Business number must be 5 - 7 digits').then(() => refresh(displayPayBillBusiness));
  }
  session.inputs.businessNumber = raw;
  return displayPayBillAccount();
}

function displayPayBillAccount() {
  pushScreen('paybill_account', 'Account Number');
  return render({
    content: `Pay Bill
Business: ${session.inputs.businessNumber}
Enter Account Number`,
    dataset: handleAccountNumberInput,
    status: "answerStandby"
  });
}

function handleAccountNumberInput() {
  const raw = String(getLastUserInput() || '').trim();
  if (raw.length < 3) {
    return displayError('Account number is too short').then(() => refresh(displayPayBillAccount));
  }
  session.inputs.accountNumber = raw;
  return displayPayBillAmount();
}

function displayPayBillAmount() {
  pushScreen('enter_amount_paybill', 'Enter Amount');
  return render({
    content: `Pay Bill
Business: ${session.inputs.businessNumber}
Account: ${session.inputs.accountNumber}
Enter amount (KES)
Min 10`,
    dataset: handlePayBillAmountInput,
    status: "answerStandby"
  });
}

function handlePayBillAmountInput() {
  const raw = getLastUserInput();
  const amount = EnhancementEngine.enhanceInput('enter_amount_paybill', raw);
  const amt = parseInt(amount, 10) || 0;
  if (amt < 10) {
    return displayError('Minimum amount is 10').then(() => refresh(displayPayBillAmount));
  }
  session.inputs.amount = amt;
  session.tx = buildPayBillTx(amt);
  return displayReviewPIN();
}

// --- Buy Goods (Till): till → amount → PIN ---
function displayBuyGoodsTill() {
  pushScreen('till_number', 'Till Number');
  return render({
    content: `Buy Goods (Till)
Enter Till Number
(5–7 digits)`,
    dataset: handleTillNumberInput,
    status: "answerStandby"
  });
}

function handleTillNumberInput() {
  const raw = String(getLastUserInput() || '').replace(/\D/g, '');
  if (raw.length < 5 || raw.length > 7) {
    return displayError('Till number must be 5 - 7 digits').then(() => refresh(displayBuyGoodsTill));
  }
  session.inputs.tillNumber = raw;
  return displayTillAmount();
}

function displayTillAmount() {
  pushScreen('enter_amount_till', 'Enter Amount');
  return render({
    content: `Buy Goods
Till: ${session.inputs.tillNumber}
Enter amount (KES)
Min 10`,
    dataset: handleTillAmountInput,
    status: "answerStandby"
  });
}

function handleTillAmountInput() {
  const raw = getLastUserInput();
  const amount = EnhancementEngine.enhanceInput('enter_amount_till', raw);
  const amt = parseInt(amount, 10) || 0;
  if (amt < 10) {
    return displayError('Minimum amount is 10').then(() => refresh(displayTillAmount));
  }
  session.inputs.amount = amt;
  session.tx = buildTillTx(amt);
  return displayReviewPIN();
}

// ============================================
// FULIZA (payment shortcut *1)
// ============================================
function startFuliza() {
  return displayFulizaMenu();
}

function displayFulizaMenu() {
  pushScreen('fuliza_menu', 'Fuliza');
  return render({
    content: `Fuliza M-PESA
${DIV}
Available: KES 1,200
Limit: KES 5,000
${DIV}
${datasetToList(fulizaMenu)}`,
    dataset: fulizaMenu
  });
}

var fulizaMenu = [
  null,
  { title: "Borrow", confirm: () => displayFulizaAmount('borrow') },
  { title: "Repay", confirm: () => displayFulizaAmount('repay') },
];

function displayFulizaAmount(mode) {
  session.inputs.fulizaMode = mode || session.inputs.fulizaMode || 'borrow';
  pushScreen('enter_amount_fuliza', session.inputs.fulizaMode === 'repay' ? 'Repay Fuliza' : 'Borrow Fuliza');
  const max = session.inputs.fulizaMode === 'repay' ? 5000 : 1200;
  return render({
    content: `Fuliza ${session.inputs.fulizaMode}
${DIV}
Max: KES ${formatAmount(max)}
Enter amount (KES)`,
    dataset: handleFulizaAmountInput,
    status: "answerStandby"
  });
}

function handleFulizaAmountInput() {
  const raw = getLastUserInput();
  const amount = EnhancementEngine.enhanceInput('enter_amount_fuliza', raw);
  const amt = parseInt(amount, 10) || 0;
  const max = session.inputs.fulizaMode === 'repay' ? 5000 : 1200;
  if (amt < 10 || amt > max) {
    return displayError(`Amount must be 10 - ${formatAmount(max)}`).then(() => refresh(displayFulizaAmount));
  }
  session.inputs.amount = amt;
  session.tx = buildFulizaTx(amt, session.inputs.fulizaMode);
  return displayReviewPIN();
}

// ============================================
// CONFIRM + PIN (single screen replaces the old confirm menu)
// ============================================
function displayReviewPIN(params = {}) {
  pushScreen('review_pin', 'Confirm & PIN', params);
  return showReviewPIN();
}

function showReviewPIN() {
  const tx = session.tx;
  if (!tx) {
    showToast('Nothing to confirm');
    return displayHomeMenu();
  }
  return render({
    content: `Confirm ${tx.title}
${DIV}
${tx.summary.join('\n')}
${DIV}
Enter M-PESA PIN`,
    dataset: handleReviewPINInput,
    status: "answerStandby"
  });
}

function handleReviewPINInput() {
  const rawInput = getLastUserInput();
  const pin = String(rawInput || '').replace(/\D/g, '');
  if (pin.length !== 4) {
    return displayError('PIN must be 4 digits').then(() => showReviewPIN());
  }
  session.inputs.pin = pin;
  return displayProcessing();
}

function displayProcessing() {
  pushScreen('processing', 'Processing');
  return render({
    content: "Processing...\nPlease wait",
    status: "transition"
  })
    .then(() => new Promise((resolve) => setTimeout(resolve, 1500)))
    .then(() => completeTransaction());
}

function completeTransaction() {
  const tx = session.tx;
  if (!tx) return displayHomeMenu();

  const ref = generateRef();
  session.inputs.pin = null; // never persist a PIN

  try { if (tx.remember) tx.remember(); } catch (e) { /* ignore */ }
  try { EnhancementEngine.saveLastTransaction(tx.serialize()); } catch (e) { /* ignore */ }

  EnhancementEngine.pushScreen('success', 'Done');
  return render({
    content: `${tx.buildSuccess(tx.fee, ref)}\nRef: ${ref}\n${DIV}\n*9 Home · *4 Repeat`,
    status: "final"
  });
}

// ============================================
// TRANSACTION BUILDERS
// ============================================

function buildSendTx(amount) {
  const phone = session.inputs.recipientPhone;
  const name = session.inputs.recipientName;
  const dest = name
    ? `${name} (${formatPhoneDisplay(phone)})`
    : formatPhoneDisplay(phone);
  const fee = calculateFee(amount);
  const total = amount + fee;

  return {
    type: 'send', title: 'Send Money', amount, fee, phone, name,
    summary: [
      `To: ${dest}`,
      `Amount: KES ${formatAmount(amount)}`,
      `Fee: KES ${formatAmount(fee)}`,
      `Total: KES ${formatAmount(total)}`,
    ],
    buildSuccess() {
      return `Success!\nKES ${formatAmount(amount)} sent to\n${dest}\nFee: KES ${formatAmount(fee)}\nBal: KES ${formatAmount(mockBalance(total))}`;
    },
    remember() {
      EnhancementEngine.saveLastRecipient(phone, name);
      EnhancementEngine.addFavoriteAmount(amount);
    },
    serialize() { return { type: 'send', phone, name, amount }; },
  };
}

function buildPayBillTx(amount) {
  const business = session.inputs.businessNumber;
  const account = session.inputs.accountNumber;
  const fee = calculateFee(amount);
  const total = amount + fee;

  return {
    type: 'paybill', title: 'Pay Bill', amount, fee, business, account,
    summary: [
      `Business: ${business}`,
      `Account: ${account}`,
      `Amount: KES ${formatAmount(amount)}`,
      `Fee: KES ${formatAmount(fee)}`,
      `Total: KES ${formatAmount(total)}`,
    ],
    buildSuccess() {
      return `Success!\nKES ${formatAmount(amount)} paid to\n${business} · Acc ${account}\nFee: KES ${formatAmount(fee)}\nBal: KES ${formatAmount(mockBalance(total))}`;
    },
    remember() { EnhancementEngine.addFavoriteAmount(amount); },
    serialize() { return { type: 'paybill', business, account, amount }; },
  };
}

function buildTillTx(amount) {
  const till = session.inputs.tillNumber;
  const fee = calculateFee(amount);
  const total = amount + fee;

  return {
    type: 'till', title: 'Buy Goods', amount, fee, till,
    summary: [
      `Till: ${till}`,
      `Amount: KES ${formatAmount(amount)}`,
      `Fee: KES ${formatAmount(fee)}`,
      `Total: KES ${formatAmount(total)}`,
    ],
    buildSuccess() {
      return `Success!\nKES ${formatAmount(amount)} paid to\nTill ${till}\nFee: KES ${formatAmount(fee)}\nBal: KES ${formatAmount(mockBalance(total))}`;
    },
    remember() { EnhancementEngine.addFavoriteAmount(amount); },
    serialize() { return { type: 'till', till, amount }; },
  };
}

function buildAirtimeTx(amount) {
  const phone = session.inputs.recipientPhone;
  const isSelf = phone === 'SELF';
  const dest = isSelf ? 'My number' : formatPhoneDisplay(phone);

  return {
    type: 'airtime', title: 'Buy Airtime', amount, fee: 0, phone,
    summary: [
      `For: ${dest}`,
      `Amount: KES ${formatAmount(amount)}`,
      `Fee: KES 0`,
      `Total: KES ${formatAmount(amount)}`,
    ],
    buildSuccess() {
      return `Success!\nAirtime KES ${formatAmount(amount)}\nfor ${dest}\nBal: KES ${formatAmount(mockBalance(amount))}`;
    },
    remember() { if (!isSelf) EnhancementEngine.saveLastRecipient(phone, session.inputs.recipientName); },
    serialize() { return { type: 'airtime', phone, name: session.inputs.recipientName, amount }; },
  };
}

function buildWithdrawTx(amount) {
  const agent = session.inputs.agentNumber;
  const fee = calculateFee(amount);
  const total = amount + fee;

  return {
    type: 'withdraw', title: 'Withdraw Cash', amount, fee, agent,
    summary: [
      `Agent: ${agent}`,
      `Amount: KES ${formatAmount(amount)}`,
      `Fee: KES ${formatAmount(fee)}`,
      `Total: KES ${formatAmount(total)}`,
    ],
    buildSuccess() {
      return `Success!\nWithdraw KES ${formatAmount(amount)}\nfrom Agent ${agent}\nFee: KES ${formatAmount(fee)}\nBal: KES ${formatAmount(mockBalance(total))}`;
    },
    serialize() { return { type: 'withdraw', agent, amount }; },
  };
}

function buildFulizaTx(amount, mode) {
  const borrow = mode !== 'repay';
  return {
    type: 'fuliza', title: borrow ? 'Borrow Fuliza' : 'Repay Fuliza', amount, fee: 0, mode,
    summary: [
      `${borrow ? 'Borrow' : 'Repay'}: KES ${formatAmount(amount)}`,
      `Limit: KES 5,000`,
      `Fee: KES 0`,
      `Total: KES ${formatAmount(amount)}`,
    ],
    buildSuccess() {
      return borrow
        ? `Success!\nFuliza KES ${formatAmount(amount)}\nborrowed\nAvailable: KES ${formatAmount(Math.max(0, 1200 - amount))}`
        : `Success!\nFuliza repayment\nKES ${formatAmount(amount)} received\nThank you`;
    },
    serialize() { return { type: 'fuliza', mode, amount }; },
  };
}

// ============================================
// PAYMENT SHORTCUTS
// ============================================
function startPaybill() {
  return displayPayBillBusiness();
}

function startTill() {
  return displayBuyGoodsTill();
}

function repeatLastPayment() {
  const last = EnhancementEngine.getLastTransaction();
  if (!last) {
    showToast('No previous payment to repeat');
    return displayHomeMenu();
  }

  try {
    switch (last.type) {
      case 'send':
        session.inputs.recipientPhone = last.phone;
        session.inputs.recipientName = last.name;
        session.tx = buildSendTx(last.amount);
        break;
      case 'paybill':
        session.inputs.businessNumber = last.business;
        session.inputs.accountNumber = last.account;
        session.tx = buildPayBillTx(last.amount);
        break;
      case 'till':
        session.inputs.tillNumber = last.till;
        session.tx = buildTillTx(last.amount);
        break;
      case 'airtime':
        session.inputs.recipientPhone = last.phone;
        session.inputs.recipientName = last.name;
        session.tx = buildAirtimeTx(last.amount);
        break;
      case 'withdraw':
        session.inputs.agentNumber = last.agent;
        session.tx = buildWithdrawTx(last.amount);
        break;
      case 'fuliza':
        session.inputs.fulizaMode = last.mode;
        session.tx = buildFulizaTx(last.amount, last.mode);
        break;
      default:
        showToast('No previous payment to repeat');
        return displayHomeMenu();
    }
    showToast('Repeating last payment');
    return displayReviewPIN();
  } catch (e) {
    return displayError('Could not repeat last payment');
  }
}

// ============================================
// MY ACCOUNT
// ============================================
function displayMyAccountMenu() {
  pushScreen('my_account_menu', 'My Account');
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
  pushScreen('balance', 'Balance');
  return render({
    content: `M-PESA Balance
KES 42,300.00
${DIV}
*9 Main Menu`,
    status: "final"
  });
}

function displayMiniStatement() {
  pushScreen('mini_statement', 'Mini Statement');
  return render({
    content: `Mini Statement
1. KES 5,000 Sent to 0712...
   Ref: NLK123 | Bal: 42,300
2. KES 1,200 Pay Bill KPLC
   Ref: NLK122 | Bal: 47,300
3. KES 500 Airtime
   Ref: NLK121 | Bal: 48,500
${DIV}
*9 Main Menu`,
    status: "final"
  });
}

function displayChangePINMenu() {
  pushScreen('change_pin_menu', 'Change PIN');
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
  pushScreen('enter_old_pin', 'Old PIN');
  return render({ content: "Enter Old PIN", dataset: handleOldPINInput, status: "answerStandby" });
}

function handleOldPINInput() {
  const pin = EnhancementEngine.enhanceInput('enter_old_pin', getLastUserInput());
  if (pin.length !== 4) {
    return displayError("PIN must be 4 digits").then(() => refresh(displayChangePINOld));
  }
  return displayChangePINNew();
}

function displayChangePINNew() {
  pushScreen('enter_new_pin', 'New PIN');
  return render({ content: "Enter New PIN", dataset: handleNewPINInput, status: "answerStandby" });
}

function handleNewPINInput() {
  const pin = EnhancementEngine.enhanceInput('enter_new_pin', getLastUserInput());
  if (pin.length !== 4) {
    return displayError("PIN must be 4 digits").then(() => refresh(displayChangePINNew));
  }
  return displayConfirmNewPIN();
}

function displayConfirmNewPIN() {
  pushScreen('enter_confirm_pin', 'Confirm PIN');
  return render({ content: "Confirm New PIN", dataset: handleConfirmPINInput, status: "answerStandby" });
}

function handleConfirmPINInput() {
  const pin = EnhancementEngine.enhanceInput('enter_confirm_pin', getLastUserInput());
  if (pin.length !== 4) {
    return displayError("PIN must be 4 digits").then(() => refresh(displayConfirmNewPIN));
  }
  return render({
    content: `PIN Changed Successfully\n${DIV}\n*9 Main Menu`,
    status: "final"
  });
}

function displayForgotPIN() {
  pushScreen('forgot_pin', 'Forgot PIN');
  render({
    content: `Forgot PIN
Contact Customer Care
Dial 100 (Prepay) or 200 (Postpay)`,
    status: "final"
  });
}

function displayManageMpesa() {
  pushScreen('manage_mpesa', 'Manage M-PESA');
  render({
    content: `Manage M-PESA
1. Update Customer Info
2. M-PESA Settings
3. Unregister
${DIV}
*9 Main Menu`,
    status: "final"
  });
}

// ============================================
// LOANS & SAVINGS
// ============================================
function displayLoansSavingsMenu() {
  pushScreen('loans_savings_menu', 'Loans & Savings');
  return render({
    content: `Loans & Savings
${datasetToList(loansSavingsMenu)}`,
    dataset: loansSavingsMenu
  });
}

var loansSavingsMenu = [
  null,
  { title: "Fuliza M-PESA", confirm: displayFulizaMenu },
  { title: "M-Shwari", confirm: displayMShwari },
  { title: "KCB M-PESA", confirm: displayKCB },
];

function displayMShwari() {
  pushScreen('mshwari', 'M-Shwari');
  render({ content: "M-Shwari: Save & Borrow\nWith NCBA Bank\nDial *234# for details", status: "final" });
}

function displayKCB() {
  pushScreen('kcb', 'KCB M-PESA');
  render({ content: "KCB M-PESA: Save & Borrow\nWith KCB Bank\nDial *234# for details", status: "final" });
}

// ============================================
// UTILITY
// ============================================
function displayCancelled() {
  render({ content: "Transaction cancelled", status: "final" });
}

function displayError(message) {
  return showError(message);
}

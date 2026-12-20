/**
 * MAIN ENGINE — Realistic USSD Client (v2)
 * ==========================================================
 * Replaces the original index.js input layer.
 *
 * Fixes:
 *  - Action pad buttons are actually wired (Back/Del/Clear/Send/Help/Menu)
 *  - Real input buffer with append, backspace (delete), clear and edit
 *  - Live formatting (phone: 0712 345 678, amount: 5,000, PIN: ••••)
 *  - Menu selection on a single keypress (authentic USSD behaviour)
 *  - Proper error handling (visible for 2s, then return to the field)
 *  - Physical keyboard support (0-9, * # Backspace Enter Esc Delete)
 *  - Green = OK/Send, Red = Back, on-screen Del/Clear
 *
 * Enhanced mode (window.APP_MODE === 'enhanced'):
 *  - Navigation stack + breadcrumbs + Back
 *  - Payment shortcuts: *1 Fuliza, *2 PayBill, *3 Till, *4 repeat last payment
 *  - Session shortcuts: * back, ** pause, *0 help, *9 home
 *  - Session pause/resume token
 *  - Accessibility (language, font size, contrast, voice)
 * ==========================================================
 */

/* global $ */

// Resolve the mode before anything renders. Kept as a data attribute so the
// pages can ship a strict CSP without inline scripts.
if (!window.APP_MODE) {
  const modeAttr = document.body && document.body.getAttribute('data-app-mode');
  window.APP_MODE = modeAttr || 'baseline';
}

function isEnhancedMode() {
  return window.APP_MODE === 'enhanced' || window.APP_MODE === 'kadunda';
}

function isMpesaEnhancedMode() {
  return window.APP_MODE === 'enhanced';
}

function appHomeLabel() {
  return window.APP_HOME_LABEL || (window.APP_MODE === 'kadunda' ? 'KADUNDA' : 'M-PESA');
}

// ============================================================
// GLOBAL STATE
// ============================================================

const session = {
  inputs: {
    recipientPhone: null,
    recipientName: null,
    amount: null,
    accountNumber: null,
    pin: null,
    businessNumber: null,
    tillNumber: null,
    agentNumber: null,
  },
  startTime: Date.now(),
};

let lastUserInput = '';

// Interaction state
let currentDataset = null;   // array (menu) or function (input)
let currentStatus = 'options';
let currentContent = '';
let inputBuffer = '';
let submitting = false;
let starPending = false;
let starBuffer = '';
let starTimer = null;

// ============================================================
// UTILITIES (shared by both flow files)
// ============================================================

function datasetToList(dataset = []) {
  return dataset
    .map((item, index) => item && `${index}: ${item.title}`)
    .filter(Boolean)
    .join('\n');
}

function formatPhoneDisplay(phone) {
  if (!phone) return '';
  const c = String(phone).replace(/\D/g, '');
  if (c.startsWith('254') && c.length === 12) {
    return `0${c.slice(3, 6)} ${c.slice(6, 9)} ${c.slice(9)}`;
  }
  if (c.startsWith('07') && c.length === 10) {
    return `${c.slice(0, 4)} ${c.slice(4, 7)} ${c.slice(7)}`;
  }
  return phone;
}

function formatAmount(amount) {
  if (amount === null || amount === undefined || amount === '') return '0';
  return String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function calculateFee(amount) {
  const amt = parseInt(amount) || 0;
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
  return 125;
}

function lookupRecipientName(phone) {
  const directory = {
    '254712345678': 'Mama Mary',
    '254722333444': 'John Kamau',
    '254733444555': 'Sarah Otieno',
    '254700111222': 'Peter Njoroge',
  };
  return directory[phone] || null;
}

function validatePhone(phone) {
  const c = String(phone).replace(/\D/g, '');
  return /^(2547\d{8}|07\d{8})$/.test(c);
}

function normalizePhone(phone) {
  const c = String(phone).replace(/\D/g, '');
  if (c.startsWith('07') && c.length === 10) return '254' + c.slice(1);
  if (c.startsWith('2547') && c.length === 12) return c;
  return null;
}

function generateRef() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let ref = 'NLK';
  for (let i = 0; i < 7; i++) ref += chars.charAt(Math.floor(Math.random() * chars.length));
  return ref;
}

function getLastUserInput() { return lastUserInput; }
window.getLastUserInput = getLastUserInput;

// Make utilities globally reachable (enhanced flow relies on these)
window.formatPhoneDisplay = formatPhoneDisplay;
window.formatAmount = formatAmount;
window.calculateFee = calculateFee;
window.lookupRecipientName = lookupRecipientName;
window.validatePhone = validatePhone;
window.normalizePhone = normalizePhone;
window.generateRef = generateRef;
window.datasetToList = datasetToList;
window.session = session;

// ============================================================
// FIELD INFERENCE (works with or without a screen id)
// ============================================================

function currentScreenId() {
  const s = (window.EnhancementEngine && EnhancementEngine.getCurrentScreen)
    ? EnhancementEngine.getCurrentScreen()
    : null;
  return s ? s.screenId : '';
}

function inferKind() {
  const s = (currentScreenId() || '').toLowerCase();
  const c = (currentContent || '').toLowerCase();
  if (s.includes('pin') || c.includes('pin')) return 'pin';
  if (s.includes('account') || c.includes('account number')) return 'account';
  if (s.includes('amount') || c.includes('amount')) return 'amount';
  if (s.includes('phone') || c.includes('phone number') || c.includes('enter phone')) return 'phone';
  if (c.includes('number') || c.includes('till') || c.includes('business') || c.includes('agent')) return 'number';
  return 'text';
}

function maxLenFor(kind) {
  return { pin: 4, phone: 13, amount: 6, number: 8, account: 24, text: 40 }[kind] || 40;
}

function labelFor(kind) {
  return { pin: 'PIN', phone: 'Phone', amount: 'KES', number: 'No.', account: 'Acc', text: 'Input' }[kind] || 'Input';
}

function formatTyping(value, kind) {
  if (kind === 'pin') return '•'.repeat(value.length);
  if (kind === 'amount') return formatAmount(value);
  if (kind === 'phone') {
    const plus = value.startsWith('+');
    const c = value.replace(/\D/g, '');
    if (plus) {
      if (c.length <= 3) return '+' + c;
      const tail = c.slice(3);
      return '+254 ' + (tail.slice(0, 3) + ' ' + tail.slice(3, 6) + ' ' + tail.slice(6, 9)).trim();
    }
    if (c.startsWith('254') && c.length > 3) {
      const rest = c.slice(3);
      return '254 ' + (rest.slice(0, 3) + ' ' + rest.slice(3, 6) + ' ' + rest.slice(6)).trim();
    }
    if (c.startsWith('0') && c.length > 4) {
      return c.slice(0, 4) + ' ' + c.slice(4, 7) + ' ' + c.slice(7, 10);
    }
    return c;
  }
  return value;
}

// ============================================================
// UI HELPERS
// ============================================================

function $app() { return document.querySelector('.app'); }
function $content() { return document.querySelector('.content'); }
function $overlay() { return document.querySelector('.overlay'); }
function $echo() { return document.getElementById('inputEcho'); }

function setStatus(status) {
  currentStatus = status;
  if ($app()) $app().setAttribute('data-status', status);
  updateControls();
}

function isInputMode() {
  return currentStatus === 'answerStandby';
}

function updateEcho() {
  const el = $echo();
  if (!el) return;
  if (!isInputMode()) {
    el.style.display = 'none';
    el.innerHTML = '';
    return;
  }
  el.style.display = 'flex';
  const kind = inferKind();
  const shown = formatTyping(inputBuffer, kind);
  const shownHtml = shown
    ? escapeHtml(String(shown))
    : '<span class="echo-placeholder">_</span>';
  el.innerHTML =
    `<span class="echo-label">${escapeHtml(labelFor(kind))}</span>` +
    `<span class="echo-value">${shownHtml}</span>` +
    `<span class="echo-caret"></span>`;
  renderHints();
}

function updateControls() {
  const show = (action, visible) => {
    const el = document.querySelector(`.actionsPad [data-action="${action}"]`);
    if (!el) return;
    el.style.display = visible ? 'flex' : 'none';
  };
  const input = isInputMode();
  const menu = currentStatus === 'options';
  const blocked = currentStatus === 'transition' || currentStatus === 'error';

  show('back', !blocked && currentStatus !== 'final');
  show('del', input);
  show('clear', input);
  show('send', input);
  show('help', !blocked);
  show('menu', currentStatus !== 'final');

  // Highlight disabled state
  const send = document.querySelector('.actionsPad [data-action="send"]');
  if (send) send.classList.toggle('disabled', inputBuffer.length === 0);
}

// ============================================================
// CONTEXTUAL HINT BAR (enhanced keypad)
// ============================================================

function renderHints() {
  const el = document.getElementById('keyHints');
  if (!el) return;
  if (!isEnhancedMode()) { el.style.display = 'none'; return; }
  el.style.display = 'block';

  if (typeof window.APP_HINTS === 'function') {
    el.textContent = window.APP_HINTS({ status: currentStatus, inputMode: isInputMode(), kind: inferKind(), buffer: inputBuffer });
    return;
  }

  if (currentStatus === 'transition') { el.textContent = 'Processing… please wait'; return; }
  if (currentStatus === 'final') {
    el.textContent = '*9 Home · *0 Help';
    return;
  }
  if (isInputMode()) {
    const kind = inferKind();
    const left = Math.max(0, maxLenFor(kind) - inputBuffer.length);
    el.textContent = `${labelFor(kind)} · ${left} left · ⌫ one · CLR all · ‹ Back`;
    return;
  }
  if (window.APP_MODE === 'kadunda') {
    el.textContent = '1–9 choose · ↑↓ + OK · *1 Music · *2 Movies · *3 Files · *0 Help · *9 Home';
    return;
  }
  el.textContent = '1–9 choose · ↑↓ + OK · *1 Fuliza · *2 PayBill · *3 Till · *4 Repeat · *0 Help';
}

// ============================================================
// INPUT EDITING (digits + symbols, delete one / all)
// ============================================================

function allowedChars(kind) {
  return {
    pin: /[0-9]/,
    amount: /[0-9]/,
    number: /[0-9]/,
    phone: /[0-9+]/,
    account: /[A-Za-z0-9+\-.\/@_*#]/,
    text: /[A-Za-z0-9 .,:;?!'"+\-@_*#()]/,
  }[kind] || /[A-Za-z0-9 .,:;?!'"+\-@_*#()]/;
}

function insertChar(ch) {
  if (!isInputMode()) return false;
  const kind = inferKind();
  if (!allowedChars(kind).test(ch)) {
    showToast(`${ch} is not allowed here`);
    return false;
  }
  if (ch === '+' && kind === 'phone' && inputBuffer.length > 0) {
    showToast('+ only at the start of a number');
    return false;
  }
  if (inputBuffer.length >= maxLenFor(kind)) {
    showToast('Input limit reached');
    return false;
  }
  inputBuffer += ch;
  updateEcho();
  return true;
}

// ---- Shared typing target (engine buffer or KADUNDA chat composer) --------
function kbTargetId() {
  return (typeof window.__kadundaComposerActive === 'function' && window.__kadundaComposerActive())
    ? 'composer' : 'engine';
}

function kbText() {
  if (kbTargetId() === 'composer') {
    return typeof window.__kadundaComposerText === 'function' ? window.__kadundaComposerText() : '';
  }
  return inputBuffer;
}

function kbSetText(value) {
  const next = String(value || '');
  if (kbTargetId() === 'composer') {
    if (typeof window.__kadundaComposerSet === 'function') window.__kadundaComposerSet(next);
    return;
  }
  inputBuffer = next;
  updateEcho();
}

function kbAllowed(ch) {
  if (kbTargetId() === 'composer') return /[\w .,!?'"@:/+()\-]/.test(ch);
  return allowedChars(inferKind()).test(ch);
}

function kbLimit() {
  return kbTargetId() === 'composer' ? 120 : maxLenFor(inferKind());
}

function kbInsert(ch, fromMultiTap) {
  if (!fromMultiTap) clearMultiTap();
  if (kbTargetId() === 'engine' && !isInputMode()) return false;
  if (!kbAllowed(ch)) {
    showToast(`${ch} is not allowed here`);
    return false;
  }
  if (ch === '+' && kbTargetId() === 'engine' && inferKind() === 'phone' && inputBuffer.length > 0) {
    showToast('+ only at the start of a number');
    return false;
  }
  if (kbText().length >= kbLimit()) {
    showToast('Input limit reached');
    return false;
  }
  if (kbTargetId() === 'composer') {
    if (typeof window.__kadundaComposerInsert === 'function') window.__kadundaComposerInsert(ch);
    return true;
  }
  return insertChar(ch);
}

function kbBackspace() {
  clearMultiTap();
  if (kbTargetId() === 'composer') {
    if (typeof window.__kadundaComposerBackspace === 'function') window.__kadundaComposerBackspace();
    return;
  }
  handleBackspace();
}

function kbClear() {
  clearMultiTap();
  if (kbTargetId() === 'composer') {
    if (typeof window.__kadundaComposerSet === 'function') window.__kadundaComposerSet('');
    return;
  }
  handleClear();
}

function kbSend() {
  clearMultiTap();
  if (kbTargetId() === 'composer') {
    if (typeof window.__kadundaComposerSend === 'function') window.__kadundaComposerSend();
    return;
  }
  handleSend();
}

function clearMultiTap() {
  if (multiTap && multiTap.timer) clearTimeout(multiTap.timer);
  multiTap = null;
}

function legacyTextTarget() {
  // Only free-text fields use multi-tap. Menus, PIN/amount/phone fields and
  // account numbers must keep their literal single-press digit behaviour.
  if (kbTargetId() === 'composer') return true;
  return isInputMode() && inferKind() === 'text';
}

function handleLegacyDigit(digit) {
  if (keyboardMode !== 'legacy' || !legacyTextTarget() || !Object.prototype.hasOwnProperty.call(MULTITAP_CHARS, digit)) {
    kbInsert(digit);
    return;
  }

  const chars = MULTITAP_CHARS[digit];
  const target = kbTargetId();
  const now = Date.now();
  const text = kbText();
  if (multiTap && multiTap.target === target && multiTap.digit === digit
      && text.length === multiTap.baseLen + 1 && now - multiTap.at < MULTITAP_MS) {
    const next = (multiTap.index + 1) % chars.length;
    kbSetText(text.slice(0, -1) + chars[next]);
    multiTap.index = next;
    multiTap.at = now;
  } else {
    const baseLen = kbText().length;
    if (kbInsert(chars[0], true)) {
      multiTap = { target, digit, index: 0, baseLen, at: now };
    } else {
      clearMultiTap();
      return;
    }
  }
  if (multiTap.timer) clearTimeout(multiTap.timer);
  multiTap.timer = setTimeout(() => {
    if (multiTap && multiTap.target === target && multiTap.digit === digit) multiTap = null;
  }, MULTITAP_MS);
}

// ---- Visible mode switch + QWERTY pad -----------------------------------
function applyKeyboardMode() {
  document.body.setAttribute('data-keyboard-mode', keyboardMode);
  document.querySelectorAll('.kbModeBtn').forEach((btn) => {
    const active = btn.getAttribute('data-kb-mode') === keyboardMode;
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  const numPad = document.querySelector('.numPad');
  const qwertyPad = document.getElementById('qwertyPad');
  if (numPad) numPad.hidden = keyboardMode === 'qwerty';
  if (qwertyPad) qwertyPad.hidden = keyboardMode !== 'qwerty';
  renderHints();
}

function setKeyboardMode(mode) {
  if (!KEYBOARD_MODES.includes(mode) || mode === keyboardMode) return;
  clearMultiTap();
  keyboardMode = mode;
  qwertyShift = false;
  qwertyNumbers = false;
  saveKeyboardPref();
  buildQwertyPad();
  applyKeyboardMode();
  showToast(mode === 'qwerty' ? 'QWERTY keyboard' : 'Legacy 123 keyboard');
}

function qwertyMakeKey(label, attrs, className) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `qKey${className ? ' ' + className : ''}`;
  btn.textContent = label;
  Object.keys(attrs).forEach((name) => btn.setAttribute(name, attrs[name]));
  btn.addEventListener('click', () => handleQwertyKey(btn));
  return btn;
}

function buildQwertyPad() {
  const pad = document.getElementById('qwertyPad');
  if (!pad || pad.dataset.built === '1') return;
  while (pad.firstChild) pad.removeChild(pad.firstChild);

  const rows = qwertyNumbers ? QWERTY_NUMBER_ROWS : QWERTY_ROWS;
  rows.forEach((chars) => {
    const row = document.createElement('div');
    row.className = 'qRow';
    chars.forEach((ch) => {
      const label = (!qwertyNumbers && qwertyShift && /^[a-z]$/.test(ch)) ? ch.toUpperCase() : ch;
      row.appendChild(qwertyMakeKey(label, { 'data-qchar': ch }, ''));
    });
    pad.appendChild(row);
  });

  const actions = document.createElement('div');
  actions.className = 'qRow';
  actions.appendChild(qwertyMakeKey('⇧', { 'data-qaction': 'shift', 'aria-label': 'Shift' },
    qwertyShift && !qwertyNumbers ? 'qAction qOn' : 'qAction'));
  actions.appendChild(qwertyMakeKey(qwertyNumbers ? 'ABC' : '#123', { 'data-qaction': 'layout' }, 'qAction qWide'));
  actions.appendChild(qwertyMakeKey('⌫', { 'data-qaction': 'backspace', 'aria-label': 'Backspace' }, 'qAction'));
  actions.appendChild(qwertyMakeKey('space', { 'data-qaction': 'space' }, 'qAction qWide'));
  actions.appendChild(qwertyMakeKey('↵', { 'data-qaction': 'send', 'aria-label': 'Send' }, 'qAction'));
  pad.appendChild(actions);
  pad.dataset.built = '1';
}

function rebuildQwertyPad() {
  const pad = document.getElementById('qwertyPad');
  if (!pad) return;
  delete pad.dataset.built;
  buildQwertyPad();
}

function handleQwertyKey(btn) {
  haptic();
  const action = btn.getAttribute('data-qaction');
  if (action === 'shift') {
    qwertyShift = !qwertyShift;
    rebuildQwertyPad();
    return;
  }
  if (action === 'layout') {
    qwertyNumbers = !qwertyNumbers;
    qwertyShift = false;
    rebuildQwertyPad();
    return;
  }
  if (action === 'backspace') { kbBackspace(); return; }
  if (action === 'space') { kbInsert(' '); return; }
  if (action === 'send') { kbSend(); return; }

  const ch = btn.getAttribute('data-qchar') || '';
  const value = (!qwertyNumbers && qwertyShift && /^[a-z]$/.test(ch)) ? ch.toUpperCase() : ch;
  kbInsert(value);
}

// Shared hooks let KADUNDA's custom chat composer use the same typing rules.
window.__keyboard = {
  getMode: () => keyboardMode,
  setMode: setKeyboardMode,
  digit: handleLegacyDigit,
  insert: kbInsert,
  backspace: kbBackspace,
  clear: kbClear,
  send: kbSend,
  consumeHold: consumeHold,
};

function haptic(ms = 8) {
  try {
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch (e) { /* not supported */ }
}

// ============================================================
// MENU DECORATION (tappable, keyboard-highlightable rows)
// ============================================================

let menuHighlight = -1;
let menuIndexes = [];

function decorateMenu(content, dataset, status) {
  const el = $content();
  if (!el) return;
  if (status !== 'options' || !Array.isArray(dataset)) {
    el.innerHTML = escapeHtml(String(content == null ? '' : content));
    return;
  }
  const lines = String(content == null ? '' : content).split('\n');
  el.innerHTML = lines.map((line) => {
    const m = line.match(/^(\d+):\s/);
    if (!m) return escapeHtml(line);
    const idx = parseInt(m[1], 10);
    if (!dataset[idx]) return escapeHtml(line);
    menuIndexes.push(idx);
    return `<span class="menu-line" data-idx="${idx}">${escapeHtml(line)}</span>`;
  }).join('\n');
  el.querySelectorAll('.menu-line').forEach((node) => {
    node.addEventListener('click', () => selectMenu(parseInt(node.getAttribute('data-idx'), 10)));
  });
}

function paintMenuHighlight() {
  const el = $content();
  if (!el) return;
  el.querySelectorAll('.menu-line').forEach((node) => {
    node.classList.toggle('hl', parseInt(node.getAttribute('data-idx'), 10) === menuHighlight);
  });
}

// ============================================================
// RENDER (flows call this)
// ============================================================

async function render(options = {}) {
  const { content = '', dataset, status = 'options' } = options;

  currentContent = content;
  currentDataset = dataset;
  inputBuffer = '';
  clearMultiTap();
  submitting = false;
  starPending = false;
  starBuffer = '';
  menuHighlight = -1;
  menuIndexes = [];
  if (starTimer) { clearTimeout(starTimer); starTimer = null; }

  if ($content()) decorateMenu(content, dataset, status);
  // Only the KADUNDA standby screen clears the content well; any engine
  // render (menus, text-entry forms) restores the opaque surface.
  if ($content() && $content().classList) $content().classList.remove('kWallClear');
  setStatus(status);
  updateEcho();
  renderHints();

  // hide any overlay from error/transition
  const ov = $overlay();
  if (ov) { ov.style.display = 'none'; ov.innerHTML = ''; }

  if (isEnhancedMode() && window.EnhancementEngine) {
    EnhancementEngine.renderBreadcrumb();
    speak(stripForSpeech(content));
  }

  return { content, dataset, status };
}
window.render = render;

// ============================================================
// ERROR + TOAST
// ============================================================

function showError(message) {
  return new Promise((resolve) => {
    const ov = $overlay();
    setStatus('error');
    if (ov) {
      ov.innerHTML = `<div class="error-box"><div class="error-icon">⚠</div><div class="error-msg">${escapeHtml(String(message))}</div></div>`;
      ov.style.display = 'flex';
    }
    updateEcho();
    setTimeout(() => {
      if (ov) { ov.style.display = 'none'; ov.innerHTML = ''; }
      resolve();
    }, 2000);
  });
}
window.showError = showError;

// Backwards compatibility: flows call displayError()
function displayError(message) { return showError(message); }
window.displayError = displayError;

function showToast(message, duration = 1800) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove('show'), duration);
}
window.showToast = showToast;

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Simple speech: read the visible prompt (stripped of menu numbering)
function stripForSpeech(content) {
  return String(content).split('\n').slice(0, 3).join('. ');
}
function speak(text) {
  if (!window.speechSynthesis) return;
  if (!isEnhancedMode()) return;
  if (!window.EnhancementEngine || !EnhancementEngine.getAccessibility().voiceEnabled) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.95;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch (e) { /* ignore */ }
}

// ============================================================
// INPUT ACTIONS
// ============================================================

function handleDigit(digit) {
  clearMultiTap();
  if (starPending) { resolveStar(digit); return; }

  if (isInputMode()) {
    insertChar(digit);
    return;
  }

  if (currentStatus === 'options') {
    selectMenu(parseInt(digit, 10));
    return;
  }
}

async function selectMenu(index) {
  if (typeof currentDataset === 'function') return;
  if (!Array.isArray(currentDataset)) return;
  const option = currentDataset[index];
  if (!option) { showToast('Invalid option'); return; }
  if (typeof option.confirm !== 'function') { showToast('Option not available'); return; }
  try {
    await option.confirm();
  } catch (e) {
    console.error(e);
    await showError(e && e.message ? e.message : String(e));
  }
}

async function submitInput() {
  if (!isInputMode() || submitting) return;
  if (inputBuffer.length === 0) { showToast('Enter a value first'); return; }

  const value = inputBuffer;
  lastUserInput = value;
  submitting = true;
  inputBuffer = '';
  updateEcho();

  const ds = currentDataset;
  try {
    if (typeof ds === 'function') {
      await ds(value);
    } else if (Array.isArray(ds)) {
      await selectMenu(parseInt(value, 10));
    }
  } catch (e) {
    console.error(e);
    await showError(e && e.message ? e.message : String(e));
  } finally {
    submitting = false;
  }
}

function handleBackspace() {
  if (isInputMode()) {
    if (inputBuffer.length > 0) {
      inputBuffer = inputBuffer.slice(0, -1);
      updateEcho();
    }
    // empty buffer → do nothing (use Back to leave the field)
  }
}

function handleClear() {
  if (isInputMode()) {
    inputBuffer = '';
    updateEcho();
  }
}

function handleSend() {
  if (isInputMode()) submitInput();
  else if (currentStatus === 'options') {
    if (menuHighlight >= 0 && currentDataset && currentDataset[menuHighlight]) {
      selectMenu(menuHighlight);
    } else {
      showToast('Press a number to choose');
    }
  }
}

function handleBack() {
  if (isEnhancedMode()) {
    goBackEnhanced();
  } else {
    // Standard USSD: red key ends the session
    goHome();
  }
}

function goHome() {
  if (isEnhancedMode() && window.EnhancementEngine) EnhancementEngine.clearStack();
  if (typeof displayHomeMenu === 'function') displayHomeMenu();
}

function navigateTo(screenId, params) {
  const map = Object.assign({}, window.SCREEN_MAP || {}, window.APP_SCREEN_MAP || {});
  const fnName = map[screenId];
  if (fnName && typeof window[fnName] === 'function') {
    window[fnName](params || {});
  } else if (typeof window.APP_NAVIGATE === 'function') {
    window.APP_NAVIGATE(screenId, params || {});
  } else if (typeof displayHomeMenu === 'function') {
    displayHomeMenu();
  }
}

function goBackEnhanced() {
  if (!window.EnhancementEngine) { goHome(); return; }
  const depth = EnhancementEngine.getStackDepth();
  if (depth > 1) {
    // Remove the current screen, then remove the target too — the target's
    // display function will push itself back, keeping the stack clean.
    EnhancementEngine.popScreen();               // remove current
    const target = EnhancementEngine.getCurrentScreen();
    if (target) {
      EnhancementEngine.popScreen();             // remove target
      navigateTo(target.screenId, target.params);
    } else {
      EnhancementEngine.clearStack();
      if (typeof displayHomeMenu === 'function') displayHomeMenu();
    }
  } else {
    EnhancementEngine.clearStack();
    if (typeof displayHomeMenu === 'function') displayHomeMenu();
  }
}
window.goBack = goBackEnhanced;
window.goHome = goHome;

// ============================================================
// STAR SHORTCUTS (enhanced only)
// ============================================================

function handleStar() {
  if (!isEnhancedMode()) return; // in standard USSD '*' is not interactive
  if (currentStatus === 'transition' || currentStatus === 'error') return;

  if (!starPending) {
    starPending = true;
    starBuffer = '*';
    showToast('…', 500);
    starTimer = setTimeout(() => {
      starPending = false;
      starBuffer = '';
      starTimer = null;
      goBackEnhanced(); // single '*' = back
    }, 550);
  } else {
    // second '*' → pause
    clearTimeout(starTimer); starTimer = null;
    starPending = false; starBuffer = '';
    shortcutPauseSession();
  }
}

function resolveStar(digit) {
  clearTimeout(starTimer); starTimer = null;
  const code = starBuffer + digit;
  starPending = false; starBuffer = '';
  handleStarShortcut(code);
}

function handleStarShortcut(code) {
  if (code === '*0') { shortcutHelp(); return; }
  if (code === '*9') { goHome(); return; }

  // App-specific shortcuts (KADUNDA / future modes).
  if (window.APP_SHORTCUTS && typeof window.APP_SHORTCUTS[code] === 'function') {
    window.APP_SHORTCUTS[code]();
    return;
  }

  // M-PESA enhanced payment shortcuts.
  if (isMpesaEnhancedMode()) {
    switch (code) {
      case '*1': jumpToShortcut('startFuliza'); break;
      case '*2': jumpToShortcut('startPaybill'); break;
      case '*3': jumpToShortcut('startTill'); break;
      case '*4': jumpToShortcut('repeatLastPayment'); break;
      default: showToast('Unknown shortcut ' + code);
    }
    return;
  }

  showToast('Unknown shortcut ' + code);
}

// Payment shortcuts start from a clean stack so Back always returns home.
function jumpToShortcut(fnName) {
  if (!isMpesaEnhancedMode()) return;
  if (typeof window[fnName] !== 'function') {
    showToast('Shortcut not available');
    return;
  }
  if (window.EnhancementEngine) {
    EnhancementEngine.clearStack();
    EnhancementEngine.pushScreen('home', appHomeLabel());
  }
  window[fnName]();
}

// ============================================================
// ENHANCEMENT ENGINE (used by enhanced_flow.js)
// ============================================================

const navStack = [];
const MAX_STACK = 25;
const SESSION_KEY = 'ussd_enhanced_session_v1';
const TOKEN_KEY = 'ussd_resume_token_v1';
const TOKEN_TTL = 24 * 60 * 60 * 1000;

const accessibility = { language: 'en', fontSize: 'normal', highContrast: false, voiceEnabled: false, keyboardMode: 'legacy' };
const userPrefs = { lastRecipient: null, favoriteAmounts: [], recentContacts: [], lastTransaction: null };

// ---- Keyboard layouts ---------------------------------------------------
// Legacy multi-tap keeps the feature-phone habit: press 5 once = J, twice = K,
// three times = L. QWERTY swaps into the same keypad area when toggled.
const KEYBOARD_MODES = ['legacy', 'qwerty'];
const MULTITAP_CHARS = {
  '1': '.,?!', '2': 'abc', '3': 'def', '4': 'ghi', '5': 'jkl',
  '6': 'mno', '7': 'pqrs', '8': 'tuv', '9': 'wxyz', '0': ' ',
};
const MULTITAP_MS = 900;
let keyboardMode = 'legacy';
let multiTap = null;
let qwertyShift = false;
let qwertyNumbers = false;
const QWERTY_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];
const QWERTY_NUMBER_ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['@', '#', '*', '+', '-', '/', '(', ')'],
  ['.', ',', '?', '!', ':', ';', "'", '"', '_'],
];

function saveState() {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      stack: navStack.map(s => ({ screenId: s.screenId, label: s.label, params: s.params, timestamp: s.timestamp })),
      timestamp: Date.now(),
    }));
    localStorage.setItem(PREFS_KEY, JSON.stringify(userPrefs));
    localStorage.setItem(ACCESS_KEY, JSON.stringify(accessibility));
  } catch (e) { /* ignore */ }
}

const PREFS_KEY = 'ussd_prefs_v1';
const ACCESS_KEY = 'ussd_access_v1';
const LANGUAGES = ['en', 'sw'];
const FONT_SIZES = ['small', 'normal', 'large'];

function loadKeyboardPref() {
  try {
    const acc = JSON.parse(localStorage.getItem(ACCESS_KEY) || 'null');
    if (acc && KEYBOARD_MODES.includes(acc.keyboardMode)) keyboardMode = acc.keyboardMode;
  } catch (e) { /* ignore corrupt or unavailable storage */ }
  accessibility.keyboardMode = keyboardMode;
}

function saveKeyboardPref() {
  accessibility.keyboardMode = keyboardMode;
  try {
    const acc = JSON.parse(localStorage.getItem(ACCESS_KEY) || 'null');
    const next = (acc && typeof acc === 'object' && !Array.isArray(acc)) ? acc : {};
    next.keyboardMode = keyboardMode;
    localStorage.setItem(ACCESS_KEY, JSON.stringify(next));
  } catch (e) { /* ignore */ }
}

function loadState() {
  try {
    const prefs = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
    if (prefs && typeof prefs === 'object') {
      // Copy only known, type-checked fields so tampered storage cannot
      // pollute prototypes or inject unexpected data into the flow.
      userPrefs.lastRecipient =
        prefs.lastRecipient && typeof prefs.lastRecipient === 'object' && typeof prefs.lastRecipient.phone === 'string'
          ? { phone: prefs.lastRecipient.phone, name: String(prefs.lastRecipient.name || ''), timestamp: Number(prefs.lastRecipient.timestamp) || Date.now() }
          : null;
      userPrefs.favoriteAmounts = Array.isArray(prefs.favoriteAmounts)
        ? prefs.favoriteAmounts.filter(a => Number.isInteger(a)).slice(0, 5)
        : [];
      userPrefs.recentContacts = Array.isArray(prefs.recentContacts)
        ? prefs.recentContacts
            .filter(c => c && typeof c === 'object' && typeof c.phone === 'string')
            .slice(0, 10)
            .map(c => ({ phone: c.phone, name: String(c.name || ''), timestamp: Number(c.timestamp) || Date.now() }))
        : [];
      userPrefs.lastTransaction = null;
      if (prefs.lastTransaction && typeof prefs.lastTransaction === 'object' && !Array.isArray(prefs.lastTransaction)) {
        const lastTx = { ...prefs.lastTransaction };
        delete lastTx.pin;
        userPrefs.lastTransaction = lastTx;
      }
    }
    const acc = JSON.parse(localStorage.getItem(ACCESS_KEY) || 'null');
    if (acc && typeof acc === 'object') {
      if (LANGUAGES.includes(acc.language)) accessibility.language = acc.language;
      if (FONT_SIZES.includes(acc.fontSize)) accessibility.fontSize = acc.fontSize;
      if (typeof acc.highContrast === 'boolean') accessibility.highContrast = acc.highContrast;
      if (typeof acc.voiceEnabled === 'boolean') accessibility.voiceEnabled = acc.voiceEnabled;
      if (KEYBOARD_MODES.includes(acc.keyboardMode)) {
        keyboardMode = acc.keyboardMode;
        accessibility.keyboardMode = keyboardMode;
      }
    }
  } catch (e) { /* ignore corrupt or unavailable storage */ }
}

const EnhancementEngine = {
  // --- navigation ---
  pushScreen(screenId, label, params = {}, shortcuts = []) {
    if (navStack.length >= MAX_STACK) navStack.shift();
    navStack.push({ screenId, label, params: { ...(params || {}) }, timestamp: Date.now(), shortcuts });
    this.renderBreadcrumb();
    saveState();
  },
  popScreen() {
    if (navStack.length > 1) {
      navStack.pop();
      const top = navStack[navStack.length - 1];
      this.renderBreadcrumb();
      saveState();
      return top;
    }
    this.renderBreadcrumb();
    return null;
  },
  clearStack() {
    navStack.length = 0;
    this.renderBreadcrumb();
    saveState();
  },
  getCurrentScreen() { return navStack.length ? navStack[navStack.length - 1] : null; },
  getStackDepth() { return navStack.length; },
  getNavStack() { return navStack.slice(); },

  renderBreadcrumb() {
    const el = document.getElementById('breadcrumb');
    if (!el) return;
    if (!isEnhancedMode()) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    const trail = navStack.map(s => s.label).join(' › ');
    el.textContent = trail || appHomeLabel();
  },

  // --- input ---
  enhanceInput(kindOrScreen, raw) {
    const raw2 = String(raw == null ? '' : raw);
    const k = currentScreenId() ? inferKind() : 'text';
    if (k === 'pin') return raw2.replace(/\D/g, '').slice(0, 4);
    if (k === 'amount' || k === 'number') return raw2.replace(/\D/g, '');
    if (k === 'phone') return raw2.replace(/\D/g, '').slice(0, 12);
    return raw2.trim();
  },
  validateInput(screenId, input) {
    const val = String(input == null ? '' : input);
    const errors = [];
    const kind = inferKind();
    if (kind === 'phone') {
      if (!validatePhone(val) && val !== 'SELF') errors.push('Invalid number. Use 07XXXXXXXX or 2547XXXXXXXX');
    } else if (kind === 'amount') {
      const amt = parseInt(val) || 0;
      if (amt < 10) errors.push('Minimum amount is 10');
      if (amt > 150000) errors.push('Maximum amount is 150,000');
    } else if (kind === 'pin') {
      if (val.replace(/\D/g, '').length !== 4) errors.push('PIN must be 4 digits');
    } else if (kind === 'account') {
      if (val.trim().length < 3) errors.push('Account number too short');
    } else if (kind === 'number') {
      if (val.replace(/\D/g, '').length < 2) errors.push('Number too short');
    }
    return { valid: errors.length === 0, errors };
  },
  generatePreview() { return null; },

  // --- shortcuts registry (for hints) ---
  getActiveShortcuts() {
    if (typeof window.APP_GET_SHORTCUTS === 'function') return window.APP_GET_SHORTCUTS();
    if (window.APP_MODE === 'kadunda') {
      return [
        { code: '*1', label: 'Music Corner' },
        { code: '*2', label: 'Movie Bucket' },
        { code: '*3', label: 'File Exchange' },
        { code: '*0', label: 'Help' },
        { code: '*9', label: 'Home' },
      ];
    }
    return [
      { code: '*1', label: 'Fuliza' },
      { code: '*2', label: 'PayBill' },
      { code: '*3', label: 'Till (Buy Goods)' },
      { code: '*4', label: 'Repeat last payment' },
      { code: '**', label: 'Pause' },
      { code: '*0', label: 'Help' },
      { code: '*9', label: 'Home' },
    ];
  },

  // --- session pause/resume ---
  pauseSession() {
    const state = {
      stack: navStack.map(s => ({ screenId: s.screenId, label: s.label, params: s.params })),
      accessibility: { ...accessibility },
      timestamp: Date.now(),
    };
    const payload = {
      sessionId: 'sess_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
      stateHash: this.hash(JSON.stringify(state)),
      createdAt: Date.now(),
      expiresAt: Date.now() + TOKEN_TTL,
    };
    const token = btoa(JSON.stringify(payload));
    sessionStorage.setItem('ussd_paused_state_v1', JSON.stringify(state));
    sessionStorage.setItem(TOKEN_KEY, token);
    return token;
  },

  resumeSession(token) {
    try {
      const payload = JSON.parse(atob(token));
      if (Date.now() > payload.expiresAt) return Promise.reject('Resume code expired');
      const data = sessionStorage.getItem('ussd_paused_state_v1');
      if (!data) return Promise.reject('No paused session found');
      const state = JSON.parse(data);
      if (payload.stateHash !== this.hash(JSON.stringify(state))) return Promise.reject('Resume code invalid');

      navStack.length = 0;
      state.stack.forEach(s => navStack.push({ ...s, timestamp: s.timestamp || Date.now(), shortcuts: [] }));
      Object.assign(accessibility, state.accessibility || {});
      this.applyAccessibility();
      this.renderBreadcrumb();
      saveState();

      const cur = this.getCurrentScreen();
      if (cur) navigateTo(cur.screenId, cur.params);
      else displayHomeMenu();
      return Promise.resolve(true);
    } catch (e) {
      return Promise.reject('Resume code invalid');
    }
  },

  checkResumeToken() {
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (!token) return null;
    try {
      const payload = JSON.parse(atob(token));
      if (Date.now() > payload.expiresAt) { this.clearResumeToken(); return null; }
      return token;
    } catch (e) { this.clearResumeToken(); return null; }
  },
  clearResumeToken() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem('ussd_paused_state_v1');
  },

  hash(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = ((h << 5) - h) + str.charCodeAt(i);
      h |= 0;
    }
    return Math.abs(h).toString(36);
  },

  // --- accessibility ---
  setLanguage(lang) { accessibility.language = lang; this.applyAccessibility(); saveState(); },
  setFontSize(size) { accessibility.fontSize = size; this.applyAccessibility(); saveState(); },
  toggleHighContrast() { accessibility.highContrast = !accessibility.highContrast; this.applyAccessibility(); saveState(); },
  toggleVoice() {
    accessibility.voiceEnabled = !accessibility.voiceEnabled;
    saveState();
    if (accessibility.voiceEnabled) speak('Voice enabled');
  },
  setKeyboardMode(mode) { setKeyboardMode(mode); },
  getKeyboardMode() { return keyboardMode; },
  applyAccessibility() {
    const root = document.documentElement;
    const mult = accessibility.fontSize === 'small' ? '0.85' : accessibility.fontSize === 'large' ? '1.25' : '1';
    root.style.setProperty('--font-mult', mult);
    document.body.classList.toggle('high-contrast', accessibility.highContrast);
    root.lang = accessibility.language;
    if (KEYBOARD_MODES.includes(accessibility.keyboardMode)) keyboardMode = accessibility.keyboardMode;
    applyKeyboardMode();
  },
  getAccessibility() { return { ...accessibility }; },

  // --- preferences ---
  saveLastRecipient(phone, name) {
    userPrefs.lastRecipient = { phone, name, timestamp: Date.now() };
    userPrefs.recentContacts = (userPrefs.recentContacts || []).filter(c => c.phone !== phone);
    userPrefs.recentContacts.unshift({ phone, name, timestamp: Date.now() });
    if (userPrefs.recentContacts.length > 10) userPrefs.recentContacts.pop();
    saveState();
  },
  getLastRecipient() { return userPrefs.lastRecipient; },
  addFavoriteAmount(amount) {
    const amt = parseInt(amount);
    if (!amt) return;
    userPrefs.favoriteAmounts = userPrefs.favoriteAmounts.filter(a => a !== amt);
    userPrefs.favoriteAmounts.unshift(amt);
    if (userPrefs.favoriteAmounts.length > 5) userPrefs.favoriteAmounts.pop();
    saveState();
  },
  getFavoriteAmounts() { return userPrefs.favoriteAmounts.slice(); },
  // Only non-sensitive fields are stored (never the PIN)
  saveLastTransaction(tx) {
    if (!tx) return;
    userPrefs.lastTransaction = { ...tx, timestamp: Date.now() };
    saveState();
  },
  getLastTransaction() { return userPrefs.lastTransaction; },
  clearLastTransaction() { userPrefs.lastTransaction = null; saveState(); },
  getUserPrefs() { return userPrefs; },
};
window.EnhancementEngine = EnhancementEngine;

// ============================================================
// SHORTCUT HANDLERS
// ============================================================

function shortcutPauseSession() {
  const token = EnhancementEngine.pauseSession();
  render({
    content:
      `Session Paused\n` +
      `──────────────────\n` +
      `Your resume code:\n` +
      `${token}\n` +
      `──────────────────\n` +
      `Keep this code to continue\n` +
      `this session within 24h.\n` +
      `${datasetToList(pauseOptions)}`,
    dataset: pauseOptions,
    status: 'options',
  });
}

const pauseOptions = [
  null,
  { title: 'Continue now', confirm: () => EnhancementEngine.resumeSession(EnhancementEngine.checkResumeToken() || '') .then(() => {}) .catch(() => displayHomeMenu()) },
  { title: 'Enter resume code', confirm: displayEnterResumeCode },
  { title: 'End session', confirm: () => displayHomeMenu() },
];

function displayEnterResumeCode() {
  return render({
    content: 'Enter Resume Code',
    dataset: handleResumeCodeInput,
    status: 'answerStandby',
  });
}

function handleResumeCodeInput() {
  const code = getLastUserInput().trim();
  EnhancementEngine.resumeSession(code).catch((err) => showError(err).then(() => displayEnterResumeCode()));
}

function shortcutHelp() {
  const cur = EnhancementEngine.getCurrentScreen();
  const ctx = cur ? cur.screenId : 'home';
  const map = {
    enter_amount:
      `Amount Help\n──────────────────\nEnter a value between 10 and\n150,000.\nFee is shown before PIN.\n* = back`,
    enter_amount_withdraw:
      `Amount Help\n──────────────────\nWithdraw between 50 and\n70,000 from an agent.\n* = back`,
    enter_amount_airtime:
      `Amount Help\n──────────────────\nAirtime: 10 to 20,000.\n* = back`,
    enter_amount_paybill:
      `Amount Help\n──────────────────\nBill amount: 10 and above.\nBusiness and account are\nalready captured.\n* = back`,
    enter_amount_till:
      `Amount Help\n──────────────────\nGoods amount: 10 and above.\nTill number already captured.\n* = back`,
    enter_recipient_phone:
      `Phone Help\n──────────────────\nUse 07XXXXXXXX or\n2547XXXXXXXX, or +254…\n0 + Send lists recent contacts.\n* = back`,
    review_pin:
      `PIN Help\n──────────────────\n4-digit M-PESA PIN.\nIt is never stored or copied.\nForgot PIN? Dial *334#.\n* = back`,
    paybill_business:
      `Pay Bill Help\n──────────────────\nEnter the 5–7 digit business\nnumber (e.g. 888880 KPLC).\n* = back`,
    paybill_account:
      `Account Help\n──────────────────\nEnter the bill account number.\nLetters and symbols allowed.\n* = back`,
    till_number:
      `Till Help\n──────────────────\nEnter the 5–7 digit Buy Goods\ntill number.\n* = back`,
    fuliza_menu:
      `Fuliza Help\n──────────────────\nBorrow when balance is low.\nRepay any amount.\n* = back`,
  };
  render({ content: map[ctx] || defaultHelpText(), status: 'final' });
}

function defaultHelpText() {
  if (typeof window.APP_HELP_TEXT === 'function') return window.APP_HELP_TEXT();
  if (window.APP_MODE === 'kadunda') {
    return (
      `KADUNDA Help\n──────────────────\n` +
      `*1  Music Corner\n` +
      `*2  Movie Bucket\n` +
      `*3  File Exchange\n` +
      `*0  this help\n` +
      `*9  main menu\n` +
      `*   back one step\n` +
      `**  pause session\n` +
      `──────────────────\n` +
      `1–9 select · OK send\n` +
      `⌫ one · CLR all`
    );
  }
  return (
    `M-PESA Help\n──────────────────\n` +
    `*1  Fuliza\n` +
    `*2  PayBill\n` +
    `*3  Till (Buy Goods)\n` +
    `*4  Repeat last payment\n` +
    `**  pause session\n` +
    `*9  main menu\n` +
    `*   back one step\n` +
    `──────────────────\n` +
    `⌫ one · CLR all\n` +
    `Support: dial 100`
  );
}

// ============================================================
// SCREEN MAP (screenId → display function name)
// ============================================================

window.SCREEN_MAP = {
  home: 'displayHomeMenu',
  settings: 'displaySettingsMenu',
  enter_recipient_phone: 'displayEnterRecipientPhone',
  recent_contacts: 'displayRecentContacts',
  enter_amount: 'displayEnterAmount',
  review_pin: 'displayReviewPIN',
  processing: 'displayProcessing',
  withdraw_cash_menu: 'displayWithdrawCashMenu',
  withdraw_agent: 'displayWithdrawAgent',
  enter_amount_withdraw: 'displayWithdrawAmount',
  buy_airtime_menu: 'displayBuyAirtimeMenu',
  enter_amount_airtime: 'displayAirtimeAmount',
  enter_recipient_phone_airtime: 'displayAirtimeOtherNumber',
  lipa_menu: 'displayLipaNaMpesaMenu',
  paybill_business: 'displayPayBillBusiness',
  paybill_account: 'displayPayBillAccount',
  enter_amount_paybill: 'displayPayBillAmount',
  till_number: 'displayBuyGoodsTill',
  enter_amount_till: 'displayTillAmount',
  fuliza_menu: 'displayFulizaMenu',
  enter_amount_fuliza: 'displayFulizaAmount',
  my_account_menu: 'displayMyAccountMenu',
  balance: 'displayBalance',
  mini_statement: 'displayMiniStatement',
  change_pin_menu: 'displayChangePINMenu',
  enter_old_pin: 'displayChangePINOld',
  enter_new_pin: 'displayChangePINNew',
  enter_confirm_pin: 'displayConfirmNewPIN',
  loans_savings_menu: 'displayLoansSavingsMenu',
};

// ============================================================
// EVENT BINDINGS
// ============================================================

function bindHold(el, fn, ms = 550) {
  if (!el) return;
  let timer = null;
  const start = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      el._held = true;
      haptic(20);
      fn();
    }, ms);
  };
  const end = () => clearTimeout(timer);
  el.addEventListener('pointerdown', start);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => el.addEventListener(ev, end));
}

function consumeHold(btn) {
  if (btn._held) { btn._held = false; return true; }
  return false;
}

function bindUI() {
  // Numeric + function keypad
  document.querySelectorAll('.numPad .btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (consumeHold(btn)) return;
      haptic();
      const key = btn.getAttribute('data-key');
      if (key === '*') handleStar();
      else if (key === '#') handleSend();
      else if (keyboardMode === 'legacy' && legacyTextTarget()) handleLegacyDigit(key);
      else handleDigit(key);
    });
  });

  // Quick switch between legacy multi-tap and QWERTY in the same keypad area.
  document.querySelectorAll('.kbModeBtn').forEach((btn) => {
    btn.addEventListener('click', () => setKeyboardMode(btn.getAttribute('data-kb-mode')));
  });

  // Long-press: 0 → '+', Del → clear all, * → help, OK → speak screen
  const zero = document.querySelector('.numPad .btn[data-key="0"]');
  bindHold(zero, () => kbInsert('+'));
  const starKey = document.querySelector('.numPad .btn[data-key="*"]');
  bindHold(starKey, () => shortcutHelp());
  const delBtn = document.querySelector('.actionsPad [data-action="del"]');
  bindHold(delBtn, () => kbClear());
  const okBtn = document.querySelector('.navPad .btn[data-key="ok"]');
  bindHold(okBtn, () => {
    if (typeof window.__kadundaSpeak === 'function') window.__kadundaSpeak();
  });

  // Symbol strip (+, −, ., /, @, _, *, #)
  document.querySelectorAll('.symbolPad .sym').forEach((key) => {
    key.addEventListener('click', () => {
      haptic();
      kbInsert(key.getAttribute('data-char'));
    });
  });

  // Nav pad (green OK / red Back / arrows)
  document.querySelectorAll('.navPad .btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      haptic();
      const key = btn.getAttribute('data-key');
      if (key === 'ok') handleSend();
      else if (key === 'back') handleBack();
      else if (key === 'up') moveMenu(-1);
      else if (key === 'down') moveMenu(1);
      else if (key === 'end') goHome();
    });
  });

  // Action pad
  document.querySelectorAll('.actionsPad [data-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (consumeHold(btn)) return;
      haptic();
      const action = btn.getAttribute('data-action');
      if (action === 'back') handleBack();
      else if (action === 'del') kbBackspace();
      else if (action === 'clear') kbClear();
      else if (action === 'send') kbSend();
      else if (action === 'help') shortcutHelp();
      else if (action === 'menu') goHome();
    });
  });

  // Physical keyboard
  document.addEventListener('keydown', (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    // The KADUNDA lock screen owns its own four-digit PIN buffer. Route
    // physical keys to it so a hardware keyboard can enter the password too.
    if (typeof window.__kadundaLocked === 'function' && window.__kadundaLocked()) {
      if (typeof window.__kadundaLockKey === 'function') {
        const k = /^[0-9]$/.test(e.key) ? e.key
          : (e.key === 'Backspace' || e.key === 'Delete' || e.key === '*') ? 'Backspace'
          : (e.key === 'Enter' || e.key === '#') ? 'Enter'
          : e.key === 'Escape' ? 'Escape' : null;
        if (k) { e.preventDefault(); window.__kadundaLockKey(k); }
      }
      return;
    }
    if (currentStatus === 'transition' || currentStatus === 'error') return;

    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      if (keyboardMode === 'legacy' && legacyTextTarget()) handleLegacyDigit(e.key);
      else handleDigit(e.key);
    }
    else if (e.key === '+' && isInputMode()) { e.preventDefault(); kbInsert('+'); }
    else if (/^[a-zA-Z]$/.test(e.key) && isInputMode() && /^(account|text)$/.test(inferKind())) {
      e.preventDefault();
      kbInsert(e.key);
    }
    else if (/^[.,;:/@_\-?!'"()]$/.test(e.key) && isInputMode()) { e.preventDefault(); kbInsert(e.key); }
    else if (e.key === '*') { e.preventDefault(); handleStar(); }
    else if (e.key === '#') { e.preventDefault(); handleSend(); }
    else if (e.key === 'Backspace') { e.preventDefault(); kbBackspace(); }
    else if (e.key === 'Delete') { e.preventDefault(); kbClear(); }
    else if (e.key === 'Enter') { e.preventDefault(); kbSend(); }
    else if (e.key === 'Escape') { e.preventDefault(); handleBack(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); moveMenu(-1); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); moveMenu(1); }
  });
}

// Arrow-key menu highlight (Enter/OK activates the highlighted row)
function moveMenu(dir) {
  if (currentStatus !== 'options' || !menuIndexes.length) return;
  const pos = menuIndexes.indexOf(menuHighlight);
  const next = pos === -1
    ? (dir > 0 ? 0 : menuIndexes.length - 1)
    : (pos + dir + menuIndexes.length) % menuIndexes.length;
  menuHighlight = menuIndexes[next];
  paintMenuHighlight();
  const item = currentDataset[menuHighlight];
  if (item) showToast('▸ ' + item.title, 700);
}

// ============================================================
// DEBUG HOOK (inspectable state for testing / demo)
// ============================================================
window.__ussd = () => ({
  status: currentStatus,
  buffer: inputBuffer,
  keyboardMode,
  kind: isInputMode() ? inferKind() : null,
  datasetType: Array.isArray(currentDataset) ? 'menu' : typeof currentDataset,
  stack: (window.EnhancementEngine ? EnhancementEngine.getNavStack().map(s => s.screenId) : []),
});

// ============================================================
// INIT
// ============================================================

let booted = false;
document.addEventListener('DOMContentLoaded', () => {
  if (booted) return;   // guard against double-initialisation
  booted = true;
  if (!window.APP_MODE) window.APP_MODE = 'baseline';

  const breadcrumb = document.getElementById('breadcrumb');
  if (breadcrumb) breadcrumb.style.display = isEnhancedMode() ? 'block' : 'none';

  // Keyboard preference is shared by all three pages, including baseline.
  loadKeyboardPref();
  buildQwertyPad();
  applyKeyboardMode();
  bindUI();

  if (isEnhancedMode()) {
    loadState();
    EnhancementEngine.applyAccessibility();
    EnhancementEngine.renderBreadcrumb();

    const token = EnhancementEngine.checkResumeToken();
    if (token) {
      // Offer resume without a blocking browser confirm dialog
      render({
        content: `Welcome back\n──────────────────\nYou have a paused session.\n${datasetToList(resumeOptions)}`,
        dataset: resumeOptions,
        status: 'options',
      });
      return;
    }
  }

  // Start flow (defined in the loaded flow file)
  if (typeof displayHomeMenu === 'function') displayHomeMenu();
});

const resumeOptions = [
  null,
  {
    title: 'Resume session',
    confirm: () => {
      const token = EnhancementEngine.checkResumeToken();
      if (!token) { displayHomeMenu(); return; }
      EnhancementEngine.resumeSession(token).catch((err) => showError(err).then(displayHomeMenu));
    },
  },
  {
    title: 'Start fresh',
    confirm: () => { EnhancementEngine.clearResumeToken(); displayHomeMenu(); },
  },
];

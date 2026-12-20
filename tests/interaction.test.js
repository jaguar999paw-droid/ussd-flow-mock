const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const SRC = path.resolve(__dirname, '../src');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function makeDom(page, mode, scripts) {
  let html = fs.readFileSync(path.join(SRC, page), 'utf8');
  // strip external <script src> tags; keep inline APP_MODE
  html = html.replace(/<script src="[^"]*"><\/script>/g, '');
  const dom = new JSDOM(html, {
    url: 'http://localhost/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  window.APP_MODE = mode;
  scripts.forEach((s) => {
    const code = fs.readFileSync(path.join(SRC, 'assets', s), 'utf8');
    window.eval(code);
  });
  // fire DOMContentLoaded so the engine initialises
  window.document.dispatchEvent(new window.Event('DOMContentLoaded', { bubbles: true }));
  return dom;
}

function text(dom) {
  return dom.window.document.querySelector('.content').textContent.replace(/\s+/g, ' ').trim();
}
function echo(dom) {
  const e = dom.window.document.getElementById('inputEcho');
  return e ? e.textContent.replace(/\s+/g, ' ').trim() : '';
}
function click(dom, sel) {
  const el = dom.window.document.querySelector(sel);
  if (!el) throw new Error('Element not found: ' + sel);
  el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
}
function key(dom, k) { click(dom, `.numPad .btn[data-key="${k}"]`); }
function sym(dom, c) {
  const el = dom.window.document.querySelector(`.symbolPad [data-char="${c}"]`);
  if (el) { el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); return; }
  // Symbol row may be removed; fall back to physical-key injection.
  dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: c, bubbles: true }));
}
function send(dom) { click(dom, `.actionsPad [data-action="send"]`); }
function del(dom) { click(dom, `.actionsPad [data-action="del"]`); }
function clear(dom) { click(dom, `.actionsPad [data-action="clear"]`); }
function back(dom) { click(dom, `.actionsPad [data-action="back"]`); }
function type(dom, s) { for (const c of s) key(dom, c); }
function letters(dom, s) {
  for (const c of s) {
    dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: c, bubbles: true }));
  }
}
function star(dom, digit) {
  key(dom, '*');
  return sleep(40).then(() => {
    if (digit) key(dom, digit);
    return sleep(60);
  });
}

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? '  ->  ' + extra : '')); }
}

(async () => {
  // ============================================================
  console.log('\n=== BASELINE: typing, editing, sending ===');
  let dom = makeDom('index.html', 'baseline', ['main.js', 'mpesa_flow.js']);
  await sleep(50);
  check('home renders', /M-PESA/.test(text(dom)), text(dom));

  key(dom, '1'); await sleep(10);
  check('menu -> Send Money', /Send Money/.test(text(dom)), text(dom));

  key(dom, '1'); await sleep(10);
  check('input mode: phone prompt', /Enter phone number/.test(text(dom)), text(dom));
  check('echo bar visible', echo(dom).length > 0, echo(dom));

  for (const d of '0712345678') key(dom, d);
  await sleep(10);
  check('typed phone shows formatted', /0712 345 678/.test(echo(dom)), echo(dom));

  del(dom); await sleep(5);
  check('backspace deletes last digit', /0712 345 67/.test(echo(dom)), echo(dom));

  clear(dom); await sleep(5);
  check('clear empties input', echo(dom).replace(/\s/g, '').includes('_') || echo(dom).length < 4, echo(dom));
  for (const d of '0712345678') key(dom, d);
  send(dom); await sleep(20);
  check('valid phone -> amount prompt', /Enter amount/.test(text(dom)), text(dom));

  for (const d of '5000') key(dom, d);
  await sleep(5);
  check('amount echo formatted', /5,000/.test(echo(dom)), echo(dom));
  send(dom); await sleep(20);
  check('confirm screen shows totals', /Confirm Transaction/.test(text(dom)) && /5,000/.test(text(dom)), text(dom));

  key(dom, '1'); await sleep(10); // Accept
  check('accept -> PIN prompt', /PIN/.test(text(dom)), text(dom));
  for (const d of '1234') key(dom, d);
  await sleep(5);
  check('PIN masked', /••••/.test(echo(dom)), echo(dom));
  send(dom);
  await sleep(50);
  check('processing shown', /Processing/.test(text(dom)), text(dom));
  await sleep(2800);
  check('success screen', /Success/.test(text(dom)), text(dom));

  // invalid amount path
  console.log('\n=== BASELINE: error handling ===');
  dom = makeDom('index.html', 'baseline', ['main.js', 'mpesa_flow.js']);
  await sleep(30);
  key(dom, '1'); key(dom, '1'); await sleep(10);
  for (const d of '12345') key(dom, d);
  send(dom); await sleep(100);
  const overlay = dom.window.document.querySelector('.overlay');
  check('invalid phone shows error overlay', overlay && overlay.style.display === 'flex' && /number/i.test(overlay.textContent), overlay && overlay.textContent);
  await sleep(2100);
  check('after error returns to phone entry', /Enter phone number/.test(text(dom)), text(dom));

  // ============================================================
  console.log('\n=== ENHANCED: streamlined send (3 inputs, combined confirm+PIN) ===');
  dom = makeDom('enhanced_index.html', 'enhanced', ['main.js', 'enhanced_flow.js']);
  await sleep(50);
  check('enhanced home renders', /M-PESA/.test(text(dom)), text(dom));
  check('home shows payment shortcuts', /Fuliza/.test(text(dom)) && /PayBill/.test(text(dom)) && /Repeat last payment/.test(text(dom)), text(dom));
  const bc = () => dom.window.document.getElementById('breadcrumb').textContent;
  check('breadcrumb at home', /M-PESA/.test(bc()), bc());
  check('key hints visible', /Fuliza/.test(dom.window.document.getElementById('keyHints').textContent), dom.window.document.getElementById('keyHints').textContent);

  key(dom, '1'); await sleep(20);
  check('home -> phone directly (no submenu)', /Enter phone number/.test(text(dom)), text(dom));
  check('breadcrumb grows', /M-PESA › Enter Phone/.test(bc()), bc());

  back(dom); await sleep(20);
  check('back returns home', /Send Money/.test(text(dom)) && /M-PESA/.test(text(dom)), text(dom));

  key(dom, '1'); await sleep(10); // phone entry
  type(dom, '0712345678');
  send(dom); await sleep(20);
  check('phone -> amount (no confirm level)', /Enter amount/.test(text(dom)), text(dom));

  type(dom, '1000');
  send(dom); await sleep(20);
  check('amount -> combined confirm + PIN', /Confirm Send Money/.test(text(dom)) && /Enter M-PESA PIN/.test(text(dom)), text(dom));
  check('combined screen shows fee + total', /Fee: KES/.test(text(dom)) && /Total: KES 1,012/.test(text(dom)), text(dom));

  type(dom, '1234');
  send(dom);
  await sleep(60);
  check('processing shown', /Processing/.test(text(dom)), text(dom));
  await sleep(1700);
  check('enhanced success after PIN', /Success/.test(text(dom)) && /Ref:/.test(text(dom)), text(dom));

  console.log('\n=== ENHANCED: payment shortcuts ===');
  dom.window.goHome(); await sleep(20);
  await star(dom, '4'); // repeat last payment
  check('*4 repeat skips to confirm + PIN', /Confirm Send Money/.test(text(dom)), text(dom));
  check('*4 restores amount', /1,000/.test(text(dom)), text(dom));

  dom.window.goHome(); await sleep(20);
  await star(dom, '1'); // Fuliza
  check('*1 opens Fuliza', /Fuliza M-PESA/.test(text(dom)) && /1: Borrow/.test(text(dom)), text(dom));

  key(dom, '1'); await sleep(10);
  type(dom, '500');
  send(dom); await sleep(20);
  check('Fuliza -> confirm + PIN', /Confirm Borrow Fuliza/.test(text(dom)), text(dom));
  type(dom, '1234');
  send(dom); await sleep(1700);
  check('Fuliza success', /Fuliza KES 500/.test(text(dom)) || /borrowed/.test(text(dom)), text(dom));

  dom.window.goHome(); await sleep(20);
  await star(dom, '2'); // PayBill
  check('*2 opens PayBill at business number', /Business Number/.test(text(dom)), text(dom));
  type(dom, '888880'); send(dom); await sleep(20);
  check('PayBill -> account', /Enter Account Number/.test(text(dom)), text(dom));
  type(dom, '123456'); send(dom); await sleep(20);
  type(dom, '300'); send(dom); await sleep(20);
  check('PayBill -> confirm + PIN (no confirm menu)', /Confirm Pay Bill/.test(text(dom)) && /Account: 123456/.test(text(dom)), text(dom));
  type(dom, '1234'); send(dom); await sleep(1700);
  check('PayBill success', /paid to/.test(text(dom)) && /888880/.test(text(dom)), text(dom));

  dom.window.goHome(); await sleep(20);
  await star(dom, '3'); // Till
  check('*3 opens Till at till number', /Enter Till Number/.test(text(dom)), text(dom));
  type(dom, '987654'); send(dom); await sleep(20);
  type(dom, '250'); send(dom); await sleep(20);
  check('Till -> confirm + PIN', /Confirm Buy Goods/.test(text(dom)), text(dom));
  type(dom, '1234'); send(dom); await sleep(1700);
  check('Till success', /Till 987654/.test(text(dom)), text(dom));

  console.log('\n=== ENHANCED: keypad editing, symbols, tappable menus ===');
  dom.window.goHome(); await sleep(20);
  key(dom, '1'); await sleep(10); // phone input
  sym(dom, '+'); await sleep(10);
  type(dom, '254712345678');
  await sleep(10);
  check('symbol + and +254 formatting', /\+254 712 345 678/.test(echo(dom)), echo(dom));
  del(dom); await sleep(5);
  check('Del removes one character', /\+254 712 345 67/.test(echo(dom)), echo(dom));
  clear(dom); await sleep(5);
  check('CLR removes all', echo(dom).replace(/\s/g, '').includes('_'), echo(dom));

  // account field accepts letters and symbols
  dom.window.goHome(); await sleep(20);
  await star(dom, '2');
  type(dom, '888880'); send(dom); await sleep(20);
  letters(dom, 'ACC');
  sym(dom, '/');
  type(dom, '42');
  await sleep(10);
  check('account accepts letters and /', /ACC\/42/.test(echo(dom)), echo(dom));

  check('copy key is removed', !dom.window.document.querySelector('[data-action="copy"]') && typeof dom.window.copyScreen === 'undefined');

  dom.window.goHome(); await sleep(20);
  click(dom, '.menu-line[data-idx="5"]'); await sleep(20);
  check('tapping a menu row selects it', /My Account/.test(text(dom)), text(dom));

  dom.window.goHome(); await sleep(20);
  dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  await sleep(10);
  dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await sleep(20);
  check('arrow + Enter activates highlighted row', /Enter phone number/.test(text(dom)), text(dom));

  console.log('\n=== ENHANCED: pause still works ===');
  dom.window.goHome(); await sleep(20);
  await star(dom, '*');
  check('** pause shows resume code', /Session Paused/.test(text(dom)) && /resume code/i.test(text(dom)), text(dom));

  console.log(`\n=== RESULT: ${pass} passed, ${fail} failed ===`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('TEST CRASH:', e); process.exit(2); });

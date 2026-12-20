/**
 * Dual keyboard tests: legacy multi-tap and QWERTY.
 * Verifies the shared engine on all three pages plus KADUNDA's chat composer.
 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const SRC = path.resolve(__dirname, '../src');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0;
let fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? '  ->  ' + extra : '')); }
}

function makeDom(page, mode, scripts, seed) {
  let html = fs.readFileSync(path.join(SRC, page), 'utf8');
  html = html.replace(/<script src="[^"]*"><\/script>/g, '');
  const dom = new JSDOM(html, {
    url: 'http://localhost/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  // jsdom has no 2D canvas; the KADUNDA Snake stage only needs a stub.
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.APP_MODE = mode;
  if (seed) Object.keys(seed).forEach((k) => window.localStorage.setItem(k, seed[k]));
  // Browser scripts share one global lexical scope; separate eval() calls do
  // not, so concatenate them for the jsdom harness.
  window.eval(scripts
    .map((s) => fs.readFileSync(path.join(SRC, 'assets', s), 'utf8'))
    .join('\n;\n'));
  window.document.dispatchEvent(new window.Event('DOMContentLoaded', { bubbles: true }));
  return dom;
}

function click(dom, sel, times = 1) {
  const el = dom.window.document.querySelector(sel);
  if (!el) throw new Error('Missing ' + sel);
  for (let i = 0; i < times; i++) {
    el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  }
}
function keydown(dom, key) {
  dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true }));
}
function buffer(dom) { return dom.window.__ussd().buffer; }
function doc(dom) { return dom.window.document; }

(async () => {
  console.log('\n=== KEYBOARD: markup on all pages ===');
  ['index.html', 'enhanced_index.html', 'kadunda.html'].forEach((page) => {
    const html = fs.readFileSync(path.join(SRC, page), 'utf8');
    check(page + ' has the keyboard mode switch',
      /class="keyboardSwitch"/.test(html) && /data-kb-mode="legacy"/.test(html) && /data-kb-mode="qwerty"/.test(html));
    check(page + ' reserves the keypad-area QWERTY pad',
      /id="qwertyPad"[^>]*hidden/.test(html));
  });

  console.log('\n=== KEYBOARD: static multi-tap map ===');
  const mainJs = fs.readFileSync(path.join(SRC, 'assets/main.js'), 'utf8');
  check('5 maps to JKL', /'5':\s*'jkl'/.test(mainJs));
  check('2 maps to ABC and 9 to WXYZ', /'2':\s*'abc'/.test(mainJs) && /'9':\s*'wxyz'/.test(mainJs));
  check('space is on 0', /'0':\s*' '/.test(mainJs));
  check('legacy and qwerty modes are type checked', /const KEYBOARD_MODES = \['legacy', 'qwerty'\]/.test(mainJs));

  console.log('\n=== KEYBOARD: quick toggle swaps the keypad area ===');
  let dom = makeDom('enhanced_index.html', 'enhanced', ['main.js', 'enhanced_flow.js']);
  check('starts in legacy mode', dom.window.__keyboard.getMode() === 'legacy');
  check('legacy button is pressed', doc(dom).querySelector('.kbModeBtn[data-kb-mode="legacy"]').getAttribute('aria-pressed') === 'true');
  check('numPad visible at start', doc(dom).querySelector('.numPad').hidden === false);
  check('qwertyPad hidden at start', doc(dom).getElementById('qwertyPad').hidden === true);

  click(dom, '.kbModeBtn[data-kb-mode="qwerty"]');
  check('toggles into qwerty mode', dom.window.__keyboard.getMode() === 'qwerty');
  check('qwerty button becomes pressed', doc(dom).querySelector('.kbModeBtn[data-kb-mode="qwerty"]').getAttribute('aria-pressed') === 'true');
  check('numPad hidden in qwerty mode', doc(dom).querySelector('.numPad').hidden === true);
  check('qwertyPad visible in qwerty mode', doc(dom).getElementById('qwertyPad').hidden === false);
  check('qwerty rows are built', doc(dom).querySelectorAll('.qwertyPad .qKey[data-qchar]').length >= 26);
  check('top qwerty row is qwerty', /^qwertyuiop$/.test(
    Array.from(doc(dom).querySelectorAll('.qwertyPad .qRow:first-child .qKey')).map((b) => b.textContent).join('')));
  check('mode is saved locally', /"keyboardMode":"qwerty"/.test(dom.window.localStorage.getItem('ussd_access_v1') || ''));

  click(dom, '.kbModeBtn[data-kb-mode="legacy"]');
  check('toggles back to legacy', dom.window.__keyboard.getMode() === 'legacy');
  check('numPad returns', doc(dom).querySelector('.numPad').hidden === false);
  check('qwertyPad hides again', doc(dom).getElementById('qwertyPad').hidden === true);

  const seed = { ussd_access_v1: dom.window.localStorage.getItem('ussd_access_v1') };
  const reloaded = makeDom('enhanced_index.html', 'enhanced', ['main.js', 'enhanced_flow.js'], seed);
  check('mode survives a reload', reloaded.window.__keyboard.getMode() === 'legacy', reloaded.window.__keyboard.getMode());

  console.log('\n=== KEYBOARD: legacy multi-tap typing ===');
  dom = makeDom('enhanced_index.html', 'enhanced', ['main.js', 'enhanced_flow.js']);
  dom.window.render({ content: 'Full name', dataset: () => {}, status: 'answerStandby' });
  await sleep(10);
  const five = '.numPad .btn[data-key="5"]';
  click(dom, five);
  check('first press on 5 = j', buffer(dom) === 'j', buffer(dom));
  click(dom, five);
  check('second press on 5 = k', buffer(dom) === 'k', buffer(dom));
  click(dom, five);
  check('third press on 5 = l', buffer(dom) === 'l', buffer(dom));
  click(dom, '.actionsPad [data-action="del"]');
  check('delete removes one character', buffer(dom) === '', buffer(dom));
  await sleep(950);
  click(dom, five);
  check('a pause starts a fresh multi-tap group', buffer(dom) === 'j', buffer(dom));

  console.log('\n=== KEYBOARD: QWERTY typing ===');
  click(dom, '.actionsPad [data-action="clear"]');
  click(dom, '.kbModeBtn[data-kb-mode="qwerty"]');
  ['h', 'e', 'l', 'l', 'o'].forEach((ch) => click(dom, `.qwertyPad .qKey[data-qchar="${ch}"]`));
  check('QWERTY keys type a word', buffer(dom) === 'hello', buffer(dom));
  click(dom, '.qwertyPad .qKey[data-qaction="shift"]');
  check('shift uppercases letter labels', doc(dom).querySelector('.qwertyPad .qKey[data-qchar="q"]').textContent === 'Q');
  click(dom, '.qwertyPad .qKey[data-qchar="q"]');
  check('shifted key inserts uppercase', buffer(dom) === 'helloQ', buffer(dom));
  click(dom, '.qwertyPad .qKey[data-qaction="layout"]');
  check('123 layout exposes digits', !!doc(dom).querySelector('.qwertyPad .qKey[data-qchar="1"]'));
  click(dom, '.qwertyPad .qKey[data-qchar="7"]');
  check('123 layout inserts a literal digit', buffer(dom) === 'helloQ7', buffer(dom));
  click(dom, '.qwertyPad .qKey[data-qaction="backspace"]');
  check('QWERTY backspace works', buffer(dom) === 'helloQ', buffer(dom));
  click(dom, '.qwertyPad .qKey[data-qaction="layout"]');
  check('ABC layout restores letters', !!doc(dom).querySelector('.qwertyPad .qKey[data-qchar="q"]'));
  check('shift resets with layout', doc(dom).querySelector('.qwertyPad .qKey[data-qchar="q"]').textContent === 'q');

  dom.window.render({ content: 'Enter amount', dataset: () => {}, status: 'answerStandby' });
  click(dom, '.qwertyPad .qKey[data-qaction="layout"]');
  click(dom, '.qwertyPad .qKey[data-qchar="5"]');
  check('numeric fields still take one press = one digit', buffer(dom) === '5', buffer(dom));
  keydown(dom, '7');
  check('physical digits are literal in qwerty mode', buffer(dom) === '57', buffer(dom));

  dom.window.render({ content: 'Full name', dataset: () => {}, status: 'answerStandby' });
  click(dom, '.kbModeBtn[data-kb-mode="legacy"]');
  ['5', '5', '5'].forEach((key) => keydown(dom, key));
  check('physical digits multi-tap in legacy free text', buffer(dom) === 'l', buffer(dom));

  console.log('\n=== KEYBOARD: compact slider markup ===');
  ['index.html', 'enhanced_index.html', 'kadunda.html'].forEach((page) => {
    const html = fs.readFileSync(path.join(SRC, page), 'utf8');
    check(page + ' uses the slender segmented slider',
      /class="kbSwitchTrack"/.test(html) && /class="kbSwitchLabel">KB</.test(html));
  });
  const styleCss = fs.readFileSync(path.join(SRC, 'assets/style.css'), 'utf8');
  check('slider buttons are compact', /\.kbModeBtn\s*\{[^}]*padding:\s*2px 7px/.test(styleCss));
  check('qwerty keys have a reduced height', /\.qwertyPad \.qKey\s*\{[^}]*padding:\s*4px 0/.test(styleCss));

  console.log('\n=== KEYBOARD: switching modes on the lock screen ===');
  const lockDom = makeDom('kadunda.html', 'kadunda', ['main.js', 'kadunda_flow.js', 'kadunda_panels.js']);
  await sleep(80);
  lockDom.window.__kadundaPanels.bootSkip();
  await sleep(60);
  check('lock screen is active', lockDom.window.__kadundaLocked() === true);

  click(lockDom, '.kbModeBtn[data-kb-mode="qwerty"]');
  check('slider switches to qwerty while locked', lockDom.window.__keyboard.getMode() === 'qwerty');
  check('qwerty pad is usable on the lock screen', doc(lockDom).getElementById('qwertyPad').hidden === false);
  click(lockDom, '#qwertyPad [data-qaction="layout"]');
  check('numbers layout is reachable on the lock screen',
    doc(lockDom).querySelectorAll('#qwertyPad .qKey[data-qchar]').length >= 10);
  ['1', '2', '3', '4'].forEach((digit) => {
    const el = Array.from(doc(lockDom).querySelectorAll('#qwertyPad .qKey[data-qchar]'))
      .find((n) => n.getAttribute('data-qchar') === digit);
    el.dispatchEvent(new lockDom.window.MouseEvent('click', { bubbles: true }));
  });
  check('PIN can be typed from the qwerty numbers pad', lockDom.window.__kadundaLocked() === false);

  lockDom.window.__kadundaPanels.lock();
  await sleep(20);
  click(lockDom, '.kbModeBtn[data-kb-mode="legacy"]');
  check('slider switches back to legacy while locked', lockDom.window.__keyboard.getMode() === 'legacy');
  ['1', '2', '3', '4'].forEach((digit) => click(lockDom, '.numPad .btn[data-key="' + digit + '"]'));
  check('PIN can be typed from the legacy numpad', lockDom.window.__kadundaLocked() === false);

  lockDom.window.__kadundaPanels.lock();
  await sleep(20);
  ['1', '2', '3', '4'].forEach((digit) => keydown(lockDom, digit));
  check('PIN can be typed from a physical keyboard', lockDom.window.__kadundaLocked() === false);

  console.log('\n=== KEYBOARD: KADUNDA chat composer ===');
  dom = makeDom('kadunda.html', 'kadunda', ['main.js', 'kadunda_flow.js', 'kadunda_panels.js']);
  await sleep(80);
  dom.window.__kadundaPanels.bootSkip();
  await sleep(60);
  dom.window.__kadundaPanels.unlock();
  await sleep(30);
  dom.window.displayMessages();
  await sleep(20);
  click(dom, '[data-pact="msg:msg_mama"]');
  await sleep(20);
  click(dom, '[data-pact="chatreply"]');
  await sleep(10);
  check('composer is active', dom.window.__kadundaComposerActive() === true);
  click(dom, '.numPad .btn[data-key="5"]');
  check('composer first press = j', doc(dom).getElementById('kChatText').textContent === 'j');
  click(dom, '.numPad .btn[data-key="5"]');
  check('composer second press = k', doc(dom).getElementById('kChatText').textContent === 'k');
  click(dom, '.numPad .btn[data-key="5"]');
  check('composer third press = l', doc(dom).getElementById('kChatText').textContent === 'l');
  click(dom, '.kbModeBtn[data-kb-mode="qwerty"]');
  click(dom, '.qwertyPad .qKey[data-qchar="a"]');
  check('QWERTY types into the composer', doc(dom).getElementById('kChatText').textContent === 'la', doc(dom).getElementById('kChatText').textContent);
  click(dom, '.qwertyPad .qKey[data-qaction="backspace"]');
  check('composer backspace works', doc(dom).getElementById('kChatText').textContent === 'l', doc(dom).getElementById('kChatText').textContent);
  keydown(dom, '5');
  check('physical digit is literal in qwerty composer', doc(dom).getElementById('kChatText').textContent === 'l5', doc(dom).getElementById('kChatText').textContent);
  keydown(dom, 'z');
  check('physical letters stay direct in the composer', doc(dom).getElementById('kChatText').textContent === 'l5z', doc(dom).getElementById('kChatText').textContent);
  click(dom, '.qwertyPad .qKey[data-qaction="send"]');
  await sleep(20);
  const sent = JSON.parse(dom.window.localStorage.getItem('kadunda_v1') || '{}').sent || [];
  check('QWERTY send posts the composer text', sent.length === 1 && sent[0].body === 'l5z', JSON.stringify(sent[0] || null));

  console.log(`\n=== KEYBOARD RESULT: ${pass} passed, ${fail} failed ===`);
  process.exit(fail ? 1 : 0);
})().catch((err) => {
  console.error('KEYBOARD TEST CRASH:', err);
  process.exit(2);
});

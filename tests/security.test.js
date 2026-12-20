const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const SRC = path.resolve(__dirname, '../src');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? '  ->  ' + extra : '')); }
}

function htmlFor(page) {
  return fs.readFileSync(path.join(SRC, page), 'utf8')
    .replace(/<script src="[^"]*"><\/script>/g, '');
}

function makeDom(page) {
  const html = htmlFor(page);
  const dom = new JSDOM(html, {
    url: 'http://localhost/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
  });
  dom.window.APP_MODE = /enhanced/.test(page) ? 'enhanced' : 'baseline';
  const scripts = /enhanced/.test(page)
    ? ['main.js', 'enhanced_flow.js']
    : ['main.js', 'mpesa_flow.js'];
  scripts.forEach((s) => dom.window.eval(fs.readFileSync(path.join(SRC, 'assets', s), 'utf8')));
  dom.window.document.dispatchEvent(new dom.window.Event('DOMContentLoaded', { bubbles: true }));
  return dom;
}

function click(dom, sel) {
  const el = dom.window.document.querySelector(sel);
  if (!el) throw new Error('Missing ' + sel);
  el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
}
function key(dom, k) { click(dom, `.numPad .btn[data-key="${k}"]`); }
function type(dom, s) { for (const c of s) key(dom, c); }
const send = (dom) => click(dom, '.actionsPad [data-action="send"]');

(async () => {
  const assets = fs.readdirSync(path.join(SRC, 'assets'))
    .filter(f => f.endsWith('.js'))
    .map(f => ({ name: f, code: fs.readFileSync(path.join(SRC, 'assets', f), 'utf8') }));
  const source = assets.map(a => `\n/* ${a.name} */\n${a.code}`).join('\n');
  const pages = ['index.html', 'enhanced_index.html'];

  console.log('\n=== STATIC: dangerous APIs ===');
  check('no eval()', !/\beval\s*\(/.test(source));
  check('no new Function()', !/new\s+Function\s*\(/.test(source));
  check('no document.write()', !/document\.write\s*\(/.test(source));
  check('no fetch / XHR / WebSocket', !/fetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/.test(source));
  check('no clipboard or execCommand', !/navigator\.clipboard|execCommand/.test(source));
  check('no network URLs in app logic', !/https?:\/\//.test(source));

  console.log('\n=== STATIC: page hardening ===');
  for (const page of pages) {
    const html = fs.readFileSync(path.join(SRC, page), 'utf8');
    check(`${page}: strict CSP meta`, /Content-Security-Policy/.test(html) &&
      /default-src 'none'/.test(html) && /connect-src 'none'/.test(html));
    check(`${page}: no inline scripts`, !/<script(?![^>]*\bsrc=)[^>]*>/i.test(html));
    check(`${page}: no third-party resources`, !/https?:\/\//.test(html));
  }

  console.log('\n=== RUNTIME: XSS is escaped, not executed ===');
  let dom = makeDom('enhanced_index.html');
  await sleep(30);
  dom.window.__xss = 0;

  await dom.window.render({
    content: '1: <img src=x onerror="window.__xss=1">',
    dataset: [null, { title: 'evil', confirm: () => {} }],
    status: 'options',
  });
  await sleep(10);
  const content = dom.window.document.querySelector('.content');
  check('menu payload renders as text', !content.querySelector('img') && /<img/.test(content.textContent));
  check('menu payload did not execute', dom.window.__xss === 0);

  await dom.window.render({
    content: '<script>window.__xss=1</script>',
    status: 'final',
  });
  await sleep(10);
  check('final-screen payload renders as text', !dom.window.document.querySelector('.content script'));
  check('final-screen payload did not execute', dom.window.__xss === 0);

  // Typing markup into a phone field must be rejected / escaped.
  key(dom, '1'); await sleep(10);
  dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: '<', bubbles: true }));
  const echo = dom.window.document.getElementById('inputEcho');
  check('input rejects markup characters', !echo.querySelector('img') && !/<img/.test(echo.innerHTML));

  console.log('\n=== RUNTIME: PIN is never persisted or exposed ===');
  dom.window.goHome(); await sleep(20);
  key(dom, '1'); await sleep(10);
  type(dom, '0712345678'); send(dom); await sleep(20);
  type(dom, '1000'); send(dom); await sleep(20);
  type(dom, '9182'); send(dom); await sleep(1800);

  const local = JSON.stringify(dom.window.localStorage);
  const session = JSON.stringify(dom.window.sessionStorage);

  // A 4-digit PIN can appear by chance inside a millisecond timestamp in the
  // resume token (e.g. 1797777918203). Check stored field values rather than
  // doing a blind substring search over the whole serialised store.
  function storesPin(store) {
    const hasPin = (value) => {
      if (typeof value === 'string') return value === '9182' || /(?<!\d)9182(?!\d)/.test(value);
      if (typeof value === 'number') return String(value) === '9182';
      if (Array.isArray(value)) return value.some(hasPin);
      if (value && typeof value === 'object') return Object.values(value).some(hasPin);
      return false;
    };
    return Object.keys(store).some((key) => {
      let value = store.getItem(key);
      try { value = JSON.parse(value); } catch (_) { /* keep the raw value */ }
      return hasPin(value);
    });
  }
  check('PIN not in localStorage', !storesPin(dom.window.localStorage));
  check('PIN not in sessionStorage', !storesPin(dom.window.sessionStorage));
  check('PIN cleared from memory', dom.window.session.inputs.pin === null);
  check('no pin field in stored preferences', !/"pin"\s*:/.test(local + session));

  const allowedLocal = ['ussd_prefs_v1', 'ussd_access_v1'];
  const localKeys = Object.keys(dom.window.localStorage);
  check('localStorage only uses known preference keys', localKeys.every(k => allowedLocal.includes(k)), localKeys.join(','));

  const token = dom.window.EnhancementEngine.pauseSession();
  const decoded = dom.window.atob(token);
  check('resume token contains no PIN field', !/"pin"\s*:/.test(decoded) && !decoded.includes('9182'));

  console.log('\n=== RUNTIME: copy removed ===');
  check('no copy control in DOM', !dom.window.document.querySelector('[data-action="copy"]'));
  check('no copyScreen API exposed', typeof dom.window.copyScreen === 'undefined');

  console.log('\n=== RUNTIME: tampered storage is sanitised ===');
  const dirty = new JSDOM(htmlFor('enhanced_index.html'), {
    url: 'http://localhost/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
  });
  dirty.window.APP_MODE = 'enhanced';
  dirty.window.localStorage.setItem('ussd_prefs_v1', '{"__proto__":{"polluted":true},' +
    '"lastRecipient":{"phone":"0712345678","name":"<img src=x onerror=\\"window.__xss=1\\">"},' +
    '"favoriteAmounts":[50,-5,"x",2.5],' +
    '"recentContacts":[{"phone":"0712345678","name":"<img src=x onerror=\\"window.__xss=1\\">","evil":true}],' +
    '"lastTransaction":{"type":"send","amount":100,"pin":"9182"}}');
  dirty.window.localStorage.setItem('ussd_access_v1', JSON.stringify({
    language: '<script>', fontSize: 'huge', highContrast: 'yes', voiceEnabled: 1,
  }));
  ['main.js', 'enhanced_flow.js'].forEach((s) =>
    dirty.window.eval(fs.readFileSync(path.join(SRC, 'assets', s), 'utf8')));
  dirty.window.document.dispatchEvent(new dirty.window.Event('DOMContentLoaded', { bubbles: true }));
  await sleep(30);

  const prefs = dirty.window.EnhancementEngine.getUserPrefs();
  const acc = dirty.window.EnhancementEngine.getAccessibility();
  check('tampered storage cannot pollute Object.prototype', ({}).polluted === undefined);
  check('tampered last transaction drops the PIN', !('pin' in prefs.lastTransaction));
  check('favourite amounts are integers only', prefs.favoriteAmounts.every(Number.isInteger) && prefs.favoriteAmounts.length === 2);
  check('recent contacts keep known fields only', prefs.recentContacts.every(c => !('evil' in c)));
  check('invalid language is rejected', acc.language === 'en');
  check('invalid font size is rejected', acc.fontSize === 'normal');
  check('invalid contrast flag is rejected', acc.highContrast === false);

  key(dirty, '1'); await sleep(10);
  key(dirty, '0'); send(dirty); await sleep(20);
  const recentText = dirty.window.document.querySelector('.content').textContent;
  check('tampered contact name is escaped on render',
    !dirty.window.document.querySelector('.content img') && /<img/.test(recentText));

  console.log(`\n=== SECURITY RESULT: ${pass} passed, ${fail} failed ===`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('SECURITY TEST CRASH:', e); process.exit(2); });

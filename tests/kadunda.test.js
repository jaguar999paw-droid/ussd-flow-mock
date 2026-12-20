/**
 * KADUNDA retro-layer tests.
 * Loads the real kadunda.html and scripts through jsdom, like the main suite.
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

function makeDom() {
  let html = fs.readFileSync(path.join(SRC, 'kadunda.html'), 'utf8');
  html = html.replace(/<script src="[^"]*"><\/script>/g, '');
  const dom = new JSDOM(html, {
    url: 'http://localhost:8080/kadunda.html',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  window.APP_MODE = 'kadunda';
  // jsdom ships no 2D canvas; a stub keeps the Snake stage from logging
  // "Not implemented" while still exercising open/close/keys.
  window.HTMLCanvasElement.prototype.getContext = () => null;
  // Browser scripts share one global lexical scope; separate window.eval()
  // calls do not, so concatenate them for the test harness.
  window.eval(['main.js', 'kadunda_flow.js', 'kadunda_panels.js']
    .map((s) => fs.readFileSync(path.join(SRC, 'assets', s), 'utf8'))
    .join('\n;\n'));
  window.document.dispatchEvent(new window.Event('DOMContentLoaded', { bubbles: true }));
  return dom;
}

function content(dom) {
  return dom.window.document.querySelector('.content').textContent.replace(/\s+/g, ' ').trim();
}
function press(dom, key) {
  dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true }));
}
function click(dom, sel) {
  const el = dom.window.document.querySelector(sel);
  if (!el) throw new Error('Missing ' + sel);
  el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
}
function key(dom, k) {
  click(dom, `.numPad .btn[data-key="${k}"]`);
}
function send(dom) {
  click(dom, '.actionsPad [data-action="send"]');
}
function dots(dom) {
  return dom.window.document.querySelectorAll('#kLockDots i.on').length;
}
function typePin(dom, pin) {
  for (const d of String(pin)) press(dom, d);
}

(async () => {
  console.log('\n=== KADUNDA: power-on and lock screen ===');
  let dom = makeDom();
  await sleep(80);
  check('boot overlay appears', !!dom.window.document.getElementById('kBoot'));
  check('boot shows the KADUNDA wordmark', /KADUNDA/.test(dom.window.document.getElementById('kBoot').textContent));
  check('boot logo image is wired', !!dom.window.document.querySelector('#kBoot img.kBootLogo'));
  check('boot logo uses the KDN brand mark', /art-logo/.test(dom.window.document.querySelector('#kBoot img.kBootLogo').getAttribute('src')));
  check('phone starts in boot state', dom.window.__kadundaPanels.isBooting() === true);

  press(dom, 'Enter');
  await sleep(300);
  check('OK skips the boot animation', !dom.window.document.getElementById('kBoot'));
  check('boot hands over to the lock screen', !!dom.window.document.getElementById('kLock'));
  check('lock screen blocks the launcher', dom.window.__kadundaPanels.isLocked() === true);
  check('lock screen shows a clock', /\d{2}:\d{2}/.test(dom.window.document.getElementById('kLockTime').textContent));

  typePin(dom, '12');
  await sleep(10);
  check('PIN dots fill as digits are typed', dots(dom) === 2, String(dots(dom)));
  typePin(dom, '99');
  await sleep(20);
  check('wrong PIN keeps the phone locked', dom.window.__kadundaPanels.isLocked() === true);
  check('wrong PIN shows a retry message', /Wrong PIN/.test(dom.window.document.getElementById('kLockMsg').textContent));
  check('wrong PIN clears the dots', dots(dom) === 0, String(dots(dom)));

  typePin(dom, '1234');
  await sleep(300);
  check('demo PIN unlocks the phone', dom.window.__kadundaPanels.isLocked() === false);
  check('lock overlay is removed', !dom.window.document.getElementById('kLock'));
  check('landing page appears after unlock', !!dom.window.document.getElementById('kHomePage'));
  check('landing page greets the user', /Habari/.test(dom.window.document.getElementById('kHomePage').textContent));
  check('app grid waits behind the landing page', !dom.window.document.getElementById('kLauncher'));
  check('landing page is minimal before choosing an app', !dom.window.document.querySelector('#kHomePage .kHomeFeature') && !dom.window.document.querySelector('#kHomePage .kHomeNav'));
  check('landing page shows four dock actions', dom.window.document.querySelectorAll('#kHomePage .kHomeDockRow .kQuickBtn').length === 4);
  check('KDN brand plate is on the phone body', /KDN/.test((dom.window.document.querySelector('.kBrand') || {}).textContent || ''));
  check('persistent header and footer bands wrap the screen', !!dom.window.document.querySelector('.kHead #kStatus') && !!dom.window.document.querySelector('.kFoot .actionsPad'));
  check('navigation helper strip is removed', !dom.window.document.getElementById('keyHints'));

  // Apps are now opened from the Home page tile (no dedicated nav-pad key).
  check('Apps key removed from nav pad', !dom.window.document.querySelector('#kAppsKey'));
  click(dom, '[data-khome="apps"]');
  await sleep(20);
  check('Home Apps tile opens the launcher grid', !!dom.window.document.getElementById('kLauncher'));
  click(dom, '[data-khome="home"]');
  await sleep(20);

  console.log('\n=== KADUNDA: persistent shell ===');
  click(dom, '[data-khome="apps"]');
  await sleep(20);
  check('Apps opens the launcher grid', !!dom.window.document.getElementById('kLauncher'));
  check('launcher has nine apps', dom.window.document.querySelectorAll('.kTile').length === 9);
  check('status bar is present', !!dom.window.document.getElementById('kStatus'));
  check('status clock is painted', /\d{2}:\d{2}/.test(dom.window.document.getElementById('kClock').textContent));
  check('home clock widget is painted', /\d{2}:\d{2}/.test(dom.window.document.querySelector('.kHomeClock').textContent));
  check('no duplicate clock/date/unread IDs', dom.window.document.querySelectorAll('#kHomeClock').length === 0 && dom.window.document.querySelectorAll('.kHomeClock').length === 1);
  check('home dock is present', dom.window.document.querySelectorAll('.kDockBtn').length === 4);
  check('theme defaults to nokia', dom.window.__kadunda().theme === 'nokia', dom.window.__kadunda().theme);
  check('wallpaper defaults to sunset', dom.window.__kadunda().wall === 'sunset', dom.window.__kadunda().wall);

  console.log('\n=== KADUNDA: cardinal navigation ===');
  press(dom, 'ArrowRight');
  await sleep(10);
  check('ArrowRight moves selection', dom.window.__kadunda().launcherIndex === 1, String(dom.window.__kadunda().launcherIndex));
  press(dom, 'ArrowDown');
  await sleep(10);
  check('ArrowDown moves selection by a row', dom.window.__kadunda().launcherIndex === 4, String(dom.window.__kadunda().launcherIndex));
  press(dom, 'Enter');
  await sleep(20);
  check('OK opens the selected app', /Tools/.test(content(dom)), content(dom).slice(0, 80));
  check('launcher is hidden after opening', !dom.window.document.getElementById('kLauncher'));
  check('open panel uses the panel shell', !!dom.window.document.querySelector('.content.kPanel'));

  // Home returns to the landing page, then Apps re-enters the grid.
  dom.window.goHome();
  await sleep(20);
  check('home returns to the landing page', !!dom.window.document.getElementById('kHomePage'));
  click(dom, '[data-khome="apps"]');
  await sleep(20);
  check('Apps reopens the launcher', !!dom.window.document.getElementById('kLauncher'));
  press(dom, 'Escape');
  await sleep(20);
  check('red key returns to the Home Page', !!dom.window.document.getElementById('kHomePage') && !dom.window.document.getElementById('kLauncher'));
  click(dom, '[data-khome="apps"]');
  await sleep(20);
  key(dom, '9');
  await sleep(20);
  check('numeric key opens the ninth app', /Settings/.test(content(dom)), content(dom).slice(0, 80));

  console.log('\n=== KADUNDA: settings, themes and wallpapers ===');
  check('settings offer five themes', dom.window.document.querySelectorAll('.kpTheme').length === 5);
  check('settings offer seven photo wallpapers', dom.window.document.querySelectorAll('.kpWall').length === 7);
  check('settings header is short (no sub line)', !/kpSub/.test(dom.window.document.querySelector('.kpHead').innerHTML));
  const settingsCss = fs.readFileSync(path.join(SRC, 'assets', 'kadunda_panels.css'), 'utf8');
  const settingsBars = dom.window.document.querySelectorAll('.kpSettingsGroup .kpSetBar');
  check('settings options render as themed bars', settingsBars.length >= 10 &&
    Array.from(settingsBars).every((b) => b.querySelector('.kpBarLabel')));
  check('long setting values truncate instead of stretching',
    /\.kpBarLabel \{[^}]*text-overflow: ellipsis/.test(settingsCss) &&
    /\.kpBarValue \{[^}]*text-overflow: ellipsis/.test(settingsCss));
  check('setting text keeps full foreground strength', /\.kpBarValue \{[^}]*opacity: 1/.test(settingsCss));
  check('settings scroll area has edge-fade and a more-below cue',
    !!dom.window.document.querySelector('.kpSettingsScroll') &&
    !!dom.window.document.getElementById('kSettingsScrollCue') &&
    /\.kpSettingsScroll \{[^}]*mask-image/.test(settingsCss));
  check('bar backgrounds come from theme tokens, not fixed colours',
    /\.kpSettingsGroup \.kpSetBar \{[^}]*var\(--screen-bg\)[^}]*var\(--screen-ink\)/.test(settingsCss));
  check('settings rows do not carry placeholder chevrons', !/<b>›<\/b>/.test(dom.window.document.querySelector('.content').innerHTML));
  check('the retired graph wallpaper is gone', !/data-pact="wl:grid"/.test(dom.window.document.querySelector('.content').innerHTML));
  check('retired lcd/paper wallpapers are replaced by photos', !dom.window.document.querySelector('[data-pact="wl:lcd"]') && !dom.window.document.querySelector('[data-pact="wl:paper"]') && !!dom.window.document.querySelector('[data-pact="wl:lakeside"]'));
  click(dom, '[data-pact="wl:city"]');
  await sleep(20);
  check('image wallpaper can be selected', dom.window.__kadunda().wall === 'city', dom.window.__kadunda().wall);
  check('wallpaper is applied to the body', dom.window.document.body.getAttribute('data-kwall') === 'city');
  click(dom, '[data-pact="wl:heli"]');
  await sleep(20);
  check('newest-photo wallpaper can be selected', dom.window.__kadunda().wall === 'heli' && dom.window.document.body.getAttribute('data-kwall') === 'heli');
  click(dom, '[data-pact="wl:sunset"]');
  await sleep(10);
  dom.window.__kadundaTest.setTheme('amber');
  await sleep(10);
  check('theme can be changed', dom.window.__kadunda().theme === 'amber', dom.window.__kadunda().theme);
  check('theme is applied to the body', dom.window.document.body.getAttribute('data-ktheme') === 'amber');
  const stored = JSON.parse(dom.window.localStorage.getItem('kadunda_ui_v1'));
  check('theme is persisted', stored && stored.theme === 'amber', JSON.stringify(stored));
  dom.window.__kadundaTest.setProfile('silent');
  await sleep(10);
  check('silent profile disables beeps', dom.window.__kadunda().ui.beeps === false);
  check('silent profile disables vibration', dom.window.__kadunda().ui.vibrate === false);

  console.log('\n=== KADUNDA: screensaver ===');
  dom.window.__kadundaTest.showSaver();
  await sleep(20);
  check('screensaver appears', !!dom.window.document.getElementById('kSaver'));
  check('screensaver shows the wallpaper photo', !!dom.window.document.querySelector('#kSaver .kSaverBg.wall-sunset'));
  press(dom, 'ArrowUp');
  await sleep(20);
  check('any key wakes the screensaver', !dom.window.document.getElementById('kSaver'));

  console.log('\n=== KADUNDA: games ===');
  dom.window.kPanelHome();
  await sleep(10);
  dom.window.kSnakeOpen();
  await sleep(20);
  check('snake stage opens', !!dom.window.document.getElementById('kStage'));
  check('snake canvas exists', !!dom.window.document.getElementById('kSnake'));
  check('snake state is live', dom.window.__kadunda().stage === 'snake', String(dom.window.__kadunda().stage));
  press(dom, '2');
  await sleep(180);
  check('snake accepts cardinal key', dom.window.__kadunda().snake !== null);
  const snakeCanvas = dom.window.document.getElementById('kSnake');
  const tsEv = new dom.window.Event('touchstart', { bubbles: true });
  tsEv.touches = [{ clientX: 100, clientY: 50 }];
  snakeCanvas.dispatchEvent(tsEv);
  const teEv = new dom.window.Event('touchend', { bubbles: true });
  teEv.changedTouches = [{ clientX: 190, clientY: 50 }];
  snakeCanvas.dispatchEvent(teEv);
  check('snake swipe steers right', (dom.window.__kadunda().snake || {}).next && dom.window.__kadunda().snake.next.x === 1, JSON.stringify(dom.window.__kadunda().snake));
  dom.window.__kadundaTest.closeStage();
  await sleep(10);
  check('snake stage closes', !dom.window.document.getElementById('kStage'));

  dom.window.kSnakeOpen();
  await sleep(20);
  click(dom, '.actionsPad [data-action="menu"]');
  await sleep(20);
  check('on-screen menu key closes a stage', !dom.window.document.getElementById('kStage') && dom.window.__kadunda().stage === null, String(dom.window.__kadunda().stage));

  const value = dom.window.__kadundaTest.evalExpr('(250+50)/3');
  check('calculator evaluates precedence', value === 100, String(value));
  const value2 = dom.window.__kadundaTest.evalExpr('2+3*4');
  check('calculator evaluates multiplication first', value2 === 14, String(value2));
  let caught = false;
  try { dom.window.__kadundaTest.evalExpr('2/0'); } catch (e) { caught = true; }
  check('calculator rejects division by zero', caught);

  dom.window.kStartGuess();
  await sleep(20);
  const target = dom.window.__kadunda().guess.target;
  check('guess game starts with a target', target >= 1 && target <= 100, String(target));
  for (const ch of String(target)) key(dom, ch);
  send(dom);
  await sleep(30);
  check('guess accepts the correct number', /You got it/.test(content(dom)), content(dom).slice(0, 90));

  console.log('\n=== KADUNDA: rich app panels ===');
  dom.window.goHome();
  await sleep(20);
  dom.window.displayMusicCorner();
  await sleep(20);
  check('music panel exposes tabs', dom.window.document.querySelectorAll('.kpTab').length === 3);
  check('music panel lists tracks', /Silence, please/.test(content(dom)), content(dom).slice(0, 100));
  check('built-in tune rows are offered', dom.window.document.querySelectorAll('[data-pact^="tune:"]').length === 3);
  // Stub a minimal AudioContext so the chiptune scheduler runs in jsdom.
  dom.window.AudioContext = function FakeAudioContext() {
    this.currentTime = 0;
    this.state = 'running';
    this.destination = {};
    this.createOscillator = () => ({ type: '', frequency: { setValueAtTime() {} }, connect() { return { connect() {} }; }, start() {}, stop() {} });
    this.createGain = () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() { return { connect() {} }; } });
  };
  click(dom, '[data-pact="tune:sunrise"]');
  await sleep(20);
  check('built-in tune plays via synthesis', dom.window.__kadunda().tuneName === 'sunrise' && /Sunrise Loop/.test(content(dom)));
  click(dom, '[data-pact="mtoggle"]');
  await sleep(20);
  check('transport toggle stops the tune', dom.window.__kadunda().tuneName === null);
  click(dom, '[data-pact="mtab:playlists"]');
  await sleep(20);
  check('music tabs switch views', /Playlists/.test(content(dom)), content(dom).slice(0, 80));
  dom.window.kPanelHome();

  dom.window.displayMovieBucket();
  await sleep(20);
  check('movies render poster cards', dom.window.document.querySelectorAll('.kpPosterCard').length === 3);
  check('movies use real poster art', dom.window.document.querySelectorAll('.kpPoster img').length === 3);
  click(dom, '[data-pact="mv:mov_static"]');
  await sleep(20);
  check('movie detail opens', !!dom.window.document.querySelector('.kpDetailPoster'));
  check('movie detail shows a rating', dom.window.document.querySelectorAll('.kpStars .kpStar.on').length === 4);
  dom.window.kPanelBack();
  await sleep(10);
  check('movie back returns to the list', dom.window.document.querySelectorAll('.kpPosterCard').length === 3);
  dom.window.kPanelHome();

  dom.window.displayFileExchange();
  await sleep(20);
  check('files panel offers four actions', dom.window.document.querySelectorAll('.kpActionCard').length === 4);
  check('files panel states the transport boundary', /Deliberate transfers only/i.test(content(dom)));
  dom.window.kPanelHome();

  dom.window.displayGames();
  await sleep(20);
  check('games panel uses cards', dom.window.document.querySelectorAll('.kpGameCard').length === 2);
  click(dom, '[data-pact="g:scores"]');
  await sleep(20);
  check('high scores open as a panel', /High scores/.test(content(dom)), content(dom).slice(0, 80));
  dom.window.kPanelHome();

  dom.window.displayCalculator();
  await sleep(20);
  ['7', '+', '8'].forEach((k) => press(dom, k));
  press(dom, 'Enter');
  await sleep(20);
  check('calculator panel keypad evaluates', dom.window.document.getElementById('kCalcExpr').textContent === '15', dom.window.document.getElementById('kCalcExpr').textContent);
  dom.window.kPanelHome();

  dom.window.displayCalendar();
  await sleep(20);
  check('calendar draws the current month', dom.window.document.querySelectorAll('.kpCalDay').length >= 28);
  check('calendar marks today', dom.window.document.querySelectorAll('.kpCalDay.today').length === 1);
  dom.window.kPanelHome();

  dom.window.displayAlarm();
  await sleep(20);
  check('alarm panel has a face and switch', !!dom.window.document.querySelector('.kpAlarmTime') && !!dom.window.document.querySelector('.kpToggleRow'));
  dom.window.kPanelHome();

  dom.window.displayRingtones();
  await sleep(20);
  check('ringtones panel lists four tones', dom.window.document.querySelectorAll('.kpRing').length === 4);
  dom.window.kPanelHome();

  console.log('\n=== KADUNDA: messages and chat ===');
  const unreadBefore = dom.window.__kadunda().unread;
  dom.window.displayMessages();
  await sleep(20);
  check('inbox renders', /Messages/.test(content(dom)), content(dom).slice(0, 80));
  check('inbox rows are tappable', dom.window.document.querySelectorAll('.kpMsgRow').length >= 4);
  click(dom, '[data-pact="msg:msg_mama"]');
  await sleep(20);
  check('chat opens with bubbles', dom.window.document.querySelectorAll('.kpBubble').length >= 1);
  check('opening a message marks it read', dom.window.__kadunda().unread === unreadBefore - 1, `${unreadBefore} -> ${dom.window.__kadunda().unread}`);
  click(dom, '[data-pact="chatreply"]');
  await sleep(10);
  ['H', 'i'].forEach((ch) => press(dom, ch));
  press(dom, 'Enter');
  await sleep(20);
  const sent = JSON.parse(dom.window.localStorage.getItem('kadunda_v1')).sent || [];
  check('chat reply is stored', sent.length === 1 && sent[0].body === 'Hi', JSON.stringify(sent[0] || null));
  dom.window.kPanelHome();

  dom.window.displayContacts();
  await sleep(20);
  check('contacts render', /Contacts/.test(content(dom)), content(dom).slice(0, 60));
  check('contacts list is populated', dom.window.document.querySelectorAll('.kpRow').length >= 4);
  check('seeded contacts are available', dom.window.__kadunda().unread >= 0);
  dom.window.kPanelHome();

  dom.window.displayProfiles();
  await sleep(20);
  check('profiles panel lists sound profiles', dom.window.document.querySelectorAll('.kpProfile').length >= 4);
  dom.window.kPanelHome();

  dom.window.displaySecretCodes();
  await sleep(10);
  check('secret codes render as a grid', dom.window.document.querySelectorAll('.kpCode').length === 4);
  dom.window.__kadundaTest.handleSecret('*#3310#');
  await sleep(10);
  check('secret code responds', /Indestructible/.test(content(dom)), content(dom).slice(0, 80));

  console.log('\n=== KADUNDA: dialer and call log ===');
  dom.window.goHome();
  await sleep(10);
  dom.window.kDialerOpen();
  await sleep(20);
  check('dialer opens', /Dialer/.test(content(dom)));
  check('dialer has a full keypad', dom.window.document.querySelectorAll('.kpDialKey').length === 12);
  ['0', '7', '1', '2'].forEach((d) => press(dom, d));
  check('dialer echoes digits', /0712/.test(dom.window.document.getElementById('kDialDisplay').textContent));
  click(dom, '[data-pact="dcall"]');
  await sleep(20);
  check('dialer starts a demo call', dom.window.__kadunda().stage === 'call');
  press(dom, 'Escape');
  await sleep(20);
  check('call can be ended', dom.window.__kadunda().stage === null);
  const calls = JSON.parse(dom.window.localStorage.getItem('kadunda_v1')).calls || [];
  check('call is written to the log', calls.length >= 1 && calls[0].number === '0712', JSON.stringify(calls[0] || null));
  dom.window.kPanelHome();

  console.log('\n=== KADUNDA: tailnet test card ===');
  dom.window.displayTailnet();
  await sleep(20);
  check('tailnet card shows host', /localhost:8080/.test(content(dom)), content(dom).slice(0, 120));
  check('tailnet card names the mode', /Local loopback/.test(content(dom)), content(dom).slice(0, 120));
  check('tailnet card offers the live URL', /http:\/\/localhost:8080\/kadunda\.html/.test(content(dom)));
  dom.window.kPanelHome();

  console.log('\n=== KADUNDA: assets and page wiring ===');
  const html = fs.readFileSync(path.join(SRC, 'kadunda.html'), 'utf8');
  check('panel script is linked', /assets\/kadunda_panels\.js/.test(html));
  check('panel stylesheet is linked', /assets\/kadunda_panels\.css/.test(html));
  const imgs = ['wall-sunset', 'wall-city', 'wall-lakeside', 'wall-rain', 'wall-heli', 'wall-guard', 'wall-mono', 'art-logo', 'art-cassette', 'poster-neon', 'poster-boda', 'poster-map'];
  const sizes = imgs.map((n) => {
    const p = path.join(SRC, 'assets/img', n + (n.startsWith('art-') ? '.png' : '.jpg'));
    return fs.existsSync(p) ? fs.statSync(p).size : 0;
  });
  check('all twelve local images exist', sizes.every((n) => n > 1000), JSON.stringify(sizes));
  check('home page shows a real image', !!dom.window.document.querySelector('#kHomePage img'));
  check('Apps nav key removed from the page', !/id="kAppsKey"/.test(html));
  check('call and back nav keys removed', !/data-key="call"/.test(html) && !/data-key="back"/.test(html));
  check('symbol row removed from kadunda page', !/class="symbolPad"/.test(html));
  const panelsCss = fs.readFileSync(path.join(SRC, 'assets', 'kadunda_panels.css'), 'utf8');
  const flowCss = fs.readFileSync(path.join(SRC, 'assets', 'kadunda.css'), 'utf8');
  check('boot progress runs the longer animation', /kBootLoad 6000ms/.test(panelsCss));
  check('screen layers are styled as distinct bands', /\.kHead \{/.test(flowCss) && /\.kFoot \{/.test(flowCss) && /\.kBrand \{/.test(flowCss));
  check('screensaver photos are styled per wallpaper', /\.kSaverBg\.wall-sunset/.test(flowCss) && /\.kSaverBg\.wall-city/.test(flowCss) && /\.kSaverBg\.wall-lakeside/.test(flowCss) && /\.kSaverBg\.wall-mono/.test(flowCss));

  console.log('\n=== KADUNDA: UI polish (leds, brand, keypad, contrast) ===');
  const bezel = dom.window.document.querySelector('.kTopBezel');
  const displayFrame = dom.window.document.querySelector('.displayFrame');
  check('status LEDs sit on the top bezel above the screen', !!bezel && !!bezel.querySelector('#kLedNotify') && bezel.querySelectorAll('.kLed').length === 3 && !!(bezel.compareDocumentPosition(displayFrame) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING));
  check('LEDs were moved off the brand plate', !dom.window.document.querySelector('.kBrandRow .kLedCluster') && !dom.window.document.querySelector('.kBrandRow .kLed'));
  check('KDN brand title is enlarged', /\.kBrand \{[^}]*font-size: 23px/.test(flowCss));
  check('nav panel is compact with no call/back/apps keys', dom.window.document.querySelectorAll('.navPad > .btn').length === 6 && !dom.window.document.querySelector('.navPad [data-key="call"], .navPad [data-key="back"], .navPad [data-key="apps"]') && /\.navPad \{[^}]*display: grid/.test(flowCss));
  check('key glow is static with press-only animation', !/animation:\s*kKeyBreathe/.test(flowCss) && /\.kPressed[^}]*animation: kKeyTap/.test(flowCss));
  check('Nokia default theme defines readable dark ink', /\[data-ktheme="nokia"\] \{[^}]*--screen-ink: #10240f/.test(flowCss) && /--k-option-bg: color-mix/.test(flowCss));
  check('home text sits on contrast plates over the wallpaper', /\.kHomePage \.kHomeClock \{[^}]*background:/.test(panelsCss) && /\.kLock::before \{[^}]*background:/.test(panelsCss) && /\.kSaverBg::after \{[^}]*background:/.test(flowCss));
  check('very-short and narrow sizing tiers exist', /@media \(max-height: 640px\)/.test(panelsCss) && /@media \(max-width: 340px\)/.test(panelsCss));
  const flowJs = fs.readFileSync(path.join(SRC, 'assets', 'kadunda_flow.js'), 'utf8');
  check('built-in chiptunes are synthesised in code', /K_TUNES = \{/.test(flowJs) && /function kPlayTune/.test(flowJs) && /function kStopTune/.test(flowJs));
  check('dead tailnet menu and hint override are removed', !/function displayTailnet\(\) \{\s*kPush\('tailnet'/.test(flowJs) && !/window\.APP_HINTS =/.test(flowJs));
  const swPath = path.join(SRC, 'sw.js');
  check('service worker caches the shell', fs.existsSync(swPath) && /CACHE = 'kdn-/.test(fs.readFileSync(swPath, 'utf8')));
  check('manifest and worker are allowed by the CSP', /manifest\.webmanifest/.test(html) && /worker-src 'self'/.test(html) && /manifest-src 'self'/.test(html));
  check('pwa registration script is linked', /assets\/kadunda_pwa\.js/.test(html) && fs.existsSync(path.join(SRC, 'assets', 'kadunda_pwa.js')));

  console.log('\n=== KADUNDA: wallpaper, tiles, torch and phone imports ===');
  const panelCss2 = fs.readFileSync(path.join(SRC, 'assets', 'kadunda_panels.css'), 'utf8');
  const flowCss2 = fs.readFileSync(path.join(SRC, 'assets', 'kadunda.css'), 'utf8');
  const panelsJs = fs.readFileSync(path.join(SRC, 'assets', 'kadunda_panels.js'), 'utf8');
  check('settings groups isolate controls in cards', /\.kpGroup \{[^}]*background: var\(--k-option-bg\)/.test(panelCss2) && /\.kpGroupLabel/.test(panelCss2));
  check('home screen has no full-screen scrim', /\.kHomePage \{[^}]*background:\s*transparent/.test(panelCss2));
  check('content well clears its shadow on home', /\.content\.kWallClear \{[^}]*box-shadow:\s*none/.test(flowCss2));
  check('launcher grid is evenly spaced and can grow', /\.kLauncher \.kGrid \{[^}]*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);[^}]*grid-auto-rows: minmax\(/.test(panelCss2) && /\.kLauncher \.kGrid \{[^}]*align-content: stretch;/.test(panelCss2) && /\.kLauncher \.kGrid \{[^}]*overflow-y: auto;/.test(panelCss2));
  check('launcher tiles stretch evenly in the grid', /\.kLauncher \.kTile \{[^}]*justify-self: stretch;[^}]*align-self: stretch;/.test(panelCss2) && /\.kLauncher \.kTile \.kIcon \{ font-size: 16px/.test(panelCss2));
  check('panel text sizes tuned', /\.kpSub \{[^}]*font-size:\s*8px/.test(panelCss2) && /\.kpFootNote \{[^}]*font-size:\s*8.5px/.test(panelCss2));
  check('torch attempts the real device torch', /applyConstraints\(\{ advanced: \[\{ torch: true \}\] \}\)/.test(flowJs) && /function kTorchTryReal/.test(flowJs));
  check('torch has graphic beam and status line', /class="kTorchBeam"/.test(flowJs) && /id="kTorchSub"/.test(flowJs) && /\.kTorchBeam \{/.test(flowCss2));
  check('contacts panel offers local import', /data-pact="ctimport"/.test(panelsJs) && /navigator\.contacts\.select/.test(panelsJs));
  check('messages panel is honest about SMS import', /data-pact="import"/.test(panelsJs) && /SMS inbox is not web-readable/.test(panelsJs));
  check('device panel exposes sensors and imports', /function kDevicePanel/.test(panelsJs) && /data-pact="d:motion"/.test(panelsJs) && /data-pact="d:geo"/.test(panelsJs));
  check('tool list includes device import', /id: 'device', icon: '⬇'/.test(panelsJs));
  check('service worker cache bumped for shell edits', /CACHE = 'kdn-v15'/.test(fs.readFileSync(path.join(SRC, 'sw.js'), 'utf8')));

  dom.window.kPanelHome();
  dom.window.displayTools();
  await sleep(20);
  check('tools panel renders the device import tile', dom.window.document.querySelectorAll('[data-pact="t:device"]').length === 1);
  dom.window.kDevicePanel();
  await sleep(20);
  check('device panel renders import buttons', /Device & sensors/.test(content(dom)) && /Contacts/.test(content(dom)) && /Messages/.test(content(dom)));
  dom.window.kPanelHome();
  dom.window.displayContacts();
  await sleep(20);
  check('contacts import button is present', !!dom.window.document.querySelector('[data-pact="ctimport"]'));
  dom.window.kPanelHome();
  dom.window.displayMessages();
  await sleep(20);
  check('messages import button is present', !!dom.window.document.querySelector('[data-pact="import"]'));
  dom.window.kPanelHome();
  dom.window.kTorchOpen();
  await sleep(40);
  check('torch graphic and status render', !!dom.window.document.querySelector('.kTorchBeam') && !!dom.window.document.getElementById('kTorchSub'));
  dom.window.kTorchClose();
  check('torch closes cleanly', !dom.window.document.getElementById('kTorch'));
  dom.window.kPanelHome();

  console.log('\n=== KADUNDA: contextual OK and hold-to-speak ===');
  check('OK button exposes an action hint', !!dom.window.document.getElementById('kOkHint'));
  dom.window.__kadundaPanels.lock();
  dom.window.kPaintStatus();
  check('OK says Unlock on the lock screen', dom.window.document.getElementById('kOkHint').textContent === 'Unlock');
  check('speech text covers the lock screen', /locked/i.test(dom.window.__kadundaPanels.speechText()));
  dom.window.__kadundaPanels.unlock('1234');
  await sleep(20);
  dom.window.__kadundaPanels.apps();
  dom.window.kPaintStatus();
  check('OK says Open in the app grid', dom.window.document.getElementById('kOkHint').textContent === 'Open');
  check('speech text names the selected app', /App grid/.test(dom.window.__kadundaPanels.speechText()));
  dom.window.displayTools();
  await sleep(20);
  dom.window.kPaintStatus();
  check('OK says Select inside a panel', dom.window.document.getElementById('kOkHint').textContent === 'Select');
  check('speech text uses the panel label', /Tools/i.test(dom.window.__kadundaPanels.speechText()));
  let spoken = null;
  dom.window.__termuxTts = (text) => { spoken = text; };
  dom.window.__kadundaPanels.speak();
  check('hold-to-speak reaches a Termux TTS bridge', typeof spoken === 'string' && spoken.length > 0, String(spoken));
  check('speaking flips the OK hint to Stop', dom.window.document.getElementById('kOkHint').textContent === 'Stop');
  dom.window.__kadundaPanels.stopSpeech();
  check('speech can be stopped from the same key', dom.window.document.getElementById('kOkHint').textContent !== 'Stop');
  delete dom.window.__termuxTts;
  dom.window.kPanelHome();

  console.log('\n=== KADUNDA: platform preferences + responsive shell ===');
  const styleCss = fs.readFileSync(path.join(SRC, 'assets', 'style.css'), 'utf8');
  const settingsJs = fs.readFileSync(path.join(SRC, 'assets', 'kadunda_panels.js'), 'utf8');
  dom.window.displaySettings();
  await sleep(20);
  const settingsHtml = dom.window.document.querySelector('.content').innerHTML;
  check('settings exposes a Screen size group', /Screen size/.test(settingsHtml));
  check('four enumerated screen sizes are offered',
    ['compact','normal','large','xlarge'].every((sz) => settingsHtml.includes('data-pact="sz:' + sz + '"')));
  check('screen-size presets exist in CSS',
    ['compact','normal','large','xlarge'].every((sz) => new RegExp('data-kscreen="' + sz + '"').test(styleCss)));
  check('landscape splits screen and controls into two columns',
    /@media \(orientation: landscape\)/.test(styleCss) && /grid-template-areas: "screen controls"/.test(styleCss));
  check('controls are wrapped for the landscape column',
    /<div class="controls">/.test(html));
  check('call/back/apps/symbol keys are gone',
    !/data-key="call"/.test(html) && !/data-key="back"/.test(html) &&
    !/data-key="apps"/.test(html) && !/class="symbolPad"/.test(html));

  // Screen size writes through to body attribute and storage.
  dom.window.__kadundaPanels.setScreen('xlarge');
  check('screen size applies to the body', dom.window.document.body.getAttribute('data-kscreen') === 'xlarge');
  check('screen size persists locally',
    JSON.parse(dom.window.localStorage.getItem('kadunda_ui_v1') || '{}').screen === 'xlarge');
  dom.window.__kadundaPanels.setScreen('normal');

  console.log('\n=== KADUNDA: security hardening ===');
  const storedUi = JSON.parse(dom.window.localStorage.getItem('kadunda_ui_v1') || '{}');
  check('PIN is never stored in plaintext', !('pin' in storedUi) && !JSON.stringify(storedUi).includes('1234'));
  check('PIN is stored as a salted hash',
    /^[0-9a-f]{8}$/.test(storedUi.pinHash || '') && /^[0-9a-f]{16}$/.test(storedUi.pinSalt || ''));

  // Failed attempts must not leak the PIN and must slow down guessing.
  const brute = makeDom();
  await sleep(80);
  press(brute, 'Enter');
  await sleep(250);
  typePin(brute, '0000'); typePin(brute, '0000'); typePin(brute, '0000');
  await sleep(30);
  const bruteMsg = brute.window.document.getElementById('kLockMsg').textContent;
  const bruteHint = brute.window.document.getElementById('kLockHint').textContent;
  check('failed PINs never reveal the real PIN', !/1234/.test(bruteMsg + bruteHint), bruteMsg + ' / ' + bruteHint);
  typePin(brute, '0000');
  await sleep(30);
  check('repeated wrong PINs trigger a cooldown',
    /Too many attempts|Try again/.test(brute.window.document.getElementById('kLockMsg').textContent));
  const lockState = JSON.parse(brute.window.sessionStorage.getItem('kadunda_lock_v1') || '{}');
  check('lockout survives a page reload', lockState.tries >= 3 && lockState.until > Date.now(),
    JSON.stringify(lockState));

  // Debug hooks must disappear on a public origin.
  const pubHtml = fs.readFileSync(path.join(SRC, 'kadunda.html'), 'utf8')
    .replace(/<script src="[^"]*"><\/script>/g, '');
  const pub = new JSDOM(pubHtml, {
    url: 'https://public.example/kadunda.html', runScripts: 'dangerously', pretendToBeVisual: true,
  });
  pub.window.APP_MODE = 'kadunda';
  pub.window.HTMLCanvasElement.prototype.getContext = () => null;
  pub.window.eval(['main.js', 'kadunda_flow.js', 'kadunda_panels.js']
    .map((f) => fs.readFileSync(path.join(SRC, 'assets', f), 'utf8')).join('\n;\n'));
  pub.window.document.dispatchEvent(new pub.window.Event('DOMContentLoaded', { bubbles: true }));
  await sleep(40);
  check('automation hooks are hidden on the public origin', pub.window.__kadundaPanels === undefined);

  // Tampered storage is sanitised, not trusted.
  const dirtyHtml = fs.readFileSync(path.join(SRC, 'kadunda.html'), 'utf8')
    .replace(/<script src="[^"]*"><\/script>/g, '');
  const dirty = new JSDOM(dirtyHtml, {
    url: 'http://localhost:8080/kadunda.html', runScripts: 'dangerously', pretendToBeVisual: true,
  });
  dirty.window.APP_MODE = 'kadunda';
  dirty.window.HTMLCanvasElement.prototype.getContext = () => null;
  dirty.window.localStorage.setItem('kadunda_ui_v1', JSON.stringify({ theme: 'nokia', pin: '1234' }));
  dirty.window.localStorage.setItem('kadunda_v1', JSON.stringify({
    movieBucket: [{ title: '<img src=x onerror=window.__xss=1>', poster: 'javascript:alert(1)', rating: 1e9 }],
    contacts: [{ name: '<img src=x onerror=window.__xss=1>', number: '0712<script>' }],
    messages: [{ from: '<img src=x onerror=window.__xss=1>', body: '<img src=x onerror=window.__xss=1>' }],
  }));
  dirty.window.__xss = 0;
  dirty.window.eval(['main.js', 'kadunda_flow.js', 'kadunda_panels.js']
    .map((f) => fs.readFileSync(path.join(SRC, 'assets', f), 'utf8')).join('\n;\n'));
  dirty.window.document.dispatchEvent(new dirty.window.Event('DOMContentLoaded', { bubbles: true }));
  await sleep(40);
  const dirtyUi = JSON.parse(dirty.window.localStorage.getItem('kadunda_ui_v1'));
  const state = dirty.window.kState();
  check('legacy plaintext PIN is migrated and dropped', !('pin' in dirtyUi) && /^[0-9a-f]{8}$/.test(dirtyUi.pinHash || ''));
  check('tampered rating is clamped', state.movieBucket[0].rating === 5, String(state.movieBucket[0].rating));
  check('unsafe poster URL is replaced', /^assets\//.test(state.movieBucket[0].poster), state.movieBucket[0].poster);
  check('tampered phone number is reduced to digits', /^[\d+*#\s-]*$/.test(state.contacts[0].number), state.contacts[0].number);
  dirty.window.__kadundaPanels.bootSkip();
  dirty.window.__kadundaPanels.unlock('1234');
  await sleep(30);
  dirty.window.displayMessages();
  await sleep(20);
  const dirtyContent = dirty.window.document.querySelector('.content');
  check('tampered KADUNDA text renders as text, not HTML',
    !dirtyContent.querySelector('img') && /<img/.test(dirtyContent.textContent));
  check('tampered KADUNDA payload did not execute', dirty.window.__xss === 0);

  console.log(`\n=== KADUNDA RESULT: ${pass} passed, ${fail} failed ===`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('KADUNDA TEST CRASH:', e); process.exit(2); });

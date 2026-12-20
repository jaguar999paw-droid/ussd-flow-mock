/**
 * KADUNDA PANELS — boot, lock screen and the rich phone interfaces.
 * ----------------------------------------------------------------
 * Loaded after kadunda_flow.js. It owns:
 *   - the power-on sequence and PIN lock,
 *   - the home screen (launcher with clock widget and dock),
 *   - rich panels for every app (lists, cards, switches, calculator, calendar),
 *   - the dialer and call log.
 *
 * The shared engine still handles text entry (compose, pairing codes, names)
 * and the hard USSD-style shortcuts. Panels never use inline styles, network
 * calls or HTML that has not been escaped.
 */

// ------------------------------------------------------------------ helpers

function kpAv(name) {
  const n = String(name || '?').trim();
  const initials = n.split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('') || '?';
  const tone = (n.charCodeAt(0) || 0) % 5;
  return `<span class="kpAv kpAv${tone}">${kHtmlEsc(initials)}</span>`;
}

function kpStars(rating) {
  const r = Math.max(0, Math.min(5, Number(rating) || 0));
  let out = '';
  for (let i = 1; i <= 5; i++) out += `<span class="kpStar${i <= r ? ' on' : ''}">★</span>`;
  return `<span class="kpStars">${out}</span>`;
}

function kpSwitch(on) {
  return `<span class="kpSwitch${on ? ' on' : ''}" aria-hidden="true"><i></i></span>`;
}

function kpSection(title, cls) {
  return `<div class="kpSection${cls ? ' ' + cls : ''}">${kHtmlEsc(title)}</div>`;
}

function kpHead(title, sub) {
  return `<div class="kpHead"><div class="kpTitle">${kHtmlEsc(title)}</div>${sub ? `<div class="kpSub">${kHtmlEsc(sub)}</div>` : ''}</div>`;
}

function kpEmpty(text) {
  return `<div class="kpEmpty">${kHtmlEsc(text)}</div>`;
}

/**
 * Paint a rich panel into the engine content area.
 * opts = { hint, key, action }
 */
function kPanelBody(html, opts) {
  const o = opts || {};
  K.panelHint = o.hint || null;
  K.panelKey = o.key || null;
  K.panelAction = o.action || null;
  render({ content: '', dataset: null, status: 'options' });
  const c = document.querySelector('.content');
  if (!c) return;
  c.classList.remove('kWallClear');
  c.classList.add('kPanel');
  c.innerHTML = html;
  c.scrollTop = 0;
  if (typeof kPaintOk === 'function') kPaintOk();
}

function kPanelCleanup() {
  if (K.calcActive) K.calcActive = false;
  K.composer = null;
  K.panelKey = null;
  K.panelAction = null;
  K.panelHint = null;
}

function kPanelOpen(id, label, renderFn) {
  const top = K.panels[K.panels.length - 1];
  if (top && top.id === id) {
    top.render = renderFn;
  } else {
    K.panels.push({ id, label, render: renderFn });
    kPush(id, label);
  }
  renderFn();
}

function kPanelBack() {
  if (!K.panels.length) return;
  if (K.panels.length > 1) {
    kPanelCleanup();
    K.panels.pop();
    try { EnhancementEngine.popScreen(); } catch (e) { /* ignore */ }
    const prev = K.panels[K.panels.length - 1];
    if (prev && typeof prev.render === 'function') prev.render();
  } else {
    kPanelHome();
  }
  kSaverReset();
}

function kPanelHome() {
  kPanelCleanup();
  K.panels = [];
  if (typeof kStageClose === 'function') kStageClose(true);
  goHome();
  kSaverReset();
}

// ------------------------------------------------------------- boot + lock

function kBootStart() {
  if (K.boot) return;
  if (!K.ui) kUiLoad();
  K.boot = true;
  K.locked = false;
  if (typeof kPaintOk === 'function') kPaintOk();
  kPanelCleanup();
  K.panels = [];
  const display = document.querySelector('.display');
  if (!display) { K.boot = false; kLockShow(); return; }
  const old = document.getElementById('kBoot');
  if (old) old.remove();
  const el = document.createElement('div');
  el.id = 'kBoot';
  el.className = 'kBoot';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-label', 'KDN is starting up');
  el.innerHTML = `
    <div class="kBootBios" aria-hidden="true"><span>KDN BIOS v2.1</span><span>512 MB · OK</span></div>
    <div class="kBootScan" aria-hidden="true"></div>
    <img class="kBootLogo" src="assets/img/art-logo.png" alt="KADUNDA logo">
    <div class="kBootName">KADUNDA</div>
    <div class="kBootTag">connected, simply</div>
    <div class="kBootOs">KDN OS ${kHtmlEsc(K.ui.build)} · ${kHtmlEsc(K.ui.theme)}</div>
    <div class="kBootBar" role="progressbar" aria-label="Startup progress"><span></span></div>
    <div class="kBootLog" id="kBootLog">POST · cpu ok</div>
    <div class="kBootSkip">press any key to skip</div>`;
  display.appendChild(el);
  const lines = [
    'POST · cpu ok',
    'memory 512 MB · ok',
    'lcd backlight · ok',
    'sim 1 · safaricom',
    'radio · registered',
    'audio codec · ok',
    'mounting /home · ok',
    'fm radio · standby',
    'starting UI · ok',
    'ready',
  ];
  let i = 0;
  K.bootLogTimer = setInterval(() => {
    i = Math.min(lines.length - 1, i + 1);
    const log = document.getElementById('kBootLog');
    if (log) log.textContent = lines[i];
  }, 560);
  // A small ascending power-on motif. Beeps are silent when the user has
  // turned them off, so this never fights the sound profile.
  K.bootToneTimers = [
    setTimeout(() => kBeep(392, 90), 60),
    setTimeout(() => kBeep(523, 90), 620),
    setTimeout(() => kBeep(659, 90), 1180),
    setTimeout(() => kBeep(784, 150), 1740),
    setTimeout(() => kBeep(988, 110), 3900),
    setTimeout(() => kBeep(1319, 180), 4340),
    setTimeout(() => kBeep(1668, 120), 5000),
    setTimeout(() => kBeep(2093, 150), 5600),
  ];
  K.bootEndTimer = setTimeout(kBootDone, 6200);
}

function kBootDone() {
  if (!K.boot) return;
  clearInterval(K.bootLogTimer);
  clearTimeout(K.bootEndTimer);
  (K.bootToneTimers || []).forEach((t) => clearTimeout(t));
  K.bootToneTimers = [];
  const el = document.getElementById('kBoot');
  if (el) {
    el.classList.add('off');
    setTimeout(() => el.remove(), 280);
  }
  K.boot = false;
  if (typeof kPaintOk === 'function') kPaintOk();
  kLockShow();
}

function kPinStateLoad() {
  try {
    const raw = JSON.parse(sessionStorage.getItem('kadunda_lock_v1') || 'null');
    if (raw && typeof raw === 'object') {
      K.pinTries = kInt(raw.tries, 0, 6, 0);
      K.pinLockUntil = kNum(raw.until, 0, Date.now() + 300000, 0);
    }
  } catch (e) { /* storage may be unavailable */ }
}
function kPinStateSave() {
  try {
    sessionStorage.setItem('kadunda_lock_v1', JSON.stringify({ tries: K.pinTries, until: K.pinLockUntil }));
  } catch (e) { /* storage may be unavailable */ }
}
function kPinStateClear() {
  try { sessionStorage.removeItem('kadunda_lock_v1'); } catch (e) { /* ignore */ }
}

function kLockShow() {
  kPinStateLoad();
  K.locked = true;
  if (typeof kPaintOk === 'function') kPaintOk();
  K.pinBuf = '';
  K.pinTries = K.pinTries || 0;
  const display = document.querySelector('.display');
  if (!display) return;
  const old = document.getElementById('kLock');
  if (old) old.remove();
  const el = document.createElement('div');
  el.id = 'kLock';
  el.className = 'kLock';
  el.innerHTML = `
    <div class="kLockTop"><span class="kLockCarrier">▂▄▆█ Safaricom</span><span id="kLockBat">▮ 87%</span></div>
    <div class="kLockMain">
      <div class="kLockTime" id="kLockTime">${kClockString(new Date())}</div>
      <div class="kLockDate" id="kLockDate">${kDateString(new Date())}</div>
      <div class="kLockMsg" id="kLockMsg">Enter PIN</div>
      <div class="kLockDots" id="kLockDots"><i></i><i></i><i></i><i></i></div>
      <div class="kLockHint" id="kLockHint">4 digits required</div>
    </div>
    <div class="kLockFoot"><b class="kLockBrand">KDN</b> · digits to type · OK to unlock</div>`;
  display.appendChild(el);
  kLockPaint();
}

function kLockPaint() {
  const dots = document.getElementById('kLockDots');
  if (dots) {
    Array.from(dots.children).forEach((d, i) => d.classList.toggle('on', i < K.pinBuf.length));
  }
  const bat = document.getElementById('kLockBat');
  if (bat) bat.textContent = `▮ ${Math.round(K.battery)}%`;
}

function kPinCooldown() { return Math.max(0, (K.pinLockUntil || 0) - Date.now()); }
function kPinPenalty() {
  // 10s, 30s, 60s then 5 minutes after repeated wrong PINs.
  if (K.pinTries < 3) return 0;
  return [0, 0, 0, 10000, 30000, 60000, 300000][Math.min(K.pinTries, 6)];
}
function kLockCooldownMsg() {
  const msg = document.getElementById('kLockMsg');
  const hint = document.getElementById('kLockHint');
  const secs = Math.ceil(kPinCooldown() / 1000);
  if (msg) msg.textContent = `Too many attempts. Try again in ${secs}s.`;
  if (hint) hint.textContent = 'Phone paused for your security';
}

function kActivity() {
  K.lastActivity = Date.now();
}
function kIdleLock() {
  if (!K.lastActivity || K.boot || K.locked || K.stage || K.saverActive) return;
  if (Date.now() - K.lastActivity > 180000) kLockShow();
}

function kLockKey(key) {
  if (!K.locked) return false;
  kActivity();
  if (kPinCooldown() > 0) { kLockCooldownMsg(); return true; }
  if (/^[0-9]$/.test(key)) {
    if (K.pinBuf.length < 4) K.pinBuf += key;
    kBeep(980, 20);
    kLockPaint();
    if (K.pinBuf.length === 4) kLockCheck();
    return true;
  }
  if (key === 'Backspace' || key === 'Delete' || key === '*') {
    K.pinBuf = K.pinBuf.slice(0, -1);
    kLockPaint();
    return true;
  }
  if (key === 'Enter' || key === 'ok' || key === '#') {
    kLockCheck();
    return true;
  }
  if (key === 'Escape') {
    const msg = document.getElementById('kLockMsg');
    if (msg) msg.textContent = 'Enter PIN to continue';
    return true;
  }
  return false;
}

function kLockCheck() {
  if (!K.locked || kPinCooldown() > 0) { if (kPinCooldown() > 0) kLockCooldownMsg(); return; }
  if (kPinVerify(K.pinBuf)) {
    K.pinTries = 0;
    K.pinLockUntil = 0;
    kPinStateClear();
    kUnlock();
    return;
  }
  K.pinTries++;
  K.pinBuf = '';
  const wait = kPinPenalty();
  if (wait) K.pinLockUntil = Date.now() + wait;
  kPinStateSave();
  kLockPaint();
  const msg = document.getElementById('kLockMsg');
  const hint = document.getElementById('kLockHint');
  const el = document.getElementById('kLock');
  if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  if (wait) kLockCooldownMsg();
  else {
    if (msg) msg.textContent = 'Wrong PIN. Try again.';
    if (hint) hint.textContent = '4 digits required';
  }
  kBeep(220, 120);
  kVibrate(60);
  showToast('Wrong PIN');
}

function kUnlock() {
  K.locked = false;
  if (typeof kPaintOk === 'function') kPaintOk();
  K.pinTries = 0;
  const el = document.getElementById('kLock');
  if (el) {
    el.classList.add('off');
    setTimeout(() => el.remove(), 220);
  }
  showToast(`Karibu, ${kState().profile.name || 'Friend'}`);
  kBeep(880, 60);
  setTimeout(() => kBeep(1180, 90), 90);
  if (typeof displayHomeMenu === 'function') displayHomeMenu();
  if (typeof kLedSync === 'function') kLedSync();
  kSaverReset();
}

// ------------------------------------------------------- home landing page

function kHomeGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Habari za asubuhi';
  if (h < 17) return 'Habari za mchana';
  return 'Habari za jioni';
}

function kHomePageShow() {
  if (K.boot || K.locked) return;
  if (!K.ui) kUiLoad();
  if (!K.battery) K.battery = K.ui.battery;
  if (!document.body.getAttribute('data-ktheme')) kApplyUi();
  kPanelCleanup();
  K.panels = [];
  if (K.stage) kStageClose(true);
  if (window.EnhancementEngine) { try { EnhancementEngine.clearStack(); } catch (e) { /* ignore */ } }
  kPush('home', 'KADUNDA');
  render({ content: '', dataset: null, status: 'options' });
  const content = document.querySelector('.content');
  if (!content) return;
  content.classList.remove('kPanel');
  // Let the live wallpaper show through: the standby screen is a clear
  // layer, not an opaque container stuck over the photo.
  content.classList.add('kWallClear');
  const old = document.getElementById('kHomePage');
  if (old) old.remove();

  const s = kState();
  const name = (s.profile && s.profile.name) || 'Friend';
  const initials = String(name).trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('') || 'K';
  const movies = s.movieBucket || [];
  const feature = movies.find((m) => m.status === 'want') || movies[0] || null;
  const poster = feature && feature.poster ? feature.poster : 'assets/img/poster-boda.jpg';
  const now = K.currentTrackId ? kTrackById(K.currentTrackId) : null;
  // Minimal standby dock: the only shortcuts before an app is chosen.
  // Everything else (Theme, Settings, Snake, …) lives behind Apps.
  const dock = [
    ['apps', '▦', 'Apps'],
    ['messages', '✉', 'Messages'],
    ['dial', '☎', 'Dial'],
    ['lock', '⏻', 'Lock'],
  ];

  const el = document.createElement('div');
  el.id = 'kHomePage';
  el.className = 'kHomePage';
  el.innerHTML = `
    <div class="kHomeGreet">
      <span class="kpAv kpAv${(initials.charCodeAt(0) || 0) % 5}">${kHtmlEsc(initials)}</span>
      <div class="kHomeGreetText">
        <div class="kHomeHello">${kHtmlEsc(kHomeGreeting())}, ${kHtmlEsc(name)}</div>
        <div class="kHomeDate">${kDateString(new Date())}</div>
      </div>
      <span class="kHomeChip kHomeUnread">✉ ${kUnread()}</span>
    </div>
    <div class="kHomeClockBlock">
      <div class="kHomeClock">${kClockString(new Date())}</div>
      <div class="kHomeCarrier">KDN · SAFARICOM · ${now ? 'NOW PLAYING' : 'FM 98.4 · KDN FM'}</div>
    </div>
    <button class="kHomeNow" type="button" data-khome="${now ? 'music' : 'movies'}" aria-label="${now ? 'Now playing: ' + kHtmlEsc(now.name) : 'Open the movie bucket'}">
      <img class="kHomeNowArt" src="${kHtmlEsc(poster)}" alt="">
      <span class="kHomeNowText">
        <i>${now ? 'NOW PLAYING' : 'TONIGHT'}</i>
        <b>${kHtmlEsc(now ? now.name : (feature ? feature.title : 'Movie Bucket'))}</b>
      </span>
      ${now ? '<span class="kEq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' : ''}
      <span class="kHomeNowGo" aria-hidden="true">›</span>
    </button>
    <div class="kHomeDockRow">
      ${dock.map(([id, icon, label]) => `<button class="kQuickBtn${id === 'apps' ? ' primary' : ''}" type="button" data-khome="${id}" aria-label="${label}">
        <span class="kQuickIcon" aria-hidden="true">${icon}</span>
        <span class="kQuickText"><b>${label}</b></span>
      </button>`).join('')}
    </div>
    <div class="kHomeFoot"><span id="kHomeSel">▦ Apps</span></div>`;

  el.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-khome]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    kHomePageAction(btn.getAttribute('data-khome'));
  });
  content.appendChild(el);
  K.homeIndex = 0;
  kHomePagePaint();
  if (typeof kPaintOk === 'function') kPaintOk();
}

function kHomeActions() {
  const buttons = Array.from(document.querySelectorAll('#kHomePage .kQuickBtn, #kHomePage .kHomeNavBtn'));
  return buttons.map((b) => b.getAttribute('data-khome'));
}

function kHomePagePaint() {
  const buttons = Array.from(document.querySelectorAll('#kHomePage .kQuickBtn, #kHomePage .kHomeNavBtn'));
  if (!buttons.length) return;
  const i = Math.max(0, Math.min(buttons.length - 1, Number(K.homeIndex) || 0));
  K.homeIndex = i;
  buttons.forEach((b, n) => b.classList.toggle('sel', n === i));
  const label = document.getElementById('kHomeSel');
  if (label) {
    const b = buttons[i];
    label.textContent = b ? b.textContent.replace(/\s+/g, ' ').trim() : '▦ Apps';
    try { buttons[i].scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignore */ }
  }
  // Class-based lookup: Home Page and launcher share .kHomeClock/.kHomeDate/
  // .kHomeUnread (never both mounted at once, and no duplicate IDs).
  const clock = document.querySelector('.kHomeClock');
  if (clock) clock.textContent = kClockString(new Date());
  const date = document.querySelector('.kHomeDate');
  if (date) date.textContent = kDateString(new Date());
  const unread = document.querySelector('.kHomeUnread');
  if (unread) unread.textContent = `✉ ${kUnread()}`;
}

function kHomePageKey(key) {
  const total = kHomeActions().length;
  if (!total) return false;
  if (key === 'ArrowRight' || key === 'ArrowDown') {
    K.homeIndex = (K.homeIndex + 1) % total;
    kBeep(880, 14);
    kHomePagePaint();
    return true;
  }
  if (key === 'ArrowLeft' || key === 'ArrowUp') {
    K.homeIndex = (K.homeIndex - 1 + total) % total;
    kBeep(880, 14);
    kHomePagePaint();
    return true;
  }
  if (/^[1-7]$/.test(key)) {
    K.homeIndex = Math.min(total - 1, Number(key) - 1);
    kHomePagePaint();
    kHomePageAction(kHomeActions()[K.homeIndex]);
    return true;
  }
  if (key === 'Enter' || key === 'ok' || key === ' ' || key === '#' || key === 'send') {
    kHomePageAction(kHomeActions()[K.homeIndex] || 'apps');
    return true;
  }
  if (key === 'call') { kDialerOpen(); return true; }
  if (key === 'Escape' || key === '*' || key === 'back') {
    showToast('Home');
    return true;
  }
  if (key === 'End') { kLockShow(); return true; }
  return true;
}

function kHomePageAction(what) {
  if (what === 'apps') { kBeep(1200, 26); kLauncherShow(); return; }
  if (what === 'messages') { displayMessages(); return; }
  if (what === 'dial') { kDialerOpen(); return; }
  if (what === 'music') { displayMusicCorner(); return; }
  if (what === 'movies') { displayMovieBucket(); return; }
  if (what === 'games') { displayGames(); return; }
  if (what === 'settings') { displaySettings(); return; }
  if (what === 'lock') { kLockShow(); return; }
  if (what === 'theme') {
    kCycleThemeHere();
    return;
  }
}

function kCycleThemeHere() {
  const i = K_THEMES.indexOf(K.ui.theme);
  kSetTheme(K_THEMES[(i + 1) % K_THEMES.length]);
  kHomePageShow();
  showToast(`Theme: ${kThemeLabel()}`);
}

// ------------------------------------------------------------ home screen

function kLauncherShow() {
  const content = document.querySelector('.content');
  if (!content) return;
  const home = document.getElementById('kHomePage');
  if (home) home.remove();
  if (document.getElementById('kLauncher')) return;
  K.launcherIndex = 0;
  content.classList.remove('kPanel');
  content.classList.remove('kWallClear');
  const el = document.createElement('div');
  el.id = 'kLauncher';
  el.className = 'kLauncher';
  el.innerHTML = `
    <div class="kHomeTop">
      <div>
        <div class="kHomeClock">${kClockString(new Date())}</div>
        <div class="kHomeDate">${kDateString(new Date())}</div>
      </div>
      <div class="kHomeBadges">
        <span class="kHomeChip kHomeUnread">✉ ${kUnread()}</span>
        <span class="kHomeChip">▮ ${Math.round(K.battery)}%</span>
      </div>
    </div>
    <div class="kGrid" role="grid" aria-label="KADUNDA applications">
      ${K_APPS.map((a, i) => `<button class="kTile" type="button" data-kapp="${i}" role="gridcell"><span class="kIcon">${a.icon}</span><span class="kName">${a.name}</span></button>`).join('')}
    </div>
    <div class="kHomeDock">
      <button class="kDockBtn" type="button" data-kdock="dial">☎ Dialer</button>
      <button class="kDockBtn" type="button" data-kdock="messages">✉ Messages</button>
      <button class="kDockBtn" type="button" data-kdock="snake">☺ Snake</button>
      <button class="kDockBtn" type="button" data-kdock="torch">☀ Torch</button>
    </div>
    <div class="kLauncherFoot"><span class="kSelName" id="kSelName">Music</span><button class="kHomeBack" type="button" data-khome="home">‹ Home</button><span>OK open</span></div>`;
  el.addEventListener('click', (e) => {
    const tile = e.target.closest('[data-kapp]');
    if (tile) {
      e.preventDefault();
      e.stopPropagation();
      const idx = Number(tile.getAttribute('data-kapp'));
      if (Number.isFinite(idx)) { K.launcherIndex = idx; kLauncherOpen(); }
      return;
    }
    const home = e.target.closest('[data-khome="home"]');
    if (home) {
      e.preventDefault();
      e.stopPropagation();
      displayHomeMenu();
      return;
    }
    const dock = e.target.closest('[data-kdock]');
    if (!dock) return;
    e.preventDefault();
    e.stopPropagation();
    const what = dock.getAttribute('data-kdock');
    if (what === 'dial') kDialerOpen();
    else if (what === 'messages') displayMessages();
    else if (what === 'snake') kSnakeOpen();
    else if (what === 'torch') kTorchOpen();
  });
  content.appendChild(el);
  kLauncherPaint();
  if (typeof kPaintOk === 'function') kPaintOk();
}

function kPaintHome() {
  const clock = document.querySelector('.kHomeClock');
  if (clock) clock.textContent = kClockString(new Date());
  const date = document.querySelector('.kHomeDate');
  if (date) date.textContent = kDateString(new Date());
  const unread = document.querySelector('.kHomeUnread');
  if (unread) unread.textContent = `✉ ${kUnread()}`;
  kLedSync();
}

// The red body LED mirrors unread messages, like a real feature phone's
// missed-event lamp. Green (power) and blue (network) are pure CSS.
function kLedSync() {
  const led = document.getElementById('kLedNotify');
  if (led) led.classList.toggle('on', kUnread() > 0);
}

// --------------------------------------------------------------- music app

function kMusicPanel(tab) {
  const t = tab || K.musicTab || 'library';
  K.musicTab = t;
  kPanelOpen('panel_music', 'Music', () => {
    const track = K.currentTrackId ? kTrackById(K.currentTrackId) : K.tracks[0];
    const tunePlaying = !!K.tuneName;
    const playing = (K.audio && K.audio.src && !K.audio.paused) || tunePlaying;
    const tabs = [['library', 'Library'], ['playlists', 'Playlists'], ['recent', 'Recent']]
      .map(([id, label]) => `<button class="kpTab${t === id ? ' on' : ''}" type="button" data-pact="mtab:${id}">${label}</button>`).join('');
    let body = '';
    if (t === 'library') {
      const tuneRows = Object.keys(K_TUNES).map((n) => `<button class="kpRow${K.tuneName === n ? ' on' : ''}" type="button" data-pact="tune:${n}">
        ${kpAv(K_TUNE_LABELS[n])}
        <span class="kpRowMain"><b>${K_TUNE_LABELS[n]}</b><i>KDN Synth · built-in chiptune</i></span>
        <span class="kpChev">${K.tuneName === n ? '❚❚' : '▶'}</span></button>`).join('');
      if (!K.tracks.length) {
        body = `<div class="kpEmptyCard">
          <div class="kpEmptyTitle">No local music yet</div>
          <div class="kpEmptyText">KADUNDA never scans your storage. Choose the audio files you want — or play a built-in tune below.</div>
          <button class="kpBtn primary" type="button" data-pact="mload">Select audio files</button>
        </div><div class="kpKicker">Built-in tunes</div>${tuneRows}`;
      } else {
        body = K.tracks.slice(0, 30).map((x) => {
          const on = x.id === K.currentTrackId;
          return `<button class="kpTrack${on ? ' on' : ''}" type="button" data-pact="mplay:${x.id}">
            <span class="kpTrackIcon">${on && playing ? '❚❚' : '▶'}</span>
            <span class="kpTrackMeta"><b>${kHtmlEsc(x.name)}</b><i>${kHtmlEsc(x.artist || 'Unknown')} · ${(x.size / 1048576).toFixed(1)} MB</i></span>
            <span class="kpTrackTime">${kDuration((x.size || 0) * 8 / 128000 * 1000)}</span>
          </button>`;
        }).join('') + `<div class="kpKicker">Built-in tunes</div>${tuneRows}`;
      }
    } else if (t === 'playlists') {
      body = (kState().playlists || []).map((p) => `<button class="kpRow" type="button" data-pact="mpl:${p.id}">
        ${kpAv(p.name)}
        <span class="kpRowMain"><b>${kHtmlEsc(p.name)}</b><i>${(p.tracks || []).length} track(s)</i></span>
        <span class="kpChev">›</span></button>`).join('');
      body += `<button class="kpBtn" type="button" data-pact="mnewpl">+ New playlist</button>`;
    } else {
      body = (kState().recent || []).slice(0, 15).map((r) => `<div class="kpRow">
        ${kpAv(r.name || r.title || 'Track')}
        <span class="kpRowMain"><b>${kHtmlEsc(r.name || r.title || 'Track')}</b><i>${kHtmlEsc(r.artist || '')} ${kHtmlEsc(r.at || '')}</i></span>
      </div>`).join('') || kpEmpty('Nothing played yet.');
    }
    const html = `
      <div class="kpHero kpHeroMusic">
        <img class="kpHeroArt" src="assets/img/art-cassette.png" alt="">
        <div class="kpHeroText">
          <div class="kpKicker">NOW ${playing ? 'PLAYING' : 'LOADED'}</div>
          <div class="kpHeroTitle">${kHtmlEsc(track ? track.name : (tunePlaying ? K_TUNE_LABELS[K.tuneName] : 'Silence, please'))}</div>
          <div class="kpHeroSub">${kHtmlEsc(track ? (track.artist || 'Unknown artist') : (tunePlaying ? 'KDN Synth · built-in chiptune' : 'Select a local file, or play a built-in tune'))}</div>
          <div class="kpEq${playing ? ' on' : ''}" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
        </div>
      </div>
      <div class="kpControls">
        <button class="kpCtrl" type="button" data-pact="mprev" title="Previous">⏮</button>
        <button class="kpCtrl big" type="button" data-pact="mtoggle" title="Play/pause">${playing ? '❚❚' : '▶'}</button>
        <button class="kpCtrl" type="button" data-pact="mnext" title="Next">⏭</button>
        <button class="kpCtrl" type="button" data-pact="mstop" title="Stop">■</button>
      </div>
      <div class="kpTabs">${tabs}</div>
      <div class="kpList">${body}</div>
      <div class="kpFootNote">Local playback · files stay on your device</div>`;
    kPanelBody(html, {
      hint: t === 'library' ? '↕ select · OK play · * back' : '↕ select · OK open · * back',
      key: (key) => kMusicKey(key),
      action: (act) => kMusicAction(act),
    });
    kMusicKeys = K.tracks.map((x) => 'mplay:' + x.id).concat(t === 'library' ? Object.keys(K_TUNES).map((n) => 'tune:' + n) : []);
    kMusicIndex = 0;
  });
}

let kMusicIndex = 0;
let kMusicKeys = [];

function kMusicKey(key) {
  if (key === 'Escape') { kPanelBack(); return true; }
  if (key === 'ArrowDown') { kMusicIndex = Math.min(kMusicKeys.length - 1, kMusicIndex + 1); kpHighlight(kMusicKeys[kMusicIndex]); return true; }
  if (key === 'ArrowUp') { kMusicIndex = Math.max(0, kMusicIndex - 1); kpHighlight(kMusicKeys[kMusicIndex]); return true; }
  if (key === 'Enter') { const k = kMusicKeys[kMusicIndex]; if (k) kMusicAction(k); return true; }
  return false;
}

function kMusicAction(act) {
  if (act === 'mload') { musicSelectFiles(); return; }
  if (act === 'mnewpl') { displayCreatePlaylist(); return; }
  if (act.startsWith('tune:')) {
    if (K.tuneName === act.slice(5)) { kStopTune(); kMusicPanel(); return; }
    if (kPlayTune(act.slice(5))) kMusicPanel();
    return;
  }
  if (act === 'mtoggle') {
    if (K.tuneName) { kStopTune(); showToast('Paused'); kMusicPanel(); return; }
    if (!K.currentTrackId && K.tracks[0]) K.currentTrackId = K.tracks[0].id;
    const t = kTrackById(K.currentTrackId) || K.tracks[0];
    if (!t) { if (kPlayTune('sunrise')) kMusicPanel(); return; }
    const audio = kAudio();
    if (audio.src && !audio.paused) { audio.pause(); showToast('Paused'); kMusicPanel(); return; }
    if (audio.src !== t.url) audio.src = t.url;
    audio.play().then(() => {
      kCommit((s) => { s.recent = [{ id: t.id, name: t.name, artist: t.artist, at: kNow() }].concat((s.recent || []).filter((r) => r.id !== t.id)).slice(0, 20); });
      kBeep(1200, 30);
      kMusicPanel();
    }).catch(() => showToast('Playback blocked. Tap again.'));
    return;
  }
  if (act === 'mstop') { const a = kAudio(); a.pause(); try { a.currentTime = 0; } catch (e) { /* ignore */ } kStopTune(); showToast('Stopped'); kMusicPanel(); return; }
  if (act === 'mnext') {
    if (!K.tracks.length) return;
    const idx = Math.max(0, K.tracks.findIndex((x) => x.id === K.currentTrackId));
    const next = K.tracks[(idx + 1) % K.tracks.length];
    kMusicSet(next.id);
    return;
  }
  if (act === 'mprev') {
    if (!K.tracks.length) return;
    const idx = Math.max(0, K.tracks.findIndex((x) => x.id === K.currentTrackId));
    const prev = K.tracks[(idx - 1 + K.tracks.length) % K.tracks.length];
    kMusicSet(prev.id);
    return;
  }
  if (act.startsWith('mtab:')) { kMusicPanel(act.slice(5)); return; }
  if (act.startsWith('mplay:')) { kMusicSet(act.slice(6)); return; }
  if (act.startsWith('mpl:')) { const id = act.slice(4); displayPlaylist(id); return; }
}

function kMusicSet(id) {
  const t = kTrackById(id);
  if (!t) return;
  K.currentTrackId = t.id;
  kStopTune();
  const audio = kAudio();
  if (audio.src !== t.url) audio.src = t.url;
  audio.play().then(() => {
    kCommit((s) => { s.recent = [{ id: t.id, name: t.name, artist: t.artist, at: kNow() }].concat((s.recent || []).filter((r) => r.id !== t.id)).slice(0, 20); });
    kBeep(1200, 30);
    kMusicPanel();
  }).catch(() => { showToast('Playback blocked. Tap again.'); kMusicPanel(); });
}

// --------------------------------------------------------------- movies app

function kMoviePanel() {
  kPanelOpen('panel_movies', 'Movies', () => {
    const list = kState().movieBucket || [];
    const cards = list.map((m, i) => `<button class="kpPosterCard" type="button" data-pact="mv:${m.id}">
      <span class="kpPoster"><img src="${kHtmlEsc(m.poster || 'assets/img/poster-neon.jpg')}" alt=""><span class="kpPosterBadge">${m.status === 'watched' ? 'WATCHED' : 'WATCHLIST'}</span></span>
      <span class="kpPosterTitle">${kHtmlEsc(m.title)}</span>
      <span class="kpPosterMeta">${kHtmlEsc(String(m.year || '—'))} ${m.rating ? '· ' + '★'.repeat(m.rating) : ''}</span>
    </button>`).join('');
    const html = `
      ${kpHead('Movie Bucket', `${list.length} film(s) · stored on this phone`)}
      <div class="kpPosterGrid">${cards || kpEmpty('No films yet.')}</div>
      <div class="kpBtnRow">
        <button class="kpBtn primary" type="button" data-pact="mvadd">+ Add film</button>
        <button class="kpBtn" type="button" data-pact="mvrandom">Surprise me</button>
        <button class="kpBtn" type="button" data-pact="mvexport">Export</button>
      </div>`;
    kPanelBody(html, {
      hint: '↕ select · OK open · * back',
      key: (key) => kpListNav(key, list.map((m) => 'mv:' + m.id), (a) => kMovieAction(a), () => kPanelBack()),
      action: (act) => kMovieAction(act),
    });
  });
}

function kMovieAction(act) {
  if (act === 'mvadd') { displayAddMovie(); return; }
  if (act === 'mvrandom') {
    const list = kState().movieBucket || [];
    if (!list.length) { showToast('Add a film first'); return; }
    kMovieDetail(list[Math.floor(Math.random() * list.length)].id);
    return;
  }
  if (act === 'mvexport') { movieExport(); return; }
  if (act.startsWith('mv:')) { kMovieDetail(act.slice(3)); return; }
}

function kMovieDetail(id) {
  const m = (kState().movieBucket || []).find((x) => x.id === id);
  if (!m) { kMoviePanel(); return; }
  kPanelOpen('panel_movie_' + id, m.title || 'Film', () => {
    const html = `
      <div class="kpDetail">
        <img class="kpDetailPoster" src="${kHtmlEsc(m.poster || 'assets/img/poster-neon.jpg')}" alt="">
        <div class="kpDetailText">
          <div class="kpTitle">${kHtmlEsc(m.title)}</div>
          <div class="kpSub">${kHtmlEsc(String(m.year || '—'))} · ${m.status === 'watched' ? 'Watched' : 'On the watchlist'}</div>
          <div class="kpStarsRow">${kpStars(m.rating)}</div>
          <div class="kpNote">${kHtmlEsc(m.note || 'No note yet.')}</div>
        </div>
      </div>
      <div class="kpBtnRow">
        <button class="kpBtn primary" type="button" data-pact="mvtoggle">${m.status === 'watched' ? 'Move to watchlist' : 'Mark watched'}</button>
        <button class="kpBtn" type="button" data-pact="mvrate">Rate ${'★'.repeat((Number(m.rating) || 0) % 5 + 1)}</button>
        <button class="kpBtn" type="button" data-pact="mvdel">Delete</button>
      </div>
      <div class="kpFootNote">Demo data · no streaming, no downloads</div>`;
    kPanelBody(html, {
      hint: 'OK toggle · * back',
      key: (key) => {
        if (key === 'Escape') { kPanelBack(); return true; }
        if (key === 'Enter') { toggleMovieStatus(id); kMovieDetail(id); return true; }
        return false;
      },
      action: (act) => {
        if (act === 'mvtoggle') { toggleMovieStatus(id); kMovieDetail(id); }
        else if (act === 'mvrate') { kRateMovie(id); }
        else if (act === 'mvdel') { deleteMovie(id); kMoviePanel(); }
      },
    });
  });
}

function kRateMovie(id) {
  const list = kState().movieBucket || [];
  const m = list.find((x) => x.id === id);
  if (!m) return;
  const next = (Number(m.rating) || 0) % 5 + 1;
  kCommit((s) => { const t = s.movieBucket.find((x) => x.id === id); if (t) t.rating = next; });
  showToast(`Rated ${next}/5`);
  kMovieDetail(id);
}

// ---------------------------------------------------------------- files app

function kFilesPanel() {
  kPanelOpen('panel_files', 'Files', () => {
    const hist = (kState().transfers || []).slice(0, 4);
    const html = `
      ${kpHead('File Exchange', 'Deliberate transfers only')}
      <div class="kpActionGrid">
        <button class="kpActionCard" type="button" data-pact="fsend"><span class="kpActionIcon">↗</span><b>Send a file</b><i>Pick a file, get a pairing code</i></button>
        <button class="kpActionCard" type="button" data-pact="freceive"><span class="kpActionIcon">↘</span><b>Receive</b><i>Enter the sender's code</i></button>
        <button class="kpActionCard" type="button" data-pact="fhistory"><span class="kpActionIcon">▤</span><b>History</b><i>${(kState().transfers || []).length} transfer(s)</i></button>
        <button class="kpActionCard" type="button" data-pact="finbox"><span class="kpActionIcon">✉</span><b>Inbox</b><i>${(kState().inbox || []).length} received record(s)</i></button>
      </div>
      ${hist.length ? `<div class="kpSection">Recent</div><div class="kpList">${hist.map((t) => `<div class="kpRow">
        <span class="kpFileIcon">▤</span>
        <span class="kpRowMain"><b>${kHtmlEsc(t.name || 'File')}</b><i>${kHtmlEsc(t.direction || t.type || 'transfer')} · ${kHtmlEsc(t.at || '')}</i></span>
      </div>`).join('')}</div>` : ''}
      <div class="kpFootNote">Transport is stubbed behind a clear boundary (connect-src 'none').</div>`;
    kPanelBody(html, {
      hint: '↕ move · OK choose · * back',
      key: (key) => kpListNav(key, ['fsend', 'freceive', 'fhistory', 'finbox'], (a) => kFilesAction(a), () => kPanelBack()),
      action: (act) => kFilesAction(act),
    });
  });
}

function kFilesAction(act) {
  if (act === 'fsend') { fileSelectToSend(); return; }
  if (act === 'freceive') { displayEnterPairingCode(); return; }
  if (act === 'fhistory') { kTransferHistory(); return; }
  if (act === 'finbox') { displayInbox(); return; }
}

function kTransferHistory() {
  kPanelOpen('panel_transfers', 'History', () => {
    const list = kState().transfers || [];
    kPanelBody(`${kpHead('Transfer history', `${list.length} record(s)`)}
      <div class="kpList">${list.map((t) => `<div class="kpRow">
        <span class="kpFileIcon">▤</span>
        <span class="kpRowMain"><b>${kHtmlEsc(t.name || 'File')}</b><i>${kHtmlEsc(t.direction || '')} · ${kHtmlEsc(t.at || '')}</i></span>
      </div>`).join('') || kpEmpty('Nothing transferred yet.')}</div>`, {
      hint: '* back',
      key: (key) => { if (key === 'Escape') { kPanelBack(); return true; } return false; },
    });
  });
}

// ---------------------------------------------------------------- games app

function kGamesPanel() {
  kPanelOpen('panel_games', 'Games', () => {
    const high = K.ui.snakeHigh || 0;
    const best = K.ui.guessBest ? `${K.ui.guessBest} tries` : '—';
    const html = `
      ${kpHead('Games', 'Two classics, no downloads')}
      <div class="kpGameGrid">
        <button class="kpGameCard snake" type="button" data-pact="g:snake">
          <span class="kpGameArt">☺</span><b>Snake II</b><i>High score ${high}</i>
          <span class="kpGamePlay">▶ Play</span>
        </button>
        <button class="kpGameCard guess" type="button" data-pact="g:guess">
          <span class="kpGameArt">?</span><b>Guess the Number</b><i>Best ${best}</i>
          <span class="kpGamePlay">▶ Play</span>
        </button>
      </div>
      <button class="kpRow" type="button" data-pact="g:scores"><span class="kpRowMain"><b>High scores</b><i>Snake and Guess records</i></span><span class="kpChev">›</span></button>
      <div class="kpFootNote">Snake: arrows or 2·4·6·8 · 5 pauses · * quits</div>`;
    kPanelBody(html, {
      hint: '↕ select · OK play · * back',
      key: (key) => kpListNav(key, ['g:snake', 'g:guess', 'g:scores'], (a) => kGamesAction(a), () => kPanelBack()),
      action: (act) => kGamesAction(act),
    });
  });
}

function kGamesAction(act) {
  if (act === 'g:snake') { kSnakeOpen(); return; }
  if (act === 'g:guess') { kStartGuess(); return; }
  if (act === 'g:scores') { kScoresPanel(); return; }
}

function kScoresPanel() {
  kPanelOpen('panel_scores', 'Scores', () => {
    kPanelBody(`${kpHead('High scores', 'Stored on this phone')}
      <div class="kpScoreRow"><span>Snake II</span><b>${K.ui.snakeHigh || 0}</b></div>
      <div class="kpScoreRow"><span>Guess the Number</span><b>${K.ui.guessBest ? K.ui.guessBest + ' tries' : '—'}</b></div>
      <div class="kpBtnRow"><button class="kpBtn" type="button" data-pact="reset">Reset scores</button></div>`, {
      hint: 'OK reset · * back',
      key: (key) => {
        if (key === 'Escape') { kPanelBack(); return true; }
        if (key === 'Enter') { K.ui.snakeHigh = 0; K.ui.guessBest = null; kSaveUi(); showToast('Scores reset'); kScoresPanel(); return true; }
        return false;
      },
      action: (act) => { if (act === 'reset') { K.ui.snakeHigh = 0; K.ui.guessBest = null; kSaveUi(); showToast('Scores reset'); kScoresPanel(); } },
    });
  });
}

// ---------------------------------------------------------------- tools app

const K_TOOLS = [
  { id: 'calc', icon: '±', name: 'Calculator', note: 'Type an expression' },
  { id: 'cal', icon: '▦', name: 'Calendar', note: 'Month view' },
  { id: 'alarm', icon: '⏰', name: 'Alarm', note: 'Wake up' },
  { id: 'stopwatch', icon: '⏱', name: 'Stopwatch', note: 'Laps and all' },
  { id: 'torch', icon: '☀', name: 'Torch', note: 'Screen + real torch' },
  { id: 'ringtones', icon: '♫', name: 'Ringtones', note: 'Nokia tune' },
  { id: 'fakecall', icon: '☎', name: 'Fake call', note: 'Escape a meeting' },
  { id: 'calls', icon: '↺', name: 'Call log', note: 'Recent calls' },
  { id: 'device', icon: '⬇', name: 'Device import', note: 'Sensors & phone info' },
  { id: 'secret', icon: '#', name: 'Secret codes', note: '*#06# and friends' },
];

function kToolsPanel() {
  kPanelOpen('panel_tools', 'Tools', () => {
    const html = `
      ${kpHead('Tools', `Battery ${Math.round(K.battery)}% · ${K.ui.alarm && K.ui.alarm.on ? 'alarm ' + K.ui.alarm.time : 'no alarm'}`)}
      <div class="kpToolGrid">
        ${K_TOOLS.map((t) => `<button class="kpTool" type="button" data-pact="t:${t.id}">
          <span class="kpToolIcon">${t.icon}</span><b>${t.name}</b><i>${t.note}</i>
        </button>`).join('')}
      </div>`;
    kPanelBody(html, {
      hint: '↕ select · OK open · * back',
      key: (key) => kpListNav(key, K_TOOLS.map((t) => 't:' + t.id), (a) => kToolsAction(a), () => kPanelBack()),
      action: (act) => kToolsAction(act),
    });
  });
}

function kToolsAction(act) {
  const id = act.slice(2);
  if (id === 'calc') { kCalcOpen(); return; }
  if (id === 'cal') { kCalendarOpen(); return; }
  if (id === 'alarm') { kAlarmOpen(); return; }
  if (id === 'stopwatch') { kStopwatchOpen(); return; }
  if (id === 'torch') { kTorchOpen(); return; }
  if (id === 'ringtones') { kRingtonesOpen(); return; }
  if (id === 'fakecall') { kCallOpen('Unknown caller', '', true); return; }
  if (id === 'calls') { kCallsOpen(); return; }
  if (id === 'device') { kDevicePanel(); return; }
  if (id === 'secret') { kSecretPanel(); return; }
}

// ------------------------------------------------------------- messages app

function kMessagesPanel() {
  kPanelOpen('panel_messages', 'Messages', () => {
    const msgs = (kState().messages || []).slice(0, 30);
    const rows = msgs.map((m) => `<button class="kpMsgRow${m.read ? '' : ' unread'}" type="button" data-pact="msg:${m.id}">
      ${kpAv(m.from)}
      <span class="kpMsgMain">
        <span class="kpMsgTop"><b>${kHtmlEsc(m.from)}</b><i>${kHtmlEsc(m.at || '')}</i></span>
        <span class="kpMsgPreview">${kHtmlEsc(m.body)}</span>
      </span>
      ${m.read ? '' : '<span class="kpUnread"></span>'}
    </button>`).join('');
    const html = `
      ${kpHead('Messages', `${msgs.filter((m) => !m.read).length} unread · ${msgs.length} in inbox`)}
      <div class="kpList kpMsgList">${rows || kpEmpty('Inbox is empty.')}</div>
      <div class="kpBtnRow">
        <button class="kpBtn primary" type="button" data-pact="new">+ New</button>
        <button class="kpBtn" type="button" data-pact="import">⬇ Import</button>
        <button class="kpBtn" type="button" data-pact="readall">✓ Read all</button>
      </div>
      <div class="kpFootNote">Real SMS inbox is not web-readable; import is from a local file you pick.</div>`;
    kPanelBody(html, {
      hint: '↕ select · OK read · * back',
      key: (key) => kpListNav(key, msgs.map((m) => 'msg:' + m.id), (a) => kMessagesAction(a), () => kPanelBack()),
      action: (act) => kMessagesAction(act),
    });
  });
}

function kMessagesAction(act) {
  if (act === 'new') { displayCompose(); return; }
  if (act === 'import') { kMessagesImport(); return; }
  if (act === 'readall') { kMarkAllRead(); kMessagesPanel(); return; }
  if (act.startsWith('msg:')) { kConversation(act.slice(4)); return; }
}

function kMessagesImport() {
  // Web browsers cannot read the real SMS inbox (privacy/platform restriction).
  // Honest fallback: import messages from a user-picked local JSON/text file. No network.
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,.txt,text/plain,application/json';
  input.addEventListener('change', () => {
    const f = input.files && input.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      let items = [];
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) items = parsed;
      } catch (e) {
        items = text.split(/\n+/).map((line) => {
          const p = line.split('|');
          if (p.length < 2) return null;
          return { from: p[0].trim(), body: p.slice(1, -1).join('|').trim() || p[1].trim(), at: (p[p.length - 1] || '').trim() };
        }).filter(Boolean);
      }
      let added = 0;
      kCommit((s) => {
        items.forEach((m) => {
          if (!m || (!m.body && !m.from)) return;
          s.messages.unshift({
            id: kId('m'),
            from: String(m.from || 'Imported').slice(0, 40),
            body: String(m.body || m.text || '').slice(0, 300),
            at: String(m.at || m.date || kNow()).slice(0, 40),
            read: false,
          });
          added += 1;
        });
      });
      showToast(added ? ('Imported ' + added + ' message(s)') : 'No messages found in file');
      kMessagesPanel();
    };
    reader.readAsText(f);
  });
  input.click();
  showToast('Pick a local .json/.txt message export (no upload).');
}

function kConversation(id) {
  const s = kState();
  const m = (s.messages || []).find((x) => x.id === id);
  if (!m) { kMessagesPanel(); return; }
  K.chatId = id;
  if (!m.read) kCommit((st) => { const t = st.messages.find((x) => x.id === id); if (t) t.read = true; });
  kPanelOpen('panel_chat_' + id, m.from, () => {
    const state = kState();
    const outgoing = (state.sent || []).filter((x) => x.to === m.from);
    const bubbles = `<div class="kpBubble in"><b>${kHtmlEsc(m.from)}</b><span>${kHtmlEsc(m.body)}</span><i>${kHtmlEsc(m.at || '')}</i></div>` +
      outgoing.slice(0, 6).reverse().map((x) => `<div class="kpBubble out"><span>${kHtmlEsc(x.body)}</span><i>${kHtmlEsc(x.at || '')}</i></div>`).join('');
    const composer = K.composer && K.composer.id === id;
    const html = `
      <div class="kpChatHead">
        ${kpAv(m.from)}
        <div class="kpChatWho"><b>${kHtmlEsc(m.from)}</b><i>${kHtmlEsc(m.number || 'Safaricom')}</i></div>
        <button class="kpChatCall" type="button" data-pact="chatcall">☎</button>
      </div>
      <div class="kpBubbles">${bubbles}</div>
      ${composer ? `<div class="kpComposer">
        <div class="kpComposerText" id="kChatText">${kHtmlEsc(K.composer.text) || '<span class="kpCaret"></span>'}</div>
        <div class="kpComposerBar"><span>${K.composer.text.length}/120</span>
          <button class="kpBtn small" type="button" data-pact="chatcancel">Cancel</button>
          <button class="kpBtn small primary" type="button" data-pact="chatsend">Send</button>
        </div>
      </div>` : `<div class="kpChatActions">
        <button class="kpBtn primary" type="button" data-pact="chatreply">Reply</button>
        <button class="kpBtn" type="button" data-pact="chatdel">Delete</button>
      </div>`}`;
    kPanelBody(html, {
      hint: composer ? 'type · OK send · * cancel' : 'OK reply · ↕ scroll · * back',
      key: (key) => kChatKey(key, m),
      action: (act) => kChatAction(act, m),
    });
    const box = document.querySelector('.kpBubbles');
    if (box) box.scrollTop = box.scrollHeight;
    const t = document.getElementById('kChatText');
    if (t) t.scrollTop = t.scrollHeight;
  });
}

function kChatAction(act, m) {
  if (act === 'chatreply') { K.composer = { id: m.id, to: m.from, text: '', source: m }; kConversation(m.id); return; }
  if (act === 'chatcancel') { K.composer = null; kConversation(m.id); return; }
  if (act === 'chatsend') { kChatSend(m); return; }
  if (act === 'chatcall') { kCallOpen(m.from, m.number || '', false); return; }
  if (act === 'chatdel') { kDeleteMessage(m.id); kMessagesPanel(); return; }
}

function kChatKey(e, m) {
  const composer = K.composer && K.composer.id === m.id;
  if (!composer) {
    if (e === 'Enter') { kChatAction('chatreply', m); return true; }
    if (e === 'Escape') { kPanelBack(); return true; }
    return false;
  }
  if (e === 'Backspace' || e === 'Delete') {
    K.composer.text = K.composer.text.slice(0, -1);
    kChatPaint();
    return true;
  }
  if (e === 'Enter') { kChatSend(m); return true; }
  if (e === 'Escape') { K.composer = null; kConversation(m.id); return true; }
  if (typeof e === 'string' && e.length === 1 && /[\w .,!?'"@:/+()\-]/.test(e)) {
    // On-screen digits go through the shared multi-tap engine in legacy mode.
    if (/^[0-9]$/.test(e) && window.__keyboard && typeof window.__keyboard.digit === 'function') {
      window.__keyboard.digit(e);
    } else if (K.composer.text.length < 120) {
      K.composer.text += e;
    }
    kChatPaint();
    return true;
  }
  return false;
}

// Shared keyboard hooks: main.js can type into this rich panel composer just
// like it types into the engine's USSD input buffer.
window.__kadundaComposerActive = () => !!(K.composer && document.getElementById('kChatText'));
window.__kadundaComposerText = () => (K.composer ? K.composer.text : '');
window.__kadundaComposerSet = (value) => {
  if (!K.composer) return;
  K.composer.text = String(value == null ? '' : value).slice(0, 120);
  kChatPaint();
};
window.__kadundaComposerInsert = (ch) => {
  if (!K.composer || K.composer.text.length >= 120) return;
  K.composer.text += String(ch);
  kChatPaint();
};
window.__kadundaComposerBackspace = () => {
  if (!K.composer) return;
  K.composer.text = K.composer.text.slice(0, -1);
  kChatPaint();
};
window.__kadundaComposerSend = () => {
  const m = K.composer && K.composer.source;
  if (m) kChatSend(m);
};

function kChatPaint() {
  const el = document.getElementById('kChatText');
  if (!el) return;
  el.textContent = K.composer ? K.composer.text : '';
  if (K.composer && !K.composer.text) {
    const caret = document.createElement('span');
    caret.className = 'kpCaret';
    el.appendChild(caret);
  }
}

function kChatSend(m) {
  const body = String((K.composer && K.composer.text) || '').trim();
  if (!body) { showToast('Message cannot be empty'); return; }
  kCommit((s) => { s.sent.unshift({ id: kId('sms'), to: m.from, body: body.slice(0, 120), at: kNow() }); });
  K.composer = null;
  showToast('Message sent (demo)');
  kBeep(1180, 40);
  kConversation(m.id);
}

// ------------------------------------------------------------- contacts app

function kContactsPanel() {
  kPanelOpen('panel_contacts', 'Contacts', () => {
    const list = (kState().contacts || []).slice().sort((a, b) => String(a.name).localeCompare(String(b.name)));
    const rows = list.map((c) => `<button class="kpRow" type="button" data-pact="ct:${c.id}">
      ${kpAv(c.name)}
      <span class="kpRowMain"><b>${kHtmlEsc(c.name)}</b><i>${kHtmlEsc(c.number)}</i></span>
      <span class="kpRowGo">☎</span></button>`).join('');
    const html = `${kpHead('Contacts', `${list.length} saved`)}
      <div class="kpList">${rows || kpEmpty('No contacts yet.')}</div>
      <div class="kpBtnRow">
        <button class="kpBtn primary" type="button" data-pact="ctadd">+ Add</button>
        <button class="kpBtn" type="button" data-pact="ctimport">⬇ Import</button>
        <button class="kpBtn" type="button" data-pact="ctcalls">Call log</button>
      </div>`;
    kPanelBody(html, {
      hint: '↕ select · OK open · * back',
      key: (key) => kpListNav(key, list.map((c) => 'ct:' + c.id), (a) => kContactsAction(a), () => kPanelBack()),
      action: (act) => kContactsAction(act),
    });
  });
}

function kContactsAction(act) {
  if (act === 'ctadd') { kContactPrompt(); return; }
  if (act === 'ctimport') { kContactsImport(); return; }
  if (act === 'ctcalls') { kCallsOpen(); return; }
  if (act.startsWith('ct:')) { kContactPanel(act.slice(3)); return; }
}

async function kContactsImport() {
  // 1) Try the Contact Picker API (Chrome Android, secure context, user gesture).
  if (navigator.contacts && navigator.contacts.select) {
    try {
      const picked = await navigator.contacts.select(['name', 'tel'], { multiple: true });
      if (!picked || !picked.length) { showToast('No contacts selected'); return; }
      let added = 0;
      kCommit((s) => {
        (picked || []).forEach((p) => {
          const name = kAttr((p.name && p.name[0]) || 'Imported', 40) || 'Imported';
          const number = kPhone((p.tel && p.tel[0]) || '');
          if (!number) return;
          const exists = (s.contacts || []).some((c) => c.number === number);
          if (exists) return;
          s.contacts.push({ id: kId('ct'), name, number });
          added += 1;
        });
      });
      showToast(added ? ('Imported ' + added + ' contact(s)') : 'No new contacts imported');
      kContactsPanel();
      return;
    } catch (e) {
      // fall through to file import
    }
  }
  // 2) Fallback: import from a local vCard (.vcf) file picked by the user (no network).
  kContactsImportVcf();
}

function kContactsImportVcf() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.vcf,text/vcard,text/plain';
  input.addEventListener('change', () => {
    const f = input.files && input.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const cards = text.split(/BEGIN:VCARD/i).slice(1);
      let added = 0;
      kCommit((s) => {
        cards.forEach((card) => {
          const nameM = card.match(/\nFN[^:]*:([^\r\n]+)/i) || card.match(/\nN[^:]*:([^\r\n]+)/i);
          const telM = card.match(/\nTEL[^:]*:([^\r\n]+)/i);
          const name = kAttr(nameM ? nameM[1].trim().replace(/;/g, ' ') : '', 40) || 'Imported';
          const number = kPhone(telM ? telM[1].trim() : '');
          if (!number) return;
          const exists = (s.contacts || []).some((c) => c.number === number);
          if (exists) return;
          s.contacts.push({ id: kId('ct'), name, number });
          added += 1;
        });
      });
      showToast(added ? ('Imported ' + added + ' contact(s) from file') : 'No contacts found in file');
      kContactsPanel();
    };
    reader.readAsText(f);
  });
  input.click();
  showToast('Pick a .vcf contact file (local, no upload)');
}

function kContactPanel(id) {
  const c = (kState().contacts || []).find((x) => x.id === id);
  if (!c) { kContactsPanel(); return; }
  kPanelOpen('panel_contact_' + id, c.name, () => {
    kPanelBody(`${kpHead(c.name, c.number)}
      <div class="kpContactHero">${kpAv(c.name)}<div class="kpContactName">${kHtmlEsc(c.name)}</div><div class="kpContactNum">${kHtmlEsc(c.number)}</div></div>
      <div class="kpBtnRow">
        <button class="kpBtn primary" type="button" data-pact="call">☎ Call</button>
        <button class="kpBtn" type="button" data-pact="sms">✉ Message</button>
        <button class="kpBtn" type="button" data-pact="del">Delete</button>
      </div>`, {
      hint: 'OK call · * back',
      key: (key) => {
        if (key === 'Escape') { kPanelBack(); return true; }
        if (key === 'Enter') { kCallOpen(c.name, c.number, false); return true; }
        return false;
      },
      action: (act) => {
        if (act === 'call') kCallOpen(c.name, c.number, false);
        else if (act === 'sms') { kComposeTo(c.number); }
        else if (act === 'del') { kDeleteContact(c.id); kContactsPanel(); }
      },
    });
  });
}

// ------------------------------------------------------------- profiles app

function kProfilesPanel() {
  kPanelOpen('panel_profiles', 'Profiles', () => {
    const info = {
      general: ['General', 'Beeps and vibration on', '◉'],
      silent: ['Silent', 'No sound, no buzz', '◌'],
      meeting: ['Meeting', 'Vibrate only', '◍'],
      outdoor: ['Outdoor', 'Loud and buzzing', '◎'],
    };
    const cards = ['general', 'silent', 'meeting', 'outdoor'].map((p) => {
      const [name, note, icon] = info[p];
      return `<button class="kpProfile${K.ui.profile === p ? ' on' : ''}" type="button" data-pact="pf:${p}">
        <span class="kpProfileIcon">${icon}</span>
        <span class="kpProfileText"><b>${name}</b><i>${note}</i></span>
        <span class="kpProfileMark">${K.ui.profile === p ? '✓' : ''}</span>
      </button>`;
    }).join('');
    kPanelBody(`${kpHead('Profiles', 'Sound follows the room')}<div class="kpProfileList">${cards}</div>
      <div class="kpBtnRow"><button class="kpBtn" type="button" data-pact="custom">Sound settings</button></div>`, {
      hint: '↕ select · OK apply · * back',
      key: (key) => kpListNav(key, ['pf:general', 'pf:silent', 'pf:meeting', 'pf:outdoor', 'custom'], (a) => kProfilesAction(a), () => kPanelBack()),
      action: (act) => kProfilesAction(act),
    });
  });
}

function kProfilesAction(act) {
  if (act === 'custom') { kSettingsPanel('sound'); return; }
  if (act.startsWith('pf:')) {
    kSetProfile(act.slice(3));
    kProfilesPanel();
  }
}

// ------------------------------------------------------------- settings app

function kSettingsPanel(focus) {
  kPanelOpen('panel_settings', 'Settings', () => {
    const themes = [['nokia', 'Nokia'], ['amber', 'Amber'], ['ice', 'Ice'], ['paper', 'Paper'], ['night', 'Night']]
      .map(([id, label]) => `<button class="kpTheme kpTheme-${id}${K.ui.theme === id ? ' on' : ''}" type="button" data-pact="th:${id}"><i></i><span>${label}</span></button>`).join('');
    const walls = [['sunset', 'assets/img/wall-sunset.jpg'], ['city', 'assets/img/wall-city.jpg'], ['lakeside', 'assets/img/wall-lakeside.jpg'], ['rain', 'assets/img/wall-rain.jpg'], ['heli', 'assets/img/wall-heli.jpg'], ['guard', 'assets/img/wall-guard.jpg'], ['mono', 'assets/img/wall-mono.jpg']]
      .map(([id, img]) => `<button class="kpWall${K.ui.wall === id ? ' on' : ''}" type="button" data-pact="wl:${id}"><img src="${img}" alt=""><span>${kWallLabel ? kWallLabelFor(id) : id}</span></button>`).join('');
    const saver = K_SAVERS.map((s) => `<button class="kpPill${K.ui.saver === s ? ' on' : ''}" type="button" data-pact="sv:${s}">${s === 0 ? 'Off' : s + 's'}</button>`).join('');
    const rings = K_RINGTONES.map((r) => `<button class="kpPill${K.ui.ringtone === r ? ' on' : ''}" type="button" data-pact="rn:${r}">${kRingLabelFor(r)}</button>`).join('');
    const sizes = (typeof K_SCREEN_SIZES !== 'undefined' ? K_SCREEN_SIZES : ['compact','normal','large','xlarge']).map((sz) => {
      const label = (typeof K_SCREEN_LABELS !== 'undefined' && K_SCREEN_LABELS[sz]) ? K_SCREEN_LABELS[sz] : sz;
      return `<button class="kpPill${(K.ui.screen || 'normal') === sz ? ' on' : ''}" type="button" data-pact="sz:${sz}">${label}</button>`;
    }).join('');
    // Every setting is its own themed bar. Label and value are separate spans
    // so a long name truncates instead of stretching the row or fading out.
    const myName = kState().profile.name || 'Friend';
    const html = `
      ${kpHead('Settings')}
      <div class="kpScrollCue" id="kSettingsScrollCue" aria-hidden="true" hidden>↕ more below</div>
      <div class="kpScrollArea kpSettingsScroll">
        ${kpSection('Display', 'kpSetSection')}
        <div class="kpGroup kpSettingsGroup">
          <div class="kpGroupLabel">Theme</div>
          <div class="kpThemeRow">${themes}</div>
          <div class="kpGroupLabel">Wallpaper</div>
          <div class="kpWallRow">${walls}</div>
          <div class="kpGroupLabel">Screen size</div>
          <div class="kpPillRow">${sizes}</div>
          <div class="kpGroupLabel">Screensaver</div>
          <div class="kpPillRow">${saver}</div>
          <button class="kpToggleRow kpSetBar${K.ui.statusBar ? ' on' : ''}" type="button" data-pact="status"><span class="kpBarLabel">Status bar</span>${kpSwitch(K.ui.statusBar)}</button>
        </div>

        ${kpSection('Sound', 'kpSetSection')}
        <div class="kpGroup kpSettingsGroup">
          <button class="kpToggleRow kpSetBar${K.ui.beeps ? ' on' : ''}" type="button" data-pact="beeps"><span class="kpBarLabel">Key beeps</span>${kpSwitch(K.ui.beeps)}</button>
          <button class="kpToggleRow kpSetBar${K.ui.vibrate ? ' on' : ''}" type="button" data-pact="vibrate"><span class="kpBarLabel">Vibration</span>${kpSwitch(K.ui.vibrate)}</button>
          <div class="kpField kpSetBar"><span class="kpBarLabel">Ringtone</span><div class="kpPills">${rings}</div></div>
        </div>

        ${kpSection('Phone', 'kpSetSection')}
        <div class="kpGroup kpSettingsGroup">
          <button class="kpRowBtn kpSetBar" type="button" data-pact="name"><span class="kpBarLabel">My name</span><b class="kpBarValue" title="${kHtmlEsc(myName)}">${kHtmlEsc(myName)}</b></button>
          <button class="kpRowBtn kpSetBar" type="button" data-pact="pin"><span class="kpBarLabel">Change PIN</span></button>
          <button class="kpRowBtn kpSetBar" type="button" data-pact="lock"><span class="kpBarLabel">Lock phone</span></button>
          <button class="kpRowBtn kpSetBar" type="button" data-pact="restart"><span class="kpBarLabel">Restart</span></button>
          <button class="kpRowBtn kpSetBar" type="button" data-pact="power"><span class="kpBarLabel">Power off</span></button>
        </div>

        ${kpSection('Info', 'kpSetSection')}
        <div class="kpGroup kpSettingsGroup">
          <button class="kpRowBtn kpSetBar" type="button" data-pact="tailnet"><span class="kpBarLabel">Tailnet test card</span></button>
          <button class="kpRowBtn kpSetBar" type="button" data-pact="about"><span class="kpBarLabel">About KADUNDA</span></button>
          <button class="kpRowBtn kpSetBar" type="button" data-pact="secret"><span class="kpBarLabel">Secret codes</span></button>
          <button class="kpRowBtn kpSetBar danger" type="button" data-pact="clear"><span class="kpBarLabel">Clear KADUNDA data</span></button>
          <button class="kpRowBtn kpSetBar" type="button" data-pact="mpesa"><span class="kpBarLabel">Open M-PESA mock</span></button>
        </div>
      </div>`;
    kPanelBody(html, {
      hint: '↕ scroll · OK change · * back',
      key: (key) => {
        if (key === 'Escape') { kPanelBack(); return true; }
        if (key === 'ArrowDown') { scrollContent(28); return true; }
        if (key === 'ArrowUp') { scrollContent(-28); return true; }
        return false;
      },
      action: (act) => kSettingsAction(act),
    });
    const area = document.querySelector('.kpSettingsScroll');
    if (area && area.addEventListener) area.addEventListener('scroll', kSettingsScrollFx, { passive: true });
    kSettingsScrollFx();
    if (focus === 'sound') {
      const c = document.querySelector('.content');
      if (c) {
        const sound = Array.from(c.querySelectorAll('.kpSection')).find((s) => /Sound/.test(s.textContent));
        if (sound && area) area.scrollTop = Math.max(0, sound.offsetTop - 6);
        else if (sound) c.scrollTop = Math.max(0, sound.offsetTop - 10);
      }
    }
  });
}

function kWallLabelFor(id) {
  return { sunset: 'Sunset', city: 'City', lakeside: 'Lakeside', rain: 'Rain', heli: 'Heli', guard: 'Guard', mono: 'Mono' }[id] || id;
}
function kRingLabelFor(id) {
  return { nokia: 'Nokia', beep: 'Beep', mosquito: 'Mosquito', ascend: 'Ascend' }[id] || id;
}

// The settings page scrolls inside its own area so the header stays put.
// Older panels still scroll the .content well directly.
function scrollContent(dy) {
  const c = document.querySelector('.content');
  if (!c) return;
  const inner = c.querySelector('.kpSettingsScroll');
  if (inner && inner.scrollHeight > inner.clientHeight + 2) {
    inner.scrollTop += dy;
    kSettingsScrollFx();
    return;
  }
  c.scrollTop += dy;
}

// Toggle edge-fade and the "more below" cue from real scroll metrics.
function kSettingsScrollFx() {
  const area = document.querySelector('.kpSettingsScroll');
  if (!area) return;
  const canScroll = area.scrollHeight > area.clientHeight + 2;
  const atTop = area.scrollTop <= 2;
  const atEnd = area.scrollTop + area.clientHeight >= area.scrollHeight - 2;
  area.classList.toggle('can-scroll', canScroll);
  area.classList.toggle('at-top', atTop);
  area.classList.toggle('at-end', atEnd);
  const cue = document.getElementById('kSettingsScrollCue');
  if (cue) cue.hidden = !(canScroll && !atEnd);
}

function kSettingsAction(act) {
  if (act.startsWith('th:')) { kSetTheme(act.slice(3)); kSettingsPanel(); return; }
  if (act.startsWith('wl:')) { kSetWall(act.slice(3)); kSettingsPanel(); return; }
  if (act.startsWith('sv:')) { K.ui.saver = Number(act.slice(3)); kSaveUi(); kSaverReset(); kSettingsPanel(); return; }
  if (act.startsWith('sz:')) { if (typeof kSetScreen==='function') kSetScreen(act.slice(3)); kSettingsPanel(); return; }
  if (act.startsWith('rn:')) { K.ui.ringtone = act.slice(3); kSaveUi(); kPlayRingtone(act.slice(3)); kSettingsPanel(); return; }
  if (act === 'beeps') { kToggleBeeps(); kSettingsPanel(); return; }
  if (act === 'vibrate') { kToggleVibrate(); kSettingsPanel(); return; }
  if (act === 'status') { kToggleStatus(); kSettingsPanel(); return; }
  if (act === 'name') { displaySetName(); return; }
  if (act === 'pin') { kPinPrompt(); return; }
  if (act === 'lock') { kPanelHome(); kLockShow(); return; }
  if (act === 'restart') { kPanelHome(); kBootStart(); return; }
  if (act === 'power') { kPowerOff(); return; }
  if (act === 'tailnet') { kTailnetPanel(); return; }
  if (act === 'about') { kAboutPanel(); return; }
  if (act === 'secret') { kSecretPanel(); return; }
  if (act === 'clear') { clearKadundaData(); return; }
  if (act === 'mpesa') { openMpesaMock(); return; }
}

function kSetWall(name) {
  if (!K_WALLS.includes(name)) return;
  K.ui.wall = name;
  kSaveUi();
  kApplyUi();
  kBeep(900, 20);
}

// -------------------------------------------------------------- calculator

function kCalcOpen() {
  K.calcActive = true;
  K.calcExpr = K.calcExpr || '';
  kPanelOpen('panel_calc', 'Calculator', () => {
    const keys = [
      ['C', 'clear'], ['(', 'open'], [')', 'close'], ['÷', '/'],
      ['7', '7'], ['8', '8'], ['9', '9'], ['×', '*'],
      ['4', '4'], ['5', '5'], ['6', '6'], ['−', '-'],
      ['1', '1'], ['2', '2'], ['3', '3'], ['+', '+'],
      ['0', '0'], ['.', '.'], ['⌫', 'back'], ['=', 'eq'],
    ];
    const html = `
      ${kpHead('Calculator', 'No signal needed')}
      <div class="kpCalcDisplay">
        <div class="kpCalcExpr" id="kCalcExpr">${kHtmlEsc(K.calcExpr || '0')}</div>
        <div class="kpCalcResult" id="kCalcResult">${kHtmlEsc(K.calcResult || '')}</div>
      </div>
      <div class="kpCalcPad">
        ${keys.map(([label, id]) => `<button class="kpCalcKey${id === 'eq' ? ' eq' : ''}" type="button" data-pact="c:${id}">${label}</button>`).join('')}
      </div>`;
    kPanelBody(html, {
      hint: 'digits and + − × ÷ · OK equals · * back',
      key: (key) => kCalcKey(key),
      action: (act) => { if (act.startsWith('c:')) kCalcAction(act.slice(2)); },
    });
  });
}

function kCalcPaint() {
  const expr = document.getElementById('kCalcExpr');
  const res = document.getElementById('kCalcResult');
  if (expr) expr.textContent = K.calcExpr || '0';
  if (res) res.textContent = K.calcResult || '';
}

function kCalcKey(key) {
  if (key === 'Escape') { kPanelBack(); return true; }
  if (key === 'Enter' || key === '#') { kCalcAction('eq'); return true; }
  if (key === 'Backspace' || key === 'Delete') { kCalcAction('back'); return true; }
  if (/^[0-9.]$/.test(key)) { kCalcAction(key); return true; }
  if (key === '+' || key === '-' || key === '*' || key === '/' || key === '(' || key === ')') { kCalcAction(key); return true; }
  if (key === 'x' || key === 'X') { kCalcAction('*'); return true; }
  return false;
}

function kCalcAction(id) {
  if (id === 'clear') { K.calcExpr = ''; K.calcResult = ''; }
  else if (id === 'back') { K.calcExpr = (K.calcExpr || '').slice(0, -1); K.calcResult = ''; }
  else if (id === 'eq') {
    try {
      const v = kEvalExpr(K.calcExpr || '0');
      K.calcResult = String(v);
      K.calcExpr = String(v);
      kBeep(1200, 45);
    } catch (e) {
      K.calcResult = 'Error';
      kBeep(240, 120);
    }
  } else {
    K.calcExpr = String(K.calcExpr || '') + id;
    K.calcResult = '';
    kBeep(1000, 16);
  }
  kCalcPaint();
}

// ---------------------------------------------------------------- calendar

function kCalendarOpen() {
  kPanelOpen('panel_calendar', 'Calendar', () => {
    const now = new Date();
    const base = new Date(now.getFullYear(), now.getMonth() + (K.calOffset || 0), 1);
    const year = base.getFullYear();
    const month = base.getMonth();
    const first = new Date(year, month, 1).getDay();
    const days = new Date(year, month + 1, 0).getDate();
    const monthName = base.toLocaleString(undefined, { month: 'long' });
    const cells = [];
    for (let i = 0; i < first; i++) cells.push('<span class="kpCalDay empty"></span>');
    for (let d = 1; d <= days; d++) {
      const today = d === now.getDate() && month === now.getMonth() && year === now.getFullYear();
      cells.push(`<span class="kpCalDay${today ? ' today' : ''}">${d}</span>`);
    }
    const html = `
      ${kpHead('Calendar', 'Nokia month view')}
      <div class="kpCalBar">
        <button class="kpCtrl" type="button" data-pact="calprev">‹</button>
        <b>${monthName} ${year}</b>
        <button class="kpCtrl" type="button" data-pact="calnext">›</button>
      </div>
      <div class="kpCalGrid kpCalHead">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<span>${d}</span>`).join('')}</div>
      <div class="kpCalGrid">${cells.join('')}</div>
      <div class="kpBtnRow"><button class="kpBtn" type="button" data-pact="caltoday">Today</button>
      <button class="kpBtn" type="button" data-pact="calalarm">Alarm ${K.ui.alarm && K.ui.alarm.on ? K.ui.alarm.time : 'off'}</button></div>`;
    kPanelBody(html, {
      hint: '← → month · OK today · * back',
      key: (key) => {
        if (key === 'Escape') { kPanelBack(); return true; }
        if (key === 'ArrowLeft') { K.calOffset = (K.calOffset || 0) - 1; kCalendarOpen(); return true; }
        if (key === 'ArrowRight') { K.calOffset = (K.calOffset || 0) + 1; kCalendarOpen(); return true; }
        if (key === 'Enter') { K.calOffset = 0; kCalendarOpen(); return true; }
        return false;
      },
      action: (act) => {
        if (act === 'calprev') { K.calOffset = (K.calOffset || 0) - 1; kCalendarOpen(); }
        else if (act === 'calnext') { K.calOffset = (K.calOffset || 0) + 1; kCalendarOpen(); }
        else if (act === 'caltoday') { K.calOffset = 0; kCalendarOpen(); }
        else if (act === 'calalarm') { kAlarmOpen(); }
      },
    });
  });
}

// ------------------------------------------------------------------- alarm

function kAlarmOpen() {
  kPanelOpen('panel_alarm', 'Alarm', () => {
    const a = K.ui.alarm;
    const html = `
      ${kpHead('Alarm', a ? (a.on ? 'Armed for ' + a.time : 'Set for ' + a.time + ' (off)') : 'No alarm set')}
      <div class="kpAlarmFace">
        <div class="kpAlarmTime">${a ? kHtmlEsc(a.time) : '--:--'}</div>
        <button class="kpToggleRow" type="button" data-pact="atoggle"><span>Alarm</span>${kpSwitch(!!(a && a.on))}</button>
      </div>
      <div class="kpBtnRow">
        <button class="kpBtn primary" type="button" data-pact="aset">${a ? 'Change time' : 'Set alarm'}</button>
        <button class="kpBtn" type="button" data-pact="adel">Delete</button>
      </div>
      <div class="kpFootNote">Rings while this page is open. 1 stops, 2 snoozes.</div>`;
    kPanelBody(html, {
      hint: 'OK toggle · * back',
      key: (key) => {
        if (key === 'Escape') { kPanelBack(); return true; }
        if (key === 'Enter') { kAlarmToggle(); kAlarmOpen(); return true; }
        return false;
      },
      action: (act) => {
        if (act === 'atoggle') { kAlarmToggle(); kAlarmOpen(); }
        else if (act === 'aset') { kAlarmPrompt(); }
        else if (act === 'adel') { kAlarmDelete(); kAlarmOpen(); }
      },
    });
  });
}

// --------------------------------------------------------------- ringtones

function kRingtonesOpen() {
  kPanelOpen('panel_ringtones', 'Ringtones', () => {
    const list = K_RINGTONES.map((r) => `<button class="kpRing${K.ui.ringtone === r ? ' on' : ''}" type="button" data-pact="rn:${r}">
      <span class="kpRingIcon">♫</span>
      <span class="kpRowMain"><b>${kRingLabelFor(r)}</b><i>${K.ui.ringtone === r ? 'Default' : 'Tap to preview'}</i></span>
      <span class="kpRingPlay">▶</span></button>`).join('');
    kPanelBody(`${kpHead('Ringtones', 'Composed with square waves')}<div class="kpList">${list}</div>
      <div class="kpBtnRow"><button class="kpBtn" type="button" data-pact="stop">Stop sound</button></div>`, {
      hint: '↕ select · OK play · * back',
      key: (key) => kpListNav(key, K_RINGTONES.map((r) => 'rn:' + r), (a) => kRingtonesAction(a), () => kPanelBack()),
      action: (act) => kRingtonesAction(act),
    });
  });
}

function kRingtonesAction(act) {
  if (act === 'stop') { kStopRingtone(); return; }
  if (act.startsWith('rn:')) {
    const r = act.slice(3);
    K.ui.ringtone = r;
    kSaveUi();
    kPlayRingtone(r);
    kRingtonesOpen();
  }
}

// ------------------------------------------------------------ secret codes

function kSecretPanel() {
  kPanelOpen('panel_secret', 'Secret codes', () => {
    const codes = [['*#06#', 'Device identity'], ['*#3310#', 'Indestructible mode'], ['*#9999#', 'Credit check'], ['*#0000#', 'Firmware']];
    const rows = codes.map(([c, label]) => `<button class="kpCode" type="button" data-pact="sec:${c}">
      <b>${c}</b><span>${label}</span></button>`).join('');
    kPanelBody(`${kpHead('Secret codes', 'Every phone had a few')}<div class="kpCodeGrid">${rows}</div>
      <div class="kpBtnRow"><button class="kpBtn" type="button" data-pact="enter">Type a code</button></div>`, {
      hint: '↕ select · OK run · * back',
      key: (key) => kpListNav(key, codes.map(([c]) => 'sec:' + c), (a) => kSecretAction(a), () => kPanelBack()),
      action: (act) => kSecretAction(act),
    });
  });
}

function kSecretAction(act) {
  if (act === 'enter') { displaySecretCodes(); return; }
  if (act.startsWith('sec:')) {
    const code = act.slice(4);
    const out = kSecretRun(code);
    showToast(out);
  }
}

function kSecretRun(code) {
  if (code === '*#06#') return `IMEI ${K.ui.imei}`;
  if (code === '*#3310#') { kSetTheme('nokia'); return 'Indestructible mode: ON'; }
  if (code === '*#9999#') return 'Balance KES 0.00. Ask your parents.';
  if (code === '*#0000#') return `KADUNDA OS ${K.ui.build} · no update needed`;
  return 'Unknown code';
}

// ----------------------------------------------------------------- tailnet

function kTailnetPanel() {
  kPanelOpen('panel_tailnet', 'Tailnet', () => {
    const url = `${location.origin}/kadunda.html`;
    const mode = kNetMode();
    const serveHint = mode === 'Opened as file'
      ? 'This page was opened as a file. Serve it first, then reopen the URL: ~/.shortcuts/kadunda (Termux) or ./start.sh'
      : mode === 'Local loopback'
        ? 'On a second device use the Funnel URL (check: ~/.shortcuts/kadunda status), or join the same network and browse to this host by its LAN address.'
        : mode === 'Tailscale Funnel'
          ? 'You reached KADUNDA through the public Funnel. Anyone with this URL can open the demo; state still stays on each device.'
          : 'Open this same URL on a second device on the same network to compare screens side by side.';
    kPanelBody(`${kpHead('Tailnet test card', 'Open this on a second device')}
      <div class="kpCard">
        <div class="kpKicker">URL</div>
        <div class="kpMono">${kHtmlEsc(url)}</div>
        <div class="kpKv"><span>Host</span><b>${kHtmlEsc(location.host)}</b></div>
        <div class="kpKv"><span>Mode</span><b>${kHtmlEsc(mode)}</b></div>
        <div class="kpKv"><span>Build</span><b>${kHtmlEsc(K.ui.build)}</b></div>
        <div class="kpKv"><span>Online</span><b>${navigator.onLine ? 'yes' : 'no'}</b></div>
        <div class="kpBtnRow"><button class="kpBtn primary" type="button" data-pact="copy">Show URL</button></div>
      </div>
      <div class="kpFootNote">${kHtmlEsc(serveHint)}</div>
      <div class="kpFootNote">Try on both devices: unlock (PIN 1234), change the theme, set a wallpaper, compare clocks. State is per-device — nothing syncs, no account, no server storage.</div>`, {
      hint: 'OK show URL · * back',
      key: (key) => {
        if (key === 'Escape') { kPanelBack(); return true; }
        if (key === 'Enter') { kCopyUrl(); return true; }
        return false;
      },
      action: (act) => { if (act === 'copy') kCopyUrl(); },
    });
  });
}

function kCopyUrl() {
  // Deliberately avoids the Clipboard API: the demo never requests that
  // permission. The URL is shown in the toast so it can be typed elsewhere.
  showToast(`${location.origin}/kadunda.html`);
}

// ------------------------------------------------------------------- about

function kAboutPanel() {
  kPanelOpen('panel_about', 'About', () => {
    kPanelBody(`${kpHead('KADUNDA', 'Model 3310 · made of JavaScript')}
      <div class="kpAbout">
        <img class="kpAboutLogo" src="assets/img/art-logo.png" alt="">
        <div class="kpMono">OS ${kHtmlEsc(K.ui.build)}</div>
        <div class="kpMono">IMEI ${kHtmlEsc(K.ui.imei)}</div>
        <div class="kpMono">Battery ${Math.round(K.battery)}%</div>
      </div>
      <div class="kpFootNote">Local-first demo. No payments, no telephony, no silent file access.</div>
      <div class="kpBtnRow"><button class="kpBtn" type="button" data-pact="tailnet">Tailnet test card</button></div>`, {
      hint: 'OK test card · * back',
      key: (key) => {
        if (key === 'Escape') { kPanelBack(); return true; }
        if (key === 'Enter') { kTailnetPanel(); return true; }
        return false;
      },
      action: (act) => { if (act === 'tailnet') kTailnetPanel(); },
    });
  });
}

// ----------------------------------------------------------- device import

function kDevicePanel() {
  kPanelOpen('panel_device', 'Device', () => {
    const nav = navigator || {};
    const conn = nav.connection || nav.mozConnection || nav.webkitConnection || null;
    const mem = nav.deviceMemory ? (nav.deviceMemory + ' GB') : 'unavailable';
    const cores = nav.hardwareConcurrency ? String(nav.hardwareConcurrency) : 'unavailable';
    const touch = ('ontouchstart' in window) || (nav.maxTouchPoints > 0) ? 'yes' : 'no';
    const online = (nav.onLine === false) ? 'offline' : 'online';
    const net = conn ? (conn.effectiveType || conn.type || 'unknown') : 'unavailable';
    const bat = (K.battery != null) ? (Math.round(K.battery) + '%') : 'unavailable';
    const orient = (screen.orientation && screen.orientation.type) ? screen.orientation.type : (window.orientation != null ? String(window.orientation) : 'unavailable');
    const scr = (window.screen ? (screen.width + '×' + screen.height) : 'unavailable');
    const lang = (nav.language || 'unavailable');
    const ua = String(nav.userAgent || '').slice(0, 80);

    const html = `${kpHead('Device & sensors', 'Read what this device exposes (no upload)')}
      <div class="kpList">
        <div class="kpRow"><span class="kpRowMain"><b>📶 Network</b><i>${kHtmlEsc(net + ' · ' + online)}</i></span></div>
        <div class="kpRow"><span class="kpRowMain"><b>🔋 Battery</b><i>${kHtmlEsc(bat)}</i></span></div>
        <div class="kpRow"><span class="kpRowMain"><b>🧠 Memory / CPU</b><i>${kHtmlEsc(mem + ' · ' + cores + ' cores')}</i></span></div>
        <div class="kpRow"><span class="kpRowMain"><b>📐 Screen</b><i>${kHtmlEsc(scr + ' · ' + orient)}</i></span></div>
        <div class="kpRow"><span class="kpRowMain"><b>👆 Touch</b><i>${kHtmlEsc(touch + ' · lang ' + lang)}</i></span></div>
        <div class="kpRow"><span class="kpRowMain"><b>🧭 User agent</b><i>${kHtmlEsc(ua)}</i></span></div>
      </div>
      <div class="kpSection">Import from this phone</div>
      <div class="kpBtnRow">
        <button class="kpBtn primary" type="button" data-pact="d:contacts">⬇ Contacts</button>
        <button class="kpBtn" type="button" data-pact="d:messages">⬇ Messages</button>
      </div>
      <div class="kpBtnRow">
        <button class="kpBtn" type="button" data-pact="d:motion">📳 Motion sensor</button>
        <button class="kpBtn" type="button" data-pact="d:geo">📍 Location</button>
      </div>
      <div class="kpFootNote">Honest limits: browsers cannot read the real SMS inbox or silent files. Contacts uses the Contact Picker or a .vcf file you choose. Sensors need permission and a secure context (HTTPS). Nothing is uploaded (connect-src 'none').</div>
      <div id="kDeviceLive" class="kpFootNote">Sensor reading: not started.</div>`;
    kPanelBody(html, {
      hint: 'OK action · * back',
      key: (key) => kpListNav(key, ['d:contacts', 'd:messages', 'd:motion', 'd:geo'], (a) => kDeviceAction(a), () => kPanelBack()),
      action: (act) => kDeviceAction(act),
    });
  });
}

function kDeviceAction(act) {
  if (act === 'd:contacts') { kContactsImport(); return; }
  if (act === 'd:messages') { kMessagesImport(); return; }
  if (act === 'd:motion') { kDeviceMotion(); return; }
  if (act === 'd:geo') { kDeviceGeo(); return; }
}

function kDeviceMotion() {
  const out = document.getElementById('kDeviceLive');
  const set = (t) => { if (out) out.textContent = t; };
  const start = () => {
    let seen = false;
    const handler = (e) => {
      seen = true;
      const a = e.accelerationIncludingGravity || e.acceleration || {};
      const x = (a.x || 0).toFixed(2), y = (a.y || 0).toFixed(2), z = (a.z || 0).toFixed(2);
      set('Motion (m/s²): x ' + x + '  y ' + y + '  z ' + z);
    };
    window.addEventListener('devicemotion', handler, { passive: true });
    set('Listening for motion… move the phone.');
    setTimeout(() => {
      window.removeEventListener('devicemotion', handler);
      if (!seen) set('Motion sensor unavailable or permission denied on this device.');
      else set((out ? out.textContent : 'Motion read.') + ' (stopped)');
    }, 6000);
  };
  if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
    DeviceMotionEvent.requestPermission().then((res) => {
      if (res === 'granted') start(); else set('Motion permission denied.');
    }).catch(() => set('Motion permission not available.'));
  } else if ('DeviceMotionEvent' in window) {
    start();
  } else {
    set('Motion sensor API not supported on this device.');
  }
}

function kDeviceGeo() {
  const out = document.getElementById('kDeviceLive');
  const set = (t) => { if (out) out.textContent = t; };
  if (!navigator.geolocation) { set('Geolocation not supported on this device.'); return; }
  set('Requesting location permission…');
  navigator.geolocation.getCurrentPosition((pos) => {
    const c = pos.coords || {};
    set('Location: lat ' + Number(c.latitude).toFixed(5) + ', lon ' + Number(c.longitude).toFixed(5) + ' (±' + Math.round(c.accuracy || 0) + 'm). Not uploaded.');
  }, (err) => {
    set('Location unavailable: ' + (err && err.message ? err.message : 'permission denied') + '.');
  }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 });
}

// ------------------------------------------------------------------ dialer

function kDialerOpen() {
  if (K.locked || K.boot) return;
  if (!K.panels.length) K.dialer = '';
  kPanelOpen('panel_dialer', 'Dialer', () => {
    const digits = (K.dialer || '').split('').map((d) => `<span>${kHtmlEsc(d)}</span>`).join('') || '<i class="kpDialerHint">Enter a number</i>';
    const pad = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((d) => `<button class="kpDialKey" type="button" data-pact="d:${d}">${d}</button>`).join('');
    kPanelBody(`${kpHead('Dialer', 'Demo calls only')}
      <div class="kpDialDisplay" id="kDialDisplay">${digits}</div>
      <div class="kpDialPad">${pad}</div>
      <div class="kpDialActions">
        <button class="kpBtn" type="button" data-pact="ddel">⌫</button>
        <button class="kpBtn primary dial" type="button" data-pact="dcall">☎ Call</button>
        <button class="kpBtn" type="button" data-pact="dclear">CLR</button>
      </div>
      <div class="kpBtnRow"><button class="kpBtn" type="button" data-pact="dcalls">Call log</button><button class="kpBtn" type="button" data-pact="dcontacts">Contacts</button></div>`, {
      hint: 'digits to type · OK call · * back',
      key: (key) => kDialerKey(key),
      action: (act) => kDialerAction(act),
    });
  });
}

function kDialerKey(key) {
  if (key === 'Escape') { kPanelBack(); return true; }
  if (/^[0-9*#]$/.test(key)) { kDialerAction('d:' + key); return true; }
  if (key === 'Backspace' || key === 'Delete') { kDialerAction('ddel'); return true; }
  if (key === 'Enter') { kDialerAction('dcall'); return true; }
  return false;
}

function kDialerAction(act) {
  if (act.startsWith('d:')) {
    const d = act.slice(2);
    if ((K.dialer || '').length < 16) K.dialer = (K.dialer || '') + d;
    kDialerPaint();
    kBeep(1000, 18);
    return;
  }
  if (act === 'ddel') { K.dialer = (K.dialer || '').slice(0, -1); kDialerPaint(); return; }
  if (act === 'dclear') { K.dialer = ''; kDialerPaint(); return; }
  if (act === 'dcall') {
    const num = K.dialer || '';
    if (!num) { showToast('Enter a number first'); return; }
    kCallOpen('Unknown', num, false);
    return;
  }
  if (act === 'dcalls') { kCallsOpen(); return; }
  if (act === 'dcontacts') { kContactsPanel(); return; }
}

function kDialerPaint() {
  const el = document.getElementById('kDialDisplay');
  if (!el) return;
  el.innerHTML = (K.dialer || '').split('').map((d) => `<span>${kHtmlEsc(d)}</span>`).join('') || '<i class="kpDialerHint">Enter a number</i>';
}

// --------------------------------------------------------------- call log

function kCallsOpen() {
  kPanelOpen('panel_calls', 'Call log', () => {
    const list = (kState().calls || []).slice(0, 20);
    const rows = list.map((c) => `<button class="kpRow" type="button" data-pact="call:${kHtmlEsc(c.number)}">
      <span class="kpCallIcon ${kHtmlEsc(c.type || 'out')}">${c.type === 'missed' ? '↙' : '↗'}</span>
      <span class="kpRowMain"><b>${kHtmlEsc(c.name || c.number)}</b><i>${kHtmlEsc(c.at || '')}
        ${c.type === 'missed' ? ' · missed' : ''}</i></span>
      <span class="kpRowGo">☎</span></button>`).join('');
    kPanelBody(`${kpHead('Call log', `${list.length} recent call(s)`)}<div class="kpList">${rows || kpEmpty('No calls yet.')}</div>
      <div class="kpBtnRow"><button class="kpBtn" type="button" data-pact="dial">Open dialer</button></div>`, {
      hint: '↕ select · OK call · * back',
      key: (key) => kpListNav(key, list.map((c) => 'call:' + c.number), (a) => kCallsAction(a), () => kPanelBack()),
      action: (act) => kCallsAction(act),
    });
  });
}

function kCallsAction(act) {
  if (act === 'dial') { kDialerOpen(); return; }
  if (act.startsWith('call:')) {
    const num = act.slice(5);
    const rec = (kState().calls || []).find((c) => c.number === num);
    kCallOpen(rec ? rec.name : 'Unknown', num, false);
  }
}

// ------------------------------------------------------------- power + pin

function kPowerOff() {
  kPanelCleanup();
  K.panels = [];
  const display = document.querySelector('.display');
  if (!display) return;
  const el = document.createElement('div');
  el.id = 'kPower';
  el.className = 'kPower';
  el.innerHTML = '<div class="kPowerLogo">KADUNDA</div><div class="kPowerHint">Press OK to power on</div>';
  display.appendChild(el);
  goHome();
}

function kPowerOn() {
  const el = document.getElementById('kPower');
  if (el) el.remove();
  kBootStart();
}

function kPinPrompt() {
  kPush('pin_change', 'Change PIN');
  return render({
    content: `Change PIN\n${K.DIV}\nEnter a new 4-digit PIN\n(Default is 1234)`,
    dataset: (value) => {
      const pin = String(value || getLastUserInput() || '').replace(/\D/g, '');
      if (!/^\d{4}$/.test(pin)) return showError('PIN must be 4 digits').then(kPinPrompt);
      K.ui.pinSalt = kPinSalt();
      K.ui.pinHash = kPinHash(pin, K.ui.pinSalt);
      kSaveUi();
      showToast('PIN updated');
      kSettingsPanel();
    },
    status: 'answerStandby',
  });
}

// --------------------------------------------------------------- input glue

// Navigation helper shared by list-like panels.
function kpListNav(key, acts, run, back) {
  if (key === 'Escape') { back(); return true; }
  if (key !== 'ArrowDown' && key !== 'ArrowUp' && key !== 'Enter') return false;
  if (key === 'Enter') {
    const el = document.querySelector('.content .kpSel');
    const act = el && el.getAttribute('data-pact');
    if (!act) return true;          // no selection: OK without nav does nothing
    run(act);
    return true;
  }
  const nodes = Array.from(document.querySelectorAll('.content [data-pact]'));
  if (!nodes.length) return true;
  const cur = nodes.findIndex((n) => n.classList.contains('kpSel'));
  let next = cur < 0 ? 0 : cur + (key === 'ArrowDown' ? 1 : -1);
  next = (next + nodes.length) % nodes.length;
  nodes.forEach((n) => n.classList.remove('kpSel'));
  nodes[next].classList.add('kpSel');
  nodes[next].scrollIntoView({ block: 'nearest' });
  kBeep(900, 14);
  return true;
}

function kpHighlight(act) {
  const nodes = Array.from(document.querySelectorAll('.content [data-pact]'));
  nodes.forEach((n) => n.classList.toggle('kpSel', n.getAttribute('data-pact') === act));
  const el = nodes.find((n) => n.getAttribute('data-pact') === act);
  if (el) el.scrollIntoView({ block: 'nearest' });
}

// Toggle the app grid from the Apps nav-pad button (or the keyboard
// AppMenu key). From a panel we return Home first so layers never stack.
function kAppsToggle() {
  kBeep(1200, 20);
  kVibrate(8);
  if (document.getElementById('kLauncher')) displayHomeMenu();
  else {
    if (K.panels.length) kPanelHome();
    kLauncherShow();
  }
  kSaverReset();
}

// ------------------------------------------- OK button + screen reader

// One physical key, many meanings. The small label under OK names what a tap
// will do right now: Skip on boot, Unlock on the lock screen, Open in the app
// grid, Select in a panel, Send on a USSD input screen. Holding the same key
// reads the screen aloud instead of confirming it.
function kOkActionLabel() {
  // Use state flags, not the fading overlay node: removing the lock animation
  // takes a moment and the hint should already describe the next screen.
  if (K.boot) return 'Skip';
  if (K.locked) return 'Unlock';
  if (document.getElementById('kPower')) return 'Power';
  if (K.saverActive) return 'Wake';
  if (document.getElementById('kLauncher')) return 'Open';
  if (document.getElementById('kHomePage')) return 'Select';
  if (K.panels.length) {
    const hint = K.panelHint || '';
    if (/show|url/i.test(hint)) return 'Show';
    if (/run/i.test(hint)) return 'Run';
    if (/copy/i.test(hint)) return 'Copy';
    if (/dial|call/i.test(hint)) return 'Call';
    if (/reset|start/i.test(hint)) return 'Start';
    return 'Select';
  }
  if (K.stage) {
    if (K.stage === 'call') return (K.call && K.call.incoming && !K.call.connected) ? 'Answer' : 'End';
    if (K.stage === 'alarm') return 'Stop';
    if (K.stage === 'snake' && K.snake && K.snake.alive) return 'Pause';
    return 'Action';
  }
  if (typeof window.__ussd === 'function') {
    const status = window.__ussd().status;
    if (status === 'input') return 'Send';
    if (status === 'options') return 'Choose';
    if (status === 'transition') return 'Wait';
  }
  return 'OK';
}

function kPaintOk() {
  const btn = document.querySelector('.navPad .btn[data-key="ok"]');
  if (!btn) return;
  const hint = document.getElementById('kOkHint');
  const label = K.speaking ? 'Stop' : kOkActionLabel();
  if (hint && hint.textContent !== label) hint.textContent = label;
  btn.setAttribute('aria-label', 'OK ' + label + ' — tap to confirm, hold to speak this screen');
  btn.classList.toggle('speaking', !!K.speaking);
}

// Keep the spoken text short and deterministic: the interesting words are on
// the visible screen, and speech should never read decorative chrome.
function kSpeechText() {
  const clean = (node) => node ? String(node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  const $ = (sel) => document.querySelector(sel);
  let text = '';

  if (K.boot) {
    text = 'KADUNDA is starting up. ' + clean($('#kBootLog'));
  } else if (K.locked) {
    text = 'KADUNDA is locked. Enter the four digit PIN. ' + clean($('#kLockMsg'));
  } else if (document.getElementById('kPower')) {
    text = 'KADUNDA is switched off. Press OK to power on.';
  } else if (K.saverActive || $('.kSaver')) {
    text = 'Screen saver is active. Press any key to wake KADUNDA.';
  } else if (document.getElementById('kLauncher')) {
    const sel = clean($('#kLauncher .kTile.sel .kName'));
    text = 'App grid. ' + (sel ? sel + ' selected. ' : '') + 'Use the arrows to move and OK to open.';
  } else if (document.getElementById('kHomePage')) {
    text = clean($('#kHomePage'));
  } else if (K.panels.length) {
    const panel = K.panels[K.panels.length - 1];
    text = String(panel.label || '').replace(/_/g, ' ') + '. ' + (clean($('.content.kPanel')) || clean($('.kpHint')));
  } else if (K.stage) {
    text = 'KADUNDA ' + String(K.stage).replace(/_/g, ' ') + '. ' + clean($('.kStage'));
  } else {
    text = clean($('.content'));
    if (typeof window.__ussd === 'function') {
      const status = window.__ussd().status;
      if (status === 'input') text = 'Enter a value. ' + text;
      else if (status === 'options') text = 'Menu. ' + text;
    }
  }
  // Never read a PIN or a one-time code aloud through the screen reader.
  if (/PIN|one-time|OTP|code/i.test(String(text || ''))) {
    text = String(text).replace(/\b\d{4,6}\b/g, 'digits hidden');
  }
  return String(text || '').replace(/\s+/g, ' ').trim().slice(0, 280);
}

function kSpeechStop() {
  K.speaking = false;
  try {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  } catch (e) { /* engine may be absent */ }
  kPaintOk();
}

// Browser speech synthesis needs no permission and no network, so it fits the
// strict CSP. A Termux wrapper can provide window.__termuxTts to route the very
// same text through `termux-tts-speak` instead.
function kSpeakScreen() {
  if (K.speaking) { kSpeechStop(); showToast('Speech stopped'); return; }
  const text = kSpeechText();
  if (!text) { showToast('Nothing to speak here'); return; }

  if (typeof window.__termuxTts === 'function') {
    try {
      window.__termuxTts(text);
      K.speaking = true;
      kPaintOk();
      setTimeout(() => { K.speaking = false; kPaintOk(); }, 4000);
      showToast('Speaking via Termux:API');
      return;
    } catch (e) { /* fall through to browser speech */ }
  }

  if ('speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function') {
    try {
      window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(text);
      utterance.lang = 'en-KE';
      utterance.rate = 1;
      utterance.onend = utterance.onerror = () => { K.speaking = false; kPaintOk(); };
      window.speechSynthesis.speak(utterance);
      K.speaking = true;
      kPaintOk();
      showToast('Reading this screen');
      return;
    } catch (e) { /* unsupported engine */ }
  }
  showToast('Speech not available on this device');
}

window.__kadundaSpeak = kSpeakScreen;
window.__kadundaSpeechText = kSpeechText;
window.__kadundaLocked = () => !!K.locked;
window.__kadundaLockKey = (k) => kLockKey(k);

// -------------------------------------------------------------- key router

function kPanelKeyDown(e) {
  const key = e.key;

  if (K.boot) {
    e.preventDefault();
    e.stopPropagation();
    kBootDone();
    return true;
  }

  if (K.locked) {
    const mapped = key === 'Enter' ? 'Enter' : key;
    e.preventDefault();
    e.stopPropagation();
    kLockKey(mapped);
    return true;
  }

  // Let the engine wake the screensaver on any key before panel handling.
  if (K.saverActive) return false;

  const power = document.getElementById('kPower');
  if (power) {
    if (key === 'Enter' || key === 'ok' || key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      kPowerOn();
      return true;
    }
    return true;
  }

  if (K.stage) return false;

  if (key === 'apps' || key === 'ContextMenu' || key === 'AppMenu') {
    e.preventDefault();
    e.stopPropagation();
    kAppsToggle();
    return true;
  }

  // Landing page: clock, greeting, featured art and quick actions.
  if (document.getElementById('kHomePage')) {
    e.preventDefault();
    e.stopPropagation();
    kHomePageKey(key);
    return true;
  }

  if (key === 'call') {
    e.preventDefault();
    e.stopPropagation();
    kDialerOpen();
    return true;
  }

  if (K.panels.length) {
    if (K.panelKey && K.panelKey(key, e)) {
      e.preventDefault();
      e.stopPropagation();
      return true;
    }
    if (key === '*') {
      e.preventDefault();
      e.stopPropagation();
      kPanelBack();
      return true;
    }
    if (key === 'End') {
      e.preventDefault();
      e.stopPropagation();
      kPanelHome();
      return true;
    }
    // Panels are not USSD screens: swallow stray digits so the buffer stays clean.
    if (/^[0-9]$/.test(key)) {
      e.preventDefault();
      e.stopPropagation();
      return true;
    }
    return false;
  }

  return false;
}

function kPanelClick(e) {
  // A held OK already spoke the screen; swallow the click that follows.
  const okHold = e.target.closest('.btn[data-key="ok"]');
  if (okHold && window.__keyboard && window.__keyboard.consumeHold(okHold)) {
    e.preventDefault();
    e.stopPropagation();
    return true;
  }

  if (K.boot) {
    e.preventDefault();
    e.stopPropagation();
    kBootDone();
    return true;
  }

  if (K.locked) {
    // Allow the keyboard mode slider to work so the user can switch to the
    // numbers (123/legacy) keypad to enter the PIN.
    if (e.target.closest('.kbModeBtn')) return false;

    const qKey = e.target.closest('.qKey[data-qchar], .qKey[data-qaction]');
    const keyEl = e.target.closest('.btn[data-key], .act[data-action]');
    if (qKey) {
      const action = qKey.getAttribute('data-qaction') || '';
      const ch = qKey.getAttribute('data-qchar') || '';
      // Let layout/shift pass through to main.js so the pads can be rebuilt;
      // handle PIN-relevant keys locally (digits, backspace, send).
      if (action === 'layout' || action === 'shift') return false;
      e.preventDefault();
      e.stopPropagation();
      if (/^[0-9]$/.test(ch)) kLockKey(ch);
      else if (action === 'backspace') kLockKey('Backspace');
      else if (action === 'send') kLockKey('Enter');
      // ignore letters/symbols/space on lock screen
      return true;
    }
    e.preventDefault();
    e.stopPropagation();
    if (keyEl) {
      const k = keyEl.getAttribute('data-key');
      if (/^[0-9]$/.test(k || '')) kLockKey(k);
      else if (k === 'ok' || k === '#') kLockKey('Enter');
      else if (k === '*' || k === 'back') kLockKey('Backspace');
      else kLockKey('Escape');
    } else {
      // Taps on the lock overlay itself should not dismiss it.
      return true;
    }
    return true;
  }

  if (K.saverActive) return false;

  const power = document.getElementById('kPower');
  if (power) {
    e.preventDefault();
    e.stopPropagation();
    if (e.target.closest('#kPower')) kPowerOn();
    return true;
  }

  if (K.stage) return false;


  // Landing page buttons and on-screen keys.
  if (document.getElementById('kHomePage')) {
    const hb = e.target.closest('#kHomePage [data-khome]');
    if (hb) {
      e.preventDefault();
      e.stopPropagation();
      kBeep(1120, 16);
      kVibrate(5);
      kHomePageAction(hb.getAttribute('data-khome'));
      return true;
    }
    const hkey = e.target.closest('.btn[data-key], .act[data-action]');
    if (hkey) {
      e.preventDefault();
      e.stopPropagation();
      let mapped = hkey.getAttribute('data-key');
      const action = hkey.getAttribute('data-action');
      if (action === 'menu') { kLauncherShow(); return true; }
      if (action === 'del' || action === 'clear' || action === 'help') return false;
      if (action === 'back') mapped = 'Escape';
      else if (action === 'send') mapped = 'Enter';
      if (mapped === 'ok') mapped = 'Enter';
      if (mapped === 'left') mapped = 'ArrowLeft';
      if (mapped === 'right') mapped = 'ArrowRight';
      if (mapped === 'up') mapped = 'ArrowUp';
      if (mapped === 'down') mapped = 'ArrowDown';
      if (mapped) kHomePageKey(mapped);
      return true;
    }
    return false;
  }

  // Panel action buttons.
  const pact = e.target.closest('[data-pact]');
  if (pact && K.panels.length && K.panelAction) {
    e.preventDefault();
    e.stopPropagation();
    kBeep(1120, 16);
    kVibrate(5);
    K.panelAction(pact.getAttribute('data-pact'), pact);
    return true;
  }

  // On-screen keys map onto the panel key handler.
  const btn = e.target.closest('.btn[data-key], .act[data-action]');
  if (K.panels.length) {
    if (!btn) return false;
    const key = btn.getAttribute('data-key');
    const action = btn.getAttribute('data-action');
    let mapped = key;
    if (action === 'menu') { e.preventDefault(); e.stopPropagation(); kPanelHome(); return true; }
    if (action === 'back') mapped = 'Escape';
    else if (action === 'del') mapped = 'Backspace';
    else if (action === 'clear') mapped = 'Delete';
    else if (action === 'send') mapped = 'Enter';
    else if (action === 'help') return false;
    if (mapped === 'ok') mapped = 'Enter';
    if (mapped === 'end') mapped = 'Escape';
    if (mapped === 'left') mapped = 'ArrowLeft';
    if (mapped === 'right') mapped = 'ArrowRight';
    if (mapped === 'up') mapped = 'ArrowUp';
    if (mapped === 'down') mapped = 'ArrowDown';
    if (K.panelKey) {
      e.preventDefault();
      e.stopPropagation();
      K.panelKey(mapped, e);
      return true;
    }
    return false;
  }

  // Call key from the launcher opens the dialer.
  if (btn && btn.getAttribute('data-key') === 'call') {
    e.preventDefault();
    e.stopPropagation();
    kDialerOpen();
    return true;
  }

  return false;
}

// --------------------------------------------------------- display overrides

function displayMusicCorner() { kMusicPanel('library'); }
function displayMovieBucket() { kMoviePanel(); }
function displayFileExchange() { kFilesPanel(); }
function displayGames() { kGamesPanel(); }
function displayTools() { kToolsPanel(); }
function displayMessages() { kMessagesPanel(); }
function displayContacts() { kContactsPanel(); }
function displayProfiles() { kProfilesPanel(); }
function displaySettings() { kSettingsPanel(); }
function displayMoreSettings() { kSettingsPanel(); }
function displayCalculator() { kCalcOpen(); }
function displayCalendar() { kCalendarOpen(); }
function displayAlarm() { kAlarmOpen(); }
function displayRingtones() { kRingtonesOpen(); }
function displayTailnet() { kTailnetPanel(); }
function displayAbout() { kAboutPanel(); }
function displaySecretCodes() { kSecretPanel(); }

// ------------------------------------------------------- single-key flash
// Only the control the user presses animates: a short .kPressed pulse drives
// the CSS kKeyTap glow (buttons have no constant ambient animation). Physical
// keyboard presses flash their matching on-screen key too.
function kPulseControl(el) {
  if (!el || el.classList.contains('disabled')) return;
  el.classList.remove('kPressed');
  void el.offsetWidth;
  el.classList.add('kPressed');
  clearTimeout(el._kPressTimer);
  el._kPressTimer = setTimeout(() => el.classList.remove('kPressed'), 280);
}
(function kIdleBind() {
  document.addEventListener('pointerdown', () => { kActivity(); kIdleLock(); }, true);
  document.addEventListener('keydown', () => { kActivity(); kIdleLock(); }, true);
  document.addEventListener('visibilitychange', () => {
    kActivity();
    if (document.visibilityState === 'hidden' && !K.locked && !K.boot) kLockShow();
  });
})();
(function kPulseBind() {
  document.addEventListener('pointerdown', (e) => {
    const el = e.target && e.target.closest ? e.target.closest('.btn, .sym, .act') : null;
    if (el) kPulseControl(el);
  }, true);
  document.addEventListener('click', (e) => {
    // Keyboard / assistive activation fires click with detail 0.
    if (e.detail !== 0) return;
    const el = e.target && e.target.closest ? e.target.closest('.btn, .sym, .act') : null;
    if (el) kPulseControl(el);
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.repeat || document.body.getAttribute('data-app-mode') !== 'kadunda') return;
    let sel = null;
    if (/^[0-9]$/.test(e.key)) sel = `.numPad .btn[data-key="${e.key}"]`;
    else if (e.key === 'Enter') sel = '.navPad .btn[data-key="ok"]';
    else if (e.key === 'Escape') sel = '.navPad .btn[data-key="back"]';
    else if (e.key === 'Backspace') sel = '.act[data-action="del"]';
    else if (e.key === 'Delete') sel = '.act[data-action="clear"]';
    else if (e.key === 'ArrowUp') sel = '.navPad .btn[data-key="up"]';
    else if (e.key === 'ArrowDown') sel = '.navPad .btn[data-key="down"]';
    else if (e.key === 'ArrowLeft') sel = '.navPad .btn[data-key="left"]';
    else if (e.key === 'ArrowRight') sel = '.navPad .btn[data-key="right"]';
    else if (e.key === '*') sel = '.numPad .btn[data-key="*"]';
    else if (e.key === '#') sel = '.numPad .btn[data-key="#"]';
    const el = sel ? document.querySelector(sel) : null;
    if (el) kPulseControl(el);
  }, true);
})();

// Boot the phone once the engine and retro layer are ready.
(function kPanelsBootHook() {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', kPaintRetroClocks, { once: true });
  } else {
    kPaintRetroClocks();
  }
  function kPaintRetroClocks() {
    if (window.APP_MODE !== 'kadunda') return;
    setInterval(() => {
      kPaintHome();
      if (K.locked) {
        const t = document.getElementById('kLockTime');
        const d = document.getElementById('kLockDate');
        if (t) t.textContent = kClockString(new Date());
        if (d) d.textContent = kDateString(new Date());
        kLockPaint();
      }
    }, 1000);
    kBootStart();
  }
})();

// Test/demo hooks.
// Test/automation hooks stay off the public Funnel origin.
const kLocalDebug = ['localhost', '127.0.0.1', '::1'].indexOf(location.hostname) !== -1 ||
  location.protocol === 'file:';
if (kLocalDebug) window.__kadundaPanels = {
  bootSkip: kBootDone,
  lock: kLockShow,
  unlock: (pin) => { K.pinBuf = String(pin == null ? '1234' : pin); kLockCheck(); },
  home: kHomePageShow,
  apps: kLauncherShow,
  isLocked: () => K.locked,
  isBooting: () => K.boot,
  isHome: () => !!document.getElementById('kHomePage'),
  okLabel: kOkActionLabel,
  speak: kSpeakScreen,
  speechText: kSpeechText,
  stopSpeech: kSpeechStop,
  setScreen: (size) => { if (typeof kSetScreen === 'function') kSetScreen(size); },
  screen: () => (K.ui && K.ui.screen) || 'normal',
};

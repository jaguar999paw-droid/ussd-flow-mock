/**
 * KADUNDA FLOW — feature-phone-inspired entertainment environment
 * ---------------------------------------------------------------
 * Runs inside the existing ussd-flow-mock phone engine (main.js).
 * Local-first prototype: Music Corner, Movie Bucket, File Exchange, plus the
 * retro layer (status bar, launcher, screensaver, games, tools, SMS, settings).
 * No real money. No arbitrary shell. No silent filesystem scan.
 */

const K = {
  STORE: 'kadunda_v1',
  UI: 'kadunda_ui_v1',
  DIV: '──────────────────',
  audio: null,
  tracks: [], // in-memory selected tracks for this session: {id,name,artist,url,size,type}
  currentTrackId: null,
  stage: null,
  launcherIndex: 0,
  calcActive: false,
  calOffset: 0,
  guess: null,
  stop: null,
  saverActive: false,
  saverTimer: null,
  codeBuf: '',
  konami: '',
  panels: [],
  panelKey: null,
  panelAction: null,
  panelHint: null,
  boot: false,
  locked: false,
  pinBuf: '',
  dialer: '',
  speaking: false,
};

function kLoad() {
  const empty = () => ({
    profile: { name: 'Friend' }, playlists: [], favourites: [], recent: [],
    movieBucket: kSeedMovies(), transfers: [], inbox: [], recommendations: [],
    messages: kSeedMessages(), sent: [], contacts: kSeedContacts(), calls: kSeedCalls(),
  });
  try {
    const raw = JSON.parse(localStorage.getItem(K.STORE) || 'null');
    if (!raw || typeof raw !== 'object') return empty();
    const track = (t) => ({ id: kStr(t.id, 40), name: kStr(t.name, 80), artist: kStr(t.artist, 80), size: kNum(t.size, 0, 1e12, 0), at: kStr(t.at, 40) });
    const fileRec = (t) => ({ id: kStr(t.id, 40), name: kStr(t.name, 80), direction: kStr(t.direction, 20), type: kStr(t.type, 20), at: kStr(t.at, 40), size: kNum(t.size, 0, 1e12, 0) });
    const msg = (m) => ({ id: kStr(m.id, 40), from: kStr(m.from, 40), body: kStr(m.body, 500), at: kStr(m.at, 40), number: kPhone(m.number), read: kBool(m.read) });
    const movie = (m) => ({ id: kStr(m.id, 40), title: kStr(m.title, 100), year: kStr(m.year, 10), poster: kImg(m.poster), status: m.status === 'watched' ? 'watched' : 'want', rating: kInt(m.rating, 0, 5, 0), note: kStr(m.note, 300) });
    const rec = (r) => ({ id: kStr(r.id, 40), kind: r.kind === 'movie' ? 'movie' : 'music', title: kStr(r.title, 60), note: kStr(r.note, 100), at: kStr(r.at, 40) });
    const contact = (c) => ({ id: kStr(c.id, 40), name: kStr(c.name, 60), number: kPhone(c.number) });
    const call = (c) => ({ id: kStr(c.id, 40), name: kStr(c.name, 60), number: kPhone(c.number), type: c.type === 'missed' ? 'missed' : 'out', at: kStr(c.at, 40) });
    const messages = kCleanList(raw.messages, 100, msg);
    const contacts = kCleanList(raw.contacts, 100, contact);
    const movies = kCleanList(raw.movieBucket, 200, movie);
    return {
      profile: { name: kStr(raw.profile && raw.profile.name, 32) || 'Friend' },
      playlists: kCleanList(raw.playlists, 30, (p) => ({ id: kStr(p.id, 40), name: kStr(p.name, 80), tracks: kCleanList(p.tracks, 200, track) })),
      favourites: kCleanList(raw.favourites, 100, track),
      recent: kCleanList(raw.recent, 30, track),
      movieBucket: movies.length ? movies : kSeedMovies(),
      transfers: kCleanList(raw.transfers, 100, fileRec),
      inbox: kCleanList(raw.inbox, 100, fileRec),
      recommendations: kCleanList(raw.recommendations, 100, rec),
      messages: messages.length ? messages : kSeedMessages(),
      sent: kCleanList(raw.sent, 100, msg),
      contacts: contacts.length ? contacts : kSeedContacts(),
      calls: kCleanList(raw.calls, 100, call),
    };
  } catch (e) { return empty(); }
}

function kSave(state) {
  try { localStorage.setItem(K.STORE, JSON.stringify(state)); } catch (e) { showToast('Storage full/unavailable'); }
}

function kState() { if (!K._state) K._state = kLoad(); return K._state; }
function kCommit(mutator) { const s = kState(); mutator(s); kSave(s); return s; }
function kId(prefix) { return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function kNow() { return new Date().toLocaleString(); }
function kPush(id, label, params) {
  kStageClose(true);
  kLauncherHide();
  K.calcActive = false;
  K.secretActive = false;
  if (window.EnhancementEngine) EnhancementEngine.pushScreen(id, label, params || {});
}
function kRefresh(fn) { try { EnhancementEngine.popScreen(); } catch (e) {} return fn(); }

function kPickFiles(accept, multiple, onFiles) {
  const input = document.createElement('input');
  input.type = 'file';
  if (accept) input.accept = accept;
  if (multiple) input.multiple = true;
  input.style.display = 'none';
  input.addEventListener('change', () => {
    const files = Array.from(input.files || []);
    input.remove();
    if (!files.length) { showToast('No file selected'); return; }
    onFiles(files);
  }, { once: true });
  document.body.appendChild(input);
  input.click();
}

function kAudio() {
  if (!K.audio) {
    K.audio = new Audio();
    K.audio.preload = 'metadata';
    K.audio.addEventListener('ended', () => { showToast('Track ended'); });
    K.audio.addEventListener('error', () => { showToast('Cannot play this file'); });
  }
  return K.audio;
}

function kTrackById(id) { return K.tracks.find(t => t.id === id) || null; }
function kTrackLabel(t) { return (t.artist ? t.artist + ' - ' : '') + t.name; }

function kEnsureTrackMeta(name) {
  const base = name.replace(/\.[^.]+$/, '');
  const parts = base.split(' - ');
  if (parts.length >= 2) return { artist: parts[0].trim().slice(0, 40), title: parts.slice(1).join(' - ').trim().slice(0, 60) };
  return { artist: '', title: base.slice(0, 60) };
}

// --- App identity for engine hooks ---
window.APP_HOME_LABEL = 'KADUNDA';
window.APP_SHORTCUTS = {
  '*1': () => { goHome(); startMusic(); },
  '*2': () => { goHome(); startMovies(); },
  '*3': () => { goHome(); startFiles(); },
};
window.APP_GET_SHORTCUTS = () => ([
  { code: '*1', label: 'Music Corner' },
  { code: '*2', label: 'Movie Bucket' },
  { code: '*3', label: 'File Exchange' },
  { code: '**', label: 'Pause' },
  { code: '*0', label: 'Help' },
  { code: '*9', label: 'Home' },
]);
// NOTE: no window.APP_HINTS override here — kadunda.html has no #keyHints
// helper strip (removed deliberately); main.js renderHints() no-ops without
// the element, and *0 remains the in-phone reference.
window.APP_HELP_TEXT = () => (
  `KADUNDA Help\n${K.DIV}\n` +
  `←↑↓→  move / turn pages\nOK    open or send\n1-9   choose or dial\n` +
  `*1 Music  *2 Movies  *3 Files\n*0 this help  *9 main menu\n* back one step  ** pause\n` +
  `${K.DIV}\n⌫ one · CLR all · red = back\n` +
  `Local-first. No silent scan.`
);

// Screen map for engine back-navigation (stack stores screenId; no params used).
window.APP_SCREEN_MAP = {
  home: 'displayHomeMenu',
  music: 'displayMusicCorner',
  music_tracks: 'displayTrackList',
  music_player: 'displayMusicPlayer',
  playlists: 'displayPlaylists',
  playlist_new: 'displayCreatePlaylist',
  playlist_pick: 'displayPlaylists',
  music_recent: 'displayMusicRecent',
  music_recommend: 'displayRecommendTrack',
  movies: 'displayMovieBucket',
  movie_add: 'displayAddMovie',
  movie_pick: 'moviePickRandom',
  movie_recommend: 'displayRecommendMovie',
  movie_export: 'displayMovieExportImport',
  movie_export_show: 'displayMovieExportImport',
  movie_import: 'displayMovieImport',
  files: 'displayFileExchange',
  file_send: 'displayFileExchange',
  file_pair: 'displayFileExchange',
  file_queued: 'displayFileExchange',
  file_receive: 'displayReceiveCode',
  file_history: 'displayTransferHistory',
  file_inbox: 'displayInbox',
  file_lan: 'displayLanInfo',
  recs: 'displayRecommendations',
  settings: 'displaySettings',
  settings_more: 'displayMoreSettings',
  set_name: 'displaySetName',
  clear: 'displaySettings',
  about: 'displayAbout',
  games: 'displayGames',
  tools: 'displayTools',
  messages: 'displayMessages',
  message_view: 'displayMessageView',
  compose: 'displayCompose',
  contacts: 'displayContacts',
  contact_view: 'displayContactView',
  profiles: 'displayProfiles',
  calendar: 'displayCalendar',
  alarm: 'displayAlarm',
  calc: 'displayCalculator',
  ringtones: 'displayRingtones',
  tailnet: 'displayTailnet',
  secret: 'displaySecretCodes',
};
window.APP_NAVIGATE = (screenId) => {
  const map = window.APP_SCREEN_MAP || {};
  const fn = map[screenId];
  if (fn && typeof window[fn] === 'function') return window[fn]();
  return displayHomeMenu();
};

function startMusic() { return displayMusicCorner(); }
function startMovies() { return displayMovieBucket(); }
function startFiles() { return displayFileExchange(); }

// ---------------- HOME ----------------
function displayHomeMenu() {
  // The rich-panel layer keeps its own screen stack; going home clears it so
  // stale panel key handlers cannot swallow launcher input.
  K.panels = [];
  K.panelKey = null;
  K.panelAction = null;
  K.panelHint = null;
  K.composer = null;
  K.calcActive = false;
  // Landing page first: clock, greeting and quick actions. The app grid is a
  // deliberate second step (OK / Apps / ☰) instead of being thrown at you.
  if (typeof kHomePageShow === 'function') { kHomePageShow(); return; }
  kPush('home', 'KADUNDA');
  // The launcher overlays the content area. Keeping the engine render call
  // means breadcrumbs, hints and the status machine stay consistent.
  render({ content: 'KADUNDA', dataset: null, status: 'options' });
  kLauncherShow();
}

// Kept for compatibility with shortcuts that refer to the old text menu.
const homeMenu = [
  null,
  { title: 'Music Corner', confirm: displayMusicCorner },
  { title: 'Movie Bucket', confirm: displayMovieBucket },
  { title: 'File Exchange', confirm: displayFileExchange },
  { title: 'Games', confirm: displayGames },
  { title: 'Tools', confirm: displayTools },
  { title: 'Messages', confirm: displayMessages },
  { title: 'Contacts', confirm: displayContacts },
  { title: 'Profiles', confirm: displayProfiles },
  { title: 'Settings / About', confirm: displaySettings },
];

// ---------------- MUSIC CORNER ----------------
function displayMusicCorner() {
  kPush('music', 'Music Corner');
  const s = kState();
  const now = K.currentTrackId ? kTrackById(K.currentTrackId) : null;
  const nowLine = now ? `Now: ${kTrackLabel(now)}` : (K.tuneName ? `Now: KDN Synth — ${K_TUNE_LABELS[K.tuneName] || K.tuneName}` : 'Now: nothing playing');
  return render({
    content:
`Music Corner
${nowLine}
Tracks loaded: ${K.tracks.length}
${K.DIV}
${datasetToList(musicMenu)}`,
    dataset: musicMenu,
  });
}

const musicMenu = [
  null,
  { title: 'Select local music', confirm: musicSelectFiles },
  { title: 'Play / pause / stop', confirm: displayMusicPlayer },
  { title: 'My tracks (session)', confirm: displayTrackList },
  { title: 'Playlists', confirm: displayPlaylists },
  { title: 'Recent / favourites', confirm: displayMusicRecent },
  { title: 'Recommend a track', confirm: displayRecommendTrack },
];

function musicSelectFiles() {
  kPickFiles('audio/*,.mp3,.m4a,.wav,.ogg,.aac,.flac', true, (files) => {
    const added = [];
    files.forEach((file) => {
      const meta = kEnsureTrackMeta(file.name);
      const track = {
        id: kId('trk'),
        name: meta.title || file.name,
        artist: meta.artist || 'Unknown',
        fileName: file.name,
        size: file.size || 0,
        type: file.type || 'audio/*',
        url: URL.createObjectURL(file),
      };
      K.tracks.push(track);
      added.push(track);
    });
    if (added.length && !K.currentTrackId) K.currentTrackId = added[0].id;
    showToast(`${added.length} track(s) loaded`);
    kRefresh(displayMusicCorner);
  });
}

function displayTrackList() {
  kPush('music_tracks', 'Tracks');
  if (!K.tracks.length) {
    return render({
      content: `My Tracks\n${K.DIV}\nNo tracks loaded.\nUse "Select local music".\n${K.DIV}\n1. Select local music`,
      dataset: [null, { title: 'Select local music', confirm: musicSelectFiles }],
    });
  }
  const menu = [null];
  K.tracks.slice(0, 8).forEach((t) => {
    menu.push({ title: kTrackLabel(t).slice(0, 28), confirm: () => { K.currentTrackId = t.id; displayMusicPlayer(); } });
  });
  return render({ content: `My Tracks\n${K.DIV}\n${datasetToList(menu)}`, dataset: menu });
}

function displayMusicPlayer() {
  kPush('music_player', 'Player');
  const t = K.currentTrackId ? kTrackById(K.currentTrackId) : K.tracks[0];
  if (!t && !K.tuneName) {
    return render({ content: `Player\n${K.DIV}\nNo track selected.\nPlay a built-in tune, or load local music.`, dataset: [null, { title: 'Play built-in tune', confirm: () => { if (kPlayTune('sunrise')) displayMusicPlayer(); } }, { title: 'Select local music', confirm: musicSelectFiles }] });
  }
  if (t) K.currentTrackId = t.id;
  const audio = kAudio();
  const playing = (!audio.paused && audio.src) || !!K.tuneName;
  const status = playing ? 'Playing' : (audio.src ? 'Paused/Ready' : 'Ready');
  return render({
    content:
`Player
${t ? kTrackLabel(t) : 'KDN Synth — ' + (K_TUNE_LABELS[K.tuneName] || K.tuneName)}
Status: ${status}
${K.DIV}
${datasetToList(playerMenu)}`,
    dataset: playerMenu,
  });
}

const playerMenu = [
  null,
  { title: 'Play', confirm: musicPlay },
  { title: 'Pause', confirm: musicPause },
  { title: 'Stop', confirm: musicStop },
  { title: 'Next track', confirm: musicNext },
  { title: 'Add to favourites', confirm: musicFavCurrent },
  { title: 'Add to playlist', confirm: musicAddCurrentToPlaylist },
];

function musicPlay() {
  const t = K.currentTrackId ? kTrackById(K.currentTrackId) : K.tracks[0];
  if (!t) { if (kPlayTune('sunrise')) { showToast('Playing built-in tune'); kRefresh(displayMusicPlayer); } return; }
  kStopTune();
  const audio = kAudio();
  if (audio.src !== t.url) audio.src = t.url;
  audio.play().then(() => {
    kCommit(s => {
      s.recent = [{ id: t.id, name: t.name, artist: t.artist, at: kNow() }].concat((s.recent || []).filter(r => r.id !== t.id)).slice(0, 20);
    });
    showToast('Playing');
    kRefresh(displayMusicPlayer);
  }).catch(() => showToast('Playback blocked. Tap again.'));
}

function musicPause() { const a = kAudio(); if (a.src) a.pause(); kStopTune(); showToast('Paused'); kRefresh(displayMusicPlayer); }
function musicStop() { const a = kAudio(); a.pause(); a.currentTime = 0; kStopTune(); showToast('Stopped'); kRefresh(displayMusicPlayer); }
function musicNext() {
  if (!K.tracks.length) { showToast('No tracks'); return; }
  const idx = Math.max(0, K.tracks.findIndex(t => t.id === K.currentTrackId));
  const next = K.tracks[(idx + 1) % K.tracks.length];
  K.currentTrackId = next.id;
  kStopTune();
  const a = kAudio(); a.src = next.url; a.play().catch(() => {});
  showToast('Next track');
  kRefresh(displayMusicPlayer);
}
function musicFavCurrent() {
  const t = K.currentTrackId ? kTrackById(K.currentTrackId) : null;
  if (!t) { showToast('No track selected'); return; }
  kCommit(s => {
    if (!s.favourites.find(f => f.id === t.id)) s.favourites.unshift({ id: t.id, name: t.name, artist: t.artist, at: kNow() });
  });
  showToast('Added to favourites');
}

function displayPlaylists() {
  kPush('playlists', 'Playlists');
  const s = kState();
  const menu = [null, { title: 'Create playlist', confirm: displayCreatePlaylist }];
  (s.playlists || []).slice(0, 7).forEach((p) => {
    menu.push({ title: `${p.name} (${(p.items||[]).length})`.slice(0, 30), confirm: () => displayPlaylist(p.id) });
  });
  return render({ content: `Playlists\n${K.DIV}\n${datasetToList(menu)}`, dataset: menu });
}

function displayCreatePlaylist() {
  kPush('playlist_new', 'New Playlist');
  return render({ content: `New Playlist\nEnter playlist name`, dataset: handleCreatePlaylist, status: 'answerStandby' });
}
function handleCreatePlaylist() {
  const name = String(getLastUserInput() || '').trim().slice(0, 24);
  if (!name) return showError('Name cannot be empty').then(displayCreatePlaylist);
  kCommit(s => { s.playlists.unshift({ id: kId('pl'), name, items: [], at: kNow() }); });
  showToast('Playlist saved');
  return displayPlaylists();
}

function displayPlaylist(id) {
  kPush('playlist_view', 'Playlist');
  const p = kState().playlists.find(x => x.id === id);
  if (!p) { showToast('Playlist missing'); return displayPlaylists(); }
  const lines = (p.items || []).slice(0, 5).map((it, i) => `${i+1}. ${it.name}`).join('\n') || 'No tracks yet.';
  return render({
    content: `Playlist: ${p.name}\n${K.DIV}\n${lines}\n${K.DIV}\n${datasetToList(playlistMenu)}`,
    dataset: [
      null,
      { title: 'Add current track', confirm: () => { musicAddTrackToPlaylist(id, K.currentTrackId); } },
      { title: 'Play first track', confirm: () => { playPlaylistFirst(id); } },
      { title: 'Delete playlist', confirm: () => { deletePlaylist(id); } },
    ],
  });
}

function musicAddCurrentToPlaylist() {
  const t = K.currentTrackId ? kTrackById(K.currentTrackId) : null;
  if (!t) { showToast('No current track'); return; }
  const s = kState();
  if (!s.playlists.length) { showToast('Create a playlist first'); return displayCreatePlaylist(); }
  const menu = [null];
  s.playlists.slice(0, 8).forEach(p => menu.push({ title: p.name, confirm: () => musicAddTrackToPlaylist(p.id, t.id) }));
  kPush('playlist_pick', 'Pick Playlist');
  return render({ content: `Add to playlist\n${K.DIV}\n${datasetToList(menu)}`, dataset: menu });
}

function musicAddTrackToPlaylist(playlistId, trackId) {
  const t = kTrackById(trackId);
  if (!t) { showToast('Track not in this session. Reload it.'); return; }
  kCommit(s => {
    const p = s.playlists.find(x => x.id === playlistId);
    if (!p) return;
    if (!p.items.find(i => i.id === t.id)) p.items.push({ id: t.id, name: kTrackLabel(t) });
  });
  showToast('Added to playlist');
}

function playPlaylistFirst(id) {
  const p = kState().playlists.find(x => x.id === id);
  const item = p && p.items && p.items[0];
  const t = item && kTrackById(item.id);
  if (!t) { showToast('Load that track in this session first'); return; }
  K.currentTrackId = t.id;
  musicPlay();
}
function deletePlaylist(id) {
  kCommit(s => { s.playlists = s.playlists.filter(p => p.id !== id); });
  showToast('Playlist deleted');
  displayPlaylists();
}

function displayMusicRecent() {
  kPush('music_recent', 'Recent');
  const s = kState();
  const recent = (s.recent || []).slice(0, 5);
  const favs = (s.favourites || []).slice(0, 5);
  const lines = [];
  lines.push('Recent:');
  lines.push(recent.length ? recent.map((r,i)=>`${i+1}. ${r.name}`).join('\n') : 'None');
  lines.push('Favourites:');
  lines.push(favs.length ? favs.map((r,i)=>`${i+1}. ${r.name}`).join('\n') : 'None');
  return render({ content: `Recent / Favourites\n${K.DIV}\n${lines.join('\n')}`, status: 'final' });
}

function displayRecommendTrack() {
  kPush('music_recommend', 'Recommend');
  return render({ content: `Recommend a track\nEnter: title - note`, dataset: handleRecommendTrack, status: 'answerStandby' });
}
function handleRecommendTrack() {
  const raw = String(getLastUserInput() || '').trim();
  if (!raw) return showError('Enter a recommendation').then(displayRecommendTrack);
  const [title, ...rest] = raw.split('-');
  kCommit(s => { s.recommendations.unshift({ id: kId('rec'), kind: 'music', title: title.trim().slice(0,40), note: rest.join('-').trim().slice(0,60), at: kNow() }); });
  showToast('Recommendation saved');
  return displayRecommendations();
}

// ---------------- MOVIE BUCKET ----------------
function displayMovieBucket() {
  kPush('movies', 'Movie Bucket');
  const s = kState();
  const want = s.movieBucket.filter(m => m.status !== 'watched').length;
  const watched = s.movieBucket.filter(m => m.status === 'watched').length;
  return render({
    content:
`Movie Bucket
Want: ${want}  Watched: ${watched}
${K.DIV}
${datasetToList(movieMenu)}`,
    dataset: movieMenu,
  });
}

const movieMenu = [
  null,
  { title: 'Add a movie', confirm: displayAddMovie },
  { title: 'Want to watch', confirm: () => displayMovieList('want') },
  { title: 'Watched', confirm: () => displayMovieList('watched') },
  { title: 'Pick for me', confirm: moviePickRandom },
  { title: 'Recommend a movie', confirm: displayRecommendMovie },
  { title: 'Export / import', confirm: displayMovieExportImport },
];

function displayAddMovie() {
  kPush('movie_add', 'Add Movie');
  return render({ content: `Add Movie\nEnter: Title, Year, Note`, dataset: handleAddMovie, status: 'answerStandby' });
}
function handleAddMovie() {
  const raw = String(getLastUserInput() || '').trim();
  if (!raw) return showError('Enter a movie title').then(displayAddMovie);
  const parts = raw.split(',').map(p => p.trim()).filter(Boolean);
  const title = (parts[0] || '').slice(0, 40);
  const year = (parts[1] || '').slice(0, 6);
  const note = (parts.slice(2).join(', ') || '').slice(0, 60);
  kCommit(s => { s.movieBucket.unshift({ id: kId('mov'), title, year, note, status: 'want', rating: 0, at: kNow() }); });
  showToast('Movie saved');
  return displayMovieBucket();
}

function displayMovieList(mode) {
  kPush('movie_list', mode === 'watched' ? 'Watched' : 'Want');
  const list = kState().movieBucket.filter(m => mode === 'watched' ? m.status === 'watched' : m.status !== 'watched').slice(0, 8);
  if (!list.length) return render({ content: `${mode === 'watched' ? 'Watched' : 'Want to watch'}\n${K.DIV}\nNo movies yet.`, status: 'final' });
  const menu = [null];
  list.forEach(m => menu.push({ title: `${m.title}${m.year ? ' ('+m.year+')':''}`.slice(0, 28), confirm: () => displayMovieDetail(m.id) }));
  return render({ content: `${mode === 'watched' ? 'Watched' : 'Want to watch'}\n${K.DIV}\n${datasetToList(menu)}`, dataset: menu });
}

function displayMovieDetail(id) {
  kPush('movie_detail', 'Movie');
  const m = kState().movieBucket.find(x => x.id === id);
  if (!m) { showToast('Movie missing'); return displayMovieBucket(); }
  return render({
    content:
`Movie
${m.title}${m.year ? ' ('+m.year+')':''}
Status: ${m.status === 'watched' ? 'Watched' : 'Want to watch'}
Rating: ${m.rating || '-'}
Note: ${m.note || '-'}
${K.DIV}
${datasetToList(movieDetailMenu)}`,
    dataset: [
      null,
      { title: m.status === 'watched' ? 'Mark want-to-watch' : 'Mark watched', confirm: () => { toggleMovieStatus(id); } },
      { title: 'Rate movie (1-5)', confirm: () => { displayRateMovie(id); } },
      { title: 'Delete movie', confirm: () => { deleteMovie(id); } },
    ],
  });
}

function toggleMovieStatus(id) {
  kCommit(s => { const m = s.movieBucket.find(x => x.id === id); if (m) m.status = m.status === 'watched' ? 'want' : 'watched'; });
  showToast('Updated');
  displayMovieDetail(id);
}
function displayRateMovie(id) {
  kPush('movie_rate', 'Rate');
  return render({ content: `Rate Movie\nEnter rating 1-5`, dataset: () => handleRateMovie(id), status: 'answerStandby' });
}
function handleRateMovie(id) {
  const n = parseInt(String(getLastUserInput()||'').replace(/\D/g,''), 10);
  if (!(n >= 1 && n <= 5)) return showError('Enter 1 to 5').then(() => displayRateMovie(id));
  kCommit(s => { const m = s.movieBucket.find(x => x.id === id); if (m) m.rating = n; });
  showToast('Rating saved');
  return displayMovieDetail(id);
}
function deleteMovie(id) {
  kCommit(s => { s.movieBucket = s.movieBucket.filter(m => m.id !== id); });
  showToast('Movie deleted');
  displayMovieBucket();
}

function moviePickRandom() {
  const list = kState().movieBucket.filter(m => m.status !== 'watched');
  if (!list.length) { showToast('No unwatched movies'); return displayMovieBucket(); }
  const pick = list[Math.floor(Math.random() * list.length)];
  kPush('movie_pick', 'Pick');
  return render({
    content: `Decision made.\n${K.DIV}\nWatch: ${pick.title}${pick.year ? ' ('+pick.year+')':''}\n${pick.note ? 'Note: '+pick.note : 'No note'}\n${K.DIV}\n*9 Home`,
    status: 'final',
  });
}

function displayRecommendMovie() {
  kPush('movie_recommend', 'Recommend');
  return render({ content: `Recommend a movie\nEnter: title - note`, dataset: handleRecommendMovie, status: 'answerStandby' });
}
function handleRecommendMovie() {
  const raw = String(getLastUserInput() || '').trim();
  if (!raw) return showError('Enter a recommendation').then(displayRecommendMovie);
  const [title, ...rest] = raw.split('-');
  kCommit(s => { s.recommendations.unshift({ id: kId('rec'), kind: 'movie', title: title.trim().slice(0,40), note: rest.join('-').trim().slice(0,60), at: kNow() }); });
  showToast('Recommendation saved');
  return displayRecommendations();
}

function displayMovieExportImport() {
  kPush('movie_export', 'Export/Import');
  return render({
    content: `Movie Export/Import\n${K.DIV}\n${datasetToList(movieExportMenu)}`,
    dataset: movieExportMenu,
  });
}
const movieExportMenu = [
  null,
  { title: 'Export bucket (copy JSON)', confirm: movieExport },
  { title: 'Import bucket JSON', confirm: displayMovieImport },
];
function movieExport() {
  const data = JSON.stringify({ type: 'kadunda-movie-bucket', version: 1, items: kState().movieBucket }, null, 2);
  // No clipboard permission assumed; show as final content for copy.
  kPush('movie_export_show', 'Export');
  return render({ content: `Export JSON\n${K.DIV}\n${data.slice(0, 420)}${data.length>420?'\n...':''}`, status: 'final' });
}
function displayMovieImport() {
  kPush('movie_import', 'Import');
  return render({ content: `Import JSON\nPaste/enter JSON`, dataset: handleMovieImport, status: 'answerStandby' });
}
function handleMovieImport() {
  const raw = String(getLastUserInput() || '').trim();
  try {
    const obj = JSON.parse(raw);
    const items = Array.isArray(obj) ? obj : obj.items;
    if (!Array.isArray(items)) throw new Error('bad');
    kCommit(s => {
      items.slice(0, 200).forEach(it => {
        if (!it || !it.title) return;
        s.movieBucket.unshift({ id: kId('mov'), title: String(it.title).slice(0,40), year: String(it.year||'').slice(0,6), note: String(it.note||'').slice(0,60), status: it.status === 'watched' ? 'watched' : 'want', rating: Number(it.rating)||0, at: kNow() });
      });
    });
    showToast('Movies imported');
    return displayMovieBucket();
  } catch (e) {
    return showError('Invalid JSON').then(displayMovieImport);
  }
}

// ---------------- FILE EXCHANGE ----------------
function displayFileExchange() {
  kPush('files', 'File Exchange');
  const s = kState();
  return render({
    content:
`File Exchange
Inbox: ${s.inbox.length}  Sent: ${s.transfers.length}
${K.DIV}
${datasetToList(fileMenu)}
${K.DIV}
LAN send needs Node mode.`,
    dataset: fileMenu,
  });
}

const fileMenu = [
  null,
  { title: 'Select file to send', confirm: fileSelectToSend },
  { title: 'Receive / pairing code', confirm: displayReceiveCode },
  { title: 'Transfer history', confirm: displayTransferHistory },
  { title: 'Inbox', confirm: displayInbox },
  { title: 'How LAN mode works', confirm: displayLanInfo },
];

let pendingSend = null;

function fileSelectToSend() {
  kPickFiles('', false, async (files) => {
    const file = files[0];
    const checksum = await kChecksum(file).catch(() => 'unavailable');
    pendingSend = { id: kId('tx'), name: file.name, size: file.size || 0, type: file.type || 'application/octet-stream', checksum, at: kNow(), status: 'selected' };
    showToast('File selected');
    kRefresh(displaySendConfirm);
  });
}

async function kChecksum(file) {
  if (!window.crypto || !crypto.subtle || !file.arrayBuffer) return 'unavailable';
  const buf = await file.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', buf.slice(0, Math.min(buf.byteLength, 2 * 1024 * 1024))); // first 2MB for prototype responsiveness
  return Array.from(new Uint8Array(hash)).slice(0, 8).map(b => b.toString(16).padStart(2,'0')).join('');
}

function displaySendConfirm() {
  kPush('file_send', 'Send File');
  if (!pendingSend) return displayFileExchange();
  const f = pendingSend;
  return render({
    content:
`Send File
Name: ${f.name.slice(0,28)}
Size: ${kFmtBytes(f.size)}
Check: ${f.checksum}
${K.DIV}
${datasetToList(sendConfirmMenu)}`,
    dataset: sendConfirmMenu,
  });
}
const sendConfirmMenu = [
  null,
  { title: 'Enter pairing code & queue', confirm: displayEnterPairingCode },
  { title: 'Cancel', confirm: () => { pendingSend = null; displayFileExchange(); } },
];

function displayEnterPairingCode() {
  kPush('file_pair', 'Pairing');
  return render({ content: `Pairing\nEnter receiver code (4-8 digits)`, dataset: handlePairingCode, status: 'answerStandby' });
}
function handlePairingCode() {
  const code = String(getLastUserInput() || '').replace(/\D/g,'').slice(0,8);
  if (code.length < 4) return showError('Code must be 4-8 digits').then(displayEnterPairingCode);
  if (!pendingSend) return displayFileExchange();
  pendingSend.pairingCode = code;
  pendingSend.status = 'queued-local';
  kCommit(s => { s.transfers.unshift({ ...pendingSend, direction: 'out', at: kNow() }); });
  showToast('Transfer queued (local record)');
  const f = pendingSend;
  pendingSend = null;
  kPush('file_queued', 'Queued');
  return render({
    content:
`Transfer queued
To code: ${code}
File: ${f.name.slice(0,24)}
${K.DIV}
Local prototype recorded this
transfer. Real LAN send/receive
activates in Node mode.
${K.DIV}
*9 Home`,
    status: 'final',
  });
}

function displayReceiveCode() {
  kPush('file_receive', 'Receive');
  const code = String(Math.floor(1000 + Math.random() * 9000));
  return render({
    content:
`Receive Files
Your pairing code: ${code}
${K.DIV}
1. Accept incoming (demo)
2. Keep code private
${K.DIV}
Ask sender to use this code.
Real receive requires Node mode.`,
    dataset: [
      null,
      { title: 'Simulate approved receive', confirm: () => simulateReceive(code) },
      { title: 'Transfer history', confirm: displayTransferHistory },
    ],
  });
}

function simulateReceive(code) {
  const item = { id: kId('rx'), name: 'friend-note.txt', size: 1240, type: 'text/plain', checksum: 'demo', fromCode: 'sender', toCode: code, status: 'received-demo', at: kNow(), direction: 'in' };
  kCommit(s => { s.inbox.unshift(item); s.transfers.unshift(item); });
  showToast('Demo receive recorded');
  displayInbox();
}

function displayTransferHistory() {
  kPush('file_history', 'History');
  const items = kState().transfers.slice(0, 6);
  if (!items.length) return render({ content: `Transfer History\n${K.DIV}\nNo transfers yet.`, status: 'final' });
  const lines = items.map((t, i) => `${i+1}. ${t.direction==='in'?'IN':'OUT'} ${t.name.slice(0,16)} ${t.status}`).join('\n');
  return render({ content: `Transfer History\n${K.DIV}\n${lines}`, status: 'final' });
}

function displayInbox() {
  kPush('file_inbox', 'Inbox');
  const items = kState().inbox.slice(0, 6);
  if (!items.length) return render({ content: `Inbox\n${K.DIV}\nNo received files yet.`, status: 'final' });
  const lines = items.map((t,i)=>`${i+1}. ${t.name.slice(0,20)}\n   ${kFmtBytes(t.size)} ${t.status}`).join('\n');
  return render({ content: `Inbox\n${K.DIV}\n${lines}`, status: 'final' });
}

function displayLanInfo() {
  kPush('file_lan', 'LAN Mode');
  return render({
    content:
`LAN Mode (next)
${K.DIV}
Browser mode: local UI only.
Node mode: real transfer.
- bind 127.0.0.1 by default
- explicit LAN opt-in
- pairing token
- receiver approval
- checksum verify
- no shell/path access`,
    status: 'final',
  });
}

function kFmtBytes(n) {
  const v = Number(n) || 0;
  if (v < 1024) return v + ' B';
  if (v < 1024*1024) return (v/1024).toFixed(1) + ' KB';
  return (v/(1024*1024)).toFixed(1) + ' MB';
}

// ---------------- RECOMMENDATIONS / SETTINGS ----------------
function displayRecommendations() {
  kPush('recs', 'Recommendations');
  const recs = kState().recommendations.slice(0, 6);
  if (!recs.length) return render({ content: `Recommendations\n${K.DIV}\nNo recommendations yet.\nUse Music or Movie menus.`, status: 'final' });
  const lines = recs.map((r,i)=>`${i+1}. [${r.kind}] ${r.title}\n   ${r.note || ''}`).join('\n');
  return render({ content: `Recommendations\n${K.DIV}\n${lines}`, status: 'final' });
}

function displaySettings() {
  // Prefer the rich settings panel (KADUNDA OS) when available.
  if (typeof kSettingsPanel === 'function') return kSettingsPanel();
  kPush('settings', 'Settings');
  const menu = buildSettingsMenu();
  return render({
    content:
`Settings / About
${K.DIV}
Theme: ${kThemeLabel()}
Wallpaper: ${kWallLabel()}
Screensaver: ${kSaverLabel()}
${K.DIV}
${datasetToList(menu)}`,
    dataset: menu,
  });
}

function buildSettingsMenu() {
  return [
    null,
    { title: `Theme: ${kThemeLabel()}`, confirm: kCycleTheme },
    { title: `Wallpaper: ${kWallLabel()}`, confirm: kCycleWall },
    { title: `Screen size: ${K_SCREEN_LABELS[K.ui.screen || 'normal']}`, confirm: kCycleScreen },
    { title: `Screensaver: ${kSaverLabel()}`, confirm: kCycleSaver },
    { title: `Key beeps: ${K.ui.beeps ? 'On' : 'Off'}`, confirm: kToggleBeeps },
    { title: `Vibration: ${K.ui.vibrate ? 'On' : 'Off'}`, confirm: kToggleVibrate },
    { title: `Status bar: ${K.ui.statusBar ? 'On' : 'Off'}`, confirm: kToggleStatus },
    { title: `Ringtone: ${kRingLabel()}`, confirm: kCycleRingtone },
    { title: 'Tailnet test card', confirm: displayTailnet },
    { title: 'More settings', confirm: displayMoreSettings },
  ];
}

function displayMoreSettings() {
  kPush('settings_more', 'More');
  return render({
    content: `More Settings\n${K.DIV}\n${datasetToList(buildMoreMenu())}`,
    dataset: buildMoreMenu(),
  });
}

function buildMoreMenu() {
  return [
    null,
    { title: 'Set my name', confirm: displaySetName },
    { title: 'Secret codes', confirm: displaySecretCodes },
    { title: 'About KADUNDA', confirm: displayAbout },
    { title: 'Clear KADUNDA data', confirm: clearKadundaData },
    { title: 'Open M-PESA mock', confirm: openMpesaMock },
  ];
}

function displaySetName() {
  kPush('set_name', 'Name');
  return render({ content: `Set Name\nEnter your name`, dataset: handleSetName, status: 'answerStandby' });
}
function handleSetName() {
  const name = String(getLastUserInput()||'').trim().slice(0, 20);
  if (!name) return showError('Name cannot be empty').then(displaySetName);
  kCommit(s => { s.profile.name = name; });
  showToast('Name saved');
  return displayHomeMenu();
}

function clearKadundaData() {
  kPush('clear', 'Clear Data');
  return render({
    content: `Clear KADUNDA data?\n${K.DIV}\nThis removes local playlists,\nmovies, transfers, inbox.\n${K.DIV}\n${datasetToList(clearMenu)}`,
    dataset: [
      null,
      { title: 'Yes, clear', confirm: () => { localStorage.removeItem(K.STORE); K._state = null; K.tracks = []; showToast('KADUNDA data cleared'); displayHomeMenu(); } },
      { title: 'Cancel', confirm: displaySettings },
    ],
  });
}

function displayAbout() {
  kPush('about', 'About');
  return render({
    content:
`KADUNDA
${K.DIV}
A small feature-phone-inspired
space inside your phone.
Modern power underneath.
Simple menus on top.
${K.DIV}
Music. Movies. File Exchange.
No silent scans. No shell.`,
    status: 'final',
  });
}

function openMpesaMock() {
  // Static navigation; keep it explicit.
  window.location.href = 'enhanced_index.html';
}

/* ==================================================================
   KADUNDA RETRO LAYER
   ------------------------------------------------------------------
   Everything below is specific to kadunda.html. It adds the parts of
   the feature-phone experience that the shared USSD engine does not
   provide: themes/wallpapers, a persistent status bar, an idle
   screensaver, a cardinal launcher, and small local mini-apps.
   No network calls and no eval.
   ================================================================== */

// ---------------- Seed data ----------------
function kSeedMessages() {
  return [
    { id: 'msg_welcome', from: 'KADUNDA', body: 'Karibu. Press *0 for help. Try Snake in Games, and change the wallpaper in Settings.', at: 'Today 09:12', read: false },
    { id: 'msg_mama', from: 'Mama Mary', body: 'Kuja nyumbani jioni. Nitakupikia ugali na sukuma.', at: 'Today 08:04', read: false },
    { id: 'msg_saf', from: 'Safaricom', body: 'Your 1.5GB bundle expires tonight at 23:59. Dial *544# to renew.', at: 'Yesterday 18:40', read: true },
    { id: 'msg_1999', from: '1999', body: 'Missed call from your old 3310. It still has four bars.', at: '01/01/1999', read: true },
  ];
}

function kSeedContacts() {
  return [
    { id: 'ct_mama', name: 'Mama Mary', number: '0712345678' },
    { id: 'ct_john', name: 'John Kamau', number: '0722333444' },
    { id: 'ct_sarah', name: 'Sarah Otieno', number: '0733444555' },
    { id: 'ct_peter', name: 'Peter Njoroge', number: '0700111222' },
  ];
}

function kSeedCalls() {
  return [
    { id: 'call_1999', name: 'Mama Mary', number: '0712345678', type: 'missed', at: 'Today 07:58' },
  ];
}

function kSeedMovies() {
  return [
    { id: 'mov_neon', title: 'Neon Savanna', year: 1999, poster: 'assets/img/poster-neon.jpg', status: 'want', rating: 0, note: 'Synthwave sunset. Bring headphones.' },
    { id: 'mov_boda', title: 'The Last Boda', year: 2001, poster: 'assets/img/poster-boda.jpg', status: 'want', rating: 0, note: 'One rider, one road, no signal.' },
    { id: 'mov_static', title: 'Atlas in Colour', year: 1998, poster: 'assets/img/poster-map.jpg', status: 'watched', rating: 4, note: 'Every border in one long evening.' },
  ];
}

// ---------------- UI preferences ----------------
const K_THEMES = ['nokia', 'amber', 'ice', 'paper', 'night'];
// Photo wallpapers only. Retired ids ("grid", "lcd", "paper") are not in
// this list, so stored values migrate to the default sunset photo on load.
// lakeside/rain/heli/guard/mono are the user's newest photos (Dec 2026),
// resized + EXIF-stripped into assets/img/; lcd/paper generated textures
// were replaced by them.
const K_WALLS = ['sunset', 'city', 'lakeside', 'rain', 'heli', 'guard', 'mono'];
const K_SAVERS = [0, 10, 20, 60];
const K_RINGTONES = ['nokia', 'beep', 'mosquito', 'ascend'];
const K_PROFILES = ['general', 'silent', 'meeting', 'outdoor'];

function kUiDefaults() {
  const salt = kPinSalt();
  return {
    theme: 'nokia',
    wall: 'sunset',
    saver: 20,
    beeps: true,
    vibrate: true,
    statusBar: true,
    ringtone: 'nokia',
    profile: 'general',
    snakeHigh: 0,
    guessBest: null,
    alarm: null,
    battery: 87,
    imei: kFakeImei(),
    build: '1.1-retro',
    pinHash: kPinHash('1234', salt),
    pinSalt: salt,
    screen: 'normal',
  };
}

function kFakeImei() {
  let n = '356';
  for (let i = 0; i < 12; i++) n += Math.floor(Math.random() * 10);
  return n;
}

function kUiLoad() {
  const d = kUiDefaults();
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(K.UI) || 'null'); } catch (e) { /* ignore */ }
  if (!raw || typeof raw !== 'object') { K.ui = d; return; }
  K.ui = {
    theme: K_THEMES.includes(raw.theme) ? raw.theme : d.theme,
    wall: K_WALLS.includes(raw.wall) ? raw.wall : d.wall,
    saver: K_SAVERS.includes(Number(raw.saver)) ? Number(raw.saver) : d.saver,
    beeps: typeof raw.beeps === 'boolean' ? raw.beeps : d.beeps,
    vibrate: typeof raw.vibrate === 'boolean' ? raw.vibrate : d.vibrate,
    statusBar: typeof raw.statusBar === 'boolean' ? raw.statusBar : d.statusBar,
    ringtone: K_RINGTONES.includes(raw.ringtone) ? raw.ringtone : d.ringtone,
    profile: K_PROFILES.includes(raw.profile) ? raw.profile : d.profile,
    snakeHigh: Number.isFinite(Number(raw.snakeHigh)) ? Math.max(0, Math.min(9999, Number(raw.snakeHigh))) : 0,
    guessBest: Number.isFinite(Number(raw.guessBest)) && Number(raw.guessBest) > 0 ? Number(raw.guessBest) : null,
    alarm: raw.alarm && typeof raw.alarm.time === 'string' && /^\d{2}:\d{2}$/.test(raw.alarm.time)
      ? { time: raw.alarm.time, on: !!raw.alarm.on } : null,
    battery: Number.isFinite(Number(raw.battery)) ? Math.max(0, Math.min(100, Number(raw.battery))) : d.battery,
    imei: typeof raw.imei === 'string' && /^\d{15}$/.test(raw.imei) ? raw.imei : d.imei,
    build: d.build,
    pinHash: typeof raw.pinHash === 'string' && /^[0-9a-f]{8}$/.test(raw.pinHash) ? raw.pinHash : d.pinHash,
    pinSalt: typeof raw.pinSalt === 'string' && /^[0-9a-f]{16}$/.test(raw.pinSalt) ? raw.pinSalt : d.pinSalt,
    screen: ['compact','normal','large','xlarge'].includes(raw.screen) ? raw.screen : d.screen,
  };
  // Migrate legacy plaintext PINs once, then drop the field permanently.
  if (/^\d{4}$/.test(raw.pin)) {
    K.ui.pinSalt = kPinSalt();
    K.ui.pinHash = kPinHash(raw.pin, K.ui.pinSalt);
    kSaveUi();
  }
}

function kSaveUi() {
  try { localStorage.setItem(K.UI, JSON.stringify(K.ui)); } catch (e) { showToast('Settings storage unavailable'); }
}

const K_SCREEN_SIZES = ['compact', 'normal', 'large', 'xlarge'];
const K_SCREEN_LABELS = { compact: 'Compact', normal: 'Normal', large: 'Large', xlarge: 'XL' };

function kApplyUi() {
  if (!K.ui) return;
  document.body.setAttribute('data-ktheme', K.ui.theme);
  document.body.setAttribute('data-kwall', K.ui.wall);
  document.body.setAttribute('data-kscreen', K.ui.screen || 'normal');
  document.body.classList.toggle('k-hide-status', !K.ui.statusBar);
  kPaintStatus();
}

function kSetScreen(size) {
  if (!K_SCREEN_SIZES.includes(size)) return;
  K.ui.screen = size;
  kSaveUi();
  kApplyUi();
}

function kCycleScreen() {
  const i = K_SCREEN_SIZES.indexOf(K.ui.screen);
  kSetScreen(K_SCREEN_SIZES[(i + 1) % K_SCREEN_SIZES.length]);
}

function kThemeLabel() {
  return { nokia: 'Nokia green', amber: 'Amber LCD', ice: 'Ice blue', paper: 'Paper', night: 'Night green' }[K.ui.theme] || K.ui.theme;
}
function kWallLabel() {
  return { sunset: 'Sunset', city: 'Night city', lakeside: 'Lakeside road', rain: 'Rain day', heli: 'Heli', guard: 'Guard', mono: 'Mono portrait' }[K.ui.wall] || K.ui.wall;
}
function kSaverLabel() {
  return K.ui.saver === 0 ? 'Off' : `${K.ui.saver}s`;
}
function kRingLabel() {
  return { nokia: 'Nokia tune', beep: 'Beep once', mosquito: 'Mosquito', ascend: 'Ascend' }[K.ui.ringtone] || K.ui.ringtone;
}

// ---------------- Small utilities ----------------
function kPad2(n) { return String(n).padStart(2, '0'); }
function kClockString(d) { return `${kPad2(d.getHours())}:${kPad2(d.getMinutes())}`; }
function kDateString(d) {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}
function kDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 100));
  const cs = total % 10;
  const s = Math.floor(total / 10) % 60;
  const m = Math.floor(total / 600);
  return `${kPad2(m)}:${kPad2(s)}.${cs}`;
}
function kUnread() {
  return (kState().messages || []).filter((m) => !m.read).length;
}
function kHtmlEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Security helpers: anything read back from localStorage or injected into
// innerHTML is reduced to a known shape, a bounded size and a safe URL scheme.
function kStr(v, max) { return String(v == null ? '' : v).slice(0, max || 80); }
function kNum(v, min, max, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}
function kInt(v, min, max, fallback) { return Math.floor(kNum(v, min, max, fallback)); }
function kBool(v) { return v === true; }
function kPhone(v) { return kStr(v, 20).replace(/[^\d+*#\s-]/g, ''); }
// Attribute contexts must also reject quotes/backticks that could break out
// of a template-literal HTML attribute before kHtmlEsc runs.
function kAttr(v, max) { return kStr(v, max).replace(/[\u0000-\u001f\u007f<>"'`]/g, ''); }
function kImg(v, fallback) {
  const s = kStr(v, 240);
  return /^(assets\/[\w./-]+|data:image\/(?:png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+)$/.test(s)
    ? s : (fallback || 'assets/img/poster-neon.jpg');
}
function kCleanList(arr, max, fn) {
  return Array.isArray(arr)
    ? arr.slice(0, max).map((v) => (v && typeof v === 'object' ? fn(v) : null)).filter(Boolean)
    : [];
}
function kPinSalt() {
  const a = new Uint8Array(8);
  if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(a);
  else for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}
function kPinHash(pin, salt) {
  // Salted FNV-1a. A four-digit demo PIN cannot survive offline brute force;
  // the real defence is rate limiting in kLockCheck. Hashing at least keeps
  // the PIN out of plaintext storage, logs and debug output.
  let h = 0x811c9dc5;
  const s = String(salt || '') + ':' + String(pin || '');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
function kPinVerify(pin) {
  return /^\d{4}$/.test(String(pin || '')) && kPinHash(pin, K.ui.pinSalt) === K.ui.pinHash;
}

// ---------------- Audio (Web Audio, no files) ----------------
function kCtx() {
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  if (!K.ctx) K.ctx = new Ctor();
  if (K.ctx.state === 'suspended') { K.ctx.resume().catch(() => {}); }
  return K.ctx;
}

function kTone(freq, ms, type, gain, when) {
  const ctx = kCtx();
  if (!ctx) return null;
  const t0 = ctx.currentTime + (when || 0);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type || 'square';
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain || 0.03, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + ms / 1000 + 0.02);
  return osc;
}

function kBeep(freq, ms) {
  if (!K.ui || !K.ui.beeps) return;
  kTone(freq || 1050, ms || 28, 'square', 0.018);
}

function kVibrate(ms) {
  if (!K.ui || !K.ui.vibrate) return;
  try { if (navigator.vibrate) navigator.vibrate(ms || 8); } catch (e) { /* ignore */ }
}

const K_RING_PATTERNS = {
  nokia: [[659, 120], [587, 120], [370, 240], [415, 240], [554, 120], [494, 120], [294, 240], [330, 240], [494, 120], [440, 120], [277, 240], [330, 240], [440, 360]],
  beep: [[880, 140], [0, 120], [880, 140]],
  mosquito: [[1200, 70], [1500, 50], [1800, 70], [1500, 50], [1200, 70]],
  ascend: [[440, 100], [554, 100], [659, 100], [880, 180], [0, 80], [880, 220]],
};

function kStopRingtone() {
  (K.ringNodes || []).forEach((n) => { try { n.stop(); } catch (e) { /* ignore */ } });
  K.ringNodes = [];
  if (K.ringTimer) { clearTimeout(K.ringTimer); K.ringTimer = null; }
}

function kPlayRingtone(name) {
  const pattern = K_RING_PATTERNS[name] || K_RING_PATTERNS.nokia;
  kStopRingtone();
  const ctx = kCtx();
  if (!ctx) { showToast('Audio not available'); return; }
  let t = 0;
  pattern.forEach(([freq, ms]) => {
    if (freq > 0) kTone(freq, ms, 'square', 0.035, t / 1000);
    t += ms;
  });
}

// ---------------- Built-in chiptunes (synthesised, no audio files) ----------------
// Zero-file music so Music Corner works before any local file is picked.
// Each tune is a [freq, ms] melody loop; 0 = rest. Played with a quiet
// sub-octave triangle bass under every note.
const K_TUNES = {
  sunrise: [[523, 140], [659, 140], [784, 280], [659, 140], [880, 280], [784, 140], [659, 140], [587, 280], [523, 420], [0, 140], [587, 140], [659, 280], [784, 420], [0, 420]],
  market: [[440, 120], [523, 120], [659, 120], [523, 120], [880, 240], [784, 120], [659, 120], [587, 120], [523, 240], [587, 120], [659, 120], [784, 120], [880, 360], [0, 240]],
  night: [[294, 260], [330, 260], [392, 260], [494, 520], [440, 260], [392, 260], [330, 260], [294, 520], [262, 260], [330, 260], [392, 260], [587, 780], [0, 260]],
};
const K_TUNE_LABELS = { sunrise: 'Sunrise Loop', market: 'Market Day', night: 'Night Drive' };

function kStopTune() {
  (K.tuneNodes || []).forEach((n) => { try { n.stop(); } catch (e) { /* ignore */ } });
  K.tuneNodes = [];
  if (K.tuneTimer) { clearTimeout(K.tuneTimer); K.tuneTimer = null; }
  K.tuneName = null;
}

function kPlayTune(name) {
  const pattern = K_TUNES[name] || K_TUNES.sunrise;
  const key = K_TUNES[name] ? name : 'sunrise';
  kStopTune();
  kStopRingtone();
  const ctx = kCtx();
  if (!ctx) { showToast('Audio not available'); return false; }
  let t = 0;
  pattern.forEach(([freq, ms]) => {
    if (freq > 0) {
      const lead = kTone(freq, ms * 0.92, 'square', 0.04, t / 1000);
      const bass = kTone(freq / 2, ms * 0.92, 'triangle', 0.016, t / 1000);
      if (lead) K.tuneNodes.push(lead);
      if (bass) K.tuneNodes.push(bass);
    }
    t += ms;
  });
  K.tuneName = key;
  K.tuneTimer = setTimeout(() => { if (K.tuneName === key) kPlayTune(key); }, t + 160);
  return true;
}

// ---------------- Persistent status bar and ticker ----------------
let kTickIndex = 0;

function kPaintStatus() {
  if (!K.ui) return;
  const now = new Date();
  const clock = document.getElementById('kClock');
  const battery = document.getElementById('kBattery');
  const unread = document.getElementById('kUnread');
  const carrier = document.getElementById('kCarrier');
  if (clock) clock.textContent = kClockString(now);
  if (battery) battery.textContent = `${K.charging ? '⚡' : '▮'} ${Math.round(K.battery)}%`;
  if (unread) {
    const n = kUnread();
    unread.textContent = String(n);
    unread.classList.toggle('on', n > 0);
  }
  if (carrier) {
    const mark = { general: '', silent: ' ✕', meeting: ' •', outdoor: ' ▸' }[K.ui.profile] || '';
    carrier.textContent = 'Safaricom' + mark;
  }
  if (typeof kPaintOk === 'function') kPaintOk();
}

function kPaintTicker() {
  const el = document.getElementById('kTicker');
  if (!el) return;
  const tips = [];
  const n = kUnread();
  if (n) tips.push(`${n} unread message${n === 1 ? '' : 's'} — open Messages`);
  tips.push(`Snake best: ${K.ui.snakeHigh}`);
  tips.push(`KDN · ${kNetMode()}`);
  tips.push('KADUNDA remembers 1999');
  el.textContent = tips[kTickIndex++ % tips.length];
}

// ---------------- Screensaver ----------------
function kSaverSetTimer() {
  if (K.saverTimer) clearTimeout(K.saverTimer);
  K.saverTimer = null;
  if (!K.ui || K.ui.saver <= 0 || K.saverActive || K.stage) return;
  K.saverTimer = setTimeout(kSaverShow, K.ui.saver * 1000);
}

function kSaverReset() {
  if (K.saverActive) return;
  kSaverSetTimer();
}

function kSaverShow() {
  if (K.saverActive || K.stage) return;
  const display = document.querySelector('.display');
  if (!display) return;
  const el = document.createElement('div');
  el.id = 'kSaver';
  el.className = 'kSaver on';
  
  // Add wallpaper background based on current wallpaper
  const wall = K.ui.wall; // one of K_WALLS
  const wallImages = {
    'sunset': 'assets/img/wall-sunset.jpg',
    'city': 'assets/img/wall-city.jpg',
    'lakeside': 'assets/img/wall-lakeside.jpg',
    'rain': 'assets/img/wall-rain.jpg',
    'heli': 'assets/img/wall-heli.jpg',
    'guard': 'assets/img/wall-guard.jpg',
    'mono': 'assets/img/wall-mono.jpg'
  };
  const imgUrl = wallImages[wall] || 'assets/img/wall-sunset.jpg';
  
  el.innerHTML = `
    <div class="kSaverBrand">KADUNDA</div>
    <div class="kSaverBars">▂▄▆█</div>
    <div class="kSaverBg wall-${wall}"></div>
    <div class="kSaverTime" id="kSaverTime">00:00</div>
    <div class="kSaverDate" id="kSaverDate"></div>
    <div class="kSaverFoot">press any key</div>`;
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); kWake(); });
  display.appendChild(el);
  K.saverActive = true;
  kSaverPaint();
  K.saverInterval = setInterval(kSaverPaint, 1000);
  if (typeof kPaintOk === 'function') kPaintOk();
}

function kSaverPaint() {
  if (!K.saverActive) return;
  const now = new Date();
  const t = document.getElementById('kSaverTime');
  const d = document.getElementById('kSaverDate');
  if (t) t.textContent = kClockString(now);
  if (d) d.textContent = kDateString(now);
}

function kWake() {
  if (!K.saverActive) return;
  const el = document.getElementById('kSaver');
  if (el) el.remove();
  if (K.saverInterval) { clearInterval(K.saverInterval); K.saverInterval = null; }
  K.saverActive = false;
  kSaverReset();
  if (typeof kPaintOk === 'function') kPaintOk();
}

// ---------------- Cardinal launcher ----------------
const K_APPS = [
  { name: 'Music', icon: '♫', open: displayMusicCorner },
  { name: 'Movies', icon: '▶', open: displayMovieBucket },
  { name: 'Files', icon: '▤', open: displayFileExchange },
  { name: 'Games', icon: '☺', open: displayGames },
  { name: 'Tools', icon: '⌁', open: displayTools },
  { name: 'Messages', icon: '✉', open: displayMessages },
  { name: 'Contacts', icon: '☎', open: displayContacts },
  { name: 'Profiles', icon: '⚑', open: displayProfiles },
  { name: 'Settings', icon: '⚙', open: displaySettings },
];

function kLauncherShow() {
  const content = document.querySelector('.content');
  if (!content || document.getElementById('kLauncher')) return;
  K.launcherIndex = 0;
  const el = document.createElement('div');
  el.id = 'kLauncher';
  el.className = 'kLauncher';
  el.innerHTML = `
    <div class="kLauncherHead"><span>KADUNDA</span><span>9 apps · 1999</span></div>
    <div class="kGrid" role="grid" aria-label="KADUNDA applications">
      ${K_APPS.map((a, i) => `<button class="kTile" type="button" data-kapp="${i}" role="gridcell"><span class="kIcon">${a.icon}</span><span class="kName">${a.name}</span></button>`).join('')}
    </div>
    <div class="kLauncherFoot"><span class="kSelName" id="kSelName">Music</span><span>OK open</span></div>`;
  el.addEventListener('click', (e) => {
    const tile = e.target.closest('[data-kapp]');
    if (!tile) return;
    e.preventDefault();
    e.stopPropagation();
    const idx = Number(tile.getAttribute('data-kapp'));
    if (Number.isFinite(idx)) { K.launcherIndex = idx; kLauncherOpen(); }
  });
  content.appendChild(el);
  kLauncherPaint();
}

function kLauncherHide() {
  const el = document.getElementById('kLauncher');
  if (el) el.remove();
  const home = document.getElementById('kHomePage');
  if (home) home.remove();
}

function kLauncherPaint() {
  const el = document.getElementById('kLauncher');
  if (!el) return;
  const tiles = el.querySelectorAll('.kTile');
  tiles.forEach((t, i) => t.classList.toggle('sel', i === K.launcherIndex));
  const label = document.getElementById('kSelName');
  if (label && K_APPS[K.launcherIndex]) label.textContent = K_APPS[K.launcherIndex].name;
  kBeep(760, 18);
}

function kLauncherMove(dx, dy) {
  let i = K.launcherIndex;
  if (dx) {
    const row = Math.floor(i / 3);
    const col = (i % 3 + dx + 3) % 3;
    i = row * 3 + col;
  }
  if (dy) {
    i = (i + dy * 3 + 9) % 9;
  }
  if (i !== K.launcherIndex) {
    K.launcherIndex = i;
    kVibrate(5);
    kLauncherPaint();
  }
}

function kLauncherOpen() {
  const app = K_APPS[K.launcherIndex];
  if (!app) return;
  kBeep(1250, 35);
  kLauncherHide();
  app.open();
}

function kLauncherKey(e) {
  const key = e.key;

  // Konami-ish Easter egg. Recorded before the directional handling so a
  // plain arrow sequence on the launcher can unlock it.
  const map = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R' };
  if (map[key]) {
    K.konami = (K.konami + map[key]).slice(-8);
    if (K.konami === 'UUDDLRLR') {
      K.konami = '';
      showToast('30 lives granted. Snake is easier now.');
      kSetTheme('night');
    }
  }

  if (key === 'ArrowLeft') { kLauncherMove(-1, 0); return true; }
  if (key === 'ArrowRight') { kLauncherMove(1, 0); return true; }
  if (key === 'ArrowUp') { kLauncherMove(0, -1); return true; }
  if (key === 'ArrowDown') { kLauncherMove(0, 1); return true; }
  if (key === 'Enter' || key === ' ' || key === '#') { kLauncherOpen(); return true; }
  if (/^[1-9]$/.test(key)) { K.launcherIndex = Number(key) - 1; kLauncherPaint(); kLauncherOpen(); return true; }
  // Red key / back from the app grid returns to the Home Page.
  if (key === 'Escape' || key === '*' || key === 'back' || key === 'End') {
    displayHomeMenu();
    return true;
  }
  return false;
}

// ---------------- Stage overlay ----------------
function kStageOpen(id, html, onMount) {
  kStageClose(true);
  // Stages are full-screen overlays; the launcher must not keep keyboard focus.
  kLauncherHide();
  const content = document.querySelector('.content');
  if (!content) return null;
  const el = document.createElement('div');
  el.id = 'kStage';
  el.className = 'kStage';
  el.setAttribute('data-stage', id);
  el.innerHTML = html;
  content.appendChild(el);
  K.stage = id;
  if (typeof kPaintOk === 'function') kPaintOk();
  if (typeof onMount === 'function') onMount(el);
  return el;
}

function kStageClose(silent) {
  if (K.stage === 'snake') kSnakeStop();
  if (K.stage === 'stopwatch') kStopwatchStopTick();
  if (K.stage === 'torch') kTorchRelease();
  if (K.stage === 'call') kCallStopTimer();
  if (K.stage === 'alarm') kAlarmStopRing();
  const el = document.getElementById('kStage');
  if (el) el.remove();
  const torch = document.getElementById('kTorch');
  if (torch) torch.remove();
  K.stage = null;
  if (typeof kPaintOk === 'function') kPaintOk();
  if (!silent) kSaverReset();
}

// ---------------- Snake ----------------
K.snake = null;

function kSnakeOpen() {
  kStageOpen('snake', `
    <div class="kStageTitle"><span>SNAKE II</span><span id="kSnakeScore">0</span></div>
    <div class="kStageBody">
      <canvas id="kSnake" width="240" height="192" aria-label="Snake game"></canvas>
      <div class="kSnakeMsg" id="kSnakeMsg">2/4/6/8 or arrows</div>
    </div>
    <div class="kStageFoot"><span>2/4/6/8 · swipe move</span><span>5 · tap pause</span><span>* quit</span><span>best <b id="kSnakeBest">${K.ui.snakeHigh}</b></span></div>`,
  () => {
    K.snake = { body: [{ x: 7, y: 6 }, { x: 6, y: 6 }, { x: 5, y: 6 }], dir: { x: 1, y: 0 }, next: { x: 1, y: 0 }, food: { x: 11, y: 6 }, score: 0, alive: true, paused: false, timer: null };
    kSnakeDraw();
    kSnakeStart();
    // Touch: swipe on the canvas steers; a tap pauses (or restarts when dead).
    // Listeners live on the canvas element, so they die with the stage.
    const canvas = document.getElementById('kSnake');
    if (canvas) {
      let touchStart = null;
      canvas.addEventListener('touchstart', (e) => {
        const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
        if (t) touchStart = { x: t.clientX, y: t.clientY };
      }, { passive: true });
      canvas.addEventListener('touchend', (e) => {
        if (!touchStart) return;
        const from = touchStart;
        touchStart = null;
        const t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
        if (!t || !K.snake) return;
        const dx = t.clientX - from.x;
        const dy = t.clientY - from.y;
        if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
        if (Math.abs(dx) > Math.abs(dy)) kSnakeDir(dx > 0 ? 1 : -1, 0);
        else kSnakeDir(0, dy > 0 ? 1 : -1);
        if (e.preventDefault) e.preventDefault();
      }, { passive: false });
      canvas.addEventListener('click', () => {
        if (!K.snake) return;
        if (!K.snake.alive) kSnakeRestart();
        else kSnakeTogglePause();
      });
    }
  });
}

function kSnakeStart() {
  if (!K.snake) return;
  if (K.snake.timer) clearInterval(K.snake.timer);
  K.snake.timer = setInterval(kSnakeTick, 150);
}

function kSnakeDraw() {
  const canvas = document.getElementById('kSnake');
  if (!canvas || !K.snake) return;
  let ctx = null;
  try { ctx = canvas.getContext('2d'); } catch (e) { return; }
  if (!ctx) return;
  const cs = 16;
  const cols = canvas.width / cs;
  const rows = canvas.height / cs;
  const css = getComputedStyle(document.body);
  const bg = (css.getPropertyValue('--screen-bg') || '#9bbc6f').trim();
  const ink = (css.getPropertyValue('--accent') || '#14532d').trim();
  const body = (css.getPropertyValue('--screen-ink') || '#10240f').trim();
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // faint grid
  ctx.strokeStyle = css.getPropertyValue('--k-wall-line') || 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= cols; x++) { ctx.beginPath(); ctx.moveTo(x * cs, 0); ctx.lineTo(x * cs, canvas.height); ctx.stroke(); }
  for (let y = 0; y <= rows; y++) { ctx.beginPath(); ctx.moveTo(0, y * cs); ctx.lineTo(canvas.width, y * cs); ctx.stroke(); }
  // food
  ctx.fillStyle = ink;
  ctx.fillRect(K.snake.food.x * cs + 3, K.snake.food.y * cs + 3, cs - 6, cs - 6);
  // snake
  K.snake.body.forEach((p, i) => {
    ctx.fillStyle = i === 0 ? body : ink;
    ctx.fillRect(p.x * cs + 1, p.y * cs + 1, cs - 2, cs - 2);
  });
}

function kSnakeTick() {
  const s = K.snake;
  if (!s || !s.alive || s.paused) return;
  s.dir = s.next;
  const head = { x: s.body[0].x + s.dir.x, y: s.body[0].y + s.dir.y };
  if (head.x < 0 || head.x >= 15 || head.y < 0 || head.y >= 12 || s.body.some((p) => p.x === head.x && p.y === head.y)) {
    s.alive = false;
    const msg = document.getElementById('kSnakeMsg');
    if (msg) msg.textContent = 'GAME OVER — OK restart';
    if (s.score > K.ui.snakeHigh) {
      K.ui.snakeHigh = s.score;
      kSaveUi();
      const best = document.getElementById('kSnakeBest');
      if (best) best.textContent = String(K.ui.snakeHigh);
    }
    kBeep(240, 140);
    return;
  }
  s.body.unshift(head);
  if (head.x === s.food.x && head.y === s.food.y) {
    s.score += 1;
    const score = document.getElementById('kSnakeScore');
    if (score) score.textContent = String(s.score);
    kBeep(1500, 35);
    do {
      s.food = { x: Math.floor(Math.random() * 15), y: Math.floor(Math.random() * 12) };
    } while (s.body.some((p) => p.x === s.food.x && p.y === s.food.y));
  } else {
    s.body.pop();
  }
  kSnakeDraw();
}

function kSnakeDir(dx, dy) {
  const s = K.snake;
  if (!s || !s.alive) return;
  if (s.dir.x === -dx && s.dir.y === -dy) return;
  s.next = { x: dx, y: dy };
}

function kSnakeTogglePause() {
  const s = K.snake;
  if (!s) return;
  s.paused = !s.paused;
  const msg = document.getElementById('kSnakeMsg');
  if (msg) msg.textContent = s.paused ? 'PAUSED — 5 to continue' : '2/4/6/8 or arrows';
  kBeep(s.paused ? 440 : 880, 45);
}

function kSnakeRestart() {
  if (!K.snake) return;
  K.snake.body = [{ x: 7, y: 6 }, { x: 6, y: 6 }, { x: 5, y: 6 }];
  K.snake.dir = { x: 1, y: 0 };
  K.snake.next = { x: 1, y: 0 };
  K.snake.food = { x: 11, y: 6 };
  K.snake.score = 0;
  K.snake.alive = true;
  K.snake.paused = false;
  const msg = document.getElementById('kSnakeMsg');
  if (msg) msg.textContent = '2/4/6/8 or arrows';
  const score = document.getElementById('kSnakeScore');
  if (score) score.textContent = '0';
  kSnakeDraw();
  kSnakeStart();
}

function kSnakeStop() {
  if (K.snake && K.snake.timer) clearInterval(K.snake.timer);
  K.snake = null;
}

function kSnakeKey(key) {
  if (!K.snake) return false;
  if (key === '2' || key === 'ArrowUp') { kSnakeDir(0, -1); return true; }
  if (key === '8' || key === 'ArrowDown') { kSnakeDir(0, 1); return true; }
  if (key === '4' || key === 'ArrowLeft') { kSnakeDir(-1, 0); return true; }
  if (key === '6' || key === 'ArrowRight') { kSnakeDir(1, 0); return true; }
  if (key === '5') { kSnakeTogglePause(); return true; }
  if (key === 'Enter' || key === 'ok') { if (!K.snake.alive) kSnakeRestart(); return true; }
  if (key === '*' || key === 'Escape' || key === 'back') { kStageClose(); return true; }
  return false;
}

// ---------------- Stopwatch ----------------
K.stop = { running: false, started: 0, elapsed: 0, timer: null, laps: [] };

function kStopwatchOpen() {
  kStageOpen('stopwatch', `
    <div class="kStageTitle"><span>STOPWATCH</span><span>1 start · 2 lap · 3 reset</span></div>
    <div class="kStageBody">
      <div class="kStopTime" id="kStopTime">00:00.0</div>
      <div class="kLapList" id="kLapList"></div>
    </div>
    <div class="kStageFoot">
      <button class="kBtn primary" type="button" data-kact="toggle">Start</button>
      <button class="kBtn" type="button" data-kact="lap">Lap</button>
      <button class="kBtn" type="button" data-kact="reset">Reset</button>
      <button class="kBtn" type="button" data-kact="close">Close</button>
    </div>`, () => {
    kStopwatchPaint();
    if (K.stop.running) kStopwatchStartTick();
  });
}

function kStopwatchTotal() {
  return K.stop.elapsed + (K.stop.running ? Date.now() - K.stop.started : 0);
}

function kStopwatchPaint() {
  const el = document.getElementById('kStopTime');
  if (el) el.textContent = kDuration(kStopwatchTotal());
  const laps = document.getElementById('kLapList');
  if (laps) {
    laps.innerHTML = K.stop.laps.slice(-4).map((t, i) => `<div>L${K.stop.laps.length - Math.min(4, K.stop.laps.length) + i + 1} · ${kDuration(t)}</div>`).join('') || '<div>no laps</div>';
  }
}

function kStopwatchStartTick() {
  if (K.stop.timer) clearInterval(K.stop.timer);
  K.stop.timer = setInterval(kStopwatchPaint, 100);
}

function kStopwatchToggle() {
  if (K.stop.running) {
    K.stop.elapsed += Date.now() - K.stop.started;
    K.stop.running = false;
    if (K.stop.timer) { clearInterval(K.stop.timer); K.stop.timer = null; }
    kBeep(440, 45);
  } else {
    K.stop.started = Date.now();
    K.stop.running = true;
    kStopwatchStartTick();
    kBeep(880, 45);
  }
  kStopwatchPaint();
}

function kStopwatchLap() {
  if (kStopwatchTotal() <= 0) return;
  K.stop.laps.push(kStopwatchTotal());
  kStopwatchPaint();
}

function kStopwatchReset() {
  K.stop.running = false;
  K.stop.elapsed = 0;
  K.stop.laps = [];
  if (K.stop.timer) { clearInterval(K.stop.timer); K.stop.timer = null; }
  kStopwatchPaint();
}

function kStopwatchStopTick() {
  if (K.stop.timer) clearInterval(K.stop.timer);
  K.stop.timer = null;
  if (K.stop.running) {
    K.stop.elapsed += Date.now() - K.stop.started;
    K.stop.running = false;
  }
}

function kStopwatchKey(key) {
  if (key === '1' || key === 'toggle' || key === 'ok') { kStopwatchToggle(); return true; }
  if (key === '2' || key === 'lap') { kStopwatchLap(); return true; }
  if (key === '3' || key === 'reset') { kStopwatchReset(); return true; }
  if (key === '*' || key === 'Escape' || key === 'back' || key === 'close') { kStageClose(); return true; }
  return false;
}

// ---------------- Torch ----------------
function kTorchOpen() {
  const display = document.querySelector('.display');
  if (!display) return;
  kStageClose(true);
  const el = document.createElement('div');
  el.id = 'kTorch';
  el.className = 'kTorch';
  el.innerHTML = '<div class="kTorchBeam" aria-hidden="true"></div>'
    + '<div class="kTorchIcon" id="kTorchIcon">☀</div>'
    + '<div class="kTorchText" id="kTorchLabel">TORCH ON</div>'
    + '<div class="kTorchText kTorchSub" id="kTorchSub">lighting screen · checking real torch…</div>'
    + '<div class="kTorchText kTorchHint">tap, * or End to switch off</div>';
  el.addEventListener('click', (e) => { e.preventDefault(); kTorchClose(); });
  display.appendChild(el);
  K.stage = 'torch';
  try {
    if (navigator.wakeLock) navigator.wakeLock.request('screen').then((l) => { K.wakeLock = l; }).catch(() => {});
  } catch (e) { /* ignore */ }
  const lcd = document.querySelector('.lcd');
  if (lcd) lcd.classList.add('torch-on');
  kBeep(1500, 50);
  kTorchTryReal(true);
}

async function kTorchTryReal(on) {
  // Real device torch: rear camera track + torch constraint (where supported).
  // Needs secure context (HTTPS/localhost) + user permission. No network.
  const sub = document.getElementById('kTorchSub');
  const icon = document.getElementById('kTorchIcon');
  const label = document.getElementById('kTorchLabel');
  try {
    if (!on) { kTorchReleaseTrack(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (sub) sub.textContent = 'screen torch only (camera API unavailable)';
      return;
    }
    if (K.torchTrack) {
      await K.torchTrack.applyConstraints({ advanced: [{ torch: true }] });
      if (sub) sub.textContent = 'real phone torch is ON';
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
    const track = stream.getVideoTracks()[0];
    K.torchStream = stream;
    K.torchTrack = track;
    const caps = (track.getCapabilities && track.getCapabilities()) || {};
    if (caps.torch) {
      await track.applyConstraints({ advanced: [{ torch: true }] });
      if (label) label.textContent = 'TORCH ON';
      if (sub) sub.textContent = 'real phone torch is ON';
      if (icon) icon.textContent = '🔦';
      const el = document.getElementById('kTorch');
      if (el) el.classList.add('real');
    } else {
      if (sub) sub.textContent = 'screen torch only (no torch on this camera)';
      kTorchReleaseTrack();
    }
  } catch (e) {
    if (sub) sub.textContent = 'screen torch only (permission/device unavailable)';
    kTorchReleaseTrack();
  }
}

function kTorchReleaseTrack() {
  try { if (K.torchTrack) { K.torchTrack.stop(); } } catch (e) { /* ignore */ }
  try { if (K.torchStream) { K.torchStream.getTracks().forEach((t) => { try { t.stop(); } catch (e2) {} }); } } catch (e) { /* ignore */ }
  K.torchTrack = null;
  K.torchStream = null;
}

function kTorchRelease() {
  if (K.wakeLock) { try { K.wakeLock.release(); } catch (e) { /* ignore */ } K.wakeLock = null; }
  kTorchReleaseTrack();
}

function kTorchClose() {
  const el = document.getElementById('kTorch');
  if (el) el.remove();
  kTorchRelease();
  const lcd = document.querySelector('.lcd');
  if (lcd) lcd.classList.remove('torch-on');
  K.stage = null;
  kSaverReset();
  showToast('Torch off');
}

// ---------------- Calls ----------------
K.call = { timer: null, started: 0, connected: false, name: '', number: '', incoming: false };

function kCallOpen(name, number, incoming) {
  const safeName = kHtmlEsc(String(name || 'Unknown').slice(0, 24));
  const safeNumber = kHtmlEsc(String(number || '').slice(0, 16));
  K.call = { timer: null, started: 0, connected: false, name: safeName, number: safeNumber, incoming: !!incoming };
  kStageOpen('call', `
    <div class="kStageTitle"><span>${incoming ? 'INCOMING CALL' : 'CALL'}</span><span>${K.ui.profile.toUpperCase()}</span></div>
    <div class="kStageBody">
      <div class="kCallName">${safeName}</div>
      <div class="kCallState" id="kCallState">${incoming ? 'ringing…' : 'calling…'}</div>
      <div class="kCallTimer" id="kCallTimer">00:00</div>
    </div>
    <div class="kStageFoot">
      ${incoming ? '<button class="kBtn primary" type="button" data-kact="answer">Answer</button>' : ''}
      <button class="kBtn" type="button" data-kact="hangup">End call</button>
    </div>`, () => {
    if (incoming) kPlayRingtone('beep');
    else {
      setTimeout(() => { if (K.stage === 'call') kCallConnect(); }, 1200);
    }
  });
}

function kCallConnect() {
  if (K.stage !== 'call') return;
  kStopRingtone();
  K.call.connected = true;
  K.call.started = Date.now();
  const state = document.getElementById('kCallState');
  if (state) state.textContent = 'connected';
  if (K.call.timer) clearInterval(K.call.timer);
  K.call.timer = setInterval(kCallPaint, 500);
  kBeep(880, 60);
}

function kCallPaint() {
  const t = document.getElementById('kCallTimer');
  if (t) t.textContent = kDuration(Date.now() - K.call.started).slice(0, 5);
}

function kCallAnswer() {
  if (!K.call.incoming) return;
  kCallConnect();
}

function kCallEnd() {
  const call = K.call;
  if (call && call.number) {
    kCommit((s) => {
      s.calls.unshift({ id: kId('call'), name: call.name, number: call.number, type: call.connected ? (call.incoming ? 'in' : 'out') : 'missed', at: kNow() });
    });
  }
  kStageClose();
  showToast('Call ended');
}

function kCallStopTimer() {
  if (K.call && K.call.timer) clearInterval(K.call.timer);
  if (K.call) K.call.timer = null;
  kStopRingtone();
}

// ---------------- Games ----------------
function displayGames() {
  kPush('games', 'Games');
  return render({
    content:
`Games
${K.DIV}
Snake best: ${K.ui.snakeHigh}
Guess best: ${K.ui.guessBest ? K.ui.guessBest + ' tries' : '-'}
${K.DIV}
${datasetToList([
  null,
  { title: 'Snake II', confirm: kSnakeOpen },
  { title: 'Guess the Number', confirm: kStartGuess },
  { title: 'High scores', confirm: kShowScores },
  { title: 'Back', confirm: displayHomeMenu },
])}`,
    dataset: [
      null,
      { title: 'Snake II', confirm: kSnakeOpen },
      { title: 'Guess the Number', confirm: kStartGuess },
      { title: 'High scores', confirm: kShowScores },
      { title: 'Back', confirm: displayHomeMenu },
    ],
  });
}

function kShowScores() {
  kPush('games', 'Scores');
  return render({
    content:
`High Scores
${K.DIV}
Snake II: ${K.ui.snakeHigh}
Guess: ${K.ui.guessBest ? K.ui.guessBest + ' tries' : 'not played'}
${K.DIV}
*9 Home`,
    status: 'final',
  });
}

function kStartGuess() {
  K.guess = { target: 1 + Math.floor(Math.random() * 100), tries: 0 };
  kPush('games', 'Guess');
  kGuessPrompt('I picked a number from 1 to 100.');
}

function kGuessPrompt(message) {
  return render({
    content:
`Guess the Number
${K.DIV}
${message}
Tries: ${K.guess ? K.guess.tries : 0}
Enter 1-100`,
    dataset: kHandleGuess,
    status: 'answerStandby',
  });
}

function kHandleGuess(value) {
  if (!K.guess) { displayGames(); return; }
  const n = parseInt(String(value || getLastUserInput() || '').replace(/\D/g, ''), 10);
  if (!(n >= 1 && n <= 100)) { return showError('Enter 1 to 100').then(() => kGuessPrompt('Try again.')); }
  K.guess.tries += 1;
  if (n === K.guess.target) {
    if (!K.ui.guessBest || K.guess.tries < K.ui.guessBest) { K.ui.guessBest = K.guess.tries; kSaveUi(); }
    kBeep(1500, 90);
    return render({
      content:
`You got it!
${K.DIV}
The number was ${K.guess.target}.
Tries: ${K.guess.tries}
Best: ${K.ui.guessBest}
${K.DIV}
${datasetToList([
  null,
  { title: 'Play again', confirm: kStartGuess },
  { title: 'Back to Games', confirm: displayGames },
])}`,
      dataset: [
        null,
        { title: 'Play again', confirm: kStartGuess },
        { title: 'Back to Games', confirm: displayGames },
      ],
    });
  }
  kBeep(330, 60);
  kGuessPrompt(n < K.guess.target ? 'Too low.' : 'Too high.');
}

// ---------------- Calculator ----------------
function displayCalculator() {
  kPush('calc', 'Calculator');
  K.calcActive = true;
  return kCalcPrompt('Enter an expression');
}

function kCalcPrompt(message) {
  K.calcActive = true;
  return render({
    content:
`Calculator
${K.DIV}
${message}
Use + - * / and ( )
Example: (250+50)/3`,
    dataset: kHandleCalc,
    status: 'answerStandby',
  });
}

function kEvalExpr(input) {
  const s = String(input || '').replace(/\s+/g, '');
  if (!s || !/^[0-9+\-*/().]+$/.test(s)) throw new Error('Use digits and + - * / ( ) only');
  let i = 0;
  function peek() { return s[i]; }
  function parseExpr() {
    let v = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = s[i++];
      const r = parseTerm();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }
  function parseTerm() {
    let v = parseUnary();
    while (peek() === '*' || peek() === '/') {
      const op = s[i++];
      const r = parseUnary();
      v = op === '*' ? v * r : v / r;
    }
    return v;
  }
  function parseUnary() {
    if (peek() === '+') { i++; return parseUnary(); }
    if (peek() === '-') { i++; return -parseUnary(); }
    return parsePrimary();
  }
  function parsePrimary() {
    if (peek() === '(') {
      i++;
      const v = parseExpr();
      if (s[i] !== ')') throw new Error('Missing )');
      i++;
      return v;
    }
    const m = s.slice(i).match(/^\d+(\.\d+)?/);
    if (!m) throw new Error('Unexpected symbol');
    i += m[0].length;
    return Number(m[0]);
  }
  const value = parseExpr();
  if (i !== s.length) throw new Error('Unexpected symbol');
  if (!Number.isFinite(value)) throw new Error('Cannot divide by zero');
  return Math.round(value * 1e6) / 1e6;
}

function kHandleCalc(value) {
  const expr = String(value || getLastUserInput() || '').trim();
  try {
    const result = kEvalExpr(expr);
    K.calcActive = false;
    kBeep(1200, 55);
    return render({
      content:
`Calculator
${K.DIV}
${expr}
= ${result}
${K.DIV}
${datasetToList([
  null,
  { title: 'New calculation', confirm: () => kCalcPrompt('Enter an expression') },
  { title: 'Back to Tools', confirm: displayTools },
])}`,
      dataset: [
        null,
        { title: 'New calculation', confirm: () => kCalcPrompt('Enter an expression') },
        { title: 'Back to Tools', confirm: displayTools },
      ],
    });
  } catch (e) {
    return showError(e.message || 'Invalid expression').then(() => kCalcPrompt('Try again.'));
  }
}

// ---------------- Calendar ----------------
function displayCalendar() {
  kPush('calendar', 'Calendar');
  return kDrawCalendar();
}

function kCalendarParts() {
  const base = new Date();
  const d = new Date(base.getFullYear(), base.getMonth() + K.calOffset, 1);
  return { year: d.getFullYear(), month: d.getMonth(), first: d };
}

function kCalendarText() {
  const { year, month, first } = kCalendarParts();
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const days = new Date(year, month + 1, 0).getDate();
  const start = (first.getDay() + 6) % 7; // Monday first
  const today = new Date();
  const isThisMonth = today.getFullYear() === year && today.getMonth() === month;
  let out = `${names[month]} ${year}\nMo Tu We Th Fr Sa Su\n`;
  let line = '   '.repeat(start);
  for (let d = 1; d <= days; d++) {
    const mark = isThisMonth && d === today.getDate();
    const cell = mark ? `[${kPad2(d)}]`.slice(0, 3) : kPad2(d);
    line += cell + ' ';
    if ((start + d) % 7 === 0) { out += line.trimEnd() + '\n'; line = ''; }
  }
  if (line.trim()) out += line.trimEnd() + '\n';
  return out.trimEnd();
}

function kDrawCalendar() {
  const menu = [
    null,
    { title: 'Previous month', confirm: () => { K.calOffset -= 1; kDrawCalendar(); } },
    { title: 'Next month', confirm: () => { K.calOffset += 1; kDrawCalendar(); } },
    { title: 'This month', confirm: () => { K.calOffset = 0; kDrawCalendar(); } },
    { title: 'Back to Tools', confirm: displayTools },
  ];
  return render({ content: `Calendar\n${K.DIV}\n${kCalendarText()}\n${K.DIV}\n${datasetToList(menu)}`, dataset: menu });
}

// ---------------- Alarm ----------------
function displayAlarm() {
  kPush('alarm', 'Alarm');
  const a = K.ui.alarm;
  const menu = [
    null,
    { title: a ? 'Change alarm time' : 'Set alarm', confirm: kAlarmPrompt },
    { title: `Alarm: ${a ? (a.on ? 'On' : 'Off') : 'Not set'}`, confirm: kAlarmToggle },
    { title: 'Delete alarm', confirm: kAlarmDelete },
    { title: 'Back to Tools', confirm: displayTools },
  ];
  return render({
    content:
`Alarm
${K.DIV}
${a ? `${a.time} · ${a.on ? 'On' : 'Off'}` : 'No alarm set'}
${K.DIV}
${datasetToList(menu)}`,
    dataset: menu,
  });
}

function kAlarmPrompt() {
  K.alarmEditing = true;
  return render({
    content: `Set Alarm\n${K.DIV}\nEnter time as HHMM (24h)\nExample: 0630`,
    dataset: kHandleAlarmTime,
    status: 'answerStandby',
  });
}

function kHandleAlarmTime(value) {
  const raw = String(value || getLastUserInput() || '').replace(/\D/g, '');
  if (raw.length !== 4) return showError('Enter four digits, e.g. 0630').then(kAlarmPrompt);
  const hh = Number(raw.slice(0, 2));
  const mm = Number(raw.slice(2));
  if (hh > 23 || mm > 59) return showError('Invalid time').then(kAlarmPrompt);
  K.ui.alarm = { time: `${kPad2(hh)}:${kPad2(mm)}`, on: true };
  kSaveUi();
  showToast('Alarm set');
  return kRefresh(displayAlarm);
}

function kAlarmToggle() {
  if (!K.ui.alarm) { showToast('Set an alarm first'); return kAlarmPrompt(); }
  K.ui.alarm.on = !K.ui.alarm.on;
  kSaveUi();
  showToast(K.ui.alarm.on ? 'Alarm on' : 'Alarm off');
  kRefresh(displayAlarm);
}

function kAlarmDelete() {
  K.ui.alarm = null;
  kSaveUi();
  showToast('Alarm deleted');
  kRefresh(displayAlarm);
}

function kAlarmTick() {
  const a = K.ui && K.ui.alarm;
  if (!a || !a.on || K.stage) return;
  const now = new Date();
  if (kClockString(now) !== a.time) return;
  a.on = false;
  kSaveUi();
  kAlarmRing(a.time);
}

function kAlarmRing(time) {
  kStageOpen('alarm', `
    <div class="kStageTitle"><span>ALARM</span><span>${time}</span></div>
    <div class="kStageBody">
      <div class="kAlarmIcon">⏰</div>
      <div class="kCallName">Wake up</div>
      <div class="kCallState">The 3310 never slept in.</div>
    </div>
    <div class="kStageFoot">
      <button class="kBtn primary" type="button" data-kact="stop">Stop</button>
      <button class="kBtn" type="button" data-kact="snooze">Snooze 5 min</button>
    </div>`);
  kStopRingtone();
  K.alarmRingTimer = setInterval(() => kPlayRingtone('beep'), 2200);
  kPlayRingtone('beep');
}

function kAlarmStopRing() {
  if (K.alarmRingTimer) { clearInterval(K.alarmRingTimer); K.alarmRingTimer = null; }
  kStopRingtone();
}

function kAlarmStop() {
  kAlarmStopRing();
  kStageClose();
  showToast('Alarm stopped');
}

function kAlarmSnooze() {
  const now = new Date(Date.now() + 5 * 60 * 1000);
  K.ui.alarm = { time: kClockString(now), on: true };
  kSaveUi();
  kAlarmStopRing();
  kStageClose();
  showToast('Snoozed to ' + K.ui.alarm.time);
}

// ---------------- Ringtones ----------------
function displayRingtones() {
  kPush('ringtones', 'Ringtones');
  const menu = [
    null,
    { title: 'Play Nokia tune', confirm: () => kPlayRingtone('nokia') },
    { title: 'Play Beep once', confirm: () => kPlayRingtone('beep') },
    { title: 'Play Mosquito', confirm: () => kPlayRingtone('mosquito') },
    { title: 'Play Ascend', confirm: () => kPlayRingtone('ascend') },
    { title: 'Stop sound', confirm: kStopRingtone },
    { title: 'Back to Tools', confirm: displayTools },
  ];
  return render({
    content:
`Ringtones
${K.DIV}
Default: ${kRingLabel()}
${K.DIV}
${datasetToList(menu)}`,
    dataset: menu,
  });
}

// ---------------- Messages ----------------
function displayMessages() {
  kPush('messages', 'Messages');
  const s = kState();
  const msgs = (s.messages || []).slice(0, 6);
  const menu = [null];
  msgs.forEach((m) => {
    menu.push({ title: `${m.read ? ' ' : '●'} ${m.from}: ${m.body.slice(0, 18)}`.slice(0, 34), confirm: () => displayMessageView(m.id) });
  });
  menu.push({ title: 'Write SMS', confirm: displayCompose });
  menu.push({ title: 'Mark all read', confirm: kMarkAllRead });
  menu.push({ title: 'Back', confirm: displayHomeMenu });
  return render({
    content:
`Messages
${K.DIV}
${kUnread()} unread · ${(s.messages || []).length} total
${K.DIV}
${datasetToList(menu)}`,
    dataset: menu,
  });
}

function displayMessageView(id) {
  kPush('message_view', 'Message');
  const m = kState().messages.find((x) => x.id === id);
  if (!m) { showToast('Message missing'); return displayMessages(); }
  if (!m.read) { kCommit((s) => { const x = s.messages.find((y) => y.id === id); if (x) x.read = true; }); kPaintStatus(); }
  const menu = [
    null,
    { title: 'Reply', confirm: () => kReplyPrompt(id) },
    { title: 'Delete', confirm: () => kDeleteMessage(id) },
    { title: 'Inbox', confirm: displayMessages },
  ];
  return render({
    content:
`From: ${m.from}
${m.at}
${K.DIV}
${m.body}
${K.DIV}
${datasetToList(menu)}`,
    dataset: menu,
  });
}

function kReplyPrompt(id) {
  const m = kState().messages.find((x) => x.id === id);
  if (!m) return displayMessages();
  K.replyTo = m.from;
  K.replyId = id;
  return kReplyCompose();
}

function kReplyCompose() {
  return render({
    content: `Reply to ${K.replyTo}\n${K.DIV}\nType your message`,
    dataset: kSendReply,
    status: 'answerStandby',
  });
}

function kSendReply(value) {
  const body = String(value || getLastUserInput() || '').trim();
  if (!body) return showError('Message cannot be empty').then(kReplyCompose);
  kCommit((s) => { s.sent.unshift({ id: kId('sms'), to: K.replyTo || 'unknown', body: body.slice(0, 80), at: kNow() }); });
  showToast('Message sent (demo)');
  return displayMessages();
}

function kDeleteMessage(id) {
  kCommit((s) => { s.messages = s.messages.filter((m) => m.id !== id); });
  showToast('Message deleted');
  kPaintStatus();
  return displayMessages();
}

function kMarkAllRead() {
  kCommit((s) => { s.messages.forEach((m) => { m.read = true; }); });
  showToast('All messages read');
  kPaintStatus();
  kRefresh(displayMessages);
}

function displayCompose() {
  kPush('compose', 'Write SMS');
  return render({
    content: `Write SMS\n${K.DIV}\nSend to (07...)`,
    dataset: kComposeRecipient,
    status: 'answerStandby',
  });
}

function kComposeRecipient(value) {
  const to = String(value || getLastUserInput() || '').trim().slice(0, 20);
  if (!to) return showError('Enter a recipient').then(displayCompose);
  return kComposeBody(to);
}

function kComposeBody(to) {
  return render({
    content: `Write SMS\nTo: ${to}\n${K.DIV}\nType your message`,
    dataset: (text) => kComposeSend(to, text),
    status: 'answerStandby',
  });
}

function kComposeSend(to, value) {
  const body = String(value || getLastUserInput() || '').trim();
  if (!body) return showError('Message cannot be empty').then(() => kComposeBody(to));
  kCommit((s) => { s.sent.unshift({ id: kId('sms'), to, body: body.slice(0, 80), at: kNow() }); });
  showToast('SMS queued (demo)');
  return displayMessages();
}

function kComposeTo(number) {
  const to = String(number || '').slice(0, 20);
  kPush('compose', 'Write SMS');
  return kComposeBody(to);
}

// ---------------- Contacts ----------------
function displayContacts() {
  kPush('contacts', 'Contacts');
  const s = kState();
  const list = (s.contacts || []).slice(0, 7);
  const menu = [null];
  list.forEach((c) => menu.push({ title: `${c.name} · ${c.number}`.slice(0, 30), confirm: () => displayContactView(c.id) }));
  menu.push({ title: 'Add contact', confirm: kContactPrompt });
  menu.push({ title: 'Back', confirm: displayHomeMenu });
  return render({
    content:
`Contacts
${K.DIV}
${(s.contacts || []).length} saved
${K.DIV}
${datasetToList(menu)}`,
    dataset: menu,
  });
}

function displayContactView(id) {
  kPush('contact_view', 'Contact');
  const c = kState().contacts.find((x) => x.id === id);
  if (!c) { showToast('Contact missing'); return displayContacts(); }
  const menu = [
    null,
    { title: 'Call', confirm: () => kCallOpen(c.name, c.number, false) },
    { title: 'Send SMS', confirm: () => kComposeTo(c.number) },
    { title: 'Delete contact', confirm: () => kDeleteContact(id) },
    { title: 'Contacts', confirm: displayContacts },
  ];
  return render({
    content:
`${c.name}
${c.number}
${K.DIV}
${datasetToList(menu)}`,
    dataset: menu,
  });
}

function kContactPrompt() {
  return render({
    content: `Add Contact\n${K.DIV}\nEnter: name, 0712...`,
    dataset: kHandleContact,
    status: 'answerStandby',
  });
}

function kHandleContact(value) {
  const raw = String(value || getLastUserInput() || '').trim();
  const parts = raw.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return showError('Use: name, number').then(kContactPrompt);
  const name = kAttr(parts[0], 24);
  const number = kPhone(parts.slice(1).join('').replace(/[^\d+]/g, '')).slice(0, 15);
  if (!name || number.replace(/\D/g, '').length < 7) return showError('Check the number').then(kContactPrompt);
  kCommit((s) => { s.contacts.unshift({ id: kId('ct'), name, number }); });
  showToast('Contact saved');
  return displayContacts();
}

function kDeleteContact(id) {
  kCommit((s) => { s.contacts = s.contacts.filter((c) => c.id !== id); });
  showToast('Contact deleted');
  return displayContacts();
}

// ---------------- Profiles ----------------
function displayProfiles() {
  kPush('profiles', 'Profiles');
  const menu = [
    null,
    { title: 'General', confirm: () => kSetProfile('general') },
    { title: 'Silent', confirm: () => kSetProfile('silent') },
    { title: 'Meeting', confirm: () => kSetProfile('meeting') },
    { title: 'Outdoor', confirm: () => kSetProfile('outdoor') },
    { title: 'Back', confirm: displayHomeMenu },
  ];
  return render({
    content:
`Profiles
${K.DIV}
Current: ${K.ui.profile}
Beeps: ${K.ui.beeps ? 'On' : 'Off'} · Vibrate: ${K.ui.vibrate ? 'On' : 'Off'}
${K.DIV}
${datasetToList(menu)}`,
    dataset: menu,
  });
}

function kSetProfile(profile) {
  if (!K_PROFILES.includes(profile)) return;
  K.ui.profile = profile;
  if (profile === 'silent') { K.ui.beeps = false; K.ui.vibrate = false; }
  if (profile === 'meeting') { K.ui.beeps = false; K.ui.vibrate = true; }
  if (profile === 'outdoor') { K.ui.beeps = true; K.ui.vibrate = true; }
  if (profile === 'general') { K.ui.beeps = true; K.ui.vibrate = true; }
  kSaveUi();
  kPaintStatus();
  showToast(`Profile: ${profile}`);
  kRefresh(displayProfiles);
}

// ---------------- Tools ----------------
function displayTools() {
  kPush('tools', 'Tools');
  const menu = [
    null,
    { title: 'Calculator', confirm: displayCalculator },
    { title: 'Calendar', confirm: displayCalendar },
    { title: 'Alarm', confirm: displayAlarm },
    { title: 'Stopwatch', confirm: kStopwatchOpen },
    { title: 'Torch', confirm: kTorchOpen },
    { title: 'Ringtones', confirm: displayRingtones },
    { title: 'Fake call', confirm: () => kCallOpen('Unknown caller', '', true) },
    { title: 'Solar charge', confirm: kSolarCharge },
    { title: 'Back', confirm: displayHomeMenu },
  ];
  return render({
    content:
`Tools
${K.DIV}
Battery: ${Math.round(K.battery)}%
Alarm: ${K.ui.alarm ? K.ui.alarm.time + (K.ui.alarm.on ? ' on' : ' off') : 'none'}
${K.DIV}
${datasetToList(menu)}`,
    dataset: menu,
  });
}

function kSolarCharge() {
  K.battery = Math.min(100, K.battery + 7);
  K.ui.battery = K.battery;
  kSaveUi();
  kPaintStatus();
  showToast('Charged 7%. Do not actually leave it in the sun.');
  kRefresh(displayTools);
}

// ---------------- Tailnet test card ----------------
// Connectivity is reported from location only (the page makes no network
// calls): loopback, LAN, tailnet/Funnel hostnames, or opened-as-file.
function kNetMode() {
  const h = location.hostname;
  if (location.protocol === 'file:') return 'Opened as file';
  if (h.includes('ts.net')) return 'Tailscale Funnel';
  if (h === 'localhost' || h === '127.0.0.1' || h === '') return 'Local loopback';
  if (/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return 'LAN address';
  return 'Other host';
}

// NOTE: displayTailnet() lives in kadunda_panels.js (rich test card).
// The superseded text-menu version that used to sit here was removed —
// route references above resolve to the panels implementation, which is
// loaded after this file.

// ---------------- Secret codes ----------------
function displaySecretCodes() {
  kPush('secret', 'Secret Codes');
  K.secretActive = true;
  return render({
    content:
`Secret Codes
${K.DIV}
Enter a code:
*#06#   device identity
*#3310# indestructible mode
*#9999# credit check
*#0000# firmware`,
    dataset: kHandleSecret,
    status: 'answerStandby',
  });
}

function kHandleSecret(value) {
  const code = String(value || getLastUserInput() || '').replace(/\s/g, '').toUpperCase();
  if (code === '*#06#') return kSecretShow('Device Identity', `IMEI: ${K.ui.imei}\nModel: KADUNDA 3310\nMade of: JavaScript`);
  if (code === '*#3310#') { kSetTheme('nokia'); return kSecretShow('Indestructible', 'Mode: ON\nDrop test: passed\nBattery: still 87%'); }
  if (code === '*#9999#') return kSecretShow('Credit Check', 'Balance: KES 0.00\nPlease ask your parents.\nOr try the Snake high score.');
  if (code === '*#0000#') return kSecretShow('Firmware', `KADUNDA OS ${K.ui.build}\nBuild: vanilla JS\nNo update required. Ever.`);
  return showError('Unknown code').then(displaySecretCodes);
}

function kSecretShow(title, lines) {
  K.secretActive = false;
  const menu = [
    null,
    { title: 'Another code', confirm: displaySecretCodes },
    { title: 'Back to More', confirm: displayMoreSettings },
  ];
  return render({
    content: `${title}\n${K.DIV}\n${lines}\n${K.DIV}\n${datasetToList(menu)}`,
    dataset: menu,
  });
}

// ---------------- UI setting actions ----------------
function kSetTheme(name) {
  if (!K_THEMES.includes(name)) return;
  K.ui.theme = name;
  kSaveUi();
  kApplyUi();
}

function kCycleTheme() {
  const i = K_THEMES.indexOf(K.ui.theme);
  kSetTheme(K_THEMES[(i + 1) % K_THEMES.length]);
  showToast('Theme: ' + kThemeLabel());
  kRefresh(displaySettings);
}

function kCycleWall() {
  const i = K_WALLS.indexOf(K.ui.wall);
  K.ui.wall = K_WALLS[(i + 1) % K_WALLS.length];
  kSaveUi();
  kApplyUi();
  showToast('Wallpaper: ' + kWallLabel());
  kRefresh(displaySettings);
}

function kCycleSaver() {
  const i = K_SAVERS.indexOf(K.ui.saver);
  K.ui.saver = K_SAVERS[(i + 1) % K_SAVERS.length];
  kSaveUi();
  kSaverReset();
  showToast('Screensaver: ' + kSaverLabel());
  kRefresh(displaySettings);
}

function kToggleBeeps() {
  K.ui.beeps = !K.ui.beeps;
  kSaveUi();
  showToast('Key beeps: ' + (K.ui.beeps ? 'On' : 'Off'));
  kRefresh(displaySettings);
}

function kToggleVibrate() {
  K.ui.vibrate = !K.ui.vibrate;
  kSaveUi();
  showToast('Vibration: ' + (K.ui.vibrate ? 'On' : 'Off'));
  kRefresh(displaySettings);
}

function kToggleStatus() {
  K.ui.statusBar = !K.ui.statusBar;
  kSaveUi();
  kApplyUi();
  showToast('Status bar: ' + (K.ui.statusBar ? 'On' : 'Off'));
  kRefresh(displaySettings);
}

function kCycleRingtone() {
  const i = K_RINGTONES.indexOf(K.ui.ringtone);
  K.ui.ringtone = K_RINGTONES[(i + 1) % K_RINGTONES.length];
  kSaveUi();
  showToast('Ringtone: ' + kRingLabel());
  kRefresh(displaySettings);
}

// ---------------- Key / pointer routing ----------------
function kStageKey(key) {
  if (K.stage === 'snake') return kSnakeKey(key);
  if (K.stage === 'stopwatch') return kStopwatchKey(key);
  if (K.stage === 'call') {
    if (key === 'ok' || key === 'Enter' || key === '#' || key === 'answer') {
      if (K.call.incoming && !K.call.connected) kCallAnswer();
      return true;
    }
    if (key === '*' || key === 'Escape' || key === 'back' || key === 'end' || key === 'hangup') { kCallEnd(); return true; }
    return false;
  }
  if (K.stage === 'alarm') {
    if (key === '1' || key === 'stop' || key === 'ok') { kAlarmStop(); return true; }
    if (key === '2' || key === 'snooze') { kAlarmSnooze(); return true; }
    if (key === '*' || key === 'Escape' || key === 'back') { kAlarmStop(); return true; }
    return false;
  }
  if (K.stage === 'torch') { kTorchClose(); return true; }
  return false;
}

function kBindRetroEvents() {
  if (window.APP_MODE !== 'kadunda') return;

  document.addEventListener('keydown', (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;

    // Boot, lock and rich panels own the keyboard first.
    if (window.kPanelKeyDown && window.kPanelKeyDown(e)) return;

    if (K.saverActive) { e.preventDefault(); e.stopPropagation(); kWake(); return; }

    if (document.getElementById('kLauncher')) {
      const handled = kLauncherKey(e);
      if (handled) { e.preventDefault(); e.stopPropagation(); kSaverReset(); }
      return;
    }

    if (K.stage) {
      const handled = kStageKey(e.key);
      const relevant = /^[0-9*#]$/.test(e.key) || ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape', 'Backspace', 'Delete', ' '].includes(e.key);
      if (relevant) {
        e.preventDefault();
        e.stopPropagation();
        if (handled) kSaverReset();
        return;
      }
    }

    // Calculator needs the star key as multiplication, not as a shortcut.
    if (K.calcActive && e.key === '*') {
      e.preventDefault(); e.stopPropagation();
      insertChar('*');
      kSaverReset();
      return;
    }

    // Secret codes need literal * and # in the input buffer.
    if (K.secretActive && (e.key === '*' || e.key === '#')) {
      e.preventDefault(); e.stopPropagation();
      insertChar(e.key);
      kSaverReset();
      return;
    }

    // Cardinal paging for ordinary menus.
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (window.__ussd && window.__ussd().status === 'options') {
        e.preventDefault(); e.stopPropagation();
        moveMenu(e.key === 'ArrowLeft' ? -3 : 3);
        kSaverReset();
        return;
      }
    }

    kBeep(1200, 14);
    kSaverReset();
  }, true);

  document.addEventListener('pointerdown', (e) => {
    if (K.saverActive) { e.preventDefault(); e.stopPropagation(); return; }
    kSaverReset();
    const hit = e.target.closest('.btn, .act, .sym, .kTile, .kBtn');
    if (hit) { kBeep(980, 18); kVibrate(5); }
  }, true);

  document.addEventListener('click', (e) => {
    if (window.kPanelClick && window.kPanelClick(e)) return;

    if (K.saverActive) {
      e.preventDefault();
      e.stopPropagation();
      kWake();
      return;
    }

    // Torch covers the display; any click switches it off.
    if (K.stage === 'torch') {
      const torch = document.getElementById('kTorch');
      if (torch && torch.contains(e.target)) { e.preventDefault(); e.stopPropagation(); kTorchClose(); }
      return;
    }

    const stageBtn = e.target.closest('[data-kact]');
    if (stageBtn && K.stage) {
      e.preventDefault(); e.stopPropagation();
      kStageKey(stageBtn.getAttribute('data-kact'));
      return;
    }

    const keyBtn = e.target.closest('.btn[data-key], .act[data-action]');
    if (!keyBtn) return;

    const key = keyBtn.getAttribute('data-key');
    const action = keyBtn.getAttribute('data-action');

    // A held OK already spoke the screen; do not also confirm on release.
    if (key === 'ok' && window.__keyboard && window.__keyboard.consumeHold(keyBtn)) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    if (K.stage) {
      let mapped = key || action || '';
      if (key === 'ok') mapped = 'ok';
      else if (key === 'back' || key === 'end' || key === 'menu') mapped = 'back';
      else if (action === 'menu' || action === 'back') mapped = 'back';
      e.preventDefault();
      e.stopPropagation();
      if (mapped) kStageKey(mapped);
      return;
    }

    if (document.getElementById('kLauncher')) {
      if (key === 'ok') {
        e.preventDefault(); e.stopPropagation();
        kLauncherKey({ key: 'Enter' });
        return;
      }
      if (key === 'back' || key === 'end' || key === 'menu' ||
          action === 'back' || action === 'menu') {
        e.preventDefault(); e.stopPropagation();
        displayHomeMenu();
        return;
      }
      if (/^[1-9]$/.test(key || '')) {
        e.preventDefault(); e.stopPropagation();
        K.launcherIndex = Number(key) - 1;
        kLauncherPaint();
        kLauncherOpen();
        return;
      }
      if (key === '#' || key === 'left' || key === 'right' || key === 'up' || key === 'down') {
        e.preventDefault(); e.stopPropagation();
        const map = { '#': '#', left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' };
        kLauncherKey({ key: map[key] });
        return;
      }
    }
  }, true);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { kSaverReset(); kPaintStatus(); }
  });

  window.addEventListener('online', kPaintStatus);
  window.addEventListener('offline', kPaintStatus);
}

// ---------------- Boot the retro layer ----------------
function kRetroBoot() {
  if (window.APP_MODE !== 'kadunda') return;

  kUiLoad();
  K.battery = K.ui.battery;
  kApplyUi();

  // Persist the first-run seed so the inbox/contacts survive a reload.
  try {
    if (!localStorage.getItem(K.STORE)) kSave(kState());
  } catch (e) { /* ignore */ }

  kPaintStatus();
  kPaintTicker();
  setInterval(kPaintStatus, 1000);
  setInterval(kPaintTicker, 7000);
  setInterval(kAlarmTick, 15000);
  kSaverReset();
  kBindRetroEvents();

  if (navigator.getBattery) {
    navigator.getBattery().then((b) => {
      K.battery = Math.round(b.level * 100);
      K.charging = !!b.charging;
      kPaintStatus();
      b.addEventListener('levelchange', () => { K.battery = Math.round(b.level * 100); kPaintStatus(); });
      b.addEventListener('chargingchange', () => { K.charging = !!b.charging; kPaintStatus(); });
    }).catch(() => {});
  }
}

// Run once the flow file has evaluated. The engine boots on DOMContentLoaded;
// this listener runs after it (scripts are in order) but before paint settles.
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', kRetroBoot, { once: true });
} else {
  kRetroBoot();
}

// Inspectable state for the KADUNDA test suite and for demos.
window.__kadunda = () => ({
  ui: K.ui ? { ...K.ui } : null,
  stage: K.stage,
  launcher: !!document.getElementById('kLauncher'),
  launcherIndex: K.launcherIndex,
  unread: kUnread(),
  snake: K.snake ? { score: K.snake.score, alive: K.snake.alive, paused: K.snake.paused, next: { ...K.snake.next } } : null,
  tuneName: K.tuneName || null,
  guess: K.guess ? { target: K.guess.target, tries: K.guess.tries } : null,
  battery: K.battery,
  theme: document.body.getAttribute('data-ktheme'),
  wall: document.body.getAttribute('data-kwall'),
});
window.__kadundaTest = {
  showSaver: kSaverShow,
  wake: kWake,
  closeStage: kStageClose,
  evalExpr: kEvalExpr,
  setTheme: kSetTheme,
  setProfile: kSetProfile,
  handleSecret: kHandleSecret,
};

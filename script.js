import { compliments, letter } from './content.js';

const app = document.querySelector('#app');
const appBase = new URL('.', import.meta.url);
const mediaBase = new URL('media/', appBase);
const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.avif', '.svg']);
const videoExtensions = new Set(['.mp4', '.m4v', '.webm', '.mov', '.ogv']);
const audioExtensions = new Set(['.mp3', '.m4a', '.wav', '.ogg', '.aac', '.flac', '.opus']);
const steps = [
  { path: '/', label: 'Shuruaat' },
  { path: '/letter', label: 'Letter' },
  { path: '/memories', label: 'Yaadein' },
  { path: '/surprise', label: 'Compliments' },
  { path: '/music', label: 'Music' },
  { path: '/wish', label: 'Birthday' },
];

function readSession(key, fallback) {
  try {
    const value = sessionStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

function writeSession(key, value) {
  try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* Private browsing can disable storage. */ }
}

function getProgress() {
  try {
    const value = Number(sessionStorage.getItem('misthi-progress-v3') || 0);
    return Number.isFinite(value) ? Math.max(0, value) : 0;
  }
  catch { return 0; }
}

let furthest = getProgress();
let mediaCatalog = { images: [], videos: [], audio: [] };
let burstId = 0;

function routeUrl(path) {
  if (location.protocol === 'file:') return `#${path}`;
  return new URL(path === '/' ? './' : path.slice(1), appBase).pathname;
}

function currentRoute() {
  if (location.protocol === 'file:') return (location.hash.slice(1) || '/').replace(/\/$/, '') || '/';
  let route = location.pathname;
  if (route.startsWith(appBase.pathname)) route = `/${route.slice(appBase.pathname.length)}`;
  if (route === '/index.html' || route === '/') return '/';
  return `/${route.replace(/^\/+|\/+$/g, '')}`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function extension(path) {
  const name = path.split('/').pop() || '';
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot).toLowerCase();
}

function categoryFor(path) {
  const ext = extension(path);
  if (imageExtensions.has(ext)) return 'images';
  if (videoExtensions.has(ext)) return 'videos';
  if (audioExtensions.has(ext)) return 'audio';
  return '';
}

function mediaUrl(path) {
  return new URL(String(path).split('/').map(encodeURIComponent).join('/'), mediaBase).href;
}

function sortPaths(paths) {
  return [...new Set(paths)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

async function scanDirectory(url, depth = 0, seen = new Set()) {
  if (depth > 8 || seen.has(url.href)) return [];
  seen.add(url.href);
  const response = await fetch(url.href, { cache: 'no-store' });
  if (!response.ok || !(response.headers.get('content-type') || '').includes('text/html')) return [];
  const documentFromListing = new DOMParser().parseFromString(await response.text(), 'text/html');
  const paths = [];
  for (const link of documentFromListing.querySelectorAll('a[href]')) {
    let target;
    try { target = new URL(link.getAttribute('href'), url); } catch { continue; }
    if (target.origin !== mediaBase.origin || !target.pathname.startsWith(mediaBase.pathname)) continue;
    if (target.pathname === url.pathname || target.pathname === mediaBase.pathname) continue;
    const relative = decodeURIComponent(target.pathname.slice(mediaBase.pathname.length));
    if (!relative || relative.split('/').some((part) => part === '..' || part.startsWith('.'))) continue;
    if (target.pathname.endsWith('/')) {
      try { paths.push(...await scanDirectory(target, depth + 1, seen)); } catch { /* A host may hide a nested folder. */ }
      continue;
    }
    if (categoryFor(relative)) paths.push(relative);
  }
  return paths;
}

function normalizeManifest(data) {
  const output = { images: [], videos: [], audio: [] };
  for (const category of Object.keys(output)) {
    const items = Array.isArray(data?.[category]) ? data[category] : [];
    output[category] = items.filter((item) => typeof item === 'string' && categoryFor(item) === category);
  }
  return output;
}

async function loadManifest() {
  const response = await fetch(new URL('manifest.json', mediaBase), { cache: 'no-store' });
  if (!response.ok) return { images: [], videos: [], audio: [] };
  return normalizeManifest(await response.json());
}

async function discoverMedia() {
  try {
    const found = await scanDirectory(mediaBase);
    if (found.length) {
      const output = { images: [], videos: [], audio: [] };
      for (const path of found) output[categoryFor(path)].push(path);
      for (const category of Object.keys(output)) output[category] = sortPaths(output[category]);
      return output;
    }
  } catch { /* Static hosts often turn off directory listings; use the generated manifest. */ }
  try { return await loadManifest(); }
  catch { return { images: [], videos: [], audio: [] }; }
}

function titleFromPath(path) {
  const name = path.split('/').pop() || path;
  return name.slice(0, name.length - extension(name).length).replace(/_+/g, ' ').trim();
}

function unlock(step) {
  furthest = Math.max(furthest, step);
  try { sessionStorage.setItem('misthi-progress-v3', String(furthest)); } catch { /* Storage is optional. */ }
}

function shell(step, content) {
  const activePath = currentRoute();
  const activeStep = steps.findIndex((item) => item.path === activePath);
  const journey = steps.map((item, index) => {
    const line = index > 0 ? '<span class="journey-line" aria-hidden="true"></span>' : '';
    const dotClass = `journey-dot${activeStep === index ? ' is-active' : ''}`;
    const dot = furthest >= index
      ? `<a class="${dotClass}" href="${escapeHtml(routeUrl(item.path))}" data-route="${item.path}" aria-label="${item.label} page${activeStep === index ? ', current page' : ''}" title="${item.label}">${index + 1}</a>`
      : `<span class="journey-dot journey-dot--locked" aria-label="${item.label} page, abhi locked">${index + 1}</span>`;
    return `<span class="journey-part">${line}${dot}</span>`;
  }).join('');

  return `<div class="app-page app-page--step-${step}">
    <div class="heart-background" aria-hidden="true"><span>✦</span></div>
    <div class="ambient ambient--pink" aria-hidden="true"></div><div class="ambient ambient--blue" aria-hidden="true"></div><div class="ambient ambient--lilac" aria-hidden="true"></div>
    <header class="site-header">
      <a class="brand-mark" href="${escapeHtml(routeUrl('/'))}" data-route="/" aria-label="Back to the beginning">M<span>✦</span></a>
      <p class="header-note">Bestie birthday mission <span aria-hidden="true">🎂</span></p>
      <nav class="journey" aria-label="Birthday surprise ka safar">${journey}</nav>
    </header>
    <main class="page-content">${content}</main>
    <footer class="site-footer">Aaj ka din, full tumhara <span aria-hidden="true">💌</span></footer>
  </div>`;
}

function heading(eyebrow, title, copy, emoji = '') {
  return `<div class="section-heading"><p class="eyebrow">${eyebrow}${emoji ? ` <span aria-hidden="true">${emoji}</span>` : ''}</p><h1>${title}</h1><p class="intro-copy">${copy}</p></div>`;
}

function pageActions(backText, backPath, nextText, nextPath, nextEmoji = '') {
  return `<div class="page-actions"><a class="text-link" href="${escapeHtml(routeUrl(backPath))}" data-route="${backPath}">← ${backText}</a><a class="button button--primary" href="${escapeHtml(routeUrl(nextPath))}" data-route="${nextPath}" data-unlock="${steps.findIndex((item) => item.path === nextPath)}">${nextText} ${nextEmoji ? `<span aria-hidden="true">${nextEmoji}</span>` : ''}</a></div>`;
}

function renderWelcome() {
  const content = `<section class="welcome-layout">
    <div class="welcome-copy"><p class="eyebrow"><span class="eyebrow-flower">✿</span> birthday girl ka big day</p>
      <h1>Happy birthday, <span>Misthi!</span></h1>
      <p class="intro-copy">A little birthday adventure, with cake, memories, and a few surprises. Ready? 🎁✨</p>
      <div class="answer-stage"><button class="button button--primary yes-button" data-action="say-yes">Start the surprise 💖</button><button class="button button--ghost no-button" style="left:57%;top:50%" data-action="move-no">Wait… 🙈</button></div>
    </div>
    <div class="welcome-art"><div class="cake-halo" aria-hidden="true"></div>
      <div class="cake-stage" aria-label="A layered birthday cake with candles and berries">
        <div class="cake-title-3d" aria-hidden="true">${[...'Misthi'].map((character, index) => `<span style="--letter-angle:${(index - 2.5) * 5}deg;--letter-rise:${Math.abs(index - 2.5) * 2}px">${character}</span>`).join('')}</div>
        <div class="cake-stack" aria-hidden="true">
          <div class="cake-plate"></div><div class="cake-lower"><i class="cake-cream-band"></i></div><div class="cake-upper"></div><div class="cake-icing"></div>
          <div class="cake-drips"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
          <div class="cake-pearls">${Array.from({ length: 16 }, () => '<i></i>').join('')}</div>
          <div class="cake-candles"><i></i><i></i><i></i></div>
          <div class="cake-berries">${Array.from({ length: 6 }, () => '<i><b></b></i>').join('')}</div>
        </div>
      </div>
      <p class="cake-caption">Bestie birthday mission <span aria-hidden="true">💫</span></p>
      <span class="floating-bloom bloom--one" aria-hidden="true">✿</span><span class="floating-bloom bloom--two" aria-hidden="true">✾</span><span class="floating-bloom bloom--three" aria-hidden="true">❀</span>
    </div><p class="welcome-date">aaj tumhara din hai <span aria-hidden="true">☁️</span></p>
  </section>`;
  app.innerHTML = shell(0, content);
  setupCakeDrag();
}

function renderLetter() {
  const chapters = letter.map((chapter, index) => `<section class="letter-chapter"><h2>${escapeHtml(chapter.title)}</h2>${chapter.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('')}${index < letter.length - 1 ? '<div class="letter-divider" aria-hidden="true">✿　✧　✿</div>' : ''}</section>`).join('');
  const content = `<section class="letter-page">${heading('A note from your best friend', 'A birthday note for <span>Misthi</span>', 'Some birthday wishes and best-friend appreciation. 🎂', '💌')}
    <article class="letter-paper"><div class="letter-topline"><span>meri dost Misthi,</span><span aria-hidden="true">🌷 ✨ 💗</span></div>${chapters}<p class="letter-signoff">your friend, <br /><span>your biggest cheerleader 💞</span></p></article>
    ${pageActions('back to the beginning', '/', 'Ab thodi yaadein dekhein', '/memories', '🌸')}</section>`;
  app.innerHTML = shell(1, content);
}

function renderMemories() {
  const count = Math.max(13, mediaCatalog.images.length);
  const savedPhotos = readSession('misthi-revealed-photos', []);
  const revealed = Array.isArray(savedPhotos) ? savedPhotos : [];
  const cards = Array.from({ length: count }, (_, index) => {
    const id = index + 1;
    const featured = index >= count - 3;
    const photo = mediaCatalog.images[index];
    const image = photo
      ? `<img class="memory-image" src="${escapeHtml(mediaUrl(photo))}" alt="Birthday memory ${id}" loading="lazy" data-memory-image />`
      : '<div class="memory-placeholder"><span aria-hidden="true">🌷</span></div>';
    return `<article class="memory-card${featured ? ' memory-card--featured' : ''}${revealed.includes(id) ? ' memory-card--revealed' : ''}">
      <div class="memory-image-wrap">${image}${revealed.includes(id) ? '' : `<button class="memory-cover" data-action="reveal-photo" data-photo="${id}" aria-label="Reveal Birthday memory ${id}"><span class="cover-envelope" aria-hidden="true">💌</span><span class="cover-glint" aria-hidden="true">✦</span></button>`}</div>
      <p class="memory-label">${featured ? 'ek khaas pal' : `chhoti si yaad ${String(id).padStart(2, '0')}`} <span aria-hidden="true">${featured ? '💗' : '✿'}</span></p>
    </article>`;
  }).join('');
  const content = `<section class="memories-page">${heading('dil ke paas rakhi chhoti baatein', 'Our <span>greatest hits</span>', 'A few favourite moments from our friendship. 🌷', '🧸')}
    <div class="memory-grid">${cards}</div>${pageActions('apne letter par wapas', '/letter', 'Ab kuch pyaari baatein', '/surprise', '🎀')}</section>`;
  app.innerHTML = shell(2, content);
}

function validRevealedCompliments() {
  const stored = readSession('misthi-compliments-v3', []);
  return Array.isArray(stored) ? [...new Set(stored.filter((item) => Number.isInteger(item) && item >= 0 && item < compliments.length))] : [];
}

function renderCompliments() {
  const revealed = validRevealedCompliments();
  const blooms = compliments.map((compliment, index) => {
    const open = revealed.includes(index);
    const icon = open ? ['🌷', '🌸', '🌼', '💐'][index % 4] : ['✿', '❀', '✾', '✽'][index % 4];
    return `<button class="compliment-bloom${open ? ' is-open' : ''}" data-action="reveal-compliment" data-compliment="${index}" aria-label="${open ? escapeHtml(compliment) : `Compliment ${index + 1} kholo`}" aria-pressed="${open}"><span class="bloom-icon" aria-hidden="true">${icon}</span>${open ? `<span class="bloom-message">${escapeHtml(compliment)}</span>` : `<span class="bloom-number">${String(index + 1).padStart(2, '0')}</span>`}</button>`;
  }).join('');
  const next = revealed.length >= compliments.length
    ? `<a class="button button--primary" href="${escapeHtml(routeUrl('/music'))}" data-route="/music" data-unlock="4">Ab thoda musical magic ho jaaye <span aria-hidden="true">🎶</span></a>`
    : `<p class="unlock-note">${revealed.length}/${compliments.length} blooms khul gaye · baaki bhi dekh sakti ho 🌷</p>`;
  const content = `<section class="surprise-page">${heading('Bestie appreciation wall', '30 reasons <span>you’re an awesome friend</span>', 'Thirty things your friends appreciate about you. 💗', '🌸')}
    <div class="compliment-garden">${blooms}</div><div class="unlock-row" id="unlock-row">${next}</div>
    <div class="page-actions"><a class="text-link" href="${escapeHtml(routeUrl('/memories'))}" data-route="/memories">← yaadon ke garden mein wapas</a><span class="page-note">${revealed.length}/30 pyaari baatein</span></div></section>`;
  app.innerHTML = shell(3, content);
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '0:00';
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

function renderMusic() {
  const songs = mediaCatalog.audio.map((src) => ({ src, title: titleFromPath(src) }));
  const rows = songs.map((song, index) => `<li><button class="song-row${index === 0 ? ' is-current' : ''}" data-action="select-song" data-song="${index}"><span class="song-index">${String(index + 1).padStart(2, '0')}</span><span class="song-name">${escapeHtml(song.title)}</span><span class="song-note">${index === 0 ? '♪ playing' : 'play song ♡'}</span></button></li>`).join('');
  const empty = '<div class="playlist-empty"><span aria-hidden="true">🎵</span><p>Abhi playlist khaamosh hai, lekin yeh pal tumhare liye tayyaar hai. 💌</p></div>';
  const content = `<section class="music-page">${heading('a little musical magic', 'Kuch tumhare, <span>kuch mere</span>', 'Some of your favourites, some of mine, aur shayad kuch aise songs jo hum dono ko pasand hain. 🎶', '🎧')}
    <section class="music-player glass-panel" aria-label="Birthday playlist player"><div class="record-art" aria-hidden="true"><span>♫</span><i></i></div><div class="player-details">
      <p class="panel-kicker">hamari birthday playlist</p><h2 id="song-title">${escapeHtml(songs[0]?.title || 'Songs tumhare aane ka wait kar rahe hain')}</h2><p class="player-subtitle" id="song-subtitle">${songs.length ? `1 of ${songs.length} · dil se, tumhare liye` : ''}</p>
      <audio id="birthday-audio" preload="metadata"${songs[0] ? ` src="${escapeHtml(mediaUrl(songs[0].src))}"` : ''}></audio>
      <div class="player-seek-row"><span id="audio-current">0:00</span><input aria-label="Song mein aage peeche jao" id="audio-seek" type="range" min="0" max="1" value="0"><span id="audio-duration">0:00</span></div>
      <div class="player-controls"><button class="round-control" data-action="previous-song" aria-label="Pichhla gaana"${songs.length < 2 ? ' disabled' : ' disabled'}>↶</button><button class="round-control round-control--play" data-action="toggle-audio" aria-label="Play song"${songs.length ? '' : ' disabled'}>▶</button><button class="round-control" data-action="next-song" aria-label="Agla gaana"${songs.length < 2 ? ' disabled' : ''}>↷</button><label class="volume-control" aria-label="Volume"><span aria-hidden="true">♪</span><input type="range" min="0" max="1" step=".05" value=".8" id="audio-volume"></label></div>
    </div></section>
    <section class="playlist-panel glass-panel" aria-labelledby="playlist-title"><div class="playlist-heading"><div><p class="panel-kicker">songs jo humare hain</p><h2 id="playlist-title">The little playlist</h2></div><span class="playlist-count">${songs.length} songs <span aria-hidden="true">💿</span></span></div>${songs.length ? `<ol class="song-list">${rows}</ol>` : empty}</section>
    ${pageActions('compliments ke garden mein', '/surprise', 'Ab birthday wish ke liye chalo', '/wish', '💝')}</section>`;
  app.innerHTML = shell(4, content);
  setupAudio(songs);
}

function setupAudio(songs) {
  const audio = document.querySelector('#birthday-audio');
  if (!audio) return;
  let track = 0;
  const playButton = document.querySelector('[data-action="toggle-audio"]');
  const previous = document.querySelector('[data-action="previous-song"]');
  const next = document.querySelector('[data-action="next-song"]');
  const seek = document.querySelector('#audio-seek');
  const refresh = () => {
    document.querySelector('#audio-current').textContent = formatTime(audio.currentTime || 0);
    document.querySelector('#audio-duration').textContent = formatTime(audio.duration || 0);
    seek.max = String(audio.duration || 1);
    seek.value = String(Math.min(audio.currentTime || 0, audio.duration || 0));
    playButton.textContent = audio.paused ? '▶' : 'Ⅱ';
    playButton.setAttribute('aria-label', audio.paused ? 'Play song' : 'Pause song');
    previous.disabled = track === 0;
    next.disabled = track >= songs.length - 1;
    document.querySelectorAll('.song-row').forEach((row, rowIndex) => {
      row.querySelector('.song-note').textContent = rowIndex === track && !audio.paused ? '♪ playing' : 'play song ♡';
    });
  };
  const selectTrack = (index, autoplay = false) => {
    if (!songs.length) return;
    track = Math.max(0, Math.min(index, songs.length - 1));
    audio.pause();
    audio.src = mediaUrl(songs[track].src);
    audio.load();
    document.querySelector('#song-title').textContent = songs[track].title;
    document.querySelector('#song-subtitle').textContent = `${track + 1} of ${songs.length} · dil se, tumhare liye`;
    document.querySelectorAll('.song-row').forEach((row, rowIndex) => {
      row.classList.toggle('is-current', rowIndex === track);
      row.querySelector('.song-note').textContent = rowIndex === track ? '♪ playing' : 'play song ♡';
    });
    refresh();
    if (autoplay) audio.play().catch(() => {});
  };
  activeSongChange = (direction, exactIndex) => selectTrack(exactIndex === undefined ? track + direction : exactIndex);
  audio.volume = .8;
  audio.addEventListener('timeupdate', refresh);
  audio.addEventListener('loadedmetadata', refresh);
  audio.addEventListener('play', refresh);
  audio.addEventListener('pause', refresh);
  audio.addEventListener('ended', () => { if (track < songs.length - 1) selectTrack(track + 1); else refresh(); });
  seek.addEventListener('input', () => { audio.currentTime = Number(seek.value); });
  document.querySelector('#audio-volume').addEventListener('input', (event) => { audio.volume = Number(event.target.value); });
  refresh();
}

function renderFinale() {
  const video = mediaCatalog.videos[0];
  const content = `<section class="finale-page"><div class="finale-confetti" aria-hidden="true">✦　✿　✧　♡　✦　✿</div>
    <div class="section-heading finale-heading"><p class="eyebrow">17 December · birthday mode <span aria-hidden="true">🎂</span></p><h1>Happy birthday, <span>Misthi!</span></h1><p class="intro-copy">Hope your year brings good people, great stories, and lots of reasons to laugh. 🥳🌷</p></div>
    <div class="finale-columns"><article class="wish-card glass-panel"><span class="wish-icon" aria-hidden="true">🌙</span><p class="panel-kicker">A birthday wish from your friend</p><h2>Here’s to your next trip around the sun</h2><p>May this year bring you good laughs, new things to try, kind people, and a few excellent surprises. Keep chasing the ideas that make you excited. 🎁✨</p><p class="wish-script">Keep being your brilliant self <span aria-hidden="true">💫</span></p></article>
      <article class="confession-card glass-panel"><span class="wish-icon" aria-hidden="true">💌</span><p class="panel-kicker">A best-friend shout-out</p><h2>A thing I appreciate</h2><p>Our ridiculous jokes, random chats, and the way you show up for your friends are all pretty great. Thanks for being such a solid friend, Misthi. 💗</p><p class="wish-script">Bestie status: permanent <span aria-hidden="true">🥹💞</span></p></article></div>
    <section class="video-section" aria-labelledby="video-title"><div class="video-copy"><div><p class="panel-kicker">A birthday video <span aria-hidden="true">🎥</span></p><h2 id="video-title">A birthday message</h2></div></div>
      <div class="video-frame" id="video-frame"><div class="video-placeholder" id="video-placeholder"><span class="video-play" aria-hidden="true">▶</span><strong id="video-placeholder-title">${video ? 'Tumhare liye ek chhota sa message' : 'Ek chhota sa video message'}</strong></div>
        <video class="birthday-video" id="birthday-video" playsinline preload="metadata"${video ? ` src="${escapeHtml(mediaUrl(video))}"` : ''} aria-label="Misthi ke liye birthday video"></video>
        <div class="video-controls" id="video-controls" hidden><button class="video-control-button" data-action="toggle-video" aria-label="Video chalao">▶</button><span id="video-current">0:00</span><input aria-label="Video mein aage peeche jao" id="video-seek" type="range" min="0" max="1" value="0"><span id="video-duration">0:00</span><button class="video-control-button" data-action="toggle-mute" aria-label="Video mute karo">♪</button><input class="video-volume" aria-label="Video ka volume" id="video-volume" type="range" min="0" max="1" step=".05" value=".8"><button class="video-control-button" data-action="fullscreen-video" aria-label="Video fullscreen mein dekho">⛶</button></div>
      </div>
    </section><div class="finale-end">More laughs, more memories, always <span aria-hidden="true">🎂💖🌷</span></div>
    <div class="page-actions page-actions--center"><a class="text-link" href="${escapeHtml(routeUrl('/memories'))}" data-route="/memories">Back to our memories ↗</a></div></section>`;
  app.innerHTML = shell(5, content);
  setupVideo();
}

function setupVideo() {
  const video = document.querySelector('#birthday-video');
  const frame = document.querySelector('#video-frame');
  const placeholder = document.querySelector('#video-placeholder');
  const controls = document.querySelector('#video-controls');
  const seek = document.querySelector('#video-seek');
  if (!video || !mediaCatalog.videos.length) return;
  video.volume = .8;
  const refresh = () => {
    document.querySelector('#video-current').textContent = formatTime(video.currentTime || 0);
    document.querySelector('#video-duration').textContent = formatTime(video.duration || 0);
    seek.max = String(video.duration || 1);
    seek.value = String(Math.min(video.currentTime || 0, video.duration || 0));
    const button = document.querySelector('[data-action="toggle-video"]');
    button.textContent = video.paused ? '▶' : 'Ⅱ';
    button.setAttribute('aria-label', video.paused ? 'Video chalao' : 'Video pause karo');
  };
  video.addEventListener('canplay', () => { placeholder.hidden = true; controls.hidden = false; frame.classList.add('video-frame--ready'); refresh(); });
  video.addEventListener('error', () => { placeholder.hidden = false; controls.hidden = true; frame.classList.remove('video-frame--ready'); document.querySelector('#video-placeholder-title').textContent = 'Ek chhota sa video message'; });
  video.addEventListener('timeupdate', refresh);
  video.addEventListener('loadedmetadata', refresh);
  video.addEventListener('play', refresh);
  video.addEventListener('pause', refresh);
  seek.addEventListener('input', () => { video.currentTime = Number(seek.value); });
  document.querySelector('#video-volume').addEventListener('input', (event) => { video.volume = Number(event.target.value); });
}

function renderNotFound() {
  const content = `<section class="not-found"><p class="eyebrow">lagta hai galat raasta aa gaya 🌷</p><h1>Chalo shuruaat par wapas chalein.</h1><a class="button button--primary" href="${escapeHtml(routeUrl('/'))}" data-route="/">Surprise phir se shuru karo</a></section>`;
  app.innerHTML = shell(0, content);
}

function render() {
  const route = currentRoute();
  activeSongChange = null;
  const step = steps.findIndex((item) => item.path === route);
  if (step > furthest) {
    navigate('/', true);
    return;
  }
  switch (route) {
    case '/': renderWelcome(); break;
    case '/letter': renderLetter(); break;
    case '/memories': renderMemories(); break;
    case '/surprise': renderCompliments(); break;
    case '/music': renderMusic(); break;
    case '/wish': renderFinale(); break;
    default: renderNotFound();
  }
}

function navigate(path, replace = false) {
  const destination = routeUrl(path);
  history[replace ? 'replaceState' : 'pushState']({}, '', destination);
  render();
  window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

function moveNo(button) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const positions = [{ left: '12%', top: '18%' }, { left: '72%', top: '12%' }, { left: '45%', top: '78%' }, { left: '5%', top: '72%' }, { left: '76%', top: '70%' }, { left: '37%', top: '10%' }];
  const position = positions[Math.floor(Math.random() * positions.length)];
  button.style.left = position.left;
  button.style.top = position.top;
}

function revealPhoto(button) {
  const id = Number(button.dataset.photo);
  const revealed = readSession('misthi-revealed-photos', []);
  const saved = Array.isArray(revealed) ? revealed : [];
  if (!saved.includes(id)) saved.push(id);
  writeSession('misthi-revealed-photos', saved);
  button.closest('.memory-card')?.classList.add('memory-card--revealed');
  button.remove();
}

function revealCompliment(button) {
  const index = Number(button.dataset.compliment);
  const revealed = validRevealedCompliments();
  if (!revealed.includes(index)) revealed.push(index);
  writeSession('misthi-compliments-v3', revealed);
  const message = compliments[index];
  button.classList.add('is-open');
  button.setAttribute('aria-label', message);
  button.setAttribute('aria-pressed', 'true');
  button.innerHTML = `<span class="bloom-icon" aria-hidden="true">${['🌷', '🌸', '🌼', '💐'][index % 4]}</span><span class="bloom-message">${escapeHtml(message)}</span>`;
  const count = revealed.length;
  const unlockRow = document.querySelector('#unlock-row');
  if (unlockRow) unlockRow.innerHTML = count >= compliments.length
    ? `<a class="button button--primary" href="${escapeHtml(routeUrl('/music'))}" data-route="/music" data-unlock="4">Ab thoda musical magic ho jaaye <span aria-hidden="true">🎶</span></a>`
    : `<p class="unlock-note">${count}/${compliments.length} blooms khul gaye · baaki bhi dekh sakti ho 🌷</p>`;
  const note = document.querySelector('.page-note');
  if (note) note.textContent = `${count}/30 pyaari baatein`;
}

function sparkle() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const host = document.createElement('div');
  host.className = 'comet-field';
  host.setAttribute('aria-hidden', 'true');
  for (let index = 0; index < 7; index += 1) {
    const comet = document.createElement('i');
    comet.className = 'comet';
    comet.style.setProperty('--delay', `${index * 65}ms`);
    comet.style.setProperty('--offset', `${(index % 4) * 6}vh`);
    comet.style.setProperty('--duration', `${820 + (index % 3) * 140}ms`);
    host.append(comet);
  }
  document.body.append(host);
  window.setTimeout(() => host.remove(), 1500);
}

function setupCakeDrag() {
  const stage = document.querySelector('.cake-stage');
  const cake = document.querySelector('.cake-stack');
  if (!stage || !cake) return;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let rotateY = 0;
  let rotateX = 0;
  stage.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    rotateY += (event.clientX - lastX) * .7;
    rotateX = Math.max(-18, Math.min(18, rotateX + (event.clientY - lastY) * .45));
    lastX = event.clientX;
    lastY = event.clientY;
    cake.style.setProperty('--cake-y', `${rotateY}deg`);
    cake.style.setProperty('--cake-x', `${rotateX}deg`);
  });
  stage.addEventListener('pointerup', () => { dragging = false; });
  stage.addEventListener('pointercancel', () => { dragging = false; });
}

document.addEventListener('click', (event) => {
  if (event.target.closest('button:not(:disabled), a.button')) sparkle();
  const link = event.target.closest('a[data-route]');
  if (link) {
    event.preventDefault();
    const path = link.dataset.route;
    if (link.dataset.unlock) unlock(Number(link.dataset.unlock));
    navigate(path);
    return;
  }
  const action = event.target.closest('[data-action]');
  if (!action || action.disabled) return;
  switch (action.dataset.action) {
    case 'say-yes': unlock(1); navigate('/letter'); break;
    case 'move-no': moveNo(action); break;
    case 'reveal-photo': revealPhoto(action); break;
    case 'reveal-compliment': revealCompliment(action); break;
    case 'toggle-audio': {
      const audio = document.querySelector('#birthday-audio');
      if (audio?.paused) audio.play().catch(() => {}); else audio?.pause();
      break;
    }
    case 'previous-song': changeSong(-1); break;
    case 'next-song': changeSong(1); break;
    case 'select-song': selectSong(Number(action.dataset.song)); break;
    case 'toggle-video': toggleVideo(); break;
    case 'toggle-mute': toggleMute(action); break;
    case 'fullscreen-video': document.querySelector('#birthday-video')?.requestFullscreen?.(); break;
  }
});

document.addEventListener('pointerover', (event) => {
  const button = event.target.closest('[data-action="move-no"]');
  if (button && !button.contains(event.relatedTarget)) moveNo(button);
});

document.addEventListener('pointerdown', (event) => {
  const button = event.target.closest('[data-action="move-no"]');
  if (button && event.pointerType !== 'mouse') moveNo(button);
});

let activeSongChange = null;
function changeSong(direction) { activeSongChange?.(direction); }
function selectSong(index) { activeSongChange?.(0, index); }
function toggleVideo() {
  const video = document.querySelector('#birthday-video');
  if (!video) return;
  if (video.paused) video.play().catch(() => {}); else video.pause();
}
function toggleMute(button) {
  const video = document.querySelector('#birthday-video');
  if (!video) return;
  video.muted = !video.muted;
  button.textContent = video.muted ? '×' : '♪';
  button.setAttribute('aria-label', video.muted ? 'Video unmute karo' : 'Video mute karo');
}

window.addEventListener('popstate', render);
window.addEventListener('hashchange', render);

document.addEventListener('error', (event) => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement) || !image.matches('[data-memory-image]')) return;
  const placeholder = document.createElement('div');
  placeholder.className = 'memory-placeholder';
  placeholder.innerHTML = '<span aria-hidden="true">🌷</span>';
  image.replaceWith(placeholder);
}, true);

function firstRender() {
  if (location.protocol !== 'file:' && location.pathname === appBase.pathname.slice(0, -1)) {
    history.replaceState({}, '', routeUrl('/'));
  }
  render();
}

firstRender();
discoverMedia().then((catalog) => {
  mediaCatalog = {
    images: sortPaths(catalog.images),
    videos: sortPaths(catalog.videos),
    audio: sortPaths(catalog.audio),
  };
  if (currentRoute() === '/memories' || currentRoute() === '/music' || currentRoute() === '/wish') render();
});


// main.js — game flow for THE CLOCKWORK GREENHOUSE.
//
// Twin glasshouses grow apart overnight: blooms open, bees drift, watering
// cans wander between the gardener's two rounds. Thirty houses, fifteen
// differences each, ten kinds of change, three hints a house. Click either
// picture to ring a difference on both; wrong guesses cost time and score;
// fast finds build a combo multiplier.

import { HOUSES, DIFFS_PER_HOUSE, HINTS_PER_HOUSE, PANEL_W, PANEL_H } from './world.js';
import { drawPanel } from './render.js';

const $ = (id) => document.getElementById(id);
const cvLeft = $('cvLeft');
const cvRight = $('cvRight');
const ctxLeft = cvLeft.getContext('2d');
const ctxRight = cvRight.getContext('2d');
// Canvases are 900x750 backing pixels for a 600x500 logical panel.
const SCALE = cvLeft.width / PANEL_W;

const KIND_LABEL = {
  colour: 'a colour changed', missing: 'something vanished', added: 'something appeared',
  moved: 'something wandered', size: 'something grew or shrank', flip: 'something turned around',
  count: 'the flower count changed', label: 'a label was repainted', clock: 'the clock jumped',
  bloom: 'blooms opened or closed',
};

// ---- persistent progress: unlocked houses, stars, best score ----
const SAVE_KEY = 'clockwork-greenhouse-v1';
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* private mode: play without saving */ }
  return { unlocked: 1, stars: {}, best: 0 };
}
const save = loadSave();
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ }
}

// ---- sound: tiny WebAudio chimes, no files ----
let audio = null;
let muted = false;
function tone(freq, dur, type, gain, when) {
  if (muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const t = audio.currentTime + (when || 0);
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(audio.destination);
    osc.start(t);
    osc.stop(t + dur);
  } catch { /* sound is decoration, never a blocker */ }
}
const sfx = {
  find(combo) { tone(660 + combo * 60, 0.16, 'sine', 0.14); tone(990 + combo * 60, 0.22, 'sine', 0.1, 0.07); },
  wrong() { tone(160, 0.22, 'sawtooth', 0.07); },
  hint() { tone(880, 0.14, 'triangle', 0.1); tone(1174, 0.2, 'triangle', 0.09, 0.1); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.13, i * 0.13)); },
  click() { tone(440, 0.06, 'sine', 0.05); },
};

// ---- state ----
const state = {
  houseIndex: 0,
  found: new Set(),
  hintsLeft: HINTS_PER_HOUSE,
  hintId: null,
  hintUntil: 0,
  score: 0,
  combo: 1,
  lastFindAt: 0,
  elapsed: 0, // seconds on the clock, penalties included
  penalty: 0,
  mistakes: 0,
  playing: true,
  paused: false,
  finished: false,
  wrong: null,
  floaters: [],
  sparkles: [],
  cursor: { side: 'right', x: 300, y: 250, visible: false },
  startedAt: performance.now(),
  frozenAt: null,
};

function house() { return HOUSES[state.houseIndex]; }

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function message(text) { $('message').textContent = text; }

function refreshHud() {
  const remaining = DIFFS_PER_HOUSE - state.found.size;
  $('remainingVal').textContent = String(remaining);
  $('foundVal').textContent = `${state.found.size} / ${DIFFS_PER_HOUSE}`;
  $('timerVal').textContent = fmtTime(state.elapsed);
  $('scoreVal').textContent = String(state.score);
  $('comboVal').innerHTML = `&times;${state.combo}`;
  $('btnHint').innerHTML = `&#128161; Hint &times;${state.hintsLeft}`;
  $('btnHint').disabled = state.hintsLeft <= 0 || state.finished;
  const dots = $('dots').children;
  for (let i = 0; i < dots.length; i++) dots[i].className = 'dot' + (i < state.found.size ? ' on' : '');
}

function buildDots() {
  const box = $('dots');
  box.innerHTML = '';
  for (let i = 0; i < DIFFS_PER_HOUSE; i++) {
    const d = document.createElement('div');
    d.className = 'dot';
    box.appendChild(d);
  }
}

// ---- overlays: map, help, pause, house complete ----
function showOverlay(html) {
  $('overlayCard').innerHTML = html;
  $('overlay').classList.add('show');
}
function hideOverlay() { $('overlay').classList.remove('show'); }
function overlayOpen() { return $('overlay').classList.contains('show'); }

function showMap() {
  const cards = HOUSES.map((h, i) => {
    const locked = i >= save.unlocked;
    const stars = save.stars[i] || 0;
    const starText = locked ? '&#128274; locked' : ('&#9733;'.repeat(stars) + '&#9734;'.repeat(3 - stars));
    return `<button class="houseCard${locked ? ' locked' : ''}${i === state.houseIndex ? ' current' : ''}" data-house="${i}" ${locked ? 'disabled' : ''}>
      <span class="num">${i + 1} &middot; ${h.season.replace(' round', '').toUpperCase()}</span>
      <span class="nm">${h.name}</span>
      <span class="st">${starText}</span>
    </button>`;
  }).join('');
  const cleared = Object.keys(save.stars).length;
  showOverlay(`
    <h2>The thirty glasshouses</h2>
    <p><b>15 differences</b> a house, <b>10 kinds of change</b>, 450 in all.
    Cleared: <b>${cleared} / 30</b>${save.best ? ` &middot; best score <b>${save.best}</b>` : ''} &mdash; clear a house to unlock the next.</p>
    <div id="mapGrid">${cards}</div>
    <div class="row"><button id="ovClose">Back to the glasshouse</button></div>`);
  $('ovClose').onclick = () => { hideOverlay(); sfx.click(); };
  document.querySelectorAll('.houseCard:not(.locked)').forEach((el) => {
    el.onclick = () => { startHouse(Number(el.dataset.house)); hideOverlay(); };
  });
}

function showHelp() {
  const kinds = Object.values(KIND_LABEL).map((k) => `<span>${k}</span>`).join('');
  showOverlay(`
    <h2>How to play</h2>
    <p>The gardener walks each glasshouse twice. Between the <b>first round</b> and the
    <b>second round</b> the clockwork night rearranges exactly <b>15 things</b>.
    Click a difference in <b>either</b> picture to ring it on both.</p>
    <p>Finds in quick succession build your <b>combo multiplier</b>. A wrong click costs
    <b>50 points and 5 seconds</b>. You have <b>3 hints</b> a house &mdash; a hint rings one
    remaining difference in amber. Clear all 15 to unlock the next of the
    <b>30 glasshouses</b> (450 differences in all).</p>
    <div class="kinds">${kinds}</div>
    <p>Keyboard: <b>arrow keys</b> move the blue ring (Tab switches picture),
    <b>Enter</b> marks, <b>H</b> hint, <b>P</b> pause, <b>R</b> restart, <b>N</b> next house,
    <b>M</b> map.</p>
    <div class="row"><button id="ovClose">Start spotting</button></div>`);
  $('ovClose').onclick = () => { hideOverlay(); sfx.click(); };
}

function showPause() {
  showOverlay(`
    <h2>Paused</h2>
    <p>The clockwork holds its breath in <b>${house().name}</b> &mdash;
    ${DIFFS_PER_HOUSE - state.found.size} differences still hiding.</p>
    <div class="row">
      <button id="ovResume">Resume</button>
      <button id="ovRestart" class="ghost" style="color:#3c3220;border-color:#8a744a">Restart house</button>
      <button id="ovMap" class="ghost" style="color:#3c3220;border-color:#8a744a">House map</button>
    </div>`);
  $('ovResume').onclick = () => togglePause(false);
  $('ovRestart').onclick = () => { togglePause(false); startHouse(state.houseIndex); };
  $('ovMap').onclick = () => { state.paused = false; showMap(); };
}

function starsFor() {
  if (state.mistakes === 0 && state.elapsed < 240) return 3;
  if (state.mistakes <= 3 && state.elapsed < 420) return 2;
  return 1;
}

function finishHouse() {
  state.finished = true;
  state.playing = false;
  const stars = starsFor();
  const bonus = Math.max(0, 600 - Math.floor(state.elapsed)) + state.hintsLeft * 75;
  state.score += bonus;
  save.stars[state.houseIndex] = Math.max(save.stars[state.houseIndex] || 0, stars);
  save.unlocked = Math.max(save.unlocked, Math.min(HOUSES.length, state.houseIndex + 2));
  save.best = Math.max(save.best, state.score);
  persist();
  refreshHud();
  sfx.win();
  const last = state.houseIndex === HOUSES.length - 1;
  showOverlay(`
    <h2>${house().name} &mdash; every change found!</h2>
    <div class="stars">${'&#9733;'.repeat(stars)}${'&#9734;'.repeat(3 - stars)}</div>
    <p>All <b>15 differences</b> ringed in <b>${fmtTime(state.elapsed)}</b> with
    ${state.mistakes} wrong ${state.mistakes === 1 ? 'guess' : 'guesses'} and
    ${state.hintsLeft} ${state.hintsLeft === 1 ? 'hint' : 'hints'} to spare.
    Time bonus <b>+${bonus}</b> &middot; house score <b>${state.score}</b>.</p>
    <p>${last ? 'That was the last of the thirty glasshouses &mdash; the whole clockwork garden is yours.' : `Next: <b>${HOUSES[state.houseIndex + 1].name}</b> is unlocked.`}</p>
    <div class="row">
      ${last ? '' : '<button id="ovNext">Next glasshouse &rarr;</button>'}
      <button id="ovReplay" class="ghost" style="color:#3c3220;border-color:#8a744a">Replay this house</button>
      <button id="ovMap" class="ghost" style="color:#3c3220;border-color:#8a744a">House map</button>
    </div>`);
  if (!last) $('ovNext').onclick = () => { hideOverlay(); startHouse(state.houseIndex + 1); };
  $('ovReplay').onclick = () => { hideOverlay(); startHouse(state.houseIndex); };
  $('ovMap').onclick = () => showMap();
}

// ---- house lifecycle ----
function startHouse(index) {
  state.houseIndex = Math.max(0, Math.min(HOUSES.length - 1, index));
  state.found = new Set();
  state.hintsLeft = HINTS_PER_HOUSE;
  state.hintId = null;
  state.score = 0;
  state.combo = 1;
  state.lastFindAt = 0;
  state.elapsed = 0;
  state.penalty = 0;
  state.mistakes = 0;
  state.playing = true;
  state.paused = false;
  state.finished = false;
  state.wrong = null;
  state.floaters = [];
  state.sparkles = [];
  state.startedAt = performance.now();
  const h = house();
  $('houseLabel').innerHTML = `House ${state.houseIndex + 1} of 30 &middot; <b>${h.name}</b>`;
  $('seasonLabel').textContent = `${h.season} · 15 differences · 10 kinds of change`;
  message('Fifteen things changed overnight. Click a difference in either picture.');
  buildDots();
  refreshHud();
}

// ---- marking a difference ----
function diffAt(x, y) {
  // Nearest unfound difference whose ring covers the point. Moved objects
  // can be clicked at either their old or their new spot.
  let best = null;
  let bestDist = Infinity;
  for (const d of house().diffs) {
    if (state.found.has(d.id)) continue;
    const spots = [[d.x, d.y]];
    if (d.x2 !== undefined) spots.push([d.x2, d.y2]);
    for (const [sx, sy] of spots) {
      const dist = Math.hypot(sx - x, sy - y);
      if (dist <= d.r && dist < bestDist) { best = d; bestDist = dist; }
    }
  }
  return best;
}

function mark(side, x, y) {
  if (!state.playing || state.paused || state.finished || overlayOpen()) return false;
  const now = performance.now();
  const d = diffAt(x, y);
  if (!d) {
    state.mistakes += 1;
    state.combo = 1;
    state.score = Math.max(0, state.score - 50);
    state.penalty += 5;
    state.wrong = { side, x, y, at: now };
    const box = side === 'left' ? $('boxLeft') : $('boxRight');
    box.classList.remove('shake');
    void box.offsetWidth;
    box.classList.add('shake');
    message('Nothing changed there — 50 points and 5 seconds lost.');
    sfx.wrong();
    refreshHud();
    return false;
  }
  state.found.add(d.id);
  if (state.hintId === d.id) state.hintId = null;
  // Combo: a find within eight seconds of the last one raises the stakes.
  state.combo = now - state.lastFindAt < 8000 && state.lastFindAt > 0
    ? Math.min(5, state.combo + 1) : 1;
  state.lastFindAt = now;
  const gained = 100 * state.combo;
  state.score += gained;
  const fx = side === 'right' && d.x2 !== undefined ? d.x2 : d.x;
  const fy = side === 'right' && d.y2 !== undefined ? d.y2 : d.y;
  state.floaters.push({ side, x: fx, y: fy, text: `+${gained}`, at: now });
  state.sparkles.push({ side, x: fx, y: fy, at: now, seed: d.id * 1.7 });
  const left = DIFFS_PER_HOUSE - state.found.size;
  message(left === 0 ? 'That was the last one!' : `Found — ${KIND_LABEL[d.kind]}. ${left} still hiding.`);
  sfx.find(state.combo);
  refreshHud();
  if (left === 0) setTimeout(finishHouse, 650);
  return true;
}

function useHint() {
  if (!state.playing || state.paused || state.finished || overlayOpen()) return false;
  if (state.hintsLeft <= 0) { message('No hints left in this house.'); return false; }
  const remaining = house().diffs.filter((d) => !state.found.has(d.id));
  if (!remaining.length) return false;
  state.hintsLeft -= 1;
  state.hintId = remaining[Math.floor(Math.random() * remaining.length)].id;
  state.hintUntil = performance.now() + 4200;
  message(`Hint: look inside the amber ring — ${KIND_LABEL[house().diffs[state.hintId].kind]}.`);
  sfx.hint();
  refreshHud();
  return true;
}

function togglePause(force) {
  if (state.finished) return;
  state.paused = force !== undefined ? force : !state.paused;
  if (state.paused) showPause();
  else hideOverlay();
}

// ---- input ----
function panelPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * PANEL_W,
    y: ((event.clientY - rect.top) / rect.height) * PANEL_H,
  };
}
cvLeft.addEventListener('pointerdown', (e) => { const p = panelPoint(cvLeft, e); mark('left', p.x, p.y); });
cvRight.addEventListener('pointerdown', (e) => { const p = panelPoint(cvRight, e); mark('right', p.x, p.y); });

$('btnHint').onclick = useHint;
$('btnMap').onclick = () => { sfx.click(); showMap(); };
$('btnPause').onclick = () => togglePause();
$('btnRestart').onclick = () => { hideOverlay(); startHouse(state.houseIndex); };
$('btnHelp').onclick = () => { sfx.click(); showHelp(); };
$('btnSound').onclick = () => {
  muted = !muted;
  $('btnSound').innerHTML = muted ? '&#128263;' : '&#128266;';
  if (!muted) sfx.click();
};

document.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  const cursor = state.cursor;
  const step = e.shiftKey ? 42 : 18;
  if (key.startsWith('arrow')) {
    cursor.visible = true;
    if (key === 'arrowleft') cursor.x = Math.max(24, cursor.x - step);
    if (key === 'arrowright') cursor.x = Math.min(PANEL_W - 24, cursor.x + step);
    if (key === 'arrowup') cursor.y = Math.max(24, cursor.y - step);
    if (key === 'arrowdown') cursor.y = Math.min(PANEL_H - 24, cursor.y + step);
    e.preventDefault();
  } else if (key === 'tab') {
    cursor.side = cursor.side === 'left' ? 'right' : 'left';
    cursor.visible = true;
    e.preventDefault();
  } else if (key === 'enter' || key === ' ') {
    cursor.visible = true;
    mark(cursor.side, cursor.x, cursor.y);
    e.preventDefault();
  } else if (key === 'h') useHint();
  else if (key === 'p') togglePause();
  else if (key === 'r') { hideOverlay(); startHouse(state.houseIndex); }
  else if (key === 'm') showMap();
  else if (key === 'n') {
    if (state.houseIndex + 1 < save.unlocked) { hideOverlay(); startHouse(state.houseIndex + 1); }
    else message('Clear this house to unlock the next one.');
  } else if (key === '?') showHelp();
  else if (key === 'escape') { hideOverlay(); state.paused = false; }
});

// ---- render loop ----
function frame(now) {
  if (state.playing && !state.paused && !overlayOpen()) {
    state.elapsed = (now - state.startedAt) / 1000 + state.penalty;
  } else if (state.playing && !state.finished) {
    // Freeze the clock while an overlay is up by sliding the start forward.
    state.startedAt = now - (state.elapsed - state.penalty) * 1000;
  }
  if (state.hintId !== null && now > state.hintUntil) state.hintId = null;
  state.floaters = state.floaters.filter((f) => now - f.at < 1200);
  state.sparkles = state.sparkles.filter((s) => now - s.at < 800);
  const view = {
    found: state.found,
    hintId: state.hintId,
    wrong: state.wrong && now - state.wrong.at < 700 ? state.wrong : null,
    cursor: state.cursor,
    floaters: state.floaters,
    sparkles: state.sparkles,
    t: now,
  };
  ctxLeft.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  drawPanel(ctxLeft, house(), 'left', view);
  ctxRight.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  drawPanel(ctxRight, house(), 'right', view);
  if (Math.floor(now / 250) !== Math.floor((now - 16) / 250)) refreshHud();
  requestAnimationFrame(frame);
}

// ---- screenshot setups: deterministic mid-game states for the dossier ----
// ?shot=cover  house 1 mid-hunt, six ringed, nine still hiding
// ?shot=house  a later themed house mid-hunt
// ?shot=hint   the amber hint ring at work
// ?shot=map    the thirty-house map with progress
function applyShot(shot) {
  const preset = (index, foundCount, score, combo, elapsed, hintsLeft) => {
    startHouse(index);
    house().diffs.slice(0, foundCount).forEach((d) => state.found.add(d.id));
    state.score = score;
    state.combo = combo;
    state.elapsed = elapsed;
    state.hintsLeft = hintsLeft;
    state.startedAt = performance.now() - elapsed * 1000;
    refreshHud();
  };
  if (shot === 'cover') {
    preset(0, 6, 1450, 3, 96, 3);
    message('Found — something wandered. 9 still hiding.');
  } else if (shot === 'house') {
    preset(13, 5, 1100, 2, 121, 2);
    message('Found — blooms opened or closed. 10 still hiding.');
  } else if (shot === 'hint') {
    preset(19, 8, 2300, 4, 154, 2);
    state.hintId = house().diffs[10].id;
    state.hintUntil = performance.now() + 60000;
    message(`Hint: look inside the amber ring — ${KIND_LABEL[house().diffs[state.hintId].kind]}.`);
    refreshHud();
  } else if (shot === 'map') {
    preset(9, 7, 1800, 2, 140, 3);
    save.unlocked = Math.max(save.unlocked, 14);
    for (let i = 0; i < 9; i++) save.stars[i] = 1 + (i % 3);
    showMap();
  } else if (shot === 'win') {
    preset(4, 15, 2900, 5, 187, 1);
    state.mistakes = 1;
    finishHouse();
  }
}

const params = new URLSearchParams(location.search);
const startAt = Math.min(save.unlocked - 1, Math.max(0, Number(params.get('house') || 0) || 0));
startHouse(startAt);
if (params.get('shot')) applyShot(params.get('shot'));
requestAnimationFrame(frame);

// A small handle for the headless tests: drive the real game, read real state.
window.__game = {
  state,
  houses: HOUSES,
  mark,
  useHint,
  startHouse,
  diffs: () => house().diffs,
};

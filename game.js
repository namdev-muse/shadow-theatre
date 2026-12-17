// The Shadow Theatre v1.0.0 — a shadow-puppet theatre puzzle.
// Vanilla Canvas 2D, no build step. Pure sim lives in physics.js;
// this file is presentation, input, audio and save data only.
import {
  VERSION, STAGES, GRID_W, GRID_H, createState, applyAction, evaluate,
  shadows, rankFor, scoreFor, bankApplause, PROP_NAMES,
  buyNudge, buyExtraStep, GEL_NAMES, NUDGE_COST, EXTRA_STEP_COST,
} from './physics.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// ---------- save ----------
const SAVE_KEY = 'shadow-theatre-save-v1';
const params = new URLSearchParams(location.search);
const unlockAll = params.get('unlock') === '1' || params.has('level');
let save = { unlocked: 1, best: {}, ranks: {}, applause: 0, muted: false, reduceShake: false, reduceFlash: false };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch { /* fresh save */ }
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ } }

// ---------- audio (Web Audio, all synthesized) ----------
let audioCtx = null;
function audio() {
  if (!audioCtx) { try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}
function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  if (save.muted) return;
  try { toneInner(freq, dur, type, gain, when, slideTo); } catch { /* audio torn down mid-navigation */ }
}
function toneInner(freq, dur, type, gain, when, slideTo) {
  const ac = audio(); if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator(), g = ac.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}
function noiseBurst(dur, gain = 0.08, when = 0, freq = 1800) {
  if (save.muted) return;
  try { noiseInner(dur, gain, when, freq); } catch { /* audio torn down mid-navigation */ }
}
function noiseInner(dur, gain, when, freq) {
  const ac = audio(); if (!ac) return;
  const t = ac.currentTime + when;
  const len = Math.max(1, (dur * ac.sampleRate) | 0);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buf;
  const filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const g = ac.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t);
}
const sfx = {
  step() { tone(190, 0.09, 'triangle', 0.16, 0, 120); noiseBurst(0.05, 0.03, 0, 900); },
  push() { noiseBurst(0.16, 0.07, 0, 500); tone(110, 0.14, 'triangle', 0.1, 0, 80); },
  lamp() { tone(880, 0.06, 'square', 0.05); tone(1320, 0.1, 'sine', 0.07, 0.05); },
  denial() { tone(95, 0.16, 'sine', 0.16, 0, 70); },
  sunLit() { tone(1175, 0.22, 'sine', 0.09); tone(1760, 0.3, 'sine', 0.05, 0.04); },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, 'triangle', 0.1, i * 0.11));
    for (let i = 0; i < 14; i++) noiseBurst(0.09, 0.05, 0.15 + Math.random() * 0.7, 1500 + Math.random() * 900);
  },
  fail() { tone(392, 0.4, 'triangle', 0.1); tone(311, 0.55, 'triangle', 0.1, 0.22); },
  ui() { tone(660, 0.07, 'triangle', 0.07); },
};

// ---------- game state ----------
let mode = 'menu'; // menu | playing | paused | curtain
let stageIdx = 0;
let state = null;
let heroDisp = { x: 0, y: 0 };
let propDisp = [];
let lampDisp = 0.78; // 0 = high, 1 = low (fraction down the screen)
let shadowPulse = 0;
let trauma = 0;
let particles = [];
let curtainTimer = null;
let lastGoldLit = 0;

const $ = (id) => document.getElementById(id);
const els = {
  hud: $('hud'), menu: $('menu'), curtain: $('curtain'), paused: $('paused'),
  hudStage: $('hud-stage'), hudSteps: $('hud-steps-left'), hudSuns: $('hud-suns'),
  hudLamp: $('hud-lamp'), hudPar: $('hud-par'), hudMessage: $('hud-message'),
  cards: $('stage-cards'), applause: $('menu-applause'), version: $('menu-version'),
  curtainTitle: $('curtain-title'), curtainText: $('curtain-text'), btnNext: $('btn-next'),
  systems: $('systems'), systemsTitle: $('systems-title'),
  gelRow: $('gel-row'), gelLeft: $('gel-left'),
  ecoRow: $('eco-row'), ecoNote: $('eco-note'), gustRow: $('gust-row'),
};

function layout() {
  // The board lives in the clear rectangle between the HUD strip,
  // the lamp wing, the systems/pads column and the footlights —
  // no ticket ever covers a cell (M5).
  if (W >= H) {
    const stage = state ? STAGES[stageIdx] : null;
    const systems = stage && (stage.gelsEnabled || stage.economyEnabled || stage.gust);
    const left = Math.max(150, Math.min(240, W * 0.09));
    const right = mode === 'menu' ? left : systems ? 360 : 222;
    const top = mode === 'menu' ? 44 : 142, bottom = 54;
    const availW = W - left - right, availH = H - top - bottom;
    const cell = Math.min(availW / GRID_W, availH / GRID_H);
    const gw = cell * GRID_W, gh = cell * GRID_H;
    return { cell, gw, gh, gx: left + (availW - gw) / 2, gy: top + (availH - gh) / 2 };
  }
  // Portrait: reserve the lamp wing, board high, pads/systems low.
  const cell = Math.min((W - 260) / GRID_W, (H * 0.42) / GRID_H);
  const gw = cell * GRID_W, gh = cell * GRID_H;
  return { cell, gw, gh, gx: 150 + (W - 260 - gw) / 2, gy: H * 0.3 };
}
const cellCenter = (L, x, y) => ({ x: L.gx + (x + 0.5) * L.cell, y: L.gy + (y + 0.5) * L.cell });

function setMessage(text, denial = false) {
  els.hudMessage.textContent = text;
  els.hudMessage.classList.toggle('denial', denial);
}

function updateHud() {
  if (!state) return;
  const stage = STAGES[stageIdx];
  const ev = evaluate(state, stage);
  els.hudStage.textContent = `${stage.act} · Stage ${stage.id} — ${stage.name}`;
  const stepsLeft = Math.max(0, state.budget - state.steps);
  els.hudSteps.textContent = stepsLeft;
  els.hudSteps.parentElement.classList.toggle('low', stepsLeft <= 3 && state.status === 'playing');
  const pips = '●'.repeat(ev.goldLit) + '○'.repeat(Math.max(0, ev.goldTotal - ev.goldLit));
  els.hudSuns.textContent = `☀ ${pips} ${ev.goldLit}/${ev.goldTotal} suns lit` + (ev.moonCovered ? ' · ☾ moon covered!' : '');
  els.hudSuns.style.color = ev.moonCovered ? '#8c1d18' : '#96690f';
  els.hudLamp.textContent = state.lamp === 'low'
    ? 'Lamp: low · shadows climb ↗' : 'Lamp: high · shadows fall ↘';
  const best = save.best[stage.id];
  els.hudPar.textContent = `Par ${stage.par} · best ${best ? best + ' steps' : '—'}`;
  updateSystems(stage);
}

const DIR_WORD = { N: 'north', E: 'east', S: 'south', W: 'west' };
function updateSystems(stage) {
  const any = stage.gelsEnabled || stage.economyEnabled || stage.gust;
  els.systems.classList.toggle('hidden', !any || mode === 'menu');
  if (!any) return;
  els.systemsTitle.textContent =
    stage.id >= 12 ? 'Gels, applause & the draught' :
    stage.gust ? 'The draught from the wings' :
    stage.economyEnabled ? 'The house takes requests' : 'The lamp box';
  els.gelRow.style.display = stage.gelsEnabled ? '' : 'none';
  if (stage.gelsEnabled) {
    document.querySelectorAll('.gel-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.gel === state.gel);
      b.disabled = state.status !== 'playing' || b.dataset.gel === state.gel || state.gelChangesLeft <= 0;
    });
    els.gelLeft.textContent = `${state.gelChangesLeft} change${state.gelChangesLeft === 1 ? '' : 's'} left · 1 step each`;
  }
  els.ecoRow.style.display = stage.economyEnabled ? '' : 'none';
  if (stage.economyEnabled) {
    $('btn-nudge-l').disabled = state.status !== 'playing' || save.applause < NUDGE_COST || state.notch <= -1;
    $('btn-nudge-r').disabled = state.status !== 'playing' || save.applause < NUDGE_COST || state.notch >= 1;
    $('btn-extra').disabled = state.status !== 'playing' || save.applause < EXTRA_STEP_COST;
    els.ecoNote.textContent = `✦ ${save.applause} applause`;
  }
  els.gustRow.style.display = stage.gust ? '' : 'none';
  if (stage.gust) {
    const nextIn = stage.gust.every - (state.steps % stage.gust.every);
    els.gustRow.textContent =
      `≋ Draught blows ${DIR_WORD[stage.gust.dir]} every ${stage.gust.every} steps — next in ${nextIn}. Loose props slide.`;
    els.gustRow.style.color = nextIn === 1 ? '#8c1d18' : '#4d5a66';
  }
}

const ACT_SUBTITLES = {
  'Act I': 'Step, push, and raise the lamp',
  'Act II': 'The boat, the tower, and a second moon',
  'Act III': 'Coloured gels, applause, and draughts from the wings',
};

function buildCards() {
  els.cards.innerHTML = '';
  let currentAct = null;
  let actRow = null;
  STAGES.forEach((stage, i) => {
    if (stage.act !== currentAct) {
      currentAct = stage.act;
      const inAct = STAGES.filter((s) => s.act === currentAct);
      const done = inAct.filter((s) => save.ranks[s.id]).length;
      const heading = document.createElement('div');
      heading.className = 'act-heading';
      heading.innerHTML =
        `<span class="act-name">✦ ${currentAct} ✦</span>` +
        `<span class="act-sub">${ACT_SUBTITLES[currentAct] || ''}</span>` +
        `<span class="act-count">${done}/${inAct.length} scenes complete</span>`;
      els.cards.appendChild(heading);
      actRow = document.createElement('div');
      actRow.className = 'act-row';
      els.cards.appendChild(actRow);
    }
    const locked = !unlockAll && stage.id > save.unlocked;
    const btn = document.createElement('button');
    btn.className = 'stage-card';
    btn.disabled = locked;
    const rank = save.ranks[stage.id];
    btn.innerHTML =
      (rank ? `<span class="card-rank">${rank}</span>` : '') +
      `<div class="card-act">${stage.act} · Stage ${stage.id}</div>` +
      `<div class="card-name">${stage.name}</div>` +
      `<div class="card-meta">${locked
        ? 'The curtain stays closed until the scene before it.'
        : `Par ${stage.par} · ${stage.budget} steps · ${stage.gold.length} suns · ${stage.moons.length} moon${stage.moons.length === 1 ? '' : 's'}` +
          (stage.gelsEnabled ? ' · ● gels' : '') + (stage.gust ? ' · ≋ draught' : '') +
          (stage.economyEnabled ? ' · ✦ applause' : '') +
          (save.best[stage.id] ? `<br>Best: ${save.best[stage.id]} steps` : '')}</div>`;
    btn.addEventListener('click', () => { sfx.ui(); startStage(i); });
    actRow.appendChild(btn);
  });
  els.applause.textContent = `Applause banked: ${save.applause}`;
  els.version.textContent = `v${VERSION}`;
}

function showOnly(which) {
  els.menu.classList.toggle('hidden', which !== 'menu');
  els.hud.classList.toggle('hidden', which === 'menu');
  els.curtain.classList.toggle('hidden', which !== 'curtain');
  els.paused.classList.toggle('hidden', which !== 'paused');
  if (which === 'menu') els.systems.classList.add('hidden');
  else if (state) updateSystems(STAGES[stageIdx]);
}

function startStage(i) {
  stageIdx = i;
  const stage = STAGES[i];
  state = createState(stage);
  heroDisp = { ...state.hero };
  propDisp = state.props.map((p) => ({ x: p.x, y: p.y }));
  lampDisp = state.lamp === 'low' ? 0.78 : 0.22;
  particles = [];
  lastGoldLit = 0;
  mode = 'playing';
  clearTimeout(curtainTimer);
  showOnly('playing');
  setMessage(stage.hint);
  updateHud();
}

function toMenu() {
  mode = 'menu';
  clearTimeout(curtainTimer);
  buildCards();
  showOnly('menu');
}

function burst(x, y, color, n = 26, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
    particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.9 + Math.random() * 0.7, age: 0, color, r: 2 + Math.random() * 3.5,
    });
  }
}

function act(action) {
  if (mode !== 'playing' || !state) return { ok: false };
  const stage = STAGES[stageIdx];
  const r = applyAction(state, stage, action);
  if (!r.ok) {
    setMessage(r.denial, true);
    sfx.denial();
    if (!save.reduceShake) trauma = Math.min(1, trauma + 0.18);
    return r;
  }
  state = r.state;
  shadowPulse = 1;
  const ev = evaluate(state, stage);
  const pushed = r.events.find((e) => e.type === 'push');
  const gustEv = r.events.find((e) => e.type === 'gust');
  const gelLit = r.events.find((e) => e.type === 'gel-lit');
  if (typeof action === 'string' && action.startsWith('gel:')) {
    sfx.lamp();
    setMessage(state.gel === 'none' ? 'Clear glass back in the lamp — shadows go ink-black again.'
      : `${GEL_NAMES[state.gel][0].toUpperCase() + GEL_NAMES[state.gel].slice(1)} slides into the lamp — every shadow turns ${state.gel}.`);
  }
  else if (action === 'lamp') { sfx.lamp(); setMessage(state.lamp === 'low' ? 'The lamp sinks low — every shadow climbs.' : 'The lamp rises high — every shadow falls.'); }
  else if (pushed) { sfx.push(); setMessage(`You slide ${PROP_NAMES[pushed.kind]} ${pushed.dir === 'N' ? 'north' : pushed.dir === 'S' ? 'south' : pushed.dir === 'E' ? 'east' : 'west'}.`); }
  else { sfx.step(); setMessage(''); }
  if (ev.goldLit > lastGoldLit && state.status === 'playing') {
    sfx.sunLit();
    setMessage(ev.goldLit === ev.goldTotal ? 'Every sun is lit — but the moon…' : 'A shadow finds its sun. ☀');
  }
  if (gelLit && state.status === 'playing') {
    sfx.sunLit();
    setMessage(`The ${gelLit.tint} sun drinks the colour — it stays lit now, whatever the lamp wears.`);
  }
  if (ev.moonCovered && state.status === 'playing' && !gustEv) {
    setMessage('Careful — a shadow covers the silver moon. The scene cannot end like this.', true);
  }
  if (gustEv && state.status === 'playing') {
    noiseBurst(0.35, 0.1, 0, 700);
    setMessage(`≋ A draught from the wings slides ${gustEv.moved.map((k) => PROP_NAMES[k]).join(' and ')} ${DIR_WORD[gustEv.dir]}!` +
      (ev.moonCovered ? ' And a shadow now covers the moon…' : ''), true);
    if (!save.reduceShake) trauma = Math.min(1, trauma + 0.22);
  }
  lastGoldLit = ev.goldLit;
  updateHud();

  if (state.status === 'won') {
    const spare = bankApplause(state);
    const rank = rankFor(state.steps, stage.par);
    const score = scoreFor(stage, state);
    if (!save.best[stage.id] || state.steps < save.best[stage.id]) save.best[stage.id] = state.steps;
    const rankOrder = { S: 3, A: 2, B: 1 };
    if (!save.ranks[stage.id] || rankOrder[rank] > rankOrder[save.ranks[stage.id]]) save.ranks[stage.id] = rank;
    save.unlocked = Math.max(save.unlocked, Math.min(STAGES.length, stage.id + 1));
    save.applause += spare;
    persist();
    sfx.win();
    const L = layout();
    for (const g of stage.gold) { const c = cellCenter(L, g.x, g.y); burst(c.x, c.y, '#e8bd6a', 30, 160); }
    setMessage('Every sun lit, the moon clear — the house applauds!');
    curtainTimer = setTimeout(() => {
      mode = 'curtain';
      $('curtain-rank').textContent = rank;
      els.curtainTitle.textContent = `☀ ${stage.name} — complete`;
      els.curtainText.textContent =
        `Rank ${rank} · ${state.steps} steps (par ${stage.par}) · score ${score}` +
        (spare ? ` · ${spare} spare step${spare === 1 ? '' : 's'} banked as applause.` : '.');
      els.btnNext.style.display = stageIdx + 1 < STAGES.length ? '' : 'none';
      showOnly('curtain');
    }, save.reduceFlash ? 250 : 850);
  } else if (state.status === 'failed') {
    sfx.fail();
    setMessage('Out of steps — the curtain falls.', true);
    curtainTimer = setTimeout(() => {
      mode = 'curtain';
      $('curtain-rank').textContent = '';
      els.curtainTitle.textContent = 'The curtain falls';
      els.curtainText.textContent =
        `${ev.goldLit} of ${ev.goldTotal} suns were lit when the steps ran out. ` +
        'Restage and try another arrangement — the puppets do not mind.';
      els.btnNext.style.display = 'none';
      showOnly('curtain');
    }, 650);
  }
  return r;
}

// Applause purchases (Act III): act on the live state, cost
// applause from the bank, never a step.
function buy(kind, dir = 0) {
  if (mode !== 'playing' || !state) return { ok: false };
  const stage = STAGES[stageIdx];
  const r = kind === 'nudge' ? buyNudge(state, stage, save.applause, dir)
    : buyExtraStep(state, stage, save.applause);
  if (!r.ok) { setMessage(r.denial, true); sfx.denial(); return r; }
  state = r.state;
  save.applause = r.applause;
  persist();
  shadowPulse = 1;
  lastGoldLit = evaluate(state, stage).goldLit;
  if (kind === 'nudge') {
    sfx.lamp();
    setMessage(`The house applauds — the lamp rail nudges ${dir < 0 ? 'left' : 'right'}, and every shadow slides with it.`);
  } else {
    sfx.sunLit();
    setMessage('The house applauds — one more step before the curtain.');
  }
  updateHud();
  if (state.status === 'won') {
    // a nudge can complete the scene: bank + curtain, as in act()
    const spare = bankApplause(state);
    const rank = rankFor(state.steps, stage.par);
    const score = scoreFor(stage, state);
    if (!save.best[stage.id] || state.steps < save.best[stage.id]) save.best[stage.id] = state.steps;
    const rankOrder = { S: 3, A: 2, B: 1 };
    if (!save.ranks[stage.id] || rankOrder[rank] > rankOrder[save.ranks[stage.id]]) save.ranks[stage.id] = rank;
    save.unlocked = Math.max(save.unlocked, Math.min(STAGES.length, stage.id + 1));
    save.applause += spare;
    persist();
    sfx.win();
    setMessage('Every sun lit, the moon clear — the house applauds!');
    curtainTimer = setTimeout(() => {
      mode = 'curtain';
      $('curtain-rank').textContent = rank;
      els.curtainTitle.textContent = `☀ ${stage.name} — complete`;
      els.curtainText.textContent =
        `Rank ${rank} · ${state.steps} steps (par ${stage.par}) · score ${score}` +
        (spare ? ` · ${spare} spare step${spare === 1 ? '' : 's'} banked as applause.` : '.');
      els.btnNext.style.display = stageIdx + 1 < STAGES.length ? '' : 'none';
      showOnly('curtain');
    }, save.reduceFlash ? 250 : 850);
  }
  return r;
}
function cycleGel() {
  if (!state) return;
  const order = ['none', 'rose', 'teal'];
  act('gel:' + order[(order.indexOf(state.gel) + 1) % order.length]);
}

// ---------- input ----------
const KEYMAP = {
  ArrowUp: 'N', KeyW: 'N', ArrowDown: 'S', KeyS: 'S',
  ArrowLeft: 'W', KeyA: 'W', ArrowRight: 'E', KeyD: 'E', KeyL: 'lamp',
};
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (KEYMAP[e.code]) { e.preventDefault(); act(KEYMAP[e.code]); return; }
  if (e.code === 'KeyR' && (mode === 'playing' || mode === 'curtain')) { sfx.ui(); startStage(stageIdx); }
  else if (e.code === 'KeyP' && mode === 'playing') { mode = 'paused'; showOnly('paused'); }
  else if (e.code === 'KeyP' && mode === 'paused') { mode = 'playing'; showOnly('playing'); }
  else if (e.code === 'KeyM') toggleMute();
  else if (e.code === 'KeyG') cycleGel();
  else if (e.code === 'BracketLeft') buy('nudge', -1);
  else if (e.code === 'BracketRight') buy('nudge', 1);
  else if (e.code === 'KeyX') buy('extra');
  else if (e.code === 'Escape' && mode !== 'menu') toMenu();
});
document.querySelectorAll('#pads .pad').forEach((btn) => {
  btn.addEventListener('click', () => act(btn.dataset.act));
});
document.querySelectorAll('.gel-btn').forEach((btn) => {
  btn.addEventListener('click', () => act('gel:' + btn.dataset.gel));
});
$('btn-nudge-l').addEventListener('click', () => buy('nudge', -1));
$('btn-nudge-r').addEventListener('click', () => buy('nudge', 1));
$('btn-extra').addEventListener('click', () => buy('extra'));
function toggleMute() {
  save.muted = !save.muted; persist();
  $('btn-mute').textContent = save.muted ? '✕ Muted' : '♪ Sound';
  if (!save.muted) sfx.ui();
}
$('btn-mute').textContent = save.muted ? '✕ Muted' : '♪ Sound';
$('btn-mute').addEventListener('click', toggleMute);
$('btn-restage').addEventListener('click', () => { sfx.ui(); startStage(stageIdx); });
$('btn-pause').addEventListener('click', () => { if (mode === 'playing') { mode = 'paused'; showOnly('paused'); } });
$('btn-menu').addEventListener('click', () => { sfx.ui(); toMenu(); });
$('btn-next').addEventListener('click', () => { sfx.ui(); startStage(Math.min(STAGES.length - 1, stageIdx + 1)); });
$('btn-again').addEventListener('click', () => { sfx.ui(); startStage(stageIdx); });
$('btn-foyer').addEventListener('click', () => { sfx.ui(); toMenu(); });
$('btn-resume').addEventListener('click', () => { mode = 'playing'; showOnly('playing'); });
$('btn-pause-foyer').addEventListener('click', () => { sfx.ui(); toMenu(); });
$('opt-shake').checked = save.reduceShake;
$('opt-flash').checked = save.reduceFlash;
$('opt-shake').addEventListener('change', (e) => { save.reduceShake = e.target.checked; persist(); });
$('opt-flash').addEventListener('change', (e) => { save.reduceFlash = e.target.checked; persist(); });

// ---------- silhouettes (authored cutout shapes, unit box -0.5..0.5) ----------
function silhouette(kind, cx, cy, size, color, opts = {}) {
  const s = size;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  const P = (pts) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * s, y * s) : ctx.moveTo(x * s, y * s)));
    ctx.closePath(); ctx.fill();
  };
  const C = (x, y, r) => { ctx.beginPath(); ctx.arc(x * s, y * s, r * s, 0, Math.PI * 2); ctx.fill(); };
  if (kind === 'hero') {
    P([[-0.16, 0.48], [-0.1, 0.05], [0.1, 0.05], [0.18, 0.48], [0.07, 0.48], [0.03, 0.18], [-0.03, 0.18], [-0.06, 0.48]]); // coat + legs
    P([[0.06, -0.1], [0.34, 0.1], [0.3, 0.18], [0.04, 0.02]]); // arm reaching down to the rod
    P([[-0.08, -0.08], [-0.3, 0.12], [-0.25, 0.19], [-0.04, 0.02]]); // trailing arm
    C(0, -0.24, 0.13); // head
    P([[-0.3, -0.3], [0.3, -0.3], [0.18, -0.36], [-0.18, -0.36]]); // wide hat brim
    P([[-0.15, -0.35], [0.15, -0.35], [0.11, -0.52], [-0.11, -0.52]]); // hat crown
    if (opts.scarf) { ctx.fillStyle = '#8c1d18'; P([[-0.1, -0.13], [0.12, -0.13], [0.02, 0.06], [-0.14, 0.02]]); }
    if (opts.detail) {
      ctx.fillStyle = '#c9973f'; ctx.fillRect(-0.15 * s, -0.38 * s, 0.3 * s, 0.045 * s); // hat band
      ctx.fillStyle = '#f3e5c3';
      for (const by of [0.14, 0.26, 0.38]) { ctx.beginPath(); ctx.arc(0, by * s, 0.022 * s, 0, Math.PI * 2); ctx.fill(); } // coat buttons
      const flutter = Math.sin(performance.now() * 0.006) * 0.03;
      ctx.fillStyle = '#8c1d18';
      P([[-0.12, -0.1], [-0.3, -0.02 + flutter], [-0.34, 0.06 + flutter], [-0.14, 0.04]]); // scarf tail
    }
  } else if (kind === 'tree') {
    P([[-0.06, 0.5], [0.06, 0.5], [0.04, 0.18], [-0.04, 0.18]]); // trunk
    P([[-0.38, 0.24], [0.38, 0.24], [0, -0.12]]); // pine tiers
    P([[-0.31, 0.02], [0.31, 0.02], [0, -0.32]]);
    P([[-0.22, -0.18], [0.22, -0.18], [0, -0.52]]);
    if (opts.detail) {
      ctx.fillStyle = '#e8bd6a'; // brass star on the top bough
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k * Math.PI) / 5 - Math.PI / 2, r = (k % 2 ? 0.035 : 0.085) * s;
        const px = Math.cos(a) * r, py = -0.55 * s + Math.sin(a) * r;
        k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      const baubles = [[-0.16, 0.1, '#b23a5b'], [0.13, 0.16, '#1f7a7e'], [0, -0.05, '#e8bd6a'], [-0.09, -0.22, '#1f7a7e'], [0.18, -0.02, '#b23a5b']];
      for (const [bx, by, bc] of baubles) { ctx.fillStyle = bc; ctx.beginPath(); ctx.arc(bx * s, by * s, 0.032 * s, 0, Math.PI * 2); ctx.fill(); }
    }
  } else if (kind === 'house') {
    P([[-0.34, 0.5], [0.34, 0.5], [0.34, 0.02], [-0.34, 0.02]]); // walls
    P([[-0.44, 0.04], [0.44, 0.04], [0, -0.36]]); // roof
    P([[0.16, -0.34], [0.3, -0.34], [0.3, -0.08], [0.16, -0.08]]); // chimney
    if (opts.cutouts) {
      ctx.fillStyle = opts.cutouts;
      ctx.fillRect(-0.22 * s, 0.14 * s, 0.15 * s, 0.17 * s); // window
      ctx.fillRect(0.08 * s, 0.22 * s, 0.14 * s, 0.28 * s); // door
    }
    if (opts.detail) {
      ctx.fillStyle = '#ffd98a'; ctx.fillRect(-0.205 * s, 0.155 * s, 0.12 * s, 0.14 * s); // lamplit window
      ctx.strokeStyle = '#17100c'; ctx.lineWidth = 0.018 * s;
      ctx.beginPath(); ctx.moveTo(-0.145 * s, 0.155 * s); ctx.lineTo(-0.145 * s, 0.295 * s);
      ctx.moveTo(-0.205 * s, 0.225 * s); ctx.lineTo(-0.085 * s, 0.225 * s); ctx.stroke(); // window cross
      ctx.fillStyle = '#c9973f'; ctx.beginPath(); ctx.arc(0.185 * s, 0.37 * s, 0.025 * s, 0, Math.PI * 2); ctx.fill(); // door knob
      ctx.strokeStyle = 'rgba(243,229,195,.35)'; ctx.lineWidth = 0.02 * s;
      for (let i = 0; i < 3; i++) { // roof shingles
        ctx.beginPath(); ctx.moveTo((-0.3 + i * 0.07) * s, (-0.02 - i * 0.1) * s);
        ctx.lineTo((0.3 - i * 0.07) * s, (-0.02 - i * 0.1) * s); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(243,229,195,.5)'; // chimney smoke curls
      const puff = (performance.now() * 0.0004) % 1;
      for (let i = 0; i < 3; i++) {
        const f = (puff + i / 3) % 1;
        ctx.globalAlpha = 0.5 * (1 - f);
        ctx.beginPath(); ctx.arc((0.23 + f * 0.12) * s, (-0.4 - f * 0.22) * s, (0.035 + f * 0.05) * s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  } else if (kind === 'boat') {
    P([[-0.46, 0.18], [0.46, 0.18], [0.3, 0.44], [-0.28, 0.44]]); // hull
    P([[-0.03, 0.18], [0.03, 0.18], [0.03, -0.48], [-0.03, -0.48]]); // mast
    P([[0.06, -0.46], [0.06, 0.1], [0.4, 0.1]]); // sail
    P([[-0.06, -0.4], [-0.06, 0.1], [-0.32, 0.1]]); // jib
    P([[0.03, -0.48], [0.24, -0.42], [0.03, -0.36]]); // pennant
    if (opts.detail) {
      ctx.fillStyle = '#8c1d18'; P([[0.03, -0.48], [0.24, -0.42], [0.03, -0.36]]); // red pennant
      ctx.strokeStyle = 'rgba(23,16,12,.55)'; ctx.lineWidth = 0.018 * s;
      for (let i = 1; i <= 3; i++) { // sail seams
        ctx.beginPath(); ctx.moveTo(0.06 * s, (-0.46 + i * 0.14) * s);
        ctx.lineTo((0.06 + i * 0.085) * s, 0.1 * s); ctx.stroke();
      }
      ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 0.035 * s;
      ctx.beginPath(); ctx.moveTo(-0.44 * s, 0.22 * s); ctx.lineTo(0.44 * s, 0.22 * s); ctx.stroke(); // hull stripe
      ctx.fillStyle = '#f3e5c3';
      for (const px of [-0.24, 0, 0.24]) { ctx.beginPath(); ctx.arc(px * s, 0.33 * s, 0.032 * s, 0, Math.PI * 2); ctx.fill(); } // portholes
    }
  } else if (kind === 'tower') {
    P([[-0.24, 0.5], [0.24, 0.5], [0.19, -0.3], [-0.19, -0.3]]); // body
    for (let i = -1; i <= 1; i++) ctx.fillRect((i * 0.15 - 0.055) * s, -0.46 * s, 0.11 * s, 0.18 * s); // battlements
    if (opts.cutouts) {
      ctx.fillStyle = opts.cutouts;
      ctx.beginPath(); ctx.arc(0, -0.08 * s, 0.075 * s, Math.PI, 0);
      ctx.rect(-0.075 * s, -0.08 * s, 0.15 * s, 0.2 * s); ctx.fill(); // arched window
    }
    if (opts.detail) {
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.arc(0, -0.08 * s, 0.06 * s, Math.PI, 0);
      ctx.rect(-0.06 * s, -0.08 * s, 0.12 * s, 0.17 * s); ctx.fill(); // lamplit arch
      ctx.strokeStyle = 'rgba(243,229,195,.3)'; ctx.lineWidth = 0.018 * s;
      for (let i = 0; i < 3; i++) { // stone courses
        const y = (0.16 + i * 0.13) * s, wdt = (0.225 - i * 0.008) * s;
        ctx.beginPath(); ctx.moveTo(-wdt, y); ctx.lineTo(wdt, y); ctx.stroke();
      }
      ctx.strokeStyle = '#17100c'; ctx.lineWidth = 0.03 * s;
      ctx.beginPath(); ctx.moveTo(0, -0.46 * s); ctx.lineTo(0, -0.62 * s); ctx.stroke(); // flag pole
      const wave = Math.sin(performance.now() * 0.005) * 0.03;
      ctx.fillStyle = '#8c1d18';
      P([[0, -0.62], [0.26, -0.56 + wave], [0, -0.49]]); // banner
    }
  }
  ctx.restore();
}

// ---------- scene drawing ----------
function drawTheatre(t, L) {
  // oxblood surround with radial warmth
  const bg = ctx.createRadialGradient(W / 2, H * 0.42, 80, W / 2, H / 2, Math.max(W, H) * 0.75);
  bg.addColorStop(0, '#5c1a1e'); bg.addColorStop(0.55, '#3d0f13'); bg.addColorStop(1, '#20070a');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  // paper screen
  const pad = L.cell * 0.34;
  const sx = L.gx - pad, sy = L.gy - pad, sw = L.gw + pad * 2, sh = L.gh + pad * 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
  const paper = ctx.createRadialGradient(W / 2, H * 0.45, 60, W / 2, H / 2, sw * 0.72);
  paper.addColorStop(0, '#fbeecb'); paper.addColorStop(0.7, '#f3dfae'); paper.addColorStop(1, '#e3c78d');
  ctx.fillStyle = paper;
  ctx.beginPath(); ctx.roundRect(sx, sy, sw, sh, 14); ctx.fill();
  ctx.restore();
  // paper fibre speckle (deterministic pattern, no per-frame random)
  ctx.fillStyle = 'rgba(150,105,45,.10)';
  for (let i = 0; i < 130; i++) {
    const px = sx + ((i * 197.3) % sw), py = sy + ((i * 311.7) % sh);
    ctx.fillRect(px, py, 2.2, 1.1);
  }
  // faint grid threads on the screen
  ctx.strokeStyle = 'rgba(122,84,32,.16)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= GRID_W; x++) { ctx.moveTo(L.gx + x * L.cell, L.gy); ctx.lineTo(L.gx + x * L.cell, L.gy + L.gh); }
  for (let y = 0; y <= GRID_H; y++) { ctx.moveTo(L.gx, L.gy + y * L.cell); ctx.lineTo(L.gx + L.gw, L.gy + y * L.cell); }
  ctx.stroke();
  // painted backdrop on the paper: two hill layers, a river band,
  // a far cottage and pines, pinprick stars — all in faded ink
  const hillLayer = (base, amp, color, seed) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(L.gx, L.gy + L.gh);
    for (let i = 0; i <= 28; i++) {
      const hx = L.gx + (L.gw * i) / 28;
      const hy = L.gy + L.gh * (base - amp * Math.sin(i * 1.35 + seed) - amp * 0.6 * Math.sin(i * 3.1 + seed * 2));
      ctx.lineTo(hx, hy);
    }
    ctx.lineTo(L.gx + L.gw, L.gy + L.gh); ctx.closePath(); ctx.fill();
  };
  hillLayer(0.8, 0.045, 'rgba(90,64,40,.10)', 0.7);
  hillLayer(0.9, 0.04, 'rgba(90,64,40,.16)', 2.4);
  ctx.strokeStyle = 'rgba(31,122,126,.20)'; ctx.lineWidth = Math.max(3, L.cell * 0.07);
  ctx.beginPath(); // painted river winding downstage
  for (let i = 0; i <= 20; i++) {
    const rx = L.gx + L.gw * (0.08 + 0.84 * (i / 20));
    const ry = L.gy + L.gh * (0.94 + 0.025 * Math.sin(i * 1.6));
    i ? ctx.lineTo(rx, ry) : ctx.moveTo(rx, ry);
  }
  ctx.stroke();
  silhouette('house', L.gx + L.gw * 0.9, L.gy + L.gh * 0.8, L.cell * 0.62, 'rgba(90,64,40,.20)');
  silhouette('tree', L.gx + L.gw * 0.06, L.gy + L.gh * 0.82, L.cell * 0.7, 'rgba(90,64,40,.20)');
  silhouette('tree', L.gx + L.gw * 0.13, L.gy + L.gh * 0.85, L.cell * 0.5, 'rgba(90,64,40,.16)');
  ctx.fillStyle = 'rgba(122,84,32,.3)';
  for (let i = 0; i < 30; i++) {
    const px = L.gx + ((i * 173.3) % L.gw), py = L.gy + ((i * 97.7) % (L.gh * 0.42));
    const r = i % 5 === 0 ? 2.6 : 1.6;
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    if (i % 5 === 0) { // four-point sparkle on the bright stars
      ctx.strokeStyle = 'rgba(122,84,32,.35)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px - 6, py); ctx.lineTo(px + 6, py);
      ctx.moveTo(px, py - 6); ctx.lineTo(px, py + 6); ctx.stroke();
    }
  }
  // brass frame + carved proscenium arch
  ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.roundRect(sx, sy, sw, sh, 14); ctx.stroke();
  ctx.strokeStyle = 'rgba(232,189,106,.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(sx - 9, sy - 9, sw + 18, sh + 18, 18); ctx.stroke();
  ctx.fillStyle = '#c9973f';
  for (let i = 0; i <= 12; i++) { // arch studs
    const px = sx + (sw * i) / 12;
    ctx.beginPath(); ctx.arc(px, sy - 16, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px, sy + sh + 16, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  return { sx, sy, sw, sh };
}

function drawCurtains(t, screen) {
  const cw = Math.max(56, W * 0.085);
  for (const side of [0, 1]) {
    const x0 = side ? W - cw : 0;
    for (let i = 0; i < 7; i++) {
      const fx = x0 + (cw * i) / 7;
      const sway = Math.sin(t * 0.0006 + i * 0.9 + side * 2) * 3;
      const grad = ctx.createLinearGradient(fx, 0, fx + cw / 7, 0);
      grad.addColorStop(0, '#2b0a0d'); grad.addColorStop(0.5, '#6d1a20'); grad.addColorStop(1, '#2b0a0d');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx, 0);
      ctx.quadraticCurveTo(fx + cw / 14 + sway, H * 0.5, fx + sway * 0.4, H);
      ctx.lineTo(fx + cw / 7, H);
      ctx.quadraticCurveTo(fx + cw / 7 + sway, H * 0.5, fx + cw / 7, 0);
      ctx.closePath(); ctx.fill();
    }
    // gold tieback + tassel
    const tx = side ? W - cw * 0.55 : cw * 0.55, ty = H * 0.62;
    ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(side ? W : 0, ty - 26); ctx.quadraticCurveTo(tx, ty + 12, tx, ty + 30); ctx.stroke();
    ctx.fillStyle = '#e8bd6a';
    ctx.beginPath(); ctx.arc(tx, ty + 38, 7, 0, Math.PI * 2); ctx.fill();
    for (let i = -2; i <= 2; i++) {
      ctx.strokeStyle = 'rgba(232,189,106,.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(tx + i * 3, ty + 42); ctx.lineTo(tx + i * 4.5, ty + 66); ctx.stroke();
    }
  }
  // top valance swags
  ctx.fillStyle = '#571418';
  for (let i = 0; i < 6; i++) {
    const cx = (W * (i + 0.5)) / 6;
    ctx.beginPath();
    ctx.ellipse(cx, -H * 0.045, W / 11, H * 0.085, 0, 0, Math.PI);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(201,151,63,.75)'; ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const cx = (W * (i + 0.5)) / 6;
    ctx.beginPath(); ctx.ellipse(cx, -H * 0.045, W / 11, H * 0.085, 0, 0.15, Math.PI - 0.15); ctx.stroke();
  }
  // hanging star & moon cutouts on strings
  // gold fringe along the valance swags
  ctx.strokeStyle = 'rgba(232,189,106,.8)'; ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const cx = (W * (i + 0.5)) / 6;
    for (let k = -4; k <= 4; k++) {
      const fx = cx + (k / 4) * (W / 11) * 0.92;
      const fy = -H * 0.045 + Math.sqrt(Math.max(0, 1 - (k / 4) ** 2 * 0.85)) * H * 0.085;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy + 11); ctx.stroke();
    }
  }
  const hs = W < H ? 2.2 : 1; // hanging cutouts scale up in portrait
  const hangers = [
    { x: W * 0.16, y: H * 0.13, kind: 'star' }, { x: W * 0.85, y: H * 0.11, kind: 'moon' },
    { x: W * 0.24, y: H * 0.07, kind: 'moon' }, { x: W * 0.76, y: H * 0.16, kind: 'star' },
  ];
  for (const [i, hng] of hangers.entries()) {
    const sway = Math.sin(t * 0.0011 + i * 1.7) * 7;
    ctx.strokeStyle = 'rgba(243,229,195,.45)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(hng.x, 0); ctx.lineTo(hng.x + sway, hng.y); ctx.stroke();
    ctx.save(); ctx.translate(hng.x + sway, hng.y);
    if (hng.kind === 'star') {
      ctx.fillStyle = '#e8bd6a';
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k * Math.PI) / 5 - Math.PI / 2, r = (k % 2 ? 8 : 19) * hs;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#cfd6dd';
      ctx.beginPath(); ctx.arc(0, 0, 15 * hs, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3d0f13';
      ctx.beginPath(); ctx.arc(7 * hs, -4 * hs, 12.5 * hs, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

function drawFootlights(t) {
  const n = 11;
  for (let i = 0; i < n; i++) {
    const x = W * 0.14 + (W * 0.72 * i) / (n - 1);
    const y = H - 26;
    const flicker = save.reduceFlash ? 0.9 : 0.82 + 0.18 * Math.sin(t * 0.011 + i * 2.3) * Math.sin(t * 0.0047 + i);
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 54);
    glow.addColorStop(0, `rgba(255,196,86,${0.5 * flicker})`);
    glow.addColorStop(1, 'rgba(255,196,86,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, 54, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6420';
    ctx.beginPath(); ctx.moveTo(x - 9, y + 12); ctx.lineTo(x + 9, y + 12); ctx.lineTo(x + 5, y + 2); ctx.lineTo(x - 5, y + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(255,222,150,${flicker})`;
    ctx.beginPath(); ctx.ellipse(x, y - 4, 4.5, 7.5, Math.sin(t * 0.009 + i) * 0.14, 0, Math.PI * 2); ctx.fill();
  }
}

function drawLamp(t, L, screen) {
  const lx = screen.sx - Math.min(L.cell * 0.95, 92);
  const ly = L.gy + L.gh * lampDisp;
  // beam cone toward the screen (diegetic offset direction)
  const beamGrad = ctx.createLinearGradient(lx, ly, screen.sx + screen.sw, ly);
  const beamRgb = state && state.gel === 'rose' ? '255,120,160' : state && state.gel === 'teal' ? '90,210,210' : '255,205,110';
  beamGrad.addColorStop(0, `rgba(${beamRgb},.34)`);
  beamGrad.addColorStop(1, `rgba(${beamRgb},.03)`);
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(lx + 14, ly);
  ctx.lineTo(screen.sx + screen.sw, screen.sy + screen.sh * (lampDisp < 0.5 ? 0.62 : 0.06));
  ctx.lineTo(screen.sx + screen.sw, screen.sy + screen.sh * (lampDisp < 0.5 ? 1.02 : 0.44));
  ctx.closePath(); ctx.fill();
  // dust motes drifting in the beam
  ctx.fillStyle = `rgba(${beamRgb},.55)`;
  for (let i = 0; i < 22; i++) {
    const f = ((t * 0.00003 * (1 + (i % 4) * 0.4)) + i * 0.173) % 1;
    const mx = lx + 20 + f * (screen.sx + screen.sw - lx - 30);
    const spread = (Math.sin(i * 12.9898) * 0.5) * screen.sh * 0.34 * f;
    const my = ly + spread + Math.sin(t * 0.001 + i * 2.1) * 4;
    ctx.globalAlpha = 0.5 * (1 - f * 0.6);
    ctx.beginPath(); ctx.arc(mx, my, 1.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // rail with nudge notches (the applause rail, made visible)
  ctx.strokeStyle = '#8a6420'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(lx, L.gy - 8); ctx.lineTo(lx, L.gy + L.gh + 8); ctx.stroke();
  for (const f of [0.22, 0.78]) {
    ctx.fillStyle = '#c9973f';
    ctx.beginPath(); ctx.arc(lx, L.gy + L.gh * f, 5, 0, Math.PI * 2); ctx.fill();
  }
  if (state && STAGES[stageIdx].economyEnabled) {
    for (const n of [-1, 0, 1]) {
      const nx = lx - 20, ny = L.gy + L.gh / 2 + n * 22;
      ctx.fillStyle = state.notch === n ? '#e8bd6a' : 'rgba(201,151,63,.4)';
      ctx.beginPath(); ctx.arc(nx, ny, state.notch === n ? 5.5 : 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.save();
    ctx.translate(lx - 34, L.gy + L.gh / 2); ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = 'rgba(243,229,195,.75)';
    ctx.font = 'small-caps bold 10px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('R A I L', 0, 0);
    ctx.restore();
  }
  // oil lamp body
  const flicker = save.reduceFlash ? 1 : 0.9 + 0.1 * Math.sin(t * 0.013);
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 66);
  glow.addColorStop(0, `rgba(255,205,110,${0.65 * flicker})`);
  glow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(lx, ly, 66, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a87a2c';
  ctx.beginPath(); ctx.ellipse(lx, ly + 12, 17, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(lx - 3, ly - 4, 6, 12);
  ctx.strokeStyle = '#7d5a1e'; ctx.lineWidth = 2.4; // carrying handle
  ctx.beginPath(); ctx.arc(lx - 15, ly + 4, 9, Math.PI * 0.4, Math.PI * 1.6); ctx.stroke();
  if (state && state.gel !== 'none') { // the gel disc in its brass frame
    ctx.fillStyle = state.gel === 'rose' ? 'rgba(229,107,140,.85)' : 'rgba(63,168,173,.85)';
    ctx.beginPath(); ctx.arc(lx + 21, ly - 2, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(lx + 21, ly - 2, 10, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = `rgba(255,226,160,${flicker})`;
  ctx.beginPath(); ctx.ellipse(lx, ly - 12, 6, 11, Math.sin(t * 0.01) * 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(243,229,195,.5)'; ctx.lineWidth = 1.8; // glass chimney
  ctx.beginPath();
  ctx.moveTo(lx - 8, ly - 2); ctx.quadraticCurveTo(lx - 11, ly - 18, lx - 5, ly - 30);
  ctx.moveTo(lx + 8, ly - 2); ctx.quadraticCurveTo(lx + 11, ly - 18, lx + 5, ly - 30);
  ctx.stroke();
  ctx.fillStyle = '#f7ecd2';
  ctx.font = 'small-caps bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(state && state.lamp === 'high' ? 'HIGH' : 'LOW', lx, ly + 38);
}

function drawMarks(t, L, stage, ev) {
  stage.gold.forEach((g, i) => {
    const c = cellCenter(L, g.x, g.y);
    const lit = ev.coveredGold[i];
    const r = L.cell * 0.3;
    if (lit) {
      const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, r * 2.1);
      glow.addColorStop(0, 'rgba(255,205,80,.85)'); glow.addColorStop(1, 'rgba(255,205,80,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(c.x, c.y, r * 2.1, 0, Math.PI * 2); ctx.fill();
    }
    const tintCol = g.tint === 'rose' ? '#b23a5b' : g.tint === 'teal' ? '#1f7a7e' : null;
    ctx.strokeStyle = tintCol || (lit ? '#b57f0e' : 'rgba(150,105,15,.85)');
    ctx.lineWidth = 3;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4 + t * 0.00012;
      ctx.beginPath();
      ctx.moveTo(c.x + Math.cos(a) * r * 1.12, c.y + Math.sin(a) * r * 1.12);
      ctx.lineTo(c.x + Math.cos(a) * r * (k % 2 ? 1.34 : 1.5), c.y + Math.sin(a) * r * (k % 2 ? 1.34 : 1.5));
      ctx.stroke();
    }
    ctx.fillStyle = lit
      ? (g.tint === 'rose' ? '#e56b8c' : g.tint === 'teal' ? '#3fa8ad' : '#f2b63c')
      : (g.tint === 'rose' ? 'rgba(229,107,140,.35)' : g.tint === 'teal' ? 'rgba(63,168,173,.35)' : 'rgba(242,182,60,.32)');
    ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = tintCol || '#96690f'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = lit ? '#7d5608' : 'rgba(125,86,8,.6)';
    ctx.beginPath(); ctx.arc(c.x - r * 0.32, c.y - r * 0.12, r * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(c.x + r * 0.32, c.y - r * 0.12, r * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c.x, c.y + r * 0.08, r * 0.42, 0.25, Math.PI - 0.25); ctx.stroke();
    ctx.fillStyle = lit ? 'rgba(178,58,91,.45)' : 'rgba(178,58,91,.22)'; // rosy cheeks
    ctx.beginPath(); ctx.arc(c.x - r * 0.55, c.y + r * 0.22, r * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(c.x + r * 0.55, c.y + r * 0.22, r * 0.16, 0, Math.PI * 2); ctx.fill();
    if (g.tint && state && (state.lit || []).includes(i)) {
      ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(c.x - r * 0.38, c.y + r * 0.05);
      ctx.lineTo(c.x - r * 0.1, c.y + r * 0.36);
      ctx.lineTo(c.x + r * 0.42, c.y - r * 0.34);
      ctx.stroke();
    }
  });
  stage.moons.forEach((m, i) => {
    const c = cellCenter(L, m.x, m.y);
    const covered = ev.coveredMoons[i];
    const r = L.cell * 0.3;
    if (covered && !save.reduceFlash) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.008);
      ctx.strokeStyle = `rgba(140,29,24,${0.45 + 0.4 * pulse})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(c.x, c.y, r * 1.55, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = covered ? '#9aa7b4' : '#c3ccd6';
    ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f3dfae';
    ctx.beginPath(); ctx.arc(c.x + r * 0.45, c.y - r * 0.28, r * 0.82, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(90,105,120,.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c.x, c.y, r, Math.PI * 0.32, Math.PI * 1.72); ctx.stroke();
    ctx.fillStyle = 'rgba(90,105,120,.35)'; // craters
    for (const [mx, my, mr] of [[-0.45, 0.3, 0.14], [-0.62, -0.25, 0.1], [-0.3, 0.62, 0.09]]) {
      ctx.beginPath(); ctx.arc(c.x + mx * r, c.y + my * r, mr * r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(70,85,100,.85)'; ctx.lineWidth = 2.2; // sleepy closed eye
    ctx.beginPath(); ctx.arc(c.x - r * 0.42, c.y - r * 0.08, r * 0.18, 0.2, Math.PI - 0.2); ctx.stroke();
  });
}

function drawFlat(L, w) {
  const c = cellCenter(L, w.x, w.y);
  const s = L.cell * 0.94;
  ctx.save();
  ctx.translate(c.x, c.y);
  const flatTints = ['#5d6d7a', '#546a72', '#66586e', '#5a6d5e'];
  ctx.fillStyle = flatTints[(w.x * 3 + w.y * 5) % flatTints.length];
  ctx.beginPath(); ctx.roundRect(-s / 2, -s / 2, s, s, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(30,40,50,.55)'; ctx.lineWidth = 1.6;
  for (let row = 0; row < 4; row++) {
    const y = -s / 2 + (s * (row + 1)) / 4;
    ctx.beginPath(); ctx.moveTo(-s / 2, y); ctx.lineTo(s / 2, y); ctx.stroke();
    for (let col = 0; col < 3; col++) {
      const x = -s / 2 + (s * (col + (row % 2 ? 0.5 : 0))) / 3;
      ctx.beginPath(); ctx.moveTo(x, y - s / 4); ctx.lineTo(x, y); ctx.stroke();
    }
  }
  // painted motif on the flat: a hill and moon, faded stage paint
  ctx.save();
  ctx.beginPath(); ctx.roundRect(-s / 2, -s / 2, s, s, 5); ctx.clip();
  ctx.fillStyle = 'rgba(20,28,36,.28)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.62, s * 0.62, s * 0.34, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = 'rgba(243,229,195,.5)';
  ctx.beginPath(); ctx.arc(s * 0.26, -s * 0.28, s * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(93,109,122,.85)';
  ctx.beginPath(); ctx.arc(s * 0.31, -s * 0.32, s * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#6d4a22'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.roundRect(-s / 2, -s / 2, s, s, 5); ctx.stroke();
  ctx.strokeStyle = 'rgba(109,74,34,.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-s / 2, s / 2); ctx.lineTo(s / 2, -s / 2); ctx.stroke(); // timber brace
  ctx.fillStyle = '#c9973f';
  for (const [nx, ny] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath(); ctx.arc(nx * s * 0.42, ny * s * 0.42, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawCutout(kind, disp, L, isHero, lean = 0) {
  const c = cellCenter(L, disp.x, disp.y);
  ctx.save();
  ctx.translate(c.x, c.y + L.cell * 0.5); ctx.rotate(lean); ctx.translate(-c.x, -(c.y + L.cell * 0.5));
  const bob = Math.sin(performance.now() * 0.003 + disp.x * 1.3 + disp.y) * 1.6;
  // puppet rod + brass knob
  ctx.strokeStyle = 'rgba(60,40,18,.85)'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(c.x, c.y + L.cell * 0.3); ctx.lineTo(c.x, c.y + L.cell * 0.62); ctx.stroke();
  ctx.fillStyle = '#c9973f';
  ctx.beginPath(); ctx.arc(c.x, c.y + L.cell * 0.64, 4.5, 0, Math.PI * 2); ctx.fill();
  silhouette(kind, c.x, c.y + bob, L.cell * 0.94, '#17100c',
    { scarf: isHero, cutouts: '#f3dfae', detail: true });
  ctx.restore();
}

function drawGustTelegraph(t, L, screen, stage) {
  // wind streaks from the wing the draught blows from, brighter
  // and faster as the gust step approaches
  const nextIn = stage.gust.every - (state.steps % stage.gust.every);
  const urgency = 1 - (nextIn - 1) / stage.gust.every; // 0..1
  const d = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[stage.gust.dir];
  ctx.save();
  ctx.strokeStyle = `rgba(190,215,230,${0.4 + 0.55 * urgency})`;
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 7; i++) {
    const lane = (i + 0.5) / 7;
    const speed = 0.00012 + urgency * 0.00035;
    const phase = (t * speed + i * 0.37) % 1;
    let x, y;
    if (d[0] !== 0) { x = screen.sx + screen.sw * (d[0] > 0 ? phase : 1 - phase); y = screen.sy + screen.sh * lane; }
    else { x = screen.sx + screen.sw * lane; y = screen.sy + screen.sh * (d[1] > 0 ? phase : 1 - phase); }
    const len = 26 + urgency * 30;
    ctx.beginPath();
    ctx.moveTo(x - d[0] * len, y - d[1] * len);
    ctx.quadraticCurveTo(x - d[0] * len * 0.4, y - d[1] * len * 0.4 + Math.sin(t * 0.006 + i) * 5, x, y);
    ctx.stroke();
    // arrowhead
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - d[0] * 9 - d[1] * 6, y - d[1] * 9 - d[0] * 6);
    ctx.moveTo(x, y);
    ctx.lineTo(x - d[0] * 9 + d[1] * 6, y - d[1] * 9 + d[0] * 6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawScene(t, dt) {
  const L = layout();
  ctx.save();
  if (trauma > 0 && !save.reduceShake) {
    const mag = trauma * trauma * 9;
    ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag);
  }
  const screen = drawTheatre(t, L);

  if (mode === 'menu' || !state) {
    // live animated shadow scene behind the foyer ticket:
    // puppets drift across the paper screen
    const drifters = [
      { kind: 'boat', y: 0.92, speed: 0.000021, size: 1.7, phase: 0.1 },
      { kind: 'tree', y: 0.14, speed: 0.000013, size: 1.9, phase: 0.55 },
      { kind: 'hero', y: 0.5, speed: 0.000017, size: 1.55, phase: 0.8 },
      { kind: 'house', y: 0.1, speed: 0.000009, size: 1.6, phase: 0.3 },
      { kind: 'tower', y: 0.88, speed: 0.000011, size: 1.5, phase: 0.65 },
    ];
    for (const d of drifters) {
      const fx = ((t * d.speed + d.phase) % 1.3) - 0.15;
      const x = screen.sx + screen.sw * fx;
      const y = screen.sy + screen.sh * d.y + Math.sin(t * 0.0012 + d.phase * 9) * 7;
      silhouette(d.kind, x, y, L.cell * d.size, 'rgba(28,18,12,.34)');
    }
    lampDisp += ((0.5 + Math.sin(t * 0.00035) * 0.28) - lampDisp) * Math.min(1, dt * 2);
  } else {
    const stage = STAGES[stageIdx];
    const ev = evaluate(state, stage);
    // tween display positions toward sim positions
    const k = Math.min(1, dt * 11);
    heroDisp.x += (state.hero.x - heroDisp.x) * k;
    heroDisp.y += (state.hero.y - heroDisp.y) * k;
    state.props.forEach((p, i) => {
      propDisp[i].x += (p.x - propDisp[i].x) * k;
      propDisp[i].y += (p.y - propDisp[i].y) * k;
    });
    lampDisp += (((state.lamp === 'low') ? 0.78 : 0.22) - lampDisp) * Math.min(1, dt * 7);
    shadowPulse = Math.max(0, shadowPulse - dt * 3.2);

    drawMarks(t, L, stage, ev);

    // shadows first (soft, enlarged, ink-warm), from display positions
    const off = { x: 2 + state.notch, y: state.lamp === 'low' ? -1 : 1 };
    const shadowOf = (kind, disp) => {
      const c = cellCenter(L, disp.x + off.x, disp.y + off.y);
      const size = L.cell * 1.38 * (1 + shadowPulse * 0.07);
      const tintRgb = state.gel === 'rose' ? '138,18,52' : state.gel === 'teal' ? '6,78,86' : '30,18,10';
      const coreAlpha = state.gel === 'none' ? 0.56 : 0.66;
      silhouette(kind, c.x - 3, c.y + 2, size, `rgba(${tintRgb},.10)`);
      silhouette(kind, c.x + 3, c.y - 2, size, `rgba(${tintRgb},.10)`);
      silhouette(kind, c.x, c.y, size, `rgba(${tintRgb},${coreAlpha})`);
    };
    state.props.forEach((p, i) => shadowOf(p.kind, propDisp[i]));
    shadowOf('hero', heroDisp);

    // re-ring lit suns over the shadows so coverage reads instantly
    stage.gold.forEach((g, i) => {
      if (!ev.coveredGold[i]) return;
      const c = cellCenter(L, g.x, g.y);
      const ringCol = g.tint === 'rose' ? 'rgba(178,58,91,.95)' : g.tint === 'teal' ? 'rgba(31,122,126,.95)' : 'rgba(181,127,14,.95)';
      ctx.strokeStyle = ringCol; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.arc(c.x, c.y, L.cell * 0.43, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,248,230,.85)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(c.x, c.y, L.cell * 0.37, 0, Math.PI * 2); ctx.stroke();
    });

    for (const w of stage.walls) drawFlat(L, w);
    state.props.forEach((p, i) => drawCutout(p.kind, propDisp[i], L, false));
    const heroLean = Math.max(-0.09, Math.min(0.09, (state.hero.x - heroDisp.x) * 0.16));
    drawCutout('hero', heroDisp, L, true, heroLean);
    if (stage.gust) drawGustTelegraph(t, L, screen, stage);
  }

  // particles
  particles = particles.filter((p) => (p.age += dt) < p.life);
  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt;
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawCurtains(t, screen);
  drawLamp(t, L, screen); // in the wing, in front of the curtain
  drawFootlights(t);
  drawAudience(t);
  // vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.78);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,2,3,.55)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  trauma = Math.max(0, trauma - dt * 2.6);
}

function drawAudience(t) {
  const portrait = W < H;
  const headR = portrait ? 44 : 21;
  const n = Math.max(7, Math.round(W / (headR * 3.1)));
  ctx.fillStyle = 'rgba(12,4,6,.88)';
  for (let i = 0; i < n; i++) {
    const x = (W * (i + 0.5)) / n + Math.sin(i * 7.3) * headR * 0.5;
    const sway = save.reduceFlash ? 0 : Math.sin(t * 0.0011 + i * 1.9) * 2.2;
    const y = H + headR * 0.55 + (i % 3) * headR * 0.16;
    ctx.beginPath(); ctx.arc(x + sway, y - headR * 0.9, headR * (0.82 + (i % 4) * 0.07), 0, Math.PI * 2); ctx.fill(); // head
    ctx.beginPath(); ctx.ellipse(x + sway, y + headR * 0.7, headR * 1.55, headR * 1.05, 0, Math.PI, 0); ctx.fill(); // shoulders
    if (i % 5 === 2) { // a hat in the stalls
      ctx.fillRect(x + sway - headR * 1.15, y - headR * 1.62, headR * 2.3, headR * 0.16);
      ctx.fillRect(x + sway - headR * 0.62, y - headR * 2.15, headR * 1.24, headR * 0.55);
    }
  }
}

let lastT = performance.now();
function frame(t) {
  const dt = Math.min(0.05, (t - lastT) / 1000);
  lastT = t;
  if (mode !== 'paused') drawScene(t, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- boot ----------
buildCards();
const levelParam = parseInt(params.get('level') || '', 10);
if (levelParam >= 1 && levelParam <= STAGES.length) startStage(levelParam - 1);
else showOnly('menu');

// Playtest / harness hooks (not player-facing UI).
window.__shadowTheatre = {
  version: VERSION,
  mode: () => mode,
  stage: () => stageIdx + 1,
  state: () => state,
  evaluate: () => (state ? evaluate(state, STAGES[stageIdx]) : null),
  shadows: () => (state ? shadows(state) : []),
  startStage: (n) => startStage(n - 1),
  act,
  buy,
  cycleGel,
  save: () => save,
  layout: () => layout(),
  toMenu,
  stages: STAGES,
};

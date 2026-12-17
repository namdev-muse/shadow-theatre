// The Shadow Theatre v1.0.0 — pure deterministic sim.
// No DOM, no canvas, no Math.random in the sim. A warm lamp at
// stage-left throws every cutout's shadow onto the paper screen:
// shadow cell = cutout cell + projection offset. The lamp height
// setting decides the offset — a low lamp throws shadows up-right,
// a high lamp throws them down-right. Toggling the lamp is a tap
// and costs one step, like every other committed action.
//
// Win: every gold sun mark on the screen is covered by some
// cutout's shadow, and no shadow covers a silver moon mark,
// within the step budget. Pushable prop cutouts (tree, house,
// boat, tower) are the separation mechanic: hero + props cast
// combined silhouettes, and a prop only moves when pushed.
//
// Depth systems bind at M4 (Act III):
//  (a) coloured gels — a gel tints every shadow; a tinted sun
//      lights only under a shadow of matching tint, and once lit
//      the dyed paper HOLDS the colour (latched), so rose and teal
//      suns are sequenced, not simultaneous. Changing gel costs a
//      step and gel changes are limited per stage.
//  (b) applause economy — spare steps on a win bank as applause;
//      applause buys a lamp-nudge (rail notch shifts every shadow
//      one cell sideways) or an extra step.
//  (c) draught gusts — on gust stages, every N paid steps a gust
//      slides loose props one cell in a telegraphed direction.

export const VERSION = '1.0.0';

export const GRID_W = 9;
export const GRID_H = 6;

// Projection offsets per lamp height (cells). Low lamp sits below
// the cutouts, so shadows climb; high lamp presses them down.
export const LAMP_OFFSETS = {
  low: { x: 2, y: -1 },
  high: { x: 2, y: 1 },
};
export const LAMP_HEIGHTS = ['low', 'high'];

export const DIRS = {
  N: { x: 0, y: -1, name: 'north' },
  E: { x: 1, y: 0, name: 'east' },
  S: { x: 0, y: 1, name: 'south' },
  W: { x: -1, y: 0, name: 'west' },
};

export const PROP_KINDS = ['tree', 'house', 'boat', 'tower'];
export const PROP_NAMES = {
  tree: 'the pine tree', house: 'the cottage', boat: 'the little boat', tower: 'the tower',
};

export const GELS = ['none', 'rose', 'teal'];
export const GEL_NAMES = { none: 'clear glass', rose: 'the rose gel', teal: 'the teal gel' };

export const NUDGE_COST = 2;       // applause per lamp-rail notch
export const EXTRA_STEP_COST = 3;  // applause per extra step
export const NOTCH_MIN = -1;
export const NOTCH_MAX = 1;

// Stage data. Coordinates are grid cells, x 0..8 left→right,
// y 0..5 top→bottom. Gold marks may carry a `tint` (gel system,
// M4); M1 marks are untinted. `par` is solver-certified in tests;
// budget = par + 3.
// Layouts were design-searched against the exact solver and
// bot-gated (random 0/500 in tests, spam bots fail): twelve
// stages in three acts of four, sawtooth pars 7/11/9/13 (Act I —
// boat enters stage 4), 8/17/11/15 (Act II — tower + second moon
// stage 5), 10/17/13/20 (Act III — rest, spike, rest, the whole
// company at par 20). Stage 4's flat at (3,3) is load-bearing:
// without it par drops 13 -> 12, so push order around the flat
// is a real decision. Act III layouts were scramble-searched
// from a solved arrangement and solver-certified exact.
export const STAGES = [
  {
    id: 1, name: 'The Pine and the Sun', act: 'Act I',
    hint: 'Step with the arrow keys — your shadow steps with you. Push the pine, and keep every shadow off the silver moon.',
    hero: { x: 2, y: 2 }, lamp: 'low',
    props: [{ kind: 'tree', x: 3, y: 3 }],
    walls: [{ x: 3, y: 1 }, { x: 0, y: 1 }],
    gold: [{ x: 3, y: 2 }, { x: 4, y: 4 }],
    moons: [{ x: 4, y: 2 }],
    par: 7, budget: 10,
  },
  {
    id: 2, name: 'The Cottage at Dusk', act: 'Act I',
    hint: 'Two props, three suns. The lamp lever (L) raises the lamp — high lamp, shadows fall the other way.',
    hero: { x: 0, y: 5 }, lamp: 'low',
    props: [{ kind: 'tree', x: 1, y: 3 }, { kind: 'house', x: 2, y: 2 }],
    walls: [{ x: 7, y: 4 }, { x: 0, y: 3 }, { x: 5, y: 2 }],
    gold: [{ x: 8, y: 4 }, { x: 5, y: 3 }, { x: 3, y: 2 }],
    moons: [{ x: 8, y: 2 }],
    par: 11, budget: 14,
  },
  {
    id: 3, name: 'The Lamp Raised', act: 'Act I',
    hint: 'The cottage shadow sits on the moon. Cross the stage, set the pine, then raise the lamp.',
    hero: { x: 8, y: 0 }, lamp: 'low',
    props: [{ kind: 'tree', x: 3, y: 1 }, { kind: 'house', x: 0, y: 2 }],
    walls: [{ x: 1, y: 4 }, { x: 3, y: 3 }],
    gold: [{ x: 5, y: 3 }, { x: 7, y: 2 }, { x: 2, y: 3 }],
    moons: [{ x: 2, y: 1 }],
    par: 9, budget: 12,
  },
  {
    id: 4, name: 'The Boat on the Paper Sea', act: 'Act I',
    hint: 'The little boat joins the company. The painted flat amidships decides which cutout you slide first.',
    hero: { x: 4, y: 3 }, lamp: 'high',
    props: [{ kind: 'boat', x: 4, y: 2 }, { kind: 'tree', x: 2, y: 2 }],
    walls: [{ x: 0, y: 3 }, { x: 7, y: 2 }, { x: 5, y: 0 }, { x: 3, y: 3 }],
    gold: [{ x: 3, y: 2 }, { x: 7, y: 5 }, { x: 6, y: 5 }],
    moons: [{ x: 7, y: 3 }],
    par: 13, budget: 16,
  },
  {
    id: 5, name: 'The Tower and Two Moons', act: 'Act II',
    hint: 'The tower enters, and a second moon with it. One cutout already stands where its shadow belongs — mind you do not move it.',
    hero: { x: 4, y: 4 }, lamp: 'low',
    props: [{ kind: 'tower', x: 4, y: 1 }, { kind: 'house', x: 3, y: 0 }],
    walls: [{ x: 7, y: 4 }, { x: 2, y: 4 }, { x: 2, y: 0 }, { x: 0, y: 5 }],
    gold: [{ x: 7, y: 3 }, { x: 5, y: 1 }, { x: 8, y: 2 }],
    moons: [{ x: 8, y: 0 }, { x: 5, y: 2 }],
    par: 8, budget: 11,
  },
  {
    id: 6, name: 'The Harbour at Closing Time', act: 'Act II',
    hint: 'Boat, tower and pine; four suns, two moons. Two suns start lit — the arrangement that keeps them is not the one that finishes.',
    hero: { x: 1, y: 0 }, lamp: 'low',
    props: [{ kind: 'boat', x: 0, y: 4 }, { kind: 'tower', x: 1, y: 2 }, { kind: 'tree', x: 3, y: 2 }],
    walls: [{ x: 7, y: 1 }, { x: 8, y: 3 }, { x: 6, y: 0 }, { x: 7, y: 5 }],
    gold: [{ x: 6, y: 2 }, { x: 3, y: 5 }, { x: 5, y: 1 }, { x: 2, y: 3 }],
    moons: [{ x: 2, y: 1 }, { x: 2, y: 4 }],
    par: 17, budget: 20,
  },
  {
    id: 7, name: 'The Cottage Across the Water', act: 'Act II',
    hint: 'One sun starts lit and the lamp starts high. Slide cottage and boat home, then lower the lamp to finish.',
    hero: { x: 3, y: 1 }, lamp: 'high',
    props: [{ kind: 'house', x: 1, y: 3 }, { kind: 'boat', x: 0, y: 2 }],
    walls: [{ x: 6, y: 2 }, { x: 5, y: 4 }, { x: 6, y: 0 }, { x: 6, y: 5 }],
    gold: [{ x: 4, y: 1 }, { x: 3, y: 4 }, { x: 2, y: 2 }],
    moons: [{ x: 5, y: 1 }, { x: 7, y: 1 }],
    par: 11, budget: 14,
  },
  {
    id: 8, name: 'The Village at Nightfall', act: 'Act II',
    hint: 'Pine, cottage and tower, four suns, two moons. The village crowds the left wing — walk it across in the right order.',
    hero: { x: 2, y: 1 }, lamp: 'low',
    props: [{ kind: 'tree', x: 1, y: 3 }, { kind: 'house', x: 2, y: 4 }, { kind: 'tower', x: 1, y: 2 }],
    walls: [{ x: 4, y: 1 }, { x: 3, y: 0 }, { x: 5, y: 5 }, { x: 5, y: 0 }],
    gold: [{ x: 7, y: 3 }, { x: 4, y: 4 }, { x: 4, y: 5 }, { x: 3, y: 3 }],
    moons: [{ x: 4, y: 2 }, { x: 8, y: 3 }],
    par: 15, budget: 18,
  },
  {
    id: 9, name: 'The Rose Gel', act: 'Act III',
    hint: 'Act III opens the lamp box: the rose sun only drinks a rose shadow (G, or the gel buttons) — and once lit, the dyed paper holds the colour.',
    hero: { x: 3, y: 4 }, lamp: 'low',
    props: [{ kind: 'boat', x: 4, y: 4 }, { kind: 'tower', x: 4, y: 1 }],
    walls: [{ x: 7, y: 4 }, { x: 7, y: 5 }, { x: 3, y: 2 }, { x: 1, y: 1 }],
    gold: [{ x: 3, y: 1 }, { x: 3, y: 3 }, { x: 6, y: 0, tint: 'rose' }],
    moons: [{ x: 8, y: 1 }],
    gelsEnabled: true, gelChanges: 2,
    par: 11, budget: 14,
  },
  {
    id: 10, name: 'The Draught from the Wings', act: 'Act III',
    hint: 'A draught blows west every 4 steps and slides every loose prop with it — watch the streaks, count the steps, and let the wind do some pushing.',
    hero: { x: 4, y: 2 }, lamp: 'low',
    props: [{ kind: 'tree', x: 6, y: 2 }, { kind: 'boat', x: 4, y: 1 }, { kind: 'tower', x: 3, y: 1 }],
    walls: [{ x: 7, y: 4 }, { x: 5, y: 3 }, { x: 1, y: 4 }, { x: 6, y: 4 }],
    gold: [{ x: 5, y: 1 }, { x: 8, y: 0 }, { x: 4, y: 1 }, { x: 6, y: 0 }],
    moons: [{ x: 0, y: 4 }, { x: 4, y: 0 }],
    gust: { every: 4, dir: 'W' },
    par: 15, budget: 18,
  },
  {
    id: 11, name: "The Keeper's Requests", act: 'Act III',
    hint: 'Rose and teal suns, sequenced — and the house takes requests: banked applause buys a lamp-rail nudge ([ ]) or an extra step (X).',
    hero: { x: 5, y: 3 }, lamp: 'low',
    props: [{ kind: 'tower', x: 1, y: 4 }, { kind: 'boat', x: 0, y: 1 }, { kind: 'house', x: 5, y: 1 }],
    walls: [{ x: 0, y: 5 }, { x: 1, y: 3 }, { x: 8, y: 4 }, { x: 2, y: 3 }],
    gold: [{ x: 7, y: 5 }, { x: 6, y: 5 }, { x: 2, y: 2, tint: 'rose' }, { x: 7, y: 2, tint: 'teal' }],
    moons: [{ x: 7, y: 0 }, { x: 7, y: 1 }],
    gelsEnabled: true, gelChanges: 3, economyEnabled: true,
    par: 13, budget: 16,
  },
  {
    id: 12, name: 'The Whole Company', act: 'Act III',
    hint: 'The finale: rose gel, a southward draught every 7 steps, and the house taking requests. Every system at once — every cutout earns its place.',
    hero: { x: 4, y: 2 }, lamp: 'high',
    props: [{ kind: 'tree', x: 3, y: 3 }, { kind: 'boat', x: 6, y: 1 }, { kind: 'tower', x: 2, y: 5 }],
    walls: [{ x: 1, y: 1 }, { x: 6, y: 5 }, { x: 7, y: 1 }, { x: 6, y: 4 }],
    gold: [{ x: 5, y: 0 }, { x: 5, y: 1 }, { x: 6, y: 0 }, { x: 4, y: 4, tint: 'rose' }],
    moons: [{ x: 8, y: 0 }, { x: 7, y: 2 }],
    gelsEnabled: true, gelChanges: 2, economyEnabled: true,
    gust: { every: 7, dir: 'S' },
    par: 19, budget: 22,
  },
];

const key = (x, y) => x + ',' + y;
export const inGrid = (x, y) => x >= 0 && x < GRID_W && y >= 0 && y < GRID_H;

export function offsetFor(state) {
  const base = LAMP_OFFSETS[state.lamp];
  return { x: base.x + state.notch, y: base.y };
}

export function createState(stage) {
  return {
    hero: { ...stage.hero },
    props: stage.props.map((p) => ({ ...p })),
    lamp: stage.lamp || 'low',
    gel: stage.gel || 'none',
    gelChangesLeft: stage.gelChanges ?? 0,
    lit: [], // indices of tinted suns latched by matching gel
    notch: 0,
    steps: 0,
    budget: stage.budget,
    status: 'playing', // 'playing' | 'won' | 'failed'
  };
}

function cloneState(s) {
  return {
    ...s,
    hero: { ...s.hero },
    props: s.props.map((p) => ({ ...p })),
    lit: [...(s.lit || [])],
  };
}

// Every shadow currently on the screen: hero first, then props.
// Shadows may fall off the screen edge — they simply cover nothing.
export function shadows(state) {
  const off = offsetFor(state);
  const out = [{
    kind: 'hero', x: state.hero.x + off.x, y: state.hero.y + off.y,
    fromX: state.hero.x, fromY: state.hero.y, tint: state.gel,
  }];
  for (const p of state.props) {
    out.push({
      kind: p.kind, x: p.x + off.x, y: p.y + off.y,
      fromX: p.x, fromY: p.y, tint: state.gel,
    });
  }
  return out;
}

// Which marks are covered right now, and whether the scene is won.
export function evaluate(state, stage) {
  const sh = shadows(state);
  const coveredGold = stage.gold.map((g, i) =>
    (g.tint && (state.lit || []).includes(i)) ||
    sh.some((s) => s.x === g.x && s.y === g.y && (!g.tint || s.tint === g.tint)));
  const coveredMoons = stage.moons.map((m) =>
    sh.some((s) => s.x === m.x && s.y === m.y));
  const allGold = coveredGold.every(Boolean);
  const moonClear = coveredMoons.every((c) => !c);
  return {
    coveredGold, coveredMoons,
    goldLit: coveredGold.filter(Boolean).length,
    goldTotal: stage.gold.length,
    moonCovered: !moonClear,
    won: allGold && moonClear,
  };
}

function wallSet(stage) {
  return new Set(stage.walls.map((w) => key(w.x, w.y)));
}

// Latch any tinted sun currently under a matching-tint shadow.
function latchTinted(state, stage, events) {
  const sh = shadows(state);
  stage.gold.forEach((g, i) => {
    if (g.tint && !state.lit.includes(i) &&
        sh.some((s) => s.x === g.x && s.y === g.y && s.tint === g.tint)) {
      state.lit.push(i);
      if (events) events.push({ type: 'gel-lit', index: i, tint: g.tint });
    }
  });
}

function finishStep(state, stage, events) {
  // Draught gust (M4 system, defined at M1): after every Nth paid
  // step, loose props slide one cell in the telegraphed direction.
  if (stage.gust && state.steps % stage.gust.every === 0) {
    const d = DIRS[stage.gust.dir];
    const walls = wallSet(stage);
    const moved = [];
    // Slide props farthest-first so a row can shuffle along.
    const order = state.props.map((p, i) => i).sort((a, b) => {
      const pa = state.props[a], pb = state.props[b];
      return (pb.x * d.x + pb.y * d.y) - (pa.x * d.x + pa.y * d.y);
    });
    for (const i of order) {
      const p = state.props[i];
      const nx = p.x + d.x, ny = p.y + d.y;
      const blocked = !inGrid(nx, ny) || walls.has(key(nx, ny)) ||
        (state.hero.x === nx && state.hero.y === ny) ||
        state.props.some((q, j) => j !== i && q.x === nx && q.y === ny);
      if (!blocked) { p.x = nx; p.y = ny; moved.push(p.kind); }
    }
    if (moved.length) events.push({ type: 'gust', dir: stage.gust.dir, moved });
  }
  latchTinted(state, stage, events);
  const ev = evaluate(state, stage);
  if (ev.won) {
    state.status = 'won';
    events.push({ type: 'win', steps: state.steps, spare: state.budget - state.steps });
  } else if (state.steps >= state.budget) {
    state.status = 'failed';
    events.push({ type: 'fail', steps: state.steps });
  }
  return ev;
}

// Apply one committed action. Actions: 'N'|'E'|'S'|'W' (step/push),
// 'lamp' (toggle lamp height), 'gel:rose'|'gel:teal'|'gel:none'
// (M4). Denials are named and free: unknown action, round closed,
// stage edge, wall flat, blocked prop, sealed system.
// Returns { ok, state, events, denial } — input state is untouched.
export function applyAction(state, stage, action) {
  const deny = (denial) => ({ ok: false, state, events: [], denial });
  if (state.status !== 'playing') {
    return deny(state.status === 'won'
      ? 'The scene is already complete — restage to play it again.'
      : 'The curtain has fallen on this scene — restage to try again.');
  }

  if (action === 'lamp') {
    const next = cloneState(state);
    next.lamp = state.lamp === 'low' ? 'high' : 'low';
    next.steps += 1;
    const events = [{ type: 'lamp', lamp: next.lamp }];
    finishStep(next, stage, events);
    return { ok: true, state: next, events, denial: null };
  }

  if (typeof action === 'string' && action.startsWith('gel:')) {
    const gel = action.slice(4);
    if (!GELS.includes(gel)) return deny('There is no such gel in the lamp box.');
    if (!stage.gelsEnabled) return deny('The gel box is still sealed — that trick comes in a later act.');
    if (gel === state.gel) return deny(`${cap(GEL_NAMES[gel])} is already in the lamp.`);
    if (state.gelChangesLeft <= 0) return deny('No gel changes left in the lamp box.');
    const next = cloneState(state);
    next.gel = gel;
    next.gelChangesLeft -= 1;
    next.steps += 1;
    const events = [{ type: 'gel', gel }];
    finishStep(next, stage, events);
    return { ok: true, state: next, events, denial: null };
  }

  const d = DIRS[action];
  if (!d) return deny('The puppeteer does not know that move.');

  const walls = wallSet(stage);
  const nx = state.hero.x + d.x, ny = state.hero.y + d.y;
  if (!inGrid(nx, ny)) return deny(`The stage edge stops you — no room to step ${d.name}.`);
  if (walls.has(key(nx, ny))) return deny(`A painted flat blocks the way ${d.name}.`);

  const next = cloneState(state);
  const events = [];
  const propIdx = next.props.findIndex((p) => p.x === nx && p.y === ny);
  if (propIdx >= 0) {
    const prop = next.props[propIdx];
    const px = nx + d.x, py = ny + d.y;
    if (!inGrid(px, py)) return deny(`${cap(PROP_NAMES[prop.kind])} is against the stage edge and cannot be pushed ${d.name}.`);
    if (walls.has(key(px, py))) return deny(`A painted flat stops ${PROP_NAMES[prop.kind]} from sliding ${d.name}.`);
    const other = next.props.find((p, j) => j !== propIdx && p.x === px && p.y === py);
    if (other) return deny(`${cap(PROP_NAMES[other.kind])} is in the way of ${PROP_NAMES[prop.kind]}.`);
    prop.x = px; prop.y = py;
    events.push({ type: 'push', kind: prop.kind, dir: action });
  }
  next.hero = { x: nx, y: ny };
  next.steps += 1;
  events.push({ type: 'step', dir: action });
  finishStep(next, stage, events);
  return { ok: true, state: next, events, denial: null };
}

function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// ---- Applause economy (M4 system, defined at M1) ----
// Spare steps on a win bank as applause. Applause is meta-currency
// held outside the stage state; purchases act on the live state.
export function bankApplause(state) {
  return state.status === 'won' ? Math.max(0, state.budget - state.steps) : 0;
}

// Lamp-nudge: shift the lamp rail one notch (dir -1/+1), moving
// every shadow one cell sideways. Costs applause, not a step.
export function buyNudge(state, stage, applause, dir) {
  if (!stage.economyEnabled) return { ok: false, state, applause, denial: 'The house is not taking requests yet — that comes in a later act.' };
  if (state.status !== 'playing') return { ok: false, state, applause, denial: 'The scene is closed — no lamp-nudge now.' };
  if (dir !== -1 && dir !== 1) return { ok: false, state, applause, denial: 'The lamp rail only nudges one notch at a time.' };
  if (state.notch + dir < NOTCH_MIN || state.notch + dir > NOTCH_MAX) {
    return { ok: false, state, applause, denial: 'The lamp rail is at the end of its track.' };
  }
  if (applause < NUDGE_COST) return { ok: false, state, applause, denial: `A lamp-nudge costs ${NUDGE_COST} applause — the house wants more.` };
  const next = cloneState(state);
  next.notch += dir;
  const events = [{ type: 'nudge', notch: next.notch }];
  latchTinted(next, stage, events);
  const ev = evaluate(next, stage);
  if (ev.won) {
    next.status = 'won';
    events.push({ type: 'win', steps: next.steps, spare: next.budget - next.steps });
  }
  return { ok: true, state: next, applause: applause - NUDGE_COST, events, denial: null };
}

export function buyExtraStep(state, stage, applause) {
  if (!stage.economyEnabled) return { ok: false, state, applause, denial: 'The house is not taking requests yet — that comes in a later act.' };
  if (state.status !== 'playing') return { ok: false, state, applause, denial: 'The scene is closed — no extra step now.' };
  if (applause < EXTRA_STEP_COST) return { ok: false, state, applause, denial: `An extra step costs ${EXTRA_STEP_COST} applause — the house wants more.` };
  const next = cloneState(state);
  next.budget += 1;
  return { ok: true, state: next, applause: applause - EXTRA_STEP_COST, events: [{ type: 'extra-step', budget: next.budget }], denial: null };
}

// ---- Solver ----
// Exact BFS over hero + props + lamp (+ gel / gust phase when the
// stage binds those systems). Purchases are never part of a par:
// pars certify the unaided scene. Returns { par, path } or null.
export function solve(stage, maxDepth = 40) {
  const start = createState({ ...stage, budget: Number.MAX_SAFE_INTEGER });
  if (evaluate(start, stage).won) return { par: 0, path: [] };
  const actions = ['N', 'E', 'S', 'W', 'lamp'];
  if (stage.gelsEnabled) actions.push('gel:rose', 'gel:teal', 'gel:none');
  const stateKey = (s) => [
    s.hero.x, s.hero.y, s.lamp, s.gel, s.gelChangesLeft, s.notch, (s.lit||[]).slice().sort().join('.'),
    stage.gust ? s.steps % stage.gust.every : 0,
    ...s.props.map((p) => p.kind + '@' + p.x + ',' + p.y).sort(),
  ].join('|');
  const seen = new Set([stateKey(start)]);
  let frontier = [{ state: start, path: [] }];
  for (let depth = 1; depth <= maxDepth; depth++) {
    const nextFrontier = [];
    for (const node of frontier) {
      for (const action of actions) {
        const r = applyAction(node.state, stage, action);
        if (!r.ok) continue;
        const path = [...node.path, action];
        if (r.state.status === 'won') return { par: depth, path };
        if (r.state.status !== 'playing') continue;
        const k = stateKey(r.state);
        if (seen.has(k)) continue;
        seen.add(k);
        nextFrontier.push({ state: r.state, path });
      }
    }
    if (!nextFrontier.length) return null;
    frontier = nextFrontier;
  }
  return null;
}

export function rankFor(steps, par) {
  if (steps <= par) return 'S';
  if (steps <= par + 2) return 'A';
  return 'B';
}

export function scoreFor(stage, state) {
  if (state.status !== 'won') return 0;
  const spare = Math.max(0, state.budget - state.steps);
  return 100 * stage.gold.length + 25 * spare + (state.steps <= stage.par ? 50 : 0);
}

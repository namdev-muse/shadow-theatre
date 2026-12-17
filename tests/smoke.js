// The Shadow Theatre v0.5.0 — smoke tests for the pure sim + file wiring.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  VERSION, STAGES, LAMP_OFFSETS, createState, applyAction, evaluate, shadows,
  solve, rankFor, scoreFor, bankApplause, buyNudge, buyExtraStep,
} from '../physics.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

check('version is 0.5.0', VERSION === '0.5.0');
check('package.json version matches', JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version === VERSION);
check('12 stages (three acts of four)', STAGES.length === 12 &&
  ['Act I','Act II','Act III'].every((a) => STAGES.filter((s) => s.act === a).length === 4));
check('lamp offsets: low climbs, high falls',
  LAMP_OFFSETS.low.x === 2 && LAMP_OFFSETS.low.y === -1 &&
  LAMP_OFFSETS.high.x === 2 && LAMP_OFFSETS.high.y === 1);

for (const stage of STAGES) {
  const start = createState(stage);
  check(`stage ${stage.id} starts unwon`, !evaluate(start, stage).won && start.status === 'playing');
  check(`stage ${stage.id} budget = par + 3`, stage.budget === stage.par + 3);
  const sol = solve(stage);
  check(`stage ${stage.id} solver certifies par ${stage.par}`, sol && sol.par === stage.par,
    sol ? 'solver par ' + sol.par : 'unsolvable');
  // replay solver path through the public sim
  let s = start;
  for (const a of sol.path) { const r = applyAction(s, stage, a); if (r.ok) s = r.state; }
  check(`stage ${stage.id} solver path wins in par`, s.status === 'won' && s.steps === stage.par);
  check(`stage ${stage.id} spare steps bank as applause`, bankApplause(s) === 3);
  check(`stage ${stage.id} score positive on win`, scoreFor(stage, s) > 0);
}

// sawtooth pacing
check('sawtooth pars 7/11/9/13/8/17/11/15/11/15/13/19',
  STAGES.map((s) => s.par).join('/') === '7/11/9/13/8/17/11/15/11/15/13/19');
// Act II entrances: boat stage 4, tower + second moon stage 5,
// boat + tower + pine with four suns and two moons stage 6
check('stage 4 introduces the boat', STAGES[3].props.some((p) => p.kind === 'boat'));
check('stage 5 introduces the tower and a second moon',
  STAGES[4].props.some((p) => p.kind === 'tower') && STAGES[4].moons.length === 2);
check('stage 6 fields boat + tower + pine, 4 suns, 2 moons',
  ['boat', 'tower', 'tree'].every((k) => STAGES[5].props.some((p) => p.kind === k)) &&
  STAGES[5].gold.length === 4 && STAGES[5].moons.length === 2);
check('stage 6 starts with two suns lit (the trap)',
  evaluate(createState(STAGES[5]), STAGES[5]).goldLit === 2);
// stage 4's amidships flat is load-bearing for push order
check('stage 4 flat at (3,3) raises par 12 -> 13',
  solve({ ...STAGES[3], walls: STAGES[3].walls.filter((w) => !(w.x === 3 && w.y === 3)) }).par === 12);
// Act III binds the depth systems, one at a time then combined:
// stage 9 rose gel, stage 10 westward draught, stage 11 rose+teal
// with the applause economy, stage 12 all systems. Ablation gates:
// removing a bound system changes par (or makes the scene
// unwinnable — tinted suns cannot light under clear glass).
check('stage 9 binds gels only (rose sun, 2 changes)',
  STAGES[8].gelsEnabled && STAGES[8].gelChanges === 2 &&
  STAGES[8].gold.some((g) => g.tint === 'rose') && !STAGES[8].gust && !STAGES[8].economyEnabled);
check('stage 9 gel ablation: untinted par 10 < 11 (gel is load-bearing)',
  solve({ ...STAGES[8], gold: STAGES[8].gold.map((g) => ({ x: g.x, y: g.y })) }).par === 10);
check('stage 10 binds the draught only (west every 4)',
  STAGES[9].gust && STAGES[9].gust.every === 4 && STAGES[9].gust.dir === 'W' &&
  !STAGES[9].gelsEnabled && !STAGES[9].economyEnabled);
check('stage 10 gust ablation: no-draught par 16 > 15 (wind does pushing)',
  solve({ ...STAGES[9], gust: undefined }).par === 16);
check('stage 10 par path rides 3 gusts', (() => {
  let st = createState(STAGES[9]), gusts = 0;
  for (const a of solve(STAGES[9]).path) {
    const r = applyAction(st, STAGES[9], a);
    if (r.events.some((e) => e.type === 'gust')) gusts++;
    st = r.state;
  }
  return gusts === 3 && st.status === 'won';
})());
check('stage 11 binds rose+teal gels and the applause economy',
  STAGES[10].gelsEnabled && STAGES[10].economyEnabled &&
  STAGES[10].gold.some((g) => g.tint === 'rose') &&
  STAGES[10].gold.some((g) => g.tint === 'teal'));
check('stage 11 starts moon-covered (the trap)',
  evaluate(createState(STAGES[10]), STAGES[10]).moonCovered);
check('stage 11 par path sequences teal then rose (both latch)', (() => {
  let st = createState(STAGES[10]); const lit = [];
  for (const a of solve(STAGES[10]).path) {
    const r = applyAction(st, STAGES[10], a);
    lit.push(...r.events.filter((e) => e.type === 'gel-lit').map((e) => e.tint));
    st = r.state;
  }
  return lit.join(',') === 'teal,rose' && st.status === 'won';
})());
check('stage 11 economy ablation: extra step rescues a wasted line', (() => {
  // par line + 4 wasted lamp toggles = 17 steps > budget 16: fails
  // unaided, wins when an extra step is bought with applause.
  const path = solve(STAGES[10]).path;
  const wasted = ['lamp', 'lamp', 'lamp', 'lamp', ...path];
  let st = createState(STAGES[10]);
  for (const a of wasted) { const r = applyAction(st, STAGES[10], a); if (r.ok) st = r.state; }
  if (st.status !== 'failed') return false;
  st = createState(STAGES[10]);
  const buy = buyExtraStep(st, STAGES[10], 3);
  if (!buy.ok) return false;
  st = buy.state;
  for (const a of wasted) { const r = applyAction(st, STAGES[10], a); if (r.ok) st = r.state; }
  return st.status === 'won' && st.steps === 17;
})());
check('stage 12 finale: gels + economy + southward draught, par 19',
  STAGES[11].gelsEnabled && STAGES[11].economyEnabled &&
  STAGES[11].gust && STAGES[11].gust.dir === 'S' && STAGES[11].par === 19);
check('stage 12 gust ablation: no-draught par 21 > 19',
  solve({ ...STAGES[11], gust: undefined }).par === 21);
check('stage 12 gel ablation: untinted par 18 < 19 (rose sun is load-bearing)',
  solve({ ...STAGES[11], gold: STAGES[11].gold.map((g) => ({ x: g.x, y: g.y })) }).par === 18);
check('tinted suns cannot light under clear glass (gels necessary)',
  [8, 10, 11].every((i) => {
    const st = createState(STAGES[i]);
    return STAGES[i].gold.every((g, gi) => !g.tint || !evaluate(st, STAGES[i]).coveredGold[gi]);
  }));
check('no gold or moon sits on a painted flat',
  STAGES.every((st) => [...st.gold, ...st.moons].every((g) =>
    !st.walls.some((w) => w.x === g.x && w.y === g.y))));
// lamp toggle is load-bearing in stages 2, 3, 5, 6, 7, 8, 11, 12
for (const i of [1, 2, 4, 5, 6, 7, 10, 11]) {
  check(`stage ${i + 1} par path uses the lamp lever`, solve(STAGES[i]).path.includes('lamp'));
}
// stage 1 teaches pushing
check('stage 1 par path pushes the pine', (() => {
  let s = createState(STAGES[0]);
  for (const a of solve(STAGES[0]).path) {
    const r = applyAction(s, STAGES[0], a);
    if (r.events.some((e) => e.type === 'push')) return true;
    if (r.ok) s = r.state;
  }
  return false;
})());

// --- named free denials ---
const s1 = STAGES[0];
const start1 = createState(s1);
let r = applyAction(start1, s1, 'jump');
check('unknown action denied by name, free', !r.ok && /does not know/.test(r.denial) && r.state.steps === 0);
r = applyAction({ ...start1, hero: { x: 0, y: 0 } }, s1, 'W');
check('stage edge denied by name, free', !r.ok && /stage edge/.test(r.denial) && r.state.steps === 0);
r = applyAction({ ...start1, hero: { x: 2, y: 1 } }, s1, 'E');
check('painted flat denied by name, free', !r.ok && /painted flat/.test(r.denial));
r = applyAction({ ...start1, hero: { x: 2, y: 3 }, props: [{ kind: 'tree', x: 1, y: 3 }] }, s1, 'W');
check('push works when far cell free', r.ok && r.state.props[0].x === 0 && r.state.hero.x === 1);
r = applyAction({ ...start1, hero: { x: 1, y: 3 }, props: [{ kind: 'tree', x: 0, y: 3 }] }, s1, 'W');
check('push into stage edge denied by name', !r.ok && /stage edge/.test(r.denial));
r = applyAction(start1, s1, 'gel:rose');
check('gel box denied by name before Act III', !r.ok && /sealed/.test(r.denial));

// lamp toggle costs a step and flips shadow direction
r = applyAction(start1, s1, 'lamp');
check('lamp toggle costs 1 step, high lamp', r.ok && r.state.steps === 1 && r.state.lamp === 'high');
const heroShadowLow = shadows(start1)[0];
const heroShadowHigh = shadows(r.state)[0];
check('shadow climbs under low lamp, falls under high',
  heroShadowLow.y === start1.hero.y - 1 && heroShadowHigh.y === start1.hero.y + 1 &&
  heroShadowLow.x === start1.hero.x + 2);

// moon blocks the win even with all suns lit (synthetic stage)
const moonStage = {
  id: 99, hero: { x: 1, y: 2 }, lamp: 'low', props: [],
  walls: [], gold: [{ x: 3, y: 1 }], moons: [{ x: 3, y: 1 }], par: 1, budget: 4,
};
check('moon-covered scene is not won', !evaluate(createState(moonStage), moonStage).won &&
  evaluate(createState(moonStage), moonStage).moonCovered);

// fail at budget, round-closed denial afterwards
let s = createState(s1);
for (let i = 0; i < s1.budget; i++) { const rr = applyAction(s, s1, 'lamp'); if (rr.ok) s = rr.state; }
check('lamp-spam exhausts budget and fails (not a win)', s.status === 'failed');
r = applyAction(s, s1, 'E');
check('closed round denied by name', !r.ok && /curtain has fallen/.test(r.denial));

// ranks
check('rank S at par, A at par+2, B beyond',
  rankFor(7, 7) === 'S' && rankFor(9, 7) === 'A' && rankFor(10, 7) === 'B');

// determinism: same path, same end state
const replay = () => {
  let st = createState(STAGES[1]);
  for (const a of solve(STAGES[1]).path) { const rr = applyAction(st, STAGES[1], a); if (rr.ok) st = rr.state; }
  return JSON.stringify(st);
};
check('sim is deterministic', replay() === replay());

// --- depth systems bound at M4 (synthetic stages) ---
// (a) gels: tinted gold only counts under matching tint
const gelStage = {
  id: 98, hero: { x: 1, y: 2 }, lamp: 'low', props: [], walls: [],
  gold: [{ x: 3, y: 1, tint: 'rose' }], moons: [], par: 1, budget: 5,
  gelsEnabled: true, gelChanges: 2,
};
let gs = createState(gelStage);
check('tinted sun unlit under clear glass', !evaluate(gs, gelStage).won);
r = applyAction(gs, gelStage, 'gel:teal');
check('wrong gel does not light a rose sun', r.ok && !evaluate(r.state, gelStage).won && r.state.gelChangesLeft === 1);
r = applyAction(r.state, gelStage, 'gel:rose');
check('matching gel lights the sun and wins', r.ok && r.state.status === 'won');
// latch: once lit under matching gel, the tinted sun stays lit
const latchStage = {
  id: 95, hero: { x: 1, y: 2 }, lamp: 'low', props: [], walls: [],
  gold: [{ x: 3, y: 1, tint: 'rose' }, { x: 5, y: 1 }], moons: [], par: 3, budget: 9,
  gelsEnabled: true, gelChanges: 3,
};
let ls = createState(latchStage);
ls = applyAction(ls, latchStage, 'gel:rose').state;
check('rose sun latches under rose gel', ls.lit.length === 1 && evaluate(ls, latchStage).goldLit === 1);
ls = applyAction(ls, latchStage, 'gel:teal').state;
ls = applyAction(ls, latchStage, 'E').state;
ls = applyAction(ls, latchStage, 'E').state;
check('latched sun stays lit after gel change + move (win)', ls.status === 'won');
r = applyAction(gs, gelStage, 'gel:none');
check('re-selecting current gel denied by name', !r.ok && /already/.test(r.denial));

// (b) applause economy: nudge shifts every shadow, extra step extends budget
const ecoStage = {
  id: 97, hero: { x: 1, y: 2 }, lamp: 'low', props: [{ kind: 'tree', x: 1, y: 4 }],
  walls: [], gold: [{ x: 4, y: 1 }], moons: [], par: 1, budget: 5, economyEnabled: true,
};
let es = createState(ecoStage);
let buy = buyNudge(es, ecoStage, 5, 1);
check('lamp-nudge costs 2 applause, shifts shadows +1x',
  buy.ok && buy.applause === 3 && shadows(buy.state)[0].x === shadows(es)[0].x + 1);
check('nudge can complete the scene', buy.state.status === 'won');
buy = buyNudge(es, ecoStage, 1, 1);
check('nudge denied without enough applause', !buy.ok && /applause/.test(buy.denial));
buy = buyExtraStep(es, ecoStage, 3);
check('extra step costs 3 applause, budget +1', buy.ok && buy.applause === 0 && buy.state.budget === 6);
buy = buyNudge(start1, s1, 9, 1);
check('economy denied by name before Act III', !buy.ok && /later act/.test(buy.denial));

// (c) draught gusts slide loose props on schedule
const gustStage = {
  id: 96, hero: { x: 0, y: 0 }, lamp: 'low', props: [{ kind: 'boat', x: 3, y: 3 }],
  walls: [], gold: [{ x: 8, y: 0 }], moons: [], par: 9, budget: 30,
  gust: { every: 2, dir: 'E' },
};
let us = createState(gustStage);
us = applyAction(us, gustStage, 'S').state;
check('no gust before the scheduled step', us.props[0].x === 3);
const gustResult = applyAction(us, gustStage, 'S');
check('gust slides loose prop east on step 2',
  gustResult.state.props[0].x === 4 &&
  gustResult.events.some((e) => e.type === 'gust'));

// --- file wiring ---
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
check('index.html loads game.js + style.css + favicon',
  index.includes('game.js') && index.includes('style.css') && index.includes('favicon.svg'));
check('index.html has bound system chips + systems ticket',
  (index.match(/bound-chip/g) || []).length >= 3 && index.includes('id="systems"') &&
  index.includes('data-gel="rose"') && index.includes('btn-nudge-l') && index.includes('btn-extra'));
const game = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
check('game.js exposes playtest hooks + deep links',
  game.includes('__shadowTheatre') && game.includes("params.get('level')") && game.includes("params.get('unlock')"));
check('game.js header carries version', game.includes(`v${VERSION}`));
const physics = fs.readFileSync(path.join(root, 'physics.js'), 'utf8');
check('physics.js header carries version', physics.includes(`v${VERSION}`));
check('no Math.random in physics.js sim', !/Math\.random\s*\(/.test(physics));

console.log(`\nsmoke: ${passed}/${passed + failed} passed`);
if (failed) process.exitCode = 1;

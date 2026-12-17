// The Shadow Theatre v1.0.0 — bot gates. The solver bot must clear
// every stage at par; random / same-direction / alternating-pair /
// no-input bots must fail every stage (asserted, with metrics).
import { STAGES, createState, applyAction, solve } from '../physics.js';

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ACTIONS = ['N', 'E', 'S', 'W', 'lamp'];
const GEL_ACTIONS = ['gel:rose', 'gel:teal', 'gel:none'];

for (const stage of STAGES) {
  const sol = solve(stage);
  let s = createState(stage);
  for (const a of sol.path) { const r = applyAction(s, stage, a); if (r.ok) s = r.state; }
  check(`stage ${stage.id} solver bot clears at par ${stage.par} [${sol.path.join(' ')}]`,
    s.status === 'won' && s.steps === stage.par);

  // no-input bot
  check(`stage ${stage.id} no-input bot does not win`, createState(stage).status !== 'won');

  // same-direction + alternating-pair spam
  const seqs = [['N'], ['E'], ['S'], ['W'], ['lamp'],
    ['N', 'S'], ['E', 'W'], ['N', 'E'], ['E', 'S'], ['S', 'W'], ['W', 'N'],
    ['lamp', 'E'], ['lamp', 'N'], ['lamp', 'S'], ['lamp', 'W'],
    ['gel:rose'], ['gel:rose', 'gel:teal'], ['gel:rose', 'E'], ['gel:teal', 'lamp']];
  let spamWins = 0;
  for (const seq of seqs) {
    let st = createState(stage);
    for (let i = 0; i < 300 && st.status === 'playing'; i++) {
      const r = applyAction(st, stage, seq[i % seq.length]);
      if (r.ok) st = r.state;
    }
    if (st.status === 'won') spamWins++;
  }
  check(`stage ${stage.id} spam bots fail (${seqs.length} sequences, ${spamWins} wins)`, spamWins === 0);

  // random bot, 500 seeded trials
  let randomWins = 0;
  for (let trial = 0; trial < 500; trial++) {
    const rand = rng(1000 + trial * 7919 + stage.id * 104729);
    let st = createState(stage);
    for (let i = 0; i < 300 && st.status === 'playing'; i++) {
      const acts = stage.gelsEnabled ? [...ACTIONS, ...GEL_ACTIONS] : ACTIONS;
      const r = applyAction(st, stage, acts[Math.floor(rand() * acts.length)]);
      if (r.ok) st = r.state;
    }
    if (st.status === 'won') randomWins++;
  }
  check(`stage ${stage.id} random bot 0/500 wins (got ${randomWins})`, randomWins === 0);
}

console.log(`\nbot: ${passed}/${passed + failed} passed`);
if (failed) process.exitCode = 1;

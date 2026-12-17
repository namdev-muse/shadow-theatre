# The Shadow Theatre

A 2D shadow-puppet theatre puzzle. Step the puppeteer cutout across
the stage, push the prop cutouts — pine, cottage, boat, tower — and
raise or lower the oil lamp. A low lamp throws every shadow up and
to the right; a high lamp presses them down. Land each shadow on a
golden sun mark, keep every shadow clear of the silver moon, and
finish the scene before your steps run out.

![The foyer](docs/screenshots/menu-1280x720.png)

![Stage 2 — The Cottage at Dusk](docs/screenshots/stage2-1280x720.png)

![Stage 6 — The Harbour at Closing Time](docs/screenshots/stage6-1280x720.png)

![Stage 12 — The Whole Company, rose gel in the lamp](docs/screenshots/active-1280x720.png)

## How to play

- **Arrow keys / WASD** (or the brass pads) — step one cell; stepping
  into a prop cutout pushes it if the far cell is free.
- **L** (or the lamp pad) — raise / lower the lamp. Every shadow
  jumps to the other side of its cutout. It costs a step, like
  everything else.
- **G** (or the gel buttons) — slide a coloured gel into the lamp
  (Act III). A rose/teal sun only drinks a shadow of its own
  colour — and once lit, the dyed paper holds the colour, so
  coloured suns are sequenced. Gel changes are limited per scene.
- **[ ]** — spend 2 banked applause to nudge the lamp rail,
  sliding every shadow one cell sideways. **X** — spend 3
  applause on an extra step. (Act III; purchases never count
  toward par.)
- **R** restage · **P** pause · **M** mute · **Esc** foyer.

Win a scene by covering every golden sun with some cutout's shadow
while no shadow touches a silver moon, within the step budget
(par + 3). Ranks S/A/B and best step counts are saved per stage;
spare steps on a win bank as applause.

Act III binds the depth systems, one at a time then combined:
coloured gels (stage 9), a telegraphed draught that slides loose
props on a step schedule (stage 10), rose+teal sequencing with the
applause economy (stage 11), and all three at once in the finale
(stage 12).

## Design notes

- One readable verb — step — with depth from systems colliding:
  pushable props, the lamp-height projection flip, and (Act III)
  gels that latch, the applause economy and draught gusts. Every
  bound system is ablation-gated in tests: remove it and par
  changes, or the scene cannot be won at all.
- The sim in `physics.js` is pure and deterministic (no DOM, no
  canvas, no `Math.random`). An exact BFS solver over
  hero + props + lamp certifies every par; layouts were
  design-searched against it.
- Degenerate play is gated in tests: random (0/500 per stage),
  same-direction, alternating-pair and no-input bots must fail every
  stage.
- No oracle: the screen shows where shadows *are*, never where they
  should go. Denials are named and free.

## Running locally

No build step. Serve the folder and open it:

```sh
python3 -m http.server 8946
# http://localhost:8946/
```

Playtest deep links: `?level=N` jumps to a stage, `?unlock=1`
unlocks all stage cards.

## Tests

```sh
node tests/smoke.js        # sim + wiring (137 checks)
node tests/bot.js          # solver clears at par; degenerate bots fail
node tests/render-check.js # headless Firefox: menu, keyboard win, size sweep
node tests/tail-check.js   # last stage clear + honest fail path
node tests/screenshots.js  # evidence captures into docs/screenshots/
```

## The scenes

Twelve scenes in three acts of four; the foyer tickets carry act
headings with per-act completion counts. Act I teaches
step-and-shadow, the push and the lamp lever, and brings in the
little boat (stage 4, whose amidships flat makes push order a
real decision). Act II adds the tower and a second silver moon
(stage 5 — one cutout already stands where its shadow belongs),
a harbour scene with two suns starting lit as a trap (stage 6),
cottage-and-boat (stage 7) and the whole village crowded into
the left wing (stage 8). Act III binds the depth systems: the rose gel (stage 9, par 11 —
the tinted sun sits on the hard mark, because tinting an easy sun
lets the latch trivialise a scene), a westward draught every four
steps that does some of your pushing (stage 10, par 15; 16 without
the wind), rose and teal suns sequenced under the applause economy
(stage 11, par 13), and the whole company with every system at
once (stage 12, par 19; 21 without the draught).
Sawtooth pars: 7/11/9/13 · 8/17/11/15 · 11/15/13/19, every one
solver-certified and bot-gated.

## Status

v1.0.0 — twelve stages in three acts, depth systems bound in Act III, PEAK presentation pass (visual scorecard 2.6 avg, no category below 2).
Built with vanilla Canvas 2D.
MIT licensed.

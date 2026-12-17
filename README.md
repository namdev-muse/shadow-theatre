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

## How to play

- **Arrow keys / WASD** (or the brass pads) — step one cell; stepping
  into a prop cutout pushes it if the far cell is free.
- **L** (or the lamp pad) — raise / lower the lamp. Every shadow
  jumps to the other side of its cutout. It costs a step, like
  everything else.
- **R** restage · **P** pause · **M** mute · **Esc** foyer.

Win a scene by covering every golden sun with some cutout's shadow
while no shadow touches a silver moon, within the step budget
(par + 3). Ranks S/A/B and best step counts are saved per stage;
spare steps on a win bank as applause.

Later acts (sealed in the foyer for now) add coloured gels that tint
shadows, applause that buys lamp-rail nudges and extra steps, and
draughts from the wings that slide loose props.

## Design notes

- One readable verb — step — with depth from systems colliding:
  pushable props, the lamp-height projection flip, and (from Act II)
  gels, the applause economy and gusts.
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
node tests/smoke.js        # sim + wiring (81 checks)
node tests/bot.js          # solver clears at par; degenerate bots fail
node tests/render-check.js # headless Firefox: menu, keyboard win, size sweep
node tests/tail-check.js   # last stage clear + honest fail path
node tests/screenshots.js  # evidence captures into docs/screenshots/
```

## The scenes

Act I teaches step-and-shadow, the push and the lamp lever
(pars 7/11/9). Act II (v0.2.0) brings the little boat (stage 4,
whose amidships flat makes push order a real decision), the tower
and a second silver moon (stage 5 — one cutout already stands
where its shadow belongs), and a harbour finale with boat, tower
and pine, four suns and two moons (stage 6, par 17, two suns
starting lit as a trap). Sawtooth pars: 7/11/9/13/8/17.

## Status

v0.2.0 — Act I + Act II, six stages. Built with vanilla Canvas 2D.
MIT licensed.

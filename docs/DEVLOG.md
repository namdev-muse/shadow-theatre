# Devlog

## v1.0.0 — release (2026-12-17, game #50 M6)

The release gate. No gameplay, feel or UI code changes from the
playtested v0.5.0 build — version bump, README and this entry only.
M1–M5 all shipped live and playtested FUN GO in a real browser
(Stage 1 par 7, Stage 4 par 13, Stage 12 par 20 at v0.3.0, Stage 11
par 13 + Stage 10 gust live at v0.4.0, Stage 12 par 19 Rank S at
v0.5.0). Visual scorecard on active-play captures: 2.6 average, no
category below 2 — PEAK bar met. Twelve scenes in three acts,
sawtooth pars 7/11/9/13 · 8/17/11/15 · 11/15/13/19, every par
solver-certified; random (0/500 per stage), same-direction,
alternating-pair and no-input bots fail every stage. Final live
playthrough on the pushed v1.0.0 gates the release tag.

## v0.5.0 — PEAK graphics + menu max-out (2026-12-17, game #50 M5)

The presentation pass, and a layout defect fix first: the HUD and
systems tickets used to cover board cells (stage 1's flat, stage
12's tower). The board now lives in the clear rectangle between
the HUD strip, the lamp wing, the systems/pads column and the
footlights, with a render-check gate asserting no ticket or pad
overlaps a cell. The foyer is a showpiece: an oxblood marquee
sign with brass bulbs over the live drifting shadow scene, ticket
cards below with sun/moon corner marks. Authored detail on every
cutout (scarf tail and coat buttons, baubles and a brass star on
the pine, lamplit window and chimney smoke on the cottage, sail
seams and portholes on the boat, banner and stone courses on the
tower), painted flats in varied tints with hill-and-moon motifs,
a layered painted backdrop (two hill layers, river, far cottage),
sun cheeks and sleepy cratered moons, deeper tinted shadows with
double lit rings, dust motes in the beam, the gel disc visible in
the lamp, rail notches beside the lamp rail, valance fringe, and
the audience silhouetted along the bottom. Portrait got a scaled
UI kit, two-across cards and a lamp wing that is no longer clipped
by the curtain. Visual scorecard on active-play captures
(1280x720 + 1920x1080): art direction 3, pieces 3, obstacles 2,
rewards 3, world 3, materials 2, lighting 3, VFX 2, UI 3,
performance 2 — average 2.6, no category below 2. Smoke, bot
48/48, render-check 65/65, tail-check 8/8. Next: M6 release gate.

## v0.4.0 — Act III binds the depth systems (2026-12-17, game #50 M4)

The three systems seeded in the sim at M1 are live, one at a time
then combined. Stage 9 *The Rose Gel* (par 11) teaches gels: a
tinted sun only drinks a matching shadow, and once lit the dyed
paper holds the colour (latched) — necessary, because with every
shadow sharing one tint, rose+teal suns could never be lit
simultaneously; latching turns them into a sequencing decision.
Design lesson from the solver: tint the HARD sun — tinting an easy
one lets the latch trivialise the scene (stage 9 par 10 → 5).
Stage 10 *The Draught from the Wings* (par 15) is a new layout
scramble-searched around a westward gust every 4 steps; the wind
does real pushing (par 16 without it, three gusts on the par
line), telegraphed by streaks that quicken as the gust step nears
plus a countdown in the systems ticket. Stage 11 *The Keeper's
Requests* (par 13) sequences teal then rose and opens the applause
economy: banked applause buys a lamp-rail nudge (2) or an extra
step (3), never counted toward par — its ablation is a rescue
proof (a wasted line that fails unaided wins with a bought step).
Stage 12 *The Whole Company* (par 19) runs all three systems at
once; removing the draught raises par to 21, removing the rose
tint drops it to 18. Systems UI is a second ticket stub (gel
buttons, house requests, draught countdown) that only appears in
Act III; shadows and the lamp beam take the gel colour, latched
suns wear a check. Smoke 137/137, bot 48/48 (random bots now also
throw gels), render-check 63/63, tail-check 8/8. Next: M5 PEAK
graphics + menu max-out.

## v0.3.0 — Twelve scenes in three acts (2026-12-17, game #50 M3)

The full round structure: six new scenes (stages 7–12) complete
three acts of four — Act I 7/11/9/13, Act II 8/17/11/15, Act III
10/17/13/20, sawtooth throughout, every par solver-certified and
bot-gated (random 0/500, spam and no-input fail). Act III layouts
were scramble-searched from a solved arrangement; stage 10's
upstage flat is load-bearing (par 17 → 15 without it) and stage
11 starts with a shadow on a moon. The foyer now carries act
headings with per-act completion counts, compacted so all three
acts fit one ticket at 1280×720. Lamp work is load-bearing in
nine of the twelve scenes; stage 9 is the honest-pushing rest.
Next: M4 binds the sealed systems — coloured gels, the applause
economy and draught gusts.

## v0.2.0 — Act II: boat, tower, second moon (2026-12-17, game #50 M2)

Six scenes now, sawtooth pars **7 / 11 / 9 / 13 / 8 / 17**.
Stage 4, *The Boat on the Paper Sea*, introduces the boat; its
painted flat amidships is load-bearing (removing it drops par
13 → 12), so which cutout you slide first around the flat is a
real decision — nine of the thirteen par steps are pushes.
Stage 5, *The Tower and Two Moons*, is the rest scene (par 8):
the tower enters, a second silver moon with it, and the cottage
already stands where its shadow belongs under the raised lamp —
the lesson is not moving what is already set. Stage 6, *The
Harbour at Closing Time* (par 17), fields boat + tower + pine
against four suns and two moons, and starts with two suns lit:
the arrangement that keeps them is not the one that finishes.
All three layouts design-searched against the exact BFS solver,
bot-gated (random 0/500 in tests, 0/2000 at design time; spam
and no-input bots fail everywhere). Lamp lever load-bearing in
stages 5 and 6.

## v0.1.0 — Act I (2026-12-17, game #50 M1, built locally)

The fiftieth game in the rolling sprint, and the 2D game of its
loop: a candlelit shadow-puppet theatre. One verb — step the
puppeteer — and the whole puzzle is where the lamp throws the
shadows. Low lamp: shadows climb two cells right and one up. High
lamp: two right, one down. Pushable prop cutouts (pine, cottage;
boat and tower silhouettes authored for later acts) cast combined
silhouettes with the hero, golden suns must be covered, the silver
moon must stay clear.

- 3 stages, sawtooth pars **7 / 11 / 9** (budgets par + 3),
  design-searched against the exact BFS solver and bot-gated:
  random 0/500 per stage in tests (0/2000 across extra seed bases
  at design time), same-direction / alternating-pair / no-input
  bots fail everywhere. The lamp lever is load-bearing in the par
  paths of stages 2 and 3; stage 1 teaches pushing; stage 3 starts
  with the cottage shadow sitting on the moon.
- Depth systems defined and unit-tested in the pure sim, sealed as
  "?" chips in the foyer: coloured gels (tinted suns need matching
  shadow tint, limited gel changes), applause economy (spare steps
  bank; lamp-rail nudge shifts every shadow, extra step for sale),
  draught gusts (loose props slide on a telegraphed schedule).
- Identity: oxblood curtains with gold tiebacks, carved proscenium
  frame with brass studs, warm cream paper screen with painted
  hills, ink-black cutouts on puppet rods, ticket-stub UI panels,
  brass direction pads, footlights, hanging star/moon cutouts.
  Showpiece foyer over a live animated shadow scene.
- Juice/audio: shadow softening + scale pulse on step, footlight
  flicker, gold burst + applause on a win, synthesized woodblock /
  paper / plucked-string Web Audio. R/P/M, reduce-shake and
  reduce-flashing toggles, `?level=N` / `?unlock=1` deep links.
- Tests: smoke 56/56, bot 12/12, render-check 35/35 (1280×720,
  2560×1080, 1080×2340), tail-check 8/8, screenshots eye-inspected.
  One design-search casualty: the first stage-3 layout fell to a
  random bot once in 500 under fresh seeds and was replaced.

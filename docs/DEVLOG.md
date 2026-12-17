# Devlog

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

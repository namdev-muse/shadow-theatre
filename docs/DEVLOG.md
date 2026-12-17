# The Shadow Theatre — devlog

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

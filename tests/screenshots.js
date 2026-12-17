// The Shadow Theatre v0.5.0 — capture the evidence set into
// docs/screenshots/ for eye inspection and the README.
import fs from 'node:fs';
import path from 'node:path';
import { launchGame, GAME_DIR } from './browser-harness.js';

const shots = path.join(GAME_DIR, 'docs', 'screenshots');
fs.mkdirSync(shots, { recursive: true });

const { page, goto, close } = await launchGame({ width: 1280, height: 720 });
try {
  await goto('');
  await page.waitForTimeout(1400); // let the drifting puppets cross
  await page.screenshot({ path: path.join(shots, 'menu-1280x720.png') });

  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
    await goto(`?level=${n}`);
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(shots, `stage${n}-1280x720.png`) });
  }

  // Act III systems: rose gel in the lamp, draught telegraph
  await goto('?level=9');
  await page.evaluate(() => window.__shadowTheatre.act('gel:rose'));
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(shots, 'stage9-gel-1280x720.png') });
  await goto('?level=11');
  await page.evaluate(() => { window.__shadowTheatre.save().applause = 7; window.__shadowTheatre.act('gel:teal'); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(shots, 'stage11-systems-1280x720.png') });

  // motion sequence: anticipation (lamp low) -> lever -> shadows fallen
  await goto('?level=2');
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(shots, 'motion-a-lamp-low-1280x720.png') });
  await page.keyboard.press('KeyL');
  await page.waitForTimeout(160);
  await page.screenshot({ path: path.join(shots, 'motion-b-lever-1280x720.png') });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(shots, 'motion-c-lamp-high-1280x720.png') });

  // win flourish on stage 1
  await goto('?level=1');
  await page.evaluate(() => {
    for (const a of ['E', 'E', 'S', 'W', 'W', 'S', 'S']) window.__shadowTheatre.act(a);
  });
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(shots, 'win-flourish-1280x720.png') });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(shots, 'complete-1280x720.png') });
  // active play, late game: rose gel in, shadows mid-scene (scorecard)
  await goto('?level=12');
  await page.evaluate(() => {
    const g = window.__shadowTheatre;
    g.save().applause = 6;
    for (const a of ['gel:rose', 'E', 'E', 'S']) g.act(a);
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(shots, 'active-1280x720.png') });
  // fail state: waste stage 12's budget on lamp toggles
  await goto('?level=12');
  await page.evaluate(() => {
    for (let i = 0; i < 30; i++) window.__shadowTheatre.act('lamp');
  });
  await page.waitForTimeout(1100);
  await page.screenshot({ path: path.join(shots, 'fail-1280x720.png') });
  // desktop-first evidence at 1920x1080
  await page.setViewportSize({ width: 1920, height: 1080 });
  await goto('');
  await page.waitForTimeout(1400);
  await page.screenshot({ path: path.join(shots, 'menu-1920x1080.png') });
  await goto('?level=12');
  await page.evaluate(() => {
    const g = window.__shadowTheatre;
    g.save().applause = 6;
    for (const a of ['gel:rose', 'E', 'E', 'S']) g.act(a);
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(shots, 'active-1920x1080.png') });
  console.log('screenshots written to', shots);
} finally {
  await close();
}

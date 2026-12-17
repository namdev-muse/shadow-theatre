// The Shadow Theatre v0.3.0 — headless render check: menu, stage 1
// keyboard playthrough to a win, denial, pause, accessibility
// toggles, and a size sweep (screenshots saved for eye inspection).
import fs from 'node:fs';
import path from 'node:path';
import { launchGame, makeChecker, GAME_DIR } from './browser-harness.js';

const { check, summary } = makeChecker('render-check');
const shots = path.join(GAME_DIR, 'docs', 'screenshots');
fs.mkdirSync(shots, { recursive: true });

const sizes = [
  { width: 1280, height: 720 },
  { width: 2560, height: 1080 },
  { width: 1080, height: 2340 },
];

for (const size of sizes) {
  const tag = `${size.width}x${size.height}`;
  const { page, errors, goto, close } = await launchGame(size);
  try {
    await goto('');
    check(`${tag} menu mode`, await page.evaluate(() => window.__shadowTheatre.mode()) === 'menu');
    check(`${tag} version hook 0.3.0`, await page.evaluate(() => window.__shadowTheatre.version) === '0.3.0');
    check(`${tag} 12 stage cards`, await page.locator('.stage-card').count() === 12);
    check(`${tag} 3 act headings with completion counts`,
      await page.locator('.act-heading').count() === 3 &&
      /0\/4 scenes complete/.test(await page.locator('.act-count').first().textContent() || ''));
    check(`${tag} 3 sealed system chips`, await page.locator('.sealed-chip').count() === 3);
    check(`${tag} accessibility toggles present`,
      await page.locator('#opt-shake').count() === 1 && await page.locator('#opt-flash').count() === 1);
    const menuShot = await page.screenshot({ path: path.join(shots, `menu-${tag}.png`) });
    check(`${tag} menu screenshot non-trivial`, menuShot.length > 20000, menuShot.length + ' bytes');

    await goto('?level=1');
    check(`${tag} ?level=1 starts stage 1 playing`,
      await page.evaluate(() => window.__shadowTheatre.mode()) === 'playing' &&
      await page.evaluate(() => window.__shadowTheatre.stage()) === 1);
    const playShot = await page.screenshot({ path: path.join(shots, `stage1-${tag}.png`) });
    check(`${tag} stage 1 screenshot non-trivial`, playShot.length > 20000, playShot.length + ' bytes');

    if (size.width === 1280) {
      // denial: step north into the painted flat at (3,1) after moving east
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(250);
      await page.keyboard.press('ArrowUp');
      await page.waitForTimeout(250);
      const denial = await page.locator('#hud-message').textContent();
      check('wall denial named in HUD', /painted flat/.test(denial || ''), denial);
      await page.screenshot({ path: path.join(shots, 'denial-1280x720.png') });
      // restage, then play the solver path E E S W W S S on the keyboard
      await page.keyboard.press('KeyR');
      await page.waitForTimeout(300);
      for (const key of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowLeft', 'ArrowDown', 'ArrowDown']) {
        await page.keyboard.press(key);
        await page.waitForTimeout(220);
      }
      check('keyboard solver path wins stage 1',
        await page.evaluate(() => window.__shadowTheatre.state().status) === 'won');
      await page.waitForTimeout(1200);
      check('curtain panel shows after win', await page.locator('#curtain').isVisible());
      const curtainText = await page.locator('#curtain-text').textContent();
      check('curtain reports rank S at par', /Rank S/.test(curtainText || ''), curtainText);
      await page.screenshot({ path: path.join(shots, 'complete-1280x720.png') });
      // next scene + pause/resume
      await page.click('#btn-next');
      await page.waitForTimeout(400);
      check('next scene starts stage 2', await page.evaluate(() => window.__shadowTheatre.stage()) === 2);
      await page.keyboard.press('KeyP');
      await page.waitForTimeout(200);
      check('pause shows interval panel', await page.locator('#paused').isVisible());
      await page.click('#btn-resume');
      await page.waitForTimeout(200);
      check('resume returns to playing', await page.evaluate(() => window.__shadowTheatre.mode()) === 'playing');
      // lamp lever via keyboard
      await page.keyboard.press('KeyL');
      await page.waitForTimeout(300);
      check('L toggles lamp high', await page.evaluate(() => window.__shadowTheatre.state().lamp) === 'high');
      // Act II + Act III stages load via deep link and render
      for (const n of [4, 5, 6, 7, 8, 9, 10, 11, 12]) {
        await goto(`?level=${n}`);
        await page.waitForTimeout(400);
        check(`?level=${n} starts stage ${n} playing`,
          await page.evaluate(() => window.__shadowTheatre.stage()) === n &&
          await page.evaluate(() => window.__shadowTheatre.mode()) === 'playing');
        const shot = await page.screenshot({ path: path.join(shots, `stage${n}-1280x720.png`) });
        check(`stage ${n} screenshot non-trivial`, shot.length > 20000, shot.length + ' bytes');
      }
      check('stage 12 HUD names Act III (the finale)',
        /Act III/.test(await page.locator('#hud-stage').textContent() || ''));
    }
    check(`${tag} no console/page errors`, errors.length === 0, errors.join(' | '));
  } finally {
    await close();
  }
}

summary();

// The Shadow Theatre v1.0.0 — headless render check: menu, stage 1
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
    check(`${tag} version hook 1.0.0`, await page.evaluate(() => window.__shadowTheatre.version) === '1.0.0');
    check(`${tag} 12 stage cards`, await page.locator('.stage-card').count() === 12);
    check(`${tag} 3 act headings with completion counts`,
      await page.locator('.act-heading').count() === 3 &&
      /0\/4 scenes complete/.test(await page.locator('.act-count').first().textContent() || ''));
    check(`${tag} 3 bound system chips`, await page.locator('.bound-chip').count() === 3);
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
      // Act III systems UI: gel buttons stage 9, draught row stage 10,
      // applause purchases stage 11
      await goto('?level=9');
      await page.waitForTimeout(400);
      check('stage 9 systems ticket + gel row visible',
        await page.locator('#systems').isVisible() && await page.locator('#gel-row').isVisible());
      await page.click('.gel-btn[data-gel="rose"]');
      await page.waitForTimeout(300);
      check('rose gel button tints the lamp (costs a step)',
        await page.evaluate(() => { const st = window.__shadowTheatre.state(); return st.gel === 'rose' && st.steps === 1 && st.gelChangesLeft === 1; }));
      await page.screenshot({ path: path.join(shots, 'stage9-gel-1280x720.png') });
      await goto('?level=10');
      await page.waitForTimeout(400);
      const gustText = await page.locator('#gust-row').textContent();
      check('stage 10 draught telegraphed in systems ticket',
        await page.locator('#gust-row').isVisible() && /Draught blows west every 4 steps/.test(gustText || ''), gustText);
      await goto('?level=11');
      await page.waitForTimeout(400);
      check('stage 11 gel + house rows visible',
        await page.locator('#gel-row').isVisible() && await page.locator('#eco-row').isVisible());
      const buyResult = await page.evaluate(() => {
        const g = window.__shadowTheatre;
        g.save().applause = 9;
        const before = { budget: g.state().budget, notch: g.state().notch };
        const r1 = g.buy('extra');
        const r2 = g.buy('nudge', 1);
        return { before, r1: r1.ok, r2: r2.ok, budget: g.state().budget,
          notch: g.state().notch, applause: g.save().applause };
      });
      check('applause buys extra step (3) and lamp nudge (2)',
        buyResult.r1 && buyResult.r2 && buyResult.budget === buyResult.before.budget + 1 &&
        buyResult.notch === buyResult.before.notch + 1 && buyResult.applause === 4,
        JSON.stringify(buyResult));
      await page.screenshot({ path: path.join(shots, 'stage11-systems-1280x720.png') });
      await goto('?level=1');
      await page.waitForTimeout(300);
      check('stage 1 systems ticket hidden (Act I clean)',
        !(await page.locator('#systems').isVisible()));
      // M5: no ticket or pad covers a board cell (stage 12 = full UI)
      await goto('?level=12');
      await page.waitForTimeout(400);
      const overlaps = await page.evaluate(() => {
        const L = window.__shadowTheatre.layout();
        const board = { x: L.gx, y: L.gy, r: L.gx + L.gw, b: L.gy + L.gh };
        const hit = (sel) => {
          const el = document.querySelector(sel);
          if (!el || el.classList.contains('hidden')) return false;
          const r = el.getBoundingClientRect();
          return r.left < board.r && r.right > board.x && r.top < board.b && r.bottom > board.y;
        };
        return { hud: hit('.hud-ticket'), systems: hit('#systems'), pads: hit('#pads'), buttons: hit('.hud-buttons') };
      });
      check('M5 no HUD/systems/pads overlap the board (stage 12)',
        !overlaps.hud && !overlaps.systems && !overlaps.pads && !overlaps.buttons,
        JSON.stringify(overlaps));
      await goto('');
      await page.waitForTimeout(400);
      check('M5 foyer marquee over live scene',
        await page.locator('.menu-marquee h1').isVisible() &&
        /Shadow Theatre/.test(await page.locator('.menu-marquee h1').textContent() || ''));
    }
    check(`${tag} no console/page errors`, errors.length === 0, errors.join(' | '));
  } finally {
    await close();
  }
}

summary();

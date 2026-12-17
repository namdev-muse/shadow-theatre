// The Shadow Theatre v0.4.0 — tail check: the Act III finale
// clears via its solver path in the real page, stage 3 still
// teaches the moon, and a wasted-steps run fails honestly.
import { launchGame, makeChecker } from './browser-harness.js';

const { check, summary } = makeChecker('tail-check');
const { page, errors, goto, close } = await launchGame({ width: 1280, height: 720 });
try {
  await goto('?level=3');
  check('stage 3 starts with moon covered (the teach)',
    await page.evaluate(() => window.__shadowTheatre.evaluate().moonCovered) === true);
  // finale: solver path through the public act hook
  await goto('?level=12');
  check('stage 12 loaded via deep link', await page.evaluate(() => window.__shadowTheatre.stage()) === 12);
  await page.evaluate(() => {
    for (const a of ['S', 'S', 'W', 'N', 'N', 'N', 'lamp', 'E', 'E', 'S', 'S', 'E', 'N', 'E', 'W', 'W', 'W', 'N', 'gel:rose']) {
      window.__shadowTheatre.act(a);
    }
  });
  await page.waitForTimeout(400);
  const end = await page.evaluate(() => {
    const s = window.__shadowTheatre.state();
    return { status: s.status, steps: s.steps };
  });
  check('stage 12 solver path wins at par 19', end.status === 'won' && end.steps === 19, JSON.stringify(end));
  await page.waitForTimeout(1100);
  check('win curtain visible', await page.locator('#curtain').isVisible());
  check('no next-scene button after last stage',
    await page.evaluate(() => document.getElementById('btn-next').style.display === 'none'));

  // fail path: restage stage 2 and waste the budget on lamp toggles
  await page.evaluate(() => window.__shadowTheatre.startStage(2));
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    for (let i = 0; i < 20; i++) window.__shadowTheatre.act('lamp');
  });
  await page.waitForTimeout(300);
  check('lamp-spam fails stage 2 honestly',
    await page.evaluate(() => window.__shadowTheatre.state().status) === 'failed');
  await page.waitForTimeout(1000);
  const title = await page.locator('#curtain-title').textContent();
  check('fail curtain named', /curtain falls/i.test(title || ''), title);
  await page.screenshot({ path: 'docs/screenshots/fail-1280x720.png' });
  check('no console/page errors', errors.length === 0, errors.join(' | '));
} finally {
  await close();
}
summary();

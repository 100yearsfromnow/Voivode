// Screenshots of a PERFECT KILL: an assassin impaled by a real swipe in the last
// split-second of his lunge, then the slow-motion moment (the red flash, the PERFECT!
// banner, the triple blood). The court's next prisoners are made assassins (on day 3). The
// software renderer is slow, so time is stopped (and the red flash held) for each grab.
// Start the game first (npm run dev), then:
//   node scripts/capturePerfect.js [url]
// Writes docs/screenshots/perfect-kill/*.png (2x, as a phone shows it).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:5173/';
const out = 'docs/screenshots/perfect-kill';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: [ '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] });
try
{
    const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, hasTouch: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));

    // Title, skip the story, into the court.
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.game?.scene?.isActive('Title'), {}, { timeout: 90000 });
    const at = (x, y) => page.evaluate(([ x, y ]) => { const b = window.game.canvas.getBoundingClientRect(); return { x: b.left + x * b.width / 360, y: b.top + y * b.height / 640 }; }, [ x, y ]);
    const tap = async (x, y) => { const p = await at(x, y); await page.touchscreen.tap(p.x, p.y); };
    await tap(180, 493);
    await page.waitForFunction(() => window.game.scene.isActive('Story'));
    await tap(304, 32);
    await page.waitForFunction(() => window.game.scene.getScene('Day')?.ready, {}, { timeout: 120000 });

    // From now on everyone dragged in is an assassin, and the army stays far off.
    await page.evaluate(() =>
    {
        const s = window.game.scene.getScene('Day');
        s.run.day = 3;
        s.day.plan = { ...s.day.plan, mix: { assassin: 1 } };
        s.day.army = 0.1;
        // No tutorial arrows over the moment (they show once a run).
        s.run.tutorial = { swipeUp: 'done', aside: 'done', drink: 'done' };
    });

    // A real swipe up from the desk at game x.
    const swipeAt = async (gameX) =>
    {
        const from = await at(gameX, 330), to = await at(gameX, 180);
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(to.x, to.y, { steps: 4 });
        await page.mouse.up();
    };

    // Anyone already in court who isn't an assassin goes on a stake to make room.
    for (let i = 0; i < 6; i++)
    {
        const other = await page.waitForFunction(() =>
        {
            const ps = window.game.scene.getScene('Day').day.prisoners;
            const kneeling = ps.find((p) => p.state === 'kneeling' && p.kind !== 'assassin');
            return kneeling ? kneeling.x : ps.some((p) => p.kind === 'assassin') ? -1 : false;
        }, {}, { timeout: 180000 }).then((h) => h.jsonValue());
        if (other < 0) break;
        await swipeAt(other);
        await page.waitForTimeout(1500);
    }

    // Wait until an assassin is deep in his lunge, stop time there, and swipe up on him.
    // (The software renderer runs the game slowly, so there is time to catch the moment.)
    await page.waitForFunction(() => window.game.scene.getScene('Day').day.prisoners.some((p) => p.state === 'lunging' && p.lunge >= 0.85),
        {}, { timeout: 240000, polling: 'raf' });
    const x = await page.evaluate(() =>
    {
        const s = window.game.scene.getScene('Day');
        s.freezeLeft = 999;
        const p = s.day.prisoners.find((q) => q.state === 'lunging');
        return { x: p.x, lunge: p.lunge };
    });
    await swipeAt(x.x);
    const perfects = await page.evaluate(() => { const s = window.game.scene.getScene('Day'); s.freezeLeft = 0; return s.run.perfects; });
    if (perfects !== 1) throw Error(`the swipe at lunge ${x.lunge.toFixed(2)} was not a perfect kill`);

    // The red flash that follows the white one. The software renderer draws a frame far
    // more slowly than a phone, so time is stopped and the flash held while it is grabbed.
    await page.waitForFunction(() => window.world.fx.redFlash > 0.3, {}, { timeout: 60000, polling: 'raf' });
    await page.evaluate(() =>
    {
        window.game.scene.getScene('Day').freezeLeft = 999;
        const red = window.world.fx.redFlash;
        window.holdFlash = setInterval(() => { window.world.fx.redFlash = red; }, 0);
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/red-flash.png` });
    await page.evaluate(() => { clearInterval(window.holdFlash); window.game.scene.getScene('Day').freezeLeft = 0; });

    // A moment later, in the slow motion: the banner and the triple blood.
    await page.waitForFunction(() =>
    {
        const s = window.game.scene.getScene('Day');
        return s.day.slowLeft > 0 && s.banner?.alpha === 1 && window.world.fx.redFlash < 0.1;
    }, {}, { timeout: 60000, polling: 'raf' });
    const slow = await page.evaluate(() => { const s = window.game.scene.getScene('Day'); s.freezeLeft = 999; return { slowLeft: s.day.slowLeft, speed: s.day.slowSpeed }; });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/slow-motion.png` });

    if (errors.length) throw Error(errors.join('\n'));
    console.log(`Perfect kill at lunge ${x.lunge.toFixed(2)}; slow motion (${slow.slowLeft.toFixed(2)} s left at ${slow.speed}) saved to ${out}`);
}
finally { await browser.close(); }

// Screenshots of Vlad's hands resting on the desk at each stage, and mid-gesture.
// Start the game first (npm run dev), then: node scripts/captureHands.js [url]
// Writes docs/screenshots/hands-on-desk/*.png (2x, as a phone shows it).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:5173/';
const out = 'docs/screenshots/hands-on-desk';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: [ '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] });
try
{
    const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, hasTouch: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));

    // Title, skip the story, into day 1.
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.game?.scene?.isActive('Title'), {}, { timeout: 90000 });
    const tap = async (x, y) =>
    {
        const p = await page.evaluate(([ x, y ]) => { const b = window.game.canvas.getBoundingClientRect(); return { x: b.left + x * b.width / 360, y: b.top + y * b.height / 640 }; }, [ x, y ]);
        await page.touchscreen.tap(p.x, p.y);
    };
    await tap(180, 493);
    await page.waitForFunction(() => window.game.scene.isActive('Story'));
    await tap(304, 32);
    await page.waitForFunction(() => window.game.scene.getScene('Day')?.ready, {}, { timeout: 120000 });

    // The stage, as in the console (run.stage = N), then the hands are remade for it.
    const setStage = (stage) => page.evaluate(async (stage) =>
    {
        const s = window.game.scene.getScene('Day');
        s.run.stage = stage;
        s.run.rings = [ 'ruby', 'onyx', 'dragon', 'skull', 'blood', 'iron', 'wolf', 'crown', 'serpent' ];
        s.vampireRigAttempted = false;
        (await import('/src/scenes/day/courtHand3d.js')).refreshCourtHand(s);
    }, stage);
    // A gesture held at a share of its time (its clock cannot move on), to show it mid-way.
    const pin = (kind, x, share) => page.evaluate(async ([ kind, x, share ]) =>
    {
        const s = window.game.scene.getScene('Day');
        const g = (await import('/src/game/courtGestures.js')).courtGesture(kind, x);
        const t = g.duration * share;
        Object.defineProperty(g, 'time', { get: () => t, set: () => {} });
        s.courtHand.gesture = g;
    }, [ kind, x, share ]);

    const shots = [
        [ 'stage1-prince', 1 ], [ 'stage2-pale', 2 ], [ 'stage3-claws', 3 ],
        [ 'gesture-condemn-claws', 3, [ 'condemn', 250, 0.3 ] ],
        [ 'gesture-tribute-own', 1, [ 'tribute', 100, 0.5 ] ]
    ];
    for (const [ name, stage, gesture ] of shots)
    {
        await setStage(stage);
        await page.waitForTimeout(1500);
        if (gesture) { await pin(...gesture); await page.waitForTimeout(400); }
        await page.screenshot({ path: `${out}/${name}.png` });
        await page.evaluate(() => { window.game.scene.getScene('Day').courtHand.gesture = null; });
        console.log('Saved', `${out}/${name}.png`);
    }
    if (errors.length) throw Error(errors.join('\n'));
}
finally { await browser.close(); }

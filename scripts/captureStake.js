// Screenshots of the execution stake: a real swipe-up impaling in the court, then close-ups
// of the shaft between his legs and of the point out of his mouth (the 3D camera is moved in
// while the day is frozen; the spray drops are hidden for the point's close-up). Start the game first (npm run dev), then:
//   node scripts/captureStake.js [url] [FULL|REDUCED]
// Writes docs/screenshots/crude-stake/*.png (2x, as a phone shows it).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:5173/';
const gore = process.argv[3] ?? 'FULL';
const out = 'docs/screenshots/crude-stake';
mkdirSync(out, { recursive: true });
const tag = gore === 'REDUCED' ? '-reduced' : '';

const browser = await chromium.launch({ args: [ '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] });
try
{
    const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, hasTouch: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.addInitScript((gore) => localStorage.setItem('voivode.gore', gore), gore);

    // Title, skip the story, into day 1.
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.game?.scene?.isActive('Title'), {}, { timeout: 90000 });
    const at = (x, y) => page.evaluate(([ x, y ]) => { const b = window.game.canvas.getBoundingClientRect(); return { x: b.left + x * b.width / 360, y: b.top + y * b.height / 640 }; }, [ x, y ]);
    const tap = async (x, y) => { const p = await at(x, y); await page.touchscreen.tap(p.x, p.y); };
    await tap(180, 493);
    await page.waitForFunction(() => window.game.scene.isActive('Story'));
    await tap(304, 32);
    await page.waitForFunction(() => window.game.scene.getScene('Day')?.ready, {}, { timeout: 120000 });

    // Wait for someone kneeling before the desk, then swipe up on him with the mouse.
    await page.waitForFunction(() => window.game.scene.getScene('Day').day.prisoners.some((p) => p.state === 'kneeling'), {}, { timeout: 60000 });
    const x = await page.evaluate(async () =>
    {
        const s = window.game.scene.getScene('Day');
        const p = s.day.prisoners.find((q) => q.state === 'kneeling');
        const { toScreen } = await import('/src/three/world.js');
        return toScreen(s.views.get(p.id).root.position).x;
    });
    const from = await at(x, 330), to = await at(x, 180);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 4 });
    await page.mouse.up();

    // Into the hang, then freeze the day there (the 3D keeps drawing).
    await page.waitForFunction(() => [ ...window.game.scene.getScene('Day').views.values() ].some((v) => v.impale?.state === 'hang' && v.impale.t > 0.45), {}, { timeout: 30000 });
    await page.evaluate(() => { window.game.scene.getScene('Day').freezeLeft = 999; });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/court${tag}.png` });

    // Close-ups later in the hang, once the spray has fallen: hide the 2D and the hands,
    // move the 3D camera in close.
    await page.evaluate(() => { window.game.scene.getScene('Day').freezeLeft = 0; });
    await page.waitForFunction(() => [ ...window.game.scene.getScene('Day').views.values() ].some((v) => v.impale?.state === 'hang' && v.impale.t > 1.0), {}, { timeout: 30000 });
    await page.evaluate(() => { window.game.scene.getScene('Day').freezeLeft = 999; });
    const closeUp = (name, where, side, back, fov) => page.evaluate(([ where, side, back, fov ]) =>
    {
        // window.world is the game's own world (a fresh import could load a second copy).
        const s = window.game.scene.getScene('Day');
        const world = window.world;
        const v = [ ...s.views.values() ].find((q) => q.impale);
        const im = v.impale;
        const along = im.stake.userData.shaftLength + 0.16;
        const point = where === 'crotch' ? im.crotch.clone().setY(im.crotch.y - 0.12)
            : im.stake.localToWorld(new world.camera.position.constructor(0, along, 0));
        s.cameras.main.setVisible(false);
        world.foreground.visible = false;
        // The flying spray drops hide the point, so they are left out of its close-up.
        s.blood.drops.visible = where === 'crotch';
        world.base.position.set(point.x + side, point.y + 0.1, point.z + back);
        world.base.lookAt.copy(point);
        world.base.roll = 0;
        world.camera.fov = fov;
        world.camera.updateProjectionMatrix();
        return point.toArray().map((n) => n.toFixed(2)).join(', ');
    }, [ where, side, back, fov ]).then(async (p) => { console.log(name, 'looks at', p); await page.waitForTimeout(400); await page.screenshot({ path: `${out}/${name}${tag}.png` }); });
    await closeUp('closeup-legs', 'crotch', 0.15, 1.05, 44);
    await closeUp('closeup-point', 'tip', 0.6, 0.7, 34);
    if (errors.length) throw Error(errors.join('\n'));
    console.log('Saved the court and two close-ups to', out);
}
finally { await browser.close(); }

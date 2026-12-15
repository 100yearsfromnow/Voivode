// The court's art: the throne hall, the hill seen through its window (with a small stake
// for every stake in Vlad's forest), the desk, the hall's candles, and the storm and the
// torches (weather.js). And the signs of
// his descent: blue candle flames, bats on the ceiling and red eyes in the window glass
// (stage 4, SHADOW), a blood moon and many bats (stage 5, DRACULA).
import { addArt, hallWindow } from '../../ui/art.js';
import { toNumber } from '../../ui/colors.js';
import { addCandleFlame } from '../../effects/candleFlame.js';
import { hangBat, batFlyPast } from '../../effects/bats.js';
import { inRange } from '../../game/random.js';
import effects from '../../data/effects.json';
import dracula from '../../data/dracula.json';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';
import { createWeather } from './weather.js';

// Draws the hall, the window hill, the desk and the candles, and the stage's signs.
export function drawHall (scene)
{
    scene.hallPicture = drawHallWithWindow(scene);

    addArt(scene, 'desk_surface', 0, LAYOUT.deskTop, DEPTH.desk);
    addArt(scene, 'desk_front', 0, LAYOUT.deskFront, DEPTH.desk);
    addArt(scene, 'desk_near', 0, LAYOUT.deskNear, DEPTH.desk);

    drawCandles(scene);
    createWeather(scene);
    drawWindowStakes(scene);
    showStageSigns(scene);
}

// The throne hall with the dusk hill showing through its window (the hall's window glass
// is see-through). Returns the hall picture. The title screen uses this too.
export function drawHallWithWindow (scene)
{
    const glass = hallWindow();
    scene.windowPicture = scene.add.image(glass.x + glass.width / 2, glass.y + glass.height / 2, 'window_hill').setDepth(DEPTH.windowHill);

    return addArt(scene, 'court_hall', 0, 0, DEPTH.hall);
}

// Flickering flames over the painted candles: gold, or blue from stage 4 (SHADOW).
function drawCandles (scene)
{
    const c = effects.hallCandles;
    const look = scene.run.stage >= 4 ? c.blueFlame : c.flame;

    scene.candleFlames = c.spots.map((spot) => addCandleFlame(scene, spot, look, DEPTH.candles));
}

// ---------------------------------------------------------------- The forest on the hill

// One small stake on the hill in the window for each stake in Vlad's forest (one per
// impaling this run). When every spot is taken, the hill is simply full.
export function drawWindowStakes (scene)
{
    scene.windowStakes?.destroy();
    scene.windowStakes = scene.add.container(0, 0).setDepth(DEPTH.windowStakes);

    const s = LAYOUT.windowStakes;
    const shown = Math.min(scene.run.forest, s.rows * s.perRow);

    for (let index = 0; index < shown; index++)
    {
        addWindowStake(scene, index, false);
    }
}

// Adds stake number `index` (a new one rises with a drop of blood when `fresh`).
// `bleeding`: a small red drip runs down from the body (a fresh impaling, FULL gore).
export function addWindowStake (scene, index, fresh = true, bleeding = false)
{
    const s = LAYOUT.windowStakes;

    if (index >= s.rows * s.perRow)
    {
        return;
    }

    const spot = stakeSpot(index);
    const pole = scene.add.rectangle(spot.x, spot.y, 2, 9, toNumber(palette.bone)).setOrigin(0.5, 1);
    const body = scene.add.rectangle(spot.x, spot.y - 7, 3, 3, toNumber(palette.blood)).setOrigin(0.5, 1);
    scene.windowStakes.add([ pole, body ]);

    if (fresh)
    {
        pole.setScale(1, 0.1);
        scene.tweens.add({ targets: pole, scaleY: 1, duration: 160, ease: 'Back.easeOut' });
        body.setScale(1, 0.1);
        scene.tweens.add({ targets: body, scaleY: 1, duration: 160, ease: 'Back.easeOut' });
    }

    if (bleeding)
    {
        const drip = scene.add.rectangle(spot.x, spot.y - 7, 1, 1, toNumber(palette.red)).setOrigin(0.5, 0);
        scene.windowStakes.add(drip);
        scene.tweens.addCounter({ from: 1, to: 4, duration: 500, delay: 150, onUpdate: (t) => drip.scene && drip.setSize(1, Math.round(t.getValue())) });
    }
}

// Where stake number `index` stands on the hill in the window: rows across the window
// from the bottom up the hill, every other row shifted, with a small fixed wobble.
function stakeSpot (index)
{
    const glass = hallWindow();
    const s = LAYOUT.windowStakes;
    const row = Math.floor(index / s.perRow);
    const column = index % s.perRow;
    const gap = Math.floor((glass.width - 8) / s.perRow);
    const shift = row % 2 === 1 ? Math.floor(gap / 2) : 0;
    const wobble = [ 0, 2, -1, 1, -2, 1, 0, -1, 2 ][index % 9];

    return { x: glass.x + 6 + column * gap + shift, y: s.bottomY - row * s.rowGap + wobble };
}

// ---------------------------------------------------------------- The descent, shown

// Puts up the signs of Vlad's stage (called at dawn, and again when he moves a stage on).
export function showStageSigns (scene)
{
    const stage = scene.run.stage;

    if (stage >= 4 && !scene.shadowShown)
    {
        scene.shadowShown = true;
        scene.candleFlames?.forEach((parts) => parts.forEach((part) => part.destroy()));
        scene.candleFlames = effects.hallCandles.spots.map((spot) => addCandleFlame(scene, spot, effects.hallCandles.blueFlame, DEPTH.candles));
        drawWindowEyes(scene);
    }

    if (stage >= 5 && !scene.moonShown)
    {
        scene.moonShown = true;
        drawBloodMoon(scene);
    }

    const bats = dracula.stages.bats[String(Math.min(stage, 5))];

    if (bats)
    {
        hangBats(scene, bats.hanging);
        startFlyingBats(scene, bats.flyEvery);
    }
}

// Two red eyes, faint, in the window glass: Vlad's own reflection.
function drawWindowEyes (scene)
{
    const e = LAYOUT.eyes;
    const color = toNumber(palette.red);
    const eyes = [ -e.gap / 2, e.gap / 2 ].map((dx) => scene.add.rectangle(e.x + dx, e.y, 3, 1, color).setDepth(DEPTH.eyes).setAlpha(0.55));

    // They slowly brighten and dim, as if he breathes.
    scene.tweens.add({ targets: eyes, alpha: 0.25, duration: 1600, yoyo: true, repeat: -1 });
}

// A blood moon rising over the hill: a red disc of whole-pixel rows.
function drawBloodMoon (scene)
{
    const m = LAYOUT.moon;
    const moon = scene.add.graphics().setDepth(DEPTH.moon);

    for (let dy = -m.radius; dy <= m.radius; dy++)
    {
        const half = Math.round(Math.sqrt(m.radius * m.radius - dy * dy));
        moon.fillStyle(toNumber(dy < -m.radius / 3 ? palette.red : palette.blood));
        moon.fillRect(m.x - half, m.y + dy, half * 2, 1);
    }

    moon.setY(40);
    scene.tweens.add({ targets: moon, y: 0, duration: 2500, ease: 'Sine.easeOut', onUpdate: () => moon.setY(Math.round(moon.y)) });
}

// `count` bats hanging upside down from the hall's ceiling.
function hangBats (scene, count)
{
    scene.hangingBats = scene.hangingBats ?? [];

    LAYOUT.batPerches.slice(scene.hangingBats.length, count).forEach(([ x, y ]) =>
    {
        scene.hangingBats.push(hangBat(scene, x, y, DEPTH.bats));
    });
}

// Now and then a bat flaps across the hall (every `every` seconds, [min, max]).
function startFlyingBats (scene, every)
{
    scene.batTimer?.remove();

    const next = () =>
    {
        scene.batTimer = scene.time.delayedCall(inRange(every) * 1000, () =>
        {
            batFlyPast(scene, { x: 0, y: effects.bats.ceilingY[0], width: 360, height: effects.bats.ceilingY[1] }, DEPTH.bats);
            next();
        });
    };

    next();
}

// A short dark flash over everything (when the claws come).
export function darkFlash (scene)
{
    const flash = scene.add.rectangle(180, 320, 360, 640, toNumber(palette.night)).setDepth(DEPTH.flash);
    scene.tweens.add({ targets: flash, alpha: 0, delay: 90, duration: 260, onComplete: () => flash.destroy() });
}

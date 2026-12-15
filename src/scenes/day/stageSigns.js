// The 2D signs of Vlad's descent drawn over the 3D hall: bats hanging from the ceiling and
// flapping across the hall (stage 4 and 5: dracula.json "stages" "bats"), and the dark flash
// when the claws come (stage 3). The 3D signs (blue candle light, the red eyes in the window
// glass, the blood moon) are in hall3d.js and window3d.js.
import { hangBat, batFlyPast } from '../../effects/bats.js';
import { toNumber } from '../../ui/colors.js';
import { inRange } from '../../game/random.js';
import effects from '../../data/effects.json';
import dracula from '../../data/dracula.json';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';

// Puts up the bats for Vlad's stage (at dawn, and again when he moves a stage on).
export function showStageSigns (scene)
{
    const bats = dracula.stages.bats[String(Math.min(scene.run.stage, 5))];

    if (bats)
    {
        hangBats(scene, bats.hanging);
        startFlyingBats(scene, bats.flyEvery);
    }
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

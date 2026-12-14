// The edges of the screen pulse red while the BLOODLUST streak is high.
// The red band is made of single red pixels in an even pattern (dithering, see redDither.js),
// so no new colours are mixed and nothing is blurred. The pulse steps through a few
// "how many red pixels" levels in turn.
// Numbers are in src/data/effects.json under "bloodlust" > "edgePulse".
import { ditherTexture } from './redDither.js';
import effects from '../data/effects.json';

const settings = effects.bloodlust.edgePulse;

// Turns the pulse on or off. While on, four bands (top, bottom, left, right) sit at `depth`.
export function setEdgePulse (scene, on, depth)
{
    if (on && !scene.edgePulse)
    {
        startPulse(scene, depth);
    }
    else if (!on && scene.edgePulse)
    {
        scene.edgePulse.timer.remove();
        scene.edgePulse.bands.forEach((band) => band.destroy());
        scene.edgePulse = null;
    }
}

function startPulse (scene, depth)
{
    const w = settings.width;
    const width = scene.scale.width;
    const height = scene.scale.height;
    const first = ditherTexture(scene, settings.levels[0], settings.color);

    // Each band is a tiled picture of the 4 x 4 dither square.
    const bands = [
        scene.add.tileSprite(0, 0, width, w, first),             // top
        scene.add.tileSprite(0, height - w, width, w, first),    // bottom
        scene.add.tileSprite(0, w, w, height - 2 * w, first),    // left
        scene.add.tileSprite(width - w, w, w, height - 2 * w, first) // right
    ];

    bands.forEach((band) => band.setOrigin(0, 0).setDepth(depth));

    // Step to the next level every stepMs, round and round: the pulse.
    let step = 0;
    const timer = scene.time.addEvent({
        delay: settings.stepMs,
        loop: true,
        callback: () =>
        {
            step = (step + 1) % settings.levels.length;
            const key = ditherTexture(scene, settings.levels[step], settings.color);
            bands.forEach((band) => band.setTexture(key));
        }
    });

    scene.edgePulse = { bands, timer };
}

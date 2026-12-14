// The siege's big moments: the splash and shake when the Mult slams in (bigger for a
// bigger Mult), and the crimson flood on the last day.
// Numbers are in src/data/effects.json under "siegeSlam" and "flood".
// In REDUCED gore the splash and the flood are dark dust instead of blood.
import { spray } from '../../effects/blood.js';
import { ditherTexture } from '../../effects/redDither.js';
import { showBlood } from '../../settings.js';
import effects from '../../data/effects.json';
import { LAYOUT, DEPTH } from './layout.js';

// Blood splashes out of the MULT box and the screen shakes, both bigger for a bigger Mult.
export function multSplash (scene, mult)
{
    const s = effects.siegeSlam;
    const count = Math.min(s.maxCount, Math.round(s.baseCount + s.countPerMult * mult));
    const reach = Math.round(s.distancePerMult * mult);
    const distance = s.distance.map((d) => Math.min(s.maxDistance, d + reach));
    const shake = Math.min(s.maxShake, s.baseShake + s.shakePerMult * (mult - 1));

    spray(scene, LAYOUT.multBox.x, LAYOUT.multBox.y, {
        count: count,
        distance: distance,
        ms: s.ms,
        pixelSize: s.pixelSize
    }, { depth: DEPTH.banner - 1 });

    scene.cameras.main.shake(s.shakeMs, shake);
}

// True on the day the screen floods crimson (the last army).
export function isFloodDay (day)
{
    return day === effects.flood.day;
}

// Crimson rises up the screen from the bottom, behind the words, in whole-pixel steps.
// Returns a promise that ends when the screen is full.
export function floodCrimson (scene)
{
    const f = effects.flood;
    const color = showBlood() ? f.blood : f.dust;
    const texture = ditherTexture(scene, f.level, color);

    // A tiled red-pixel sheet whose top edge starts at the bottom of the screen.
    const flood = scene.add.tileSprite(0, 640, 360, 0, texture).setOrigin(0, 1);
    flood.setDepth(DEPTH.flood);

    return new Promise((resolve) =>
    {
        let step = 0;

        scene.time.addEvent({
            delay: Math.round(f.ms / f.steps),
            repeat: f.steps - 1,
            callback: () =>
            {
                step += 1;
                flood.setSize(360, Math.round(640 * step / f.steps));

                if (step === f.steps)
                {
                    resolve();
                }
            }
        });
    });
}

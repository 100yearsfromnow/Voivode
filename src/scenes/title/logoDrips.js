// Blood slowly dripping from the bottom edge of the VOIVODE logo on the title screen.
// With GORE: REDUCED, specks of dark dust drift down instead.
// All numbers are in src/data/title.json under "drips".
import Phaser from 'phaser';
import { pick, goreColors } from '../../effects/blood.js';
import { showBlood } from '../../settings.js';
import { toNumber } from '../../ui/colors.js';
import palette from '../../data/palette.json';
import title from '../../data/title.json';
import { DEPTH } from './layout.js';

const settings = title.drips;

// Starts the drips under `logo` (an Image whose top-left corner is its position).
export function startLogoDrips (scene, logo)
{
    const spots = findBottomEdge(scene, logo);

    const next = () =>
    {
        if(scene.cinematic || !logo.scene)return;
        const spot = Phaser.Utils.Array.GetRandom(spots);

        if (showBlood())
        {
            bloodDrip(scene, spot.x, spot.y);
        }
        else
        {
            dustFall(scene, spot.x, spot.y);
        }

        scene.time.delayedCall(pick(settings.everyMs), next);
    };

    next();
}

// Where blood can run off the logo: the lowest solid pixel of every column, but only
// where it is a real bottom edge (the logo's lower half), so drips never start in mid-air
// on top of a letter.
function findBottomEdge (scene, logo)
{
    const spots = [];

    for (let x = 0; x < logo.width; x++)
    {
        for (let y = logo.height - 1; y >= logo.height / 2; y--)
        {
            const pixel = scene.textures.getPixel(x, y, logo.texture.key);

            if (pixel && pixel.alpha > 0)
            {
                // y + 1: the drip starts just under the solid pixel.
                spots.push({ x: logo.x + x, y: logo.y + y + 1 });
                break;
            }
        }
    }

    return spots;
}

// One drop of blood: a thin trail grows down from the edge, the drop at its end falls
// away, then the trail fades in a few steps (no smooth fading, to keep it pixel art).
function bloodDrip (scene, x, y)
{
    const color = Phaser.Utils.Array.GetRandom(goreColors());
    const width = pick(settings.width);
    const length = pick(settings.length);

    const trail = scene.add.rectangle(x, y, width, 1, color).setOrigin(0.5, 0).setDepth(DEPTH.drips);
    const drop = scene.add.rectangle(x, y, width + 1, 2, color).setOrigin(0.5, 0).setDepth(DEPTH.drips);

    // 1. The trail grows down one whole pixel at a time, slowly at first.
    scene.tweens.addCounter({
        from: 1,
        to: length,
        duration: pick(settings.growMs),
        ease: 'Quad.easeIn',
        onUpdate: (tween) =>
        {
            const grown = Math.round(tween.getValue());
            trail.setSize(width, grown);
            drop.setY(y + grown - 1);
        },
        onComplete: () =>
        {
            // 2. The drop falls away, faster and faster, and is gone.
            scene.tweens.add({
                targets: drop,
                y: drop.y + pick(settings.fall),
                duration: pick(settings.fallMs),
                ease: 'Quad.easeIn',
                onUpdate: () => { drop.y = Math.round(drop.y); },
                onComplete: () => drop.destroy()
            });

            // 3. The trail fades out in a few clear steps, then is removed.
            scene.tweens.add({
                targets: trail,
                alpha: 0,
                duration: settings.fadeMs,
                ease: 'Stepped',
                easeParams: [ settings.fadeSteps ],
                onComplete: () => trail.destroy()
            });
        }
    });
}

// REDUCED gore: a few specks of dark dust sift down from the edge, drifting a pixel
// sideways, and vanish in steps.
function dustFall (scene, x, y)
{
    const count = pick(settings.dust);

    for (let i = 0; i < count; i++)
    {
        const size = pick(settings.dustSize);
        const color = toNumber(palette[Phaser.Utils.Array.GetRandom(settings.dustColors)]);
        const speck = scene.add.rectangle(x + Phaser.Math.Between(-2, 2), y, size, size, color)
            .setOrigin(0.5, 0).setDepth(DEPTH.drips);
        const startX = speck.x;
        const drift = Phaser.Math.Between(-2, 2);

        scene.tweens.add({
            targets: speck,
            y: y + pick(settings.dustFall),
            alpha: 0,
            duration: pick(settings.dustMs),
            delay: i * 200,
            ease: 'Stepped',
            easeParams: [ 8 ],
            onUpdate: (tween) => { speck.x = startX + Math.round(drift * tween.progress); },
            onComplete: () => speck.destroy()
        });
    }
}

// Small pixel effects for blood (FULL gore) or dust (REDUCED gore).
// Everything here is drawn with plain rectangles: no image files, no smoothing.
//
// The numbers (how many pixels, how far, how long) come from src/data/effects.json.
// The colours come from there too: effects.colors.blood or effects.colors.dust.
import Phaser from 'phaser';
import effects from '../data/effects.json';
import { showBlood } from '../settings.js';

// Turns '#8C1C1C' into 0x8C1C1C, the number form Phaser shapes want.
const toNumber = (hex) => Phaser.Display.Color.HexStringToColor(hex).color;

// effects.json writes ranges as [smallest, biggest]. This picks a whole number in that range.
// A plain number is returned as it is.
export function pick (range)
{
    if (Array.isArray(range))
    {
        return Phaser.Math.Between(range[0], range[1]);
    }

    return range;
}

// The colours to use right now: blood red for FULL gore, dark dust for REDUCED.
export function goreColors ()
{
    const list = showBlood() ? effects.colors.blood : effects.colors.dust;
    return list.map(toNumber);
}

// Picks one of the gore colours at random.
function randomColor ()
{
    return Phaser.Utils.Array.GetRandom(goreColors());
}

// True if a game object has been destroyed (it no longer belongs to a scene).
// Used by the drip animation, which keeps running for a moment after a skip.
function isGone (object)
{
    return !object.scene;
}

// ---------------------------------------------------------------- Spray

// Throws pixels out from (x, y) in every direction.
//   settings: { count, distance, ms, pixelSize }   (each can be a number or a [min, max] range)
//   options:  parent - a Container to put the pixels in (optional)
//             depth  - draw order (optional)
//             onLand - called as onLand(x, y, color, size) where each BLOOD pixel lands,
//                      so the caller can leave a splat there. Dust never lands: it just drifts away.
export function spray (scene, x, y, settings, options = {})
{
    const blood = showBlood();

    for (let i = 0; i < settings.count; i++)
    {
        const size = pick(settings.pixelSize);
        const color = randomColor();
        const pixel = scene.add.rectangle(x, y, size, size, color);

        if (options.parent) { options.parent.add(pixel); }
        if (options.depth !== undefined) { pixel.setDepth(options.depth); }

        // A random direction and distance.
        const angle = Phaser.Math.FloatBetween(0, Phaser.Math.TAU);
        const distance = pick(settings.distance);
        let endX = x + Math.cos(angle) * distance;
        let endY = y + Math.sin(angle) * distance;

        if (blood)
        {
            // Blood is heavy: it falls a little as it flies.
            endY += distance * 0.4;
        }
        else
        {
            // Dust is light: it rises a little as it spreads.
            endY -= distance * 0.3;
        }

        // Land on whole pixels, to keep the art sharp.
        endX = Math.round(endX);
        endY = Math.round(endY);

        scene.tweens.add({
            targets: pixel,
            x: endX,
            y: endY,
            duration: pick(settings.ms),
            ease: 'Quad.easeOut',
            onComplete: () =>
            {
                pixel.destroy();

                if (blood && options.onLand)
                {
                    options.onLand(endX, endY, color, size);
                }
            }
        });
    }
}

// ---------------------------------------------------------------- Drip

// A drop that runs straight down from (x, y), leaving a line behind it.
// It grows one whole pixel at a time, so it stays sharp.
// In REDUCED gore there are no drips, so this does nothing.
//   length: how far it runs, in pixels
//   ms:     how long that takes
//   parent: a Container to put it in (optional)
export function drip (scene, x, y, length, ms, parent)
{
    if (!showBlood())
    {
        return;
    }

    const color = randomColor();
    const width = Phaser.Math.Between(1, 2);

    // The trail: a thin bar whose top stays put while its bottom grows downwards.
    const trail = scene.add.rectangle(Math.round(x), Math.round(y), width, 1, color);
    trail.setOrigin(0.5, 0);

    // The drop: a slightly wider blob at the bottom of the trail.
    const drop = scene.add.rectangle(Math.round(x), Math.round(y), width + 1, 2, color);
    drop.setOrigin(0.5, 0);

    if (parent) { parent.add([ trail, drop ]); }

    // A "counter" tween just counts from 1 to `length`; we resize the drip as it counts.
    scene.tweens.addCounter({
        from: 1,
        to: length,
        duration: ms,
        ease: 'Quad.easeIn',
        onUpdate: (tween) =>
        {
            if (isGone(trail))
            {
                return;
            }

            const grown = Math.round(tween.getValue());
            trail.setSize(width, grown);
            drop.setY(trail.y + grown - 1);
        }
    });
}

// ---------------------------------------------------------------- Splat

// A small clump of pixels: the stain blood leaves where it lands.
//   pixels: how many pixels make up the clump
//   parent: a Container to put it in (optional)
export function splat (scene, x, y, pixels, parent)
{
    for (let i = 0; i < pixels; i++)
    {
        const size = Phaser.Math.Between(1, 3);
        const px = Math.round(x + Phaser.Math.Between(-4, 4));
        const py = Math.round(y + Phaser.Math.Between(-2, 2));
        const pixel = scene.add.rectangle(px, py, size, size, randomColor());

        if (parent) { parent.add(pixel); }
    }
}

// ---------------------------------------------------------------- Hill strip

// The small red drip under a new stake mark on the hill strip.
// In REDUCED gore it is a tiny puff of dust instead.
//   (x, y): the bottom of the stake mark
export function hillDrip (scene, x, y, parent)
{
    const settings = effects.hillDrip;

    if (showBlood())
    {
        drip(scene, x, y, pick(settings.length), settings.ms, parent);
    }
    else
    {
        spray(scene, x, y, { count: 3, distance: [2, 4], ms: settings.ms, pixelSize: 1 }, { parent });
    }
}

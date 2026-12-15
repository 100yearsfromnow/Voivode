// Red bands round the edges of the screen, made of single red pixels in an even pattern
// (dithering, see redDither.js), so no new colours are mixed and nothing is blurred.
// Used for the assassin's red flash and the heartbeat in the last seconds of a day.
import { ditherTexture } from './redDither.js';

// Makes four bands (top, bottom, left, right), `width` pixels wide, at `depth`. They
// start hidden; setEdges shows them.
export function makeEdges (scene, width, depth)
{
    const w = scene.scale.width;
    const h = scene.scale.height;
    const key = ditherTexture(scene, 0, '#000000');

    const bands = [
        scene.add.tileSprite(0, 0, w, width, key),
        scene.add.tileSprite(0, h - width, w, width, key),
        scene.add.tileSprite(0, width, width, h - 2 * width, key),
        scene.add.tileSprite(w - width, width, width, h - 2 * width, key)
    ];

    bands.forEach((band) => band.setOrigin(0, 0).setDepth(depth).setVisible(false));
    return { bands, level: 0, color: null };
}

// Shows the bands with `level` red pixels out of every 16 (0 hides them), in `color`.
export function setEdges (scene, edges, level, color)
{
    if (edges.level === level && edges.color === color)
    {
        return;
    }

    edges.level = level;
    edges.color = color;
    const key = ditherTexture(scene, level, color);
    edges.bands.forEach((band) => band.setTexture(key).setVisible(level > 0));
}

// A small candle flame that flickers: an orange body, a gold core and a pale tip, redrawn
// every so often a little taller or shorter, sometimes leaning a pixel. Plain pixel boxes,
// so it stays sharp. Used by the title screen's candles and the hourglass candle in court.
import Phaser from 'phaser';
import { toNumber } from '../ui/colors.js';
import palette from '../data/palette.json';
import { pick } from './blood.js';

// Adds a flame standing on `spot` ({ x, y }: the flame's middle and the top of the candle).
//   look: { colors: { outer, inner, tip } (palette names), height: [min, max] pixels,
//           leanChance: 0..1, stepMs: [min, max] }
//   depth: the draw depth
// Returns the flame's three parts, so a caller can hide them (a candle that goes out).
export function addCandleFlame (scene, spot, look, depth)
{
    const colors = look.colors;
    const outer = scene.add.rectangle(0, 0, 3, 1, toNumber(palette[colors.outer])).setOrigin(0.5, 1);
    const inner = scene.add.rectangle(0, 0, 1, 1, toNumber(palette[colors.inner])).setOrigin(0.5, 1);
    const tip = scene.add.rectangle(0, 0, 1, 1, toNumber(palette[colors.tip])).setOrigin(0.5, 1);
    [ outer, inner, tip ].forEach((part) => part.setDepth(depth));

    // Draws the flame at a new height and lean, then waits a moment and does it again.
    const flicker = () =>
    {
        if (!outer.scene)
        {
            return; // the scene has moved on
        }

        const height = pick(look.height);
        const lean = Math.random() < look.leanChance ? Phaser.Math.RND.sign() : 0;

        // The wide orange body is the lower part of the flame; the gold core runs up the
        // middle; the pale tip sits on top and leans with the wind.
        outer.setPosition(spot.x, spot.y).setSize(3, Math.max(1, height - 2));
        inner.setPosition(spot.x, spot.y).setSize(1, height);
        tip.setPosition(spot.x + lean, spot.y - height);

        scene.time.delayedCall(pick(look.stepMs), flicker);
    };

    flicker();

    return [ outer, inner, tip ];
}

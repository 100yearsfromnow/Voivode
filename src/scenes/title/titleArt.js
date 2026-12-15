// The title screen's background: the throne hall (dimmed), the dusk hill in its window
// with a few stakes on it, candle flames that flicker, and now and then a bat flying
// past the window. All numbers are in src/data/title.json.
import Phaser from 'phaser';
import { drawHallWithWindow } from '../day/hallArt.js';
import { hallWindow } from '../../ui/art.js';
import { toNumber } from '../../ui/colors.js';
import { pick } from '../../effects/blood.js';
import { addCandleFlame } from '../../effects/candleFlame.js';
import { batFlyPast } from '../../effects/bats.js';
import title from '../../data/title.json';
import palette from '../../data/palette.json';
import { DEPTH } from './layout.js';

// Draws the whole background and starts its small animations.
export function drawTitleArt (scene)
{
    // The hall, dimmed by tinting it grey (a tint multiplies every colour, so 0.5 makes it
    // half as bright). The hill behind the window glass is a separate picture, so it stays bright.
    const hall = drawHallWithWindow(scene);
    const level = Math.round(255 * title.dim);
    hall.setTint(Phaser.Display.Color.GetColor(level, level, level));

    drawStakes(scene);
    // Candle flames that flicker, drawn over the painted ones (src/effects/candleFlame.js).
    title.candles.flames.forEach((spot) => addCandleFlame(scene, spot, title.candles, DEPTH.flames));
    startBats(scene);
}

// ---------------------------------------------------------------- Stakes

// A few stakes already on the hill: 2 x 9 pixels each, like the stakes in the court's window.
function drawStakes (scene)
{
    title.stakes.forEach((stake) =>
    {
        const color = stake.fresh ? palette[title.stakeColors.fresh] : palette[title.stakeColors.old];
        scene.add.rectangle(stake.x, stake.y, 2, 9, toNumber(color)).setOrigin(0.5, 1).setDepth(DEPTH.stakes);
    });
}

// ---------------------------------------------------------------- Bats

// Now and then a bat flies past the window. The bats sit behind the hall, so the hall's
// walls hide them and they only show through the window glass.
function startBats (scene)
{
    const glass = hallWindow();

    const next = (delay) =>
    {
        scene.time.delayedCall(delay, () =>
        {
            batFlyPast(scene, { x: glass.x, y: glass.y + 10, width: glass.width, height: 60 }, DEPTH.crows, pick(title.bats.speed));
            next(pick(title.bats.everyMs));
        });
    };

    next(title.bats.firstAfterMs);
}

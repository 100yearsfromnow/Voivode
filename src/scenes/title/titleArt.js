// The title screen's background: the throne hall (dimmed), the dusk hill in its window
// with a few stakes on it, candle flames that flicker, and now and then a crow flying
// past the window. All numbers are in src/data/title.json.
import Phaser from 'phaser';
import { drawHallWithWindow } from '../court/courtArt.js';
import { hallWindow } from '../../ui/art.js';
import { toNumber } from '../../ui/colors.js';
import { pick } from '../../effects/blood.js';
import { flyPast } from '../../effects/crows.js';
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
    title.candles.flames.forEach((spot) => addFlame(scene, spot));
    startCrows(scene);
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

// ---------------------------------------------------------------- Candles

// One candle flame, drawn over the painted one: an orange body, a gold core and a pale tip.
// Every so often it is redrawn a little taller or shorter, sometimes leaning a pixel,
// which makes it flicker. `spot` is { x, y }: the flame's middle and the top of the candle.
function addFlame (scene, spot)
{
    const colors = title.candles.colors;
    const outer = scene.add.rectangle(0, 0, 3, 1, toNumber(palette[colors.outer])).setOrigin(0.5, 1);
    const inner = scene.add.rectangle(0, 0, 1, 1, toNumber(palette[colors.inner])).setOrigin(0.5, 1);
    const tip = scene.add.rectangle(0, 0, 1, 1, toNumber(palette[colors.tip])).setOrigin(0.5, 1);
    [ outer, inner, tip ].forEach((part) => part.setDepth(DEPTH.flames));

    // Draws the flame at a new height and lean, then waits a moment and does it again.
    const flicker = () =>
    {
        const height = pick(title.candles.height);
        const lean = Math.random() < title.candles.leanChance ? Phaser.Math.RND.sign() : 0;

        // The wide orange body is the lower part of the flame; the gold core runs up the
        // middle; the pale tip sits on top and leans with the wind.
        outer.setPosition(spot.x, spot.y).setSize(3, Math.max(1, height - 2));
        inner.setPosition(spot.x, spot.y).setSize(1, height);
        tip.setPosition(spot.x + lean, spot.y - height);

        scene.time.delayedCall(pick(title.candles.stepMs), flicker);
    };

    flicker();
}

// ---------------------------------------------------------------- Crows

// Now and then one crow flies past the window. The crows sit behind the hall, so the
// hall's walls hide them and they only show through the window glass.
function startCrows (scene)
{
    const glass = hallWindow();
    const layer = scene.add.container(0, 0).setDepth(DEPTH.crows);

    const next = (delay) =>
    {
        scene.time.delayedCall(delay, () =>
        {
            flyPast(scene, layer, glass, pick(title.crows.speed));
            next(pick(title.crows.everyMs));
        });
    };

    next(title.crows.firstAfterMs);
}

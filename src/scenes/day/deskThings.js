// The things on the desk top, the only "interface" in court, all pictures:
//   the CHALICE: Vlad's bloodlust. It fills with every impaling and slowly drains. Full,
//                it glows and pulses: tap it to drink.
//   the COINS:   the honest bribers' gold, in little stacks.
//   the HOURGLASS: the day. Its sand runs out at sunset; in the last seconds it glows.
import Phaser from 'phaser';
import { createDeskProps, updateCup3d, updateTimer3d } from './deskProps3d.js';
import { addCandleFlame } from '../../effects/candleFlame.js';
import { toNumber } from '../../ui/colors.js';
import { outlineTexture } from '../../ui/outline.js';
import effects from '../../data/effects.json';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';

// ---------------------------------------------------------------- The chalice

// Puts the chalice on the desk. `onDrink` runs when a full chalice is tapped.
export function createChalice (scene, onDrink)
{
    const c = LAYOUT.chalice;

    scene.chalice = scene.add.image(c.x, c.bottom, 'cup').setOrigin(0.5, 1).setDepth(DEPTH.objects);
    scene.chaliceTop = Math.round(scene.chalice.getTopLeft().y);
    scene.chaliceBlood = scene.add.graphics().setDepth(DEPTH.objects);

    // The glow when full: two outlines that blink in turn, red then gold.
    const corner = scene.chalice.getTopLeft();
    scene.chaliceGlow = [ [ 'red', 1 ], [ 'gold', 2 ] ].map(([ color, width ]) =>
    {
        return scene.add.image(Math.round(corner.x) - width, Math.round(corner.y) - width, outlineTexture(scene, 'cup', color, width))
            .setOrigin(0, 0).setDepth(DEPTH.objects - 0.01).setVisible(false);
    });

    // A big invisible box over it catches the tap (a finger is bigger than a cup).
    const tap = scene.add.zone(c.x, c.bottom - c.tap.height / 2, c.tap.width, c.tap.height).setInteractive();
    tap.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (pointer) =>
    {
        if (scene.run.chalice >= 1)
        {
            pointer.event?.stopPropagation?.();
            scene.tappedChalice = true;
            onDrink();
        }
    });

    scene.chaliceLook = null;
    scene.chaliceLift = { y: 0 };
    if (createDeskProps(scene))
    {
        scene.chalice.setVisible(false);
        scene.chaliceBlood.setVisible(false);
    }
}

// Draws the blood in the chalice (call every frame; it only redraws when it changed).
// The cup's mouth is an oval seen from above, filled from the middle outwards as it
// fills; when full the blood brims bright and the cup glows and pulses.
export function drawChalice (scene)
{
    const c = LAYOUT.chalice;
    const level = Phaser.Math.Clamp(scene.run.chalice, 0, 1);
    const full = level >= 1 && !scene.frenzyOn;
    if (scene.courtProps)
    {
        updateCup3d(scene, level, full, scene.chaliceLift.y);
        return;
    }
    const pulse = full ? Math.floor(scene.time.now / 160) % 4 : 0;
    const key = `${Math.round(level * 40)} ${pulse}`;

    scene.chaliceGlow.forEach((glow, i) => glow.setVisible(full && (pulse === i || pulse === 2)));
    const lift = Math.round(scene.chaliceLift.y);
    scene.chalice.setY(c.bottom + lift - (full && pulse % 2 ? 1 : 0));
    scene.chaliceBlood.setY(lift);

    if (scene.chaliceLook === key)
    {
        return;
    }

    scene.chaliceLook = key;
    const g = scene.chaliceBlood.clear();
    const middleY = scene.chaliceTop + c.mouthY - (full && pulse % 2 ? 1 : 0);

    pixelOval(g, c.x, middleY, c.mouthRadius, c.mouthHeight, palette.night);

    if (level > 0)
    {
        const radius = Math.max(2, Math.round(c.mouthRadius * Math.sqrt(level)));
        const height = Math.max(1, Math.round(c.mouthHeight * level + 0.4));
        pixelOval(g, c.x, middleY, radius, height, full ? palette.red : palette.blood);
        g.fillStyle(toNumber(palette.fire));
        g.fillRect(c.x - Math.round(radius / 2), middleY - 1, 2, 1);
    }

    // Brimming over: blood runs down the outside of the cup.
    if (full)
    {
        [ -14, -5, 8 ].forEach((dx, i) =>
        {
            const length = 8 + ((pulse + i) % 3) * 6;
            g.fillStyle(toNumber(palette.blood));
            g.fillRect(c.x + dx, middleY, 2, length);
            g.fillStyle(toNumber(palette.red));
            g.fillRect(c.x + dx, middleY, 1, length - 2);
        });
    }
}

// Vlad drinks: the cup tips up and back, with a splash.
export function drinkAnimation (scene)
{
    scene.tweens.killTweensOf(scene.chaliceLift);
    scene.chaliceLift.y = 0;
    scene.tweens.add({ targets: scene.chaliceLift, y: -26, duration: 140, yoyo: true, ease: 'Quad.easeOut' });
}

// An oval of whole-pixel rows: (x, y) its middle, `rx` and `ry` how far it reaches.
function pixelOval (graphics, x, y, rx, ry, color)
{
    graphics.fillStyle(toNumber(color));

    for (let dy = -ry; dy <= ry; dy++)
    {
        const half = Math.round(rx * Math.sqrt(1 - (dy / (ry + 0.5)) ** 2));
        graphics.fillRect(x - half, y + dy, half * 2, 1);
    }
}

// ---------------------------------------------------------------- The coins

// The coins on the desk: one small coin picture per coin, in stacks.
export function drawCoins (scene)
{
    const c = LAYOUT.coins;
    scene.coinPile?.destroy();
    scene.coinPile = scene.add.container(0, 0).setDepth(DEPTH.objects);

    const shown = Math.min(scene.run.coins, c.perStack * c.stacks);

    for (let i = 0; i < shown; i++)
    {
        const stack = Math.floor(i / c.perStack);
        const height = i % c.perStack;
        scene.coinPile.add(scene.add.image(c.x + stack * c.gap, c.bottom - height * c.rise, 'obj_coin').setOrigin(0.5, 1));
    }
}

// Where the next coin lands on the pile.
export function nextCoinSpot (scene)
{
    const c = LAYOUT.coins;
    const i = Math.min(scene.run.coins, c.perStack * c.stacks - 1);

    return { x: c.x + Math.floor(i / c.perStack) * c.gap, y: c.bottom - (i % c.perStack) * c.rise };
}

// ---------------------------------------------------------------- The hourglass

// Where the sand can lie inside the hourglass picture (hourglass_empty): the middle
// column, and for each row of each bulb how far the glass reaches either side.
const GLASS = {
    middleX: 22,
    neckY: 41,
    top: { firstRow: 29, halfWidths: [ 5, 5, 5, 5, 5, 4, 4, 4, 3, 2, 1, 1 ] },
    bottom: { firstRow: 42, halfWidths: [ 1, 1, 2, 3, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5 ] },
    wick: { x: 22, height: 2 }
};

export function createHourglass (scene)
{
    const spot = LAYOUT.hourglass;
    const picture = scene.add.image(spot.x, spot.bottom, 'hourglass_empty').setOrigin(0.5, 1).setDepth(DEPTH.objects);
    const corner = { x: Math.round(picture.getTopLeft().x), y: Math.round(picture.getTopLeft().y) };

    scene.hourglassCorner = corner;
    scene.sand = scene.add.graphics().setDepth(DEPTH.objects);
    scene.sandLook = null;

    // The glow for the last seconds: a red outline that blinks.
    scene.hourglassGlow = scene.add.image(corner.x - 1, corner.y - 1, outlineTexture(scene, 'hourglass_empty', 'red', 1))
        .setOrigin(0, 0).setDepth(DEPTH.objects - 0.01).setVisible(false);

    if (scene.courtProps)
    {
        picture.setVisible(false);
        scene.sand.setVisible(false);
        return;
    }

    const wickX = corner.x + GLASS.wick.x;
    scene.add.rectangle(wickX, corner.y, 1, GLASS.wick.height, toNumber(palette.iron)).setOrigin(0.5, 1).setDepth(DEPTH.objects);
    addCandleFlame(scene, { x: wickX, y: corner.y - GLASS.wick.height }, effects.hourglassFlame, DEPTH.objects);
}

// The sand for `share` of the day left (1 = dawn, 0 = sunset). `glowing`: the last seconds.
export function drawHourglass (scene, share, glowing)
{
    if (scene.courtProps)
    {
        updateTimer3d(scene, share, glowing);
        return;
    }
    scene.hourglassGlow.setVisible(glowing && Math.floor(scene.time.now / 180) % 2 === 0);

    const capacity = sandCapacity();
    const grainsLeft = Math.round(capacity * Phaser.Math.Clamp(share, 0, 1));
    const look = `${grainsLeft}`;

    if (scene.sandLook === look)
    {
        return;
    }

    scene.sandLook = look;
    scene.sand.clear();
    fillBulb(scene, GLASS.top, grainsLeft);
    const pileTop = fillBulb(scene, GLASS.bottom, capacity - grainsLeft);

    if (grainsLeft > 0 && grainsLeft < capacity)
    {
        const corner = scene.hourglassCorner;
        const streamTop = corner.y + GLASS.neckY - 1;
        const streamBottom = pileTop ?? corner.y + GLASS.bottom.firstRow + GLASS.bottom.halfWidths.length;
        scene.sand.fillStyle(toNumber(palette.gold));
        scene.sand.fillRect(corner.x + GLASS.middleX - 1, streamTop, 1, streamBottom - streamTop);
    }
}

function sandCapacity ()
{
    const count = (bulb) => bulb.halfWidths.reduce((sum, half) => sum + half * 2, 0);
    return Math.min(count(GLASS.top), count(GLASS.bottom));
}

// Fills a bulb with `grains` pixels of sand from its bottom row up. Returns the top row.
function fillBulb (scene, bulb, grains)
{
    const corner = scene.hourglassCorner;
    let left = grains;
    let topRow = null;

    for (let i = bulb.halfWidths.length - 1; i >= 0 && left > 0; i--)
    {
        const width = Math.min(bulb.halfWidths[i] * 2, left);
        const x = corner.x + GLASS.middleX - Math.ceil(width / 2);
        const y = corner.y + bulb.firstRow + i;

        scene.sand.fillStyle(toNumber(palette.gold));
        scene.sand.fillRect(x, y, width, 1);
        scene.sand.fillStyle(toNumber(palette.brass));
        scene.sand.fillRect(x, y, 1, 1);

        left -= width;
        topRow = y;
    }

    return topRow;
}

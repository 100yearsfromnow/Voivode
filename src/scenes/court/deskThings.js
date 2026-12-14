// Things on the desk top that show the run at a glance, without words:
//   the CHALICE fills with blood as the BLOODLUST streak grows, and overflows at 8+;
//   the COINS beside it are Vlad's gold: the pile grows and shrinks with it.
// Tap either for a small note (see tips.js). With SHOW NUMBERS ON the note gives the number,
// and the gold count sits beside the pile.
import Phaser from 'phaser';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import { addCoinStack } from '../../ui/pixelIcons.js';
import { showNumbers } from '../../settings.js';
import effects from '../../data/effects.json';
import palette from '../../data/palette.json';
import show from '../../data/show.json';
import { LAYOUT, DEPTH } from './layout.js';
import { showTip } from './tips.js';

// ---------------------------------------------------------------- The chalice

// Puts the chalice on the desk (the 'cup' picture). Its blood is drawn by drawChalice.
export function createChalice (scene)
{
    const c = LAYOUT.chalice;

    scene.chalice = scene.add.image(c.x, c.bottom, 'cup').setOrigin(0.5, 1).setDepth(DEPTH.objects);
    scene.chaliceTop = Math.round(scene.chalice.getTopLeft().y);
    scene.chaliceBlood = scene.add.graphics().setDepth(DEPTH.objects);

    scene.chalice.setInteractive();
    scene.chalice.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () =>
    {
        const count = showNumbers() ? ` ${scene.run.bloodlust}` : '';
        showTip(scene, c.x + 60, c.bottom - 50, `BLOODLUST${count}: impalings in a row`);
    });
}

// Draws the blood in the chalice for the current streak. The mouth of the cup is an oval
// seen from above: empty it is dark; the blood fills it from the middle outwards, from
// dark blood to bright red; from 'overflowAt' it spills over the rim and runs down.
// Numbers in src/data/effects.json, "chalice".
export function drawChalice (scene)
{
    const look = effects.chalice;
    const c = LAYOUT.chalice;
    const streak = scene.run.bloodlust;
    const g = scene.chaliceBlood;
    const middleY = scene.chaliceTop + c.mouthY;

    g.clear();

    // The dark inside of the empty cup.
    pixelOval(g, c.x, middleY, c.mouthRadius, look.mouthHeight, palette.night);

    // How full: 0 (empty) to 1 (brim), one step per impaling up to 'fullAt'.
    const full = Math.min(1, streak / look.fullAt);

    if (full > 0)
    {
        const radius = Math.max(2, Math.round(c.mouthRadius * full));
        const height = Math.max(1, Math.round(look.mouthHeight * full));
        pixelOval(g, c.x, middleY, radius, height, full >= 1 ? palette.red : palette.blood);

        // A glint of light on the blood.
        g.fillStyle(toNumber(palette.fire));
        g.fillRect(c.x - Math.round(radius / 2), middleY - 1, 2, 1);
    }

    // Overflowing: runs of blood down the outside of the cup, longer the bigger the streak.
    if (streak >= look.overflowAt)
    {
        const length = Math.min(look.mostRun, look.runPerStreak * (streak - look.overflowAt + 1));

        look.runs.forEach((dx) =>
        {
            g.fillStyle(toNumber(palette.blood));
            g.fillRect(c.x + dx, middleY, 2, length);
            g.fillStyle(toNumber(palette.red));
            g.fillRect(c.x + dx, middleY, 1, Math.max(1, length - 3));
        });
    }
}

// Fills an oval made of whole-pixel rows: (x, y) is its middle, `rx` and `ry` how far it
// reaches to the sides and up and down.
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

// Vlad's gold: stacks of coins on the desk, one coin per gold piece (src/data/show.json
// "goldPile"), so the pile grows with a fine and shrinks after the Feast. With SHOW NUMBERS
// ON the count sits beside it on a small dark tag.
// Call it again whenever the gold changes (a fine, news, the debug menu).
export function drawGold (scene)
{
    const c = LAYOUT.coins;
    const pile = show.goldPile;

    if (!scene.coinTap)
    {
        // An invisible box over the pile catches taps, even when there are no coins.
        const width = pile.stacks * pile.gap + 4;
        const height = pile.perStack * 2 * pile.scale + 6;
        scene.coinTap = scene.add.zone(pile.x - 4, pile.bottom - height, width, height).setOrigin(0, 0);
        scene.coinTap.setInteractive();
        scene.coinTap.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () =>
        {
            const count = showNumbers() ? ` ${scene.run.gold}` : '';
            showTip(scene, c.x + 70, c.y - 30, `GOLD${count}. Fines pay it; spend it at THE FEAST.`);
        });
    }

    if (scene.goldPile)
    {
        scene.goldPile.destroy();
    }

    // One coin per gold piece, filling each stack before starting the next.
    const coins = Math.min(scene.run.gold, pile.perStack * pile.stacks);
    const parts = [];

    for (let stack = 0; stack * pile.perStack < coins; stack++)
    {
        const inStack = Math.min(pile.perStack, coins - stack * pile.perStack);
        parts.push(...addCoinStack(scene, inStack, pile.x + stack * pile.gap, pile.bottom, pile.scale));
    }

    if (showNumbers())
    {
        // The number on a small dark tag, so it can be read on the wood.
        const words = addPixelText(scene, c.countX + 4, c.y, `${scene.run.gold}`, palette.gold, 2).setOrigin(0, 0.5);
        const tag = scene.add.rectangle(c.countX, c.y, words.displayWidth + 8, 18, toNumber(palette.night), 0.8).setOrigin(0, 0.5);
        parts.push(tag, words);
    }

    scene.goldPile = scene.add.container(0, 0, parts).setDepth(DEPTH.objects);
}

// Things on the desk top that show the run at a glance, without words:
//   the CHALICE fills with blood as the BLOODLUST streak grows, and overflows at 8+;
//   the COINS beside it are Vlad's gold, with the count next to them.
// Tap either for a small note with the number (see tips.js).
import Phaser from 'phaser';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import effects from '../../data/effects.json';
import palette from '../../data/palette.json';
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
        showTip(scene, c.x + 60, c.bottom - 50, `BLOODLUST ${scene.run.bloodlust}: impalings in a row`);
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

// Vlad's gold: a pile of coins on the desk, with the count beside it in gold.
// Call it again whenever the gold changes (a fine, news, the debug menu).
export function drawGold (scene)
{
    const c = LAYOUT.coins;

    if (!scene.coinPile)
    {
        scene.coinPile = scene.add.image(c.x, c.y, 'obj_coins').setDepth(DEPTH.objects);
        scene.coinPile.setInteractive();
        scene.coinPile.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () =>
        {
            showTip(scene, c.x + 70, c.y - 30, `GOLD ${scene.run.gold}. Fines pay it; spend it at THE FEAST.`);
        });
    }

    if (scene.goldText)
    {
        scene.goldText.destroy();
    }

    // The number on a small dark tag, so it can be read on the wood.
    const words = addPixelText(scene, c.countX + 4, c.y, `${scene.run.gold}`, palette.gold, 2).setOrigin(0, 0.5);
    const tag = scene.add.rectangle(c.countX, c.y, words.displayWidth + 8, 18, toNumber(palette.night), 0.8).setOrigin(0, 0.5);

    scene.goldText = scene.add.container(0, 0, [ tag, words ]).setDepth(DEPTH.objects);
}

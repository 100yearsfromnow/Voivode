// The pile of stakes on the desk, beside the IMPALE pot: one small stake for every stake
// Vlad can still use today, with "STAKES n" beside it. Each impaling uses one.
// When none are left, the IMPALE seal is locked until tomorrow ("NO STAKES" in red).
// The rules (how many a day, bought stakes, the Forest Axe) are in src/court/stakes.js.
import { stakesLeft, canImpale } from '../../court/stakes.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';

// Draws the pile again with today's count. Call it at dawn and after every impaling.
export function drawStakePile (scene)
{
    if (scene.stakePile)
    {
        scene.stakePile.destroy();
    }

    const pile = LAYOUT.stakePile;
    const left = stakesLeft(scene.run);
    const parts = [];

    // A dark backing under the words and the stakes, so both stand out from the wooden desk.
    parts.push(scene.add.rectangle(pile.x, pile.y, pile.width, pile.height + 6, toNumber(palette.night)));

    const label = left > 0 ? `STAKES ${left}` : 'NO STAKES';
    parts.push(addPixelText(scene, pile.labelX, pile.y, label, left > 0 ? palette.bone : palette.red, 1));

    // One upright stake per stake left (at most pile.most, so a big pile still fits):
    // a wooden pole with a pale sharpened tip.
    const shown = Math.min(left, pile.most);

    for (let i = 0; i < shown; i++)
    {
        const x = pile.firstX + i * pile.gap;
        const bottom = pile.y + pile.height / 2;
        parts.push(scene.add.rectangle(x, bottom, 3, pile.height, toNumber(palette.wood)).setOrigin(0.5, 1));
        parts.push(scene.add.rectangle(x, bottom - pile.height, 1, 3, toNumber(palette.bone)).setOrigin(0.5, 1));
    }

    scene.stakePile = scene.add.container(0, 0, parts);
    scene.stakePile.setDepth(DEPTH.rings);

    lockImpaleSeal(scene);
}

// With no stakes left, the IMPALE seal can't be picked up: dark wax, no dragging.
// With stakes again (the debug menu gave the Forest Axe), it is unlocked: black wax.
// The court scene starts afresh each day, so the seal is unlocked again at dawn.
function lockImpaleSeal (scene)
{
    const seal = scene.impaleSeal;

    if (!seal)
    {
        return;
    }

    if (canImpale(scene.run))
    {
        seal.setInteractive({ draggable: true });
        seal.getData('wax').setFillStyle(toNumber(palette.iron));
    }
    else
    {
        seal.disableInteractive();
        seal.getData('wax').setFillStyle(toNumber(palette.earth));
    }
}

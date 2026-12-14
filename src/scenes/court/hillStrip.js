// The strip at the top of the court: the hill of stakes, loyalty pips, the day counter,
// and the line naming tonight's army and its STRENGTH.
// Each function takes the CourtScene as `scene` and keeps what it draws on it
// (scene.hill, scene.pips, scene.dayCounter, scene.armyText), so it can be redrawn later.
import Phaser from 'phaser';
import { resolveLabel } from '../../consequences/consequences.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import armyData from '../../data/armies.json';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import { LAYOUT } from './layout.js';

// A thin strip at the very top: one small upright mark per standing stake.
// Fresh stakes (put up today, full Chips tonight) are pale bone.
// Rotting stakes (they stood through one siege already, half Chips tonight) are brown.
export function drawHill (scene)
{
    if (scene.hill)
    {
        scene.hill.destroy();
    }

    const y = LAYOUT.hillY;
    const parts = [];

    parts.push(scene.add.rectangle(180, y, 360, 16, toNumber(palette.earth)));
    parts.push(addPixelText(scene, 19, y, 'HILL', palette.brass, 1));

    scene.run.stakes.forEach((stake, index) =>
    {
        const color = stake.sieges === 0 ? palette.bone : palette.wood;
        parts.push(scene.add.rectangle(stakeMarkX(scene, index), y, 3, 11, toNumber(color)));
    });

    const count = String(scene.run.stakes.length);
    parts.push(addPixelText(scene, 349, y, count, palette.bone, 1).setOrigin(1, 0.5));

    scene.hill = scene.add.container(0, 0, parts);
}

// Where stake mark number `index` sits on the hill strip. The marks are 5 pixels apart,
// or closer (down to 3) when there are many stakes, so they all fit before the count.
export function stakeMarkX (scene, index)
{
    const room = 293; // pixels between the word HILL and the count at the right
    const gap = Phaser.Math.Clamp(Math.floor(room / Math.max(1, scene.run.stakes.length)), 4, 7);

    return 45 + index * gap;
}

// One line saying who attacks tonight and how much score it takes to beat them.
// If today's news changed the Resolve, it shows the new number and the change,
// e.g. "RESOLVE 96 (80 +20%)".
export function drawArmy (scene)
{
    if (scene.armyText)
    {
        scene.armyText.destroy();
    }

    const army = armyData.armies[scene.day - 1];
    const label = `${army.name}  ${resolveLabel(scene.run, army)}`;

    scene.armyText = addPixelText(scene, 180, LAYOUT.armyY, label, palette.fire, 1);
}

// Ten small squares at the top. Lit (gold) squares are loyalty points.
export function createLoyaltyPips (scene)
{
    addPixelText(scene, 40, LAYOUT.pipsY, 'LOYALTY', palette.bone, 1);

    scene.pips = [];

    for (let i = 0; i < rules.loyalty.max; i++)
    {
        const pip = scene.add.rectangle(91 + i * 15, LAYOUT.pipsY, 11, 11, toNumber(palette.gold));
        scene.pips.push(pip);
    }

    drawLoyaltyPips(scene);
}

// Colours each pip: gold if lit, dark if not.
export function drawLoyaltyPips (scene)
{
    scene.pips.forEach((pip, index) =>
    {
        const lit = index < scene.loyalty;
        pip.setFillStyle(toNumber(lit ? palette.gold : palette.earth));
    });
}

// Shows "DAY 1  NO.3" in the top right: the day, and which prisoner of the day this is.
export function drawDayCounter (scene)
{
    if (scene.dayCounter)
    {
        scene.dayCounter.destroy();
    }

    const label = `DAY ${scene.day}  NO.${scene.prisonerNumber}`;
    scene.dayCounter = addPixelText(scene, 304, LAYOUT.pipsY, label, palette.bone, 1);
}

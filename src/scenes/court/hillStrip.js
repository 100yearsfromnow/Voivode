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

    parts.push(scene.add.rectangle(135, y, 270, 12, toNumber(palette.earth)));
    parts.push(addPixelText(scene, 14, y, 'HILL', palette.brass, 1));

    scene.run.stakes.forEach((stake, index) =>
    {
        const color = stake.sieges === 0 ? palette.bone : palette.wood;
        parts.push(scene.add.rectangle(stakeMarkX(scene, index), y, 2, 8, toNumber(color)));
    });

    const count = String(scene.run.stakes.length);
    parts.push(addPixelText(scene, 262, y, count, palette.bone, 1).setOrigin(1, 0.5));

    scene.hill = scene.add.container(0, 0, parts);
}

// Where stake mark number `index` sits on the hill strip. The marks are 5 pixels apart,
// or closer (down to 3) when there are many stakes, so they all fit before the count.
export function stakeMarkX (scene, index)
{
    const room = 220; // pixels between the word HILL and the count at the right
    const gap = Phaser.Math.Clamp(Math.floor(room / Math.max(1, scene.run.stakes.length)), 3, 5);

    return 34 + index * gap;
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

    scene.armyText = addPixelText(scene, 135, LAYOUT.armyY, label, palette.fire, 1);
}

// Ten small squares at the top. Lit (gold) squares are loyalty points.
export function createLoyaltyPips (scene)
{
    addPixelText(scene, 30, LAYOUT.pipsY, 'LOYALTY', palette.bone, 1);

    scene.pips = [];

    for (let i = 0; i < rules.loyalty.max; i++)
    {
        const pip = scene.add.rectangle(68 + i * 11, LAYOUT.pipsY, 8, 8, toNumber(palette.gold));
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
    scene.dayCounter = addPixelText(scene, 228, LAYOUT.pipsY, label, palette.bone, 1);
}

// The bar at the top of the court: the hill's stake count, loyalty pips, the day counter,
// and the line naming tonight's army and its STRENGTH.
// Each function takes the CourtScene as `scene` and keeps what it draws on it
// (scene.hill, scene.pips, scene.dayCounter, scene.armyText), so it can be redrawn later.
import { resolveLabel } from '../../consequences/consequences.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import armyData from '../../data/armies.json';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import { drawWindowStakes } from './courtArt.js';
import { LAYOUT } from './layout.js';

// The dark bar at the top, so the words on it are easy to read over the hall, and the
// hill's stake count ("HILL 4") at its left. The stakes themselves stand on the hill in
// the hall window (drawWindowStakes in courtArt.js), redrawn here too.
export function drawHill (scene)
{
    if (!scene.topBar)
    {
        scene.topBar = scene.add.rectangle(180, LAYOUT.topBar.height / 2, 360, LAYOUT.topBar.height, toNumber(palette.night));
    }

    if (scene.hill)
    {
        scene.hill.destroy();
    }

    const count = `HILL ${scene.run.stakes.length}`;
    scene.hill = addPixelText(scene, LAYOUT.hillCountX, LAYOUT.armyY, count, palette.bone, 1).setOrigin(0, 0.5);

    drawWindowStakes(scene);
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

// The thin bar at the top of the court: GRIP pips, the DAY, and tonight's ARMY strength.
// Nothing else goes in it. Just under it at the left, "2/8" says which prisoner of today's
// queue is at the desk. The hill's stakes stand in the hall window (drawWindowStakes).
// Each function takes the CourtScene as `scene` and keeps what it draws on it
// (scene.pips, scene.dayText, scene.armyText, scene.queueCount), so it can be redrawn later.
import Phaser from 'phaser';
import { resolveLabel, tonightsResolve } from '../../consequences/consequences.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import armyData from '../../data/armies.json';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import { drawWindowStakes } from './courtArt.js';
import { LAYOUT, DEPTH } from './layout.js';
import { showTip } from './tips.js';

// The see-through dark bar along the top, so its words can be read over the hall,
// and the stakes on the hill in the window (drawn again whenever a stake is added).
export function drawHill (scene)
{
    if (!scene.topBar)
    {
        const bar = LAYOUT.topBar;
        scene.topBar = scene.add.rectangle(180, bar.height / 2, 360, bar.height, toNumber(palette.night), bar.alpha);
        scene.topBar.setDepth(DEPTH.words);
    }

    drawWindowStakes(scene);
}

// "ARMY 200" in red at the right of the bar: the STRENGTH tonight's army brings, after
// today's news and the Sultan's Nightmare. Tap it to see who they are.
export function drawArmy (scene)
{
    if (scene.armyText)
    {
        scene.armyText.destroy();
    }

    const army = armyData.armies[scene.day - 1];
    const label = `ARMY ${tonightsResolve(scene.run, army)}`;

    scene.armyText = addPixelText(scene, LAYOUT.armyX, LAYOUT.barY, label, palette.red, 2).setOrigin(1, 0.5);
    scene.armyText.setDepth(DEPTH.words);
    scene.armyText.setInteractive();
    scene.armyText.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () =>
    {
        showTip(scene, 270, 40, `TONIGHT: ${army.name}. ${resolveLabel(scene.run, army)}`);
    });
}

// GRIP and ten small squares. Lit (gold) squares are Grip points: Vlad's hold on power.
export function createGripPips (scene)
{
    const pips = LAYOUT.gripPips;

    addPixelText(scene, pips.labelX, LAYOUT.barY, 'GRIP', palette.gold, 2).setOrigin(0, 0.5).setDepth(DEPTH.words);

    scene.pips = [];

    for (let i = 0; i < rules.grip.max; i++)
    {
        const pip = scene.add.rectangle(pips.firstX + i * pips.gap, LAYOUT.barY, pips.size, pips.size + 4, toNumber(palette.gold));
        pip.setOrigin(0, 0.5).setDepth(DEPTH.words);
        scene.pips.push(pip);
    }

    drawGripPips(scene);
}

// Colours each pip: gold if lit, dark if not.
export function drawGripPips (scene)
{
    scene.pips.forEach((pip, index) =>
    {
        const lit = index < scene.grip;
        pip.setFillStyle(toNumber(lit ? palette.gold : palette.earth));
    });
}

// "DAY 1" in the middle of the bar, and "2/8" just under the bar at the left: the
// prisoner at the desk is the 2nd of today's 8. Called each time a prisoner steps up.
export function drawDayCounter (scene)
{
    if (scene.dayText)
    {
        scene.dayText.destroy();
        scene.queueCount.destroy();
    }

    scene.dayText = addPixelText(scene, LAYOUT.dayX, LAYOUT.barY, `DAY ${scene.day}`, palette.bone, 2).setDepth(DEPTH.words);

    const spot = LAYOUT.queueCount;
    const count = `${scene.prisonerNumber}/${rules.prisonersPerDay}`;
    scene.queueCount = addPixelText(scene, spot.x, spot.y, count, palette.bone, 1).setOrigin(0, 0.5).setDepth(DEPTH.words);
}

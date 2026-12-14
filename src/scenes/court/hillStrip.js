// The thin bar at the top of the court: the DAY, and tonight's ARMY (tap it to see who).
// Nothing else goes in it. Just under it at the left, a row of little people is today's
// queue: the pale ones are still waiting. The hill's stakes stand in the hall window
// (drawWindowStakes). Grip is shown by the hall's candles (gripCandles.js).
// With SHOW NUMBERS ON, the numbers come back: GRIP pips, ARMY strength and "2/8".
// Each function takes the CourtScene as `scene` and keeps what it draws on it
// (scene.pips, scene.dayText, scene.armyText, scene.queueCount), so it can be redrawn later.
import Phaser from 'phaser';
import { resolveLabel, tonightsResolve } from '../../consequences/consequences.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import { showNumbers } from '../../settings.js';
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

// "ARMY" in red at the right of the bar. Tap it to see who attacks tonight.
// With SHOW NUMBERS ON it reads "ARMY 200": the STRENGTH tonight's army brings, after
// today's news and the Sultan's Nightmare.
export function drawArmy (scene)
{
    if (scene.armyText)
    {
        scene.armyText.destroy();
    }

    const army = armyData.armies[scene.day - 1];
    const label = showNumbers() ? `ARMY ${tonightsResolve(scene.run, army)}` : 'ARMY';

    scene.armyText = addPixelText(scene, LAYOUT.armyX, LAYOUT.barY, label, palette.red, 2).setOrigin(1, 0.5);
    scene.armyText.setDepth(DEPTH.words);
    scene.armyText.setInteractive();
    scene.armyText.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () =>
    {
        const strength = showNumbers() ? ` ${resolveLabel(scene.run, army)}` : '';
        showTip(scene, 270, 40, `TONIGHT: ${army.name}.${strength}`);
    });
}

// SHOW NUMBERS ON only: GRIP and ten small squares in the bar. Lit (gold) squares are
// Grip points: Vlad's hold on power. (With it OFF, only the candles show Grip.)
export function createGripPips (scene)
{
    const pips = LAYOUT.gripPips;
    scene.pips = [];

    if (!showNumbers())
    {
        return;
    }

    addPixelText(scene, pips.labelX, LAYOUT.barY, 'GRIP', palette.gold, 2).setOrigin(0, 0.5).setDepth(DEPTH.words);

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

// "DAY 1" in the middle of the bar, and today's queue just under the bar at the left.
// Called each time a prisoner steps up.
export function drawDayCounter (scene)
{
    if (scene.dayText)
    {
        scene.dayText.destroy();
        scene.queueCount.destroy();
    }

    scene.dayText = addPixelText(scene, LAYOUT.dayX, LAYOUT.barY, `DAY ${scene.day}`, palette.bone, 2).setDepth(DEPTH.words);

    const spot = LAYOUT.queueCount;

    if (showNumbers())
    {
        // "2/8": the prisoner at the desk is the 2nd of today's 8.
        const count = `${scene.prisonerNumber}/${rules.prisonersPerDay}`;
        scene.queueCount = addPixelText(scene, spot.x, spot.y, count, palette.bone, 1).setOrigin(0, 0.5).setDepth(DEPTH.words);
        return;
    }

    scene.queueCount = drawQueuePeople(scene, spot.x, spot.y);
}

// Today's queue as a row of little people, one per prisoner of the day: the ones already
// judged (and the one at the desk) are dark, the ones still waiting are pale.
function drawQueuePeople (scene, left, middleY)
{
    const people = scene.add.container(0, 0).setDepth(DEPTH.words);

    for (let i = 0; i < rules.prisonersPerDay; i++)
    {
        const waiting = i >= scene.prisonerNumber;
        const color = toNumber(waiting ? palette.bone : palette.earth);
        const x = left + i * 6;

        people.add(scene.add.rectangle(x, middleY - 3, 2, 2, color).setOrigin(0, 0));  // head
        people.add(scene.add.rectangle(x - 1, middleY, 4, 4, color).setOrigin(0, 0));  // body
    }

    return people;
}

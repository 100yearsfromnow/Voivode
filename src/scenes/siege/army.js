// The army on the hill: a crowd of soldiers, more of them for a stronger army
// (soldiersFor in src/ui/showCounts.js), of the types that army is made of (armies.json
// 'soldiers': raiders, Turkish horsemen, Janissaries, Saxon mercenaries, rebels; pictures
// from soldiers_march.png and soldiers_flee.png). At the siege, the stakes and combos scare
// them: soldiers turn round and run off up the hill, dropping their weapons.
// If the army is not beaten, the soldiers still standing charge down at the gate.
// The dawn card of tonight's army draws the same crowd (src/scenes/court/dawnCards.js).
// Numbers are in src/data/show.json "army" and src/data/effects.json "flee".
import Phaser from 'phaser';
import { pick } from '../../effects/blood.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import armyData from '../../data/armies.json';
import effects from '../../data/effects.json';
import palette from '../../data/palette.json';
import show from '../../data/show.json';

const settings = effects.flee;

// ---------------------------------------------------------------- Standing on the hill

// Where `count` soldiers stand: rows of show.json 'perRow', centred on middleX, the front
// row's feet on `bottom` and each row behind it higher up the hill. A small fixed wobble
// keeps the rows from looking ruler-straight. Returns [ { x, y } ], the back row first,
// so the front rows are drawn over the back ones.
export function soldierSpots (count, middleX, bottom)
{
    const a = show.army;
    const rows = Math.ceil(count / a.perRow);
    const spots = [];

    for (let row = rows - 1; row >= 0; row--)
    {
        const inRow = Math.min(a.perRow, count - row * a.perRow);
        const shift = row % 2 === 1 ? Math.floor(a.columnGap / 2) : 0;
        const first = middleX - ((inRow - 1) * a.columnGap) / 2 + shift;

        for (let i = 0; i < inRow; i++)
        {
            const wobble = [ 0, 2, -1, 1, -2, 1, 0 ][(i + row) % 7];
            spots.push({ x: Math.round(first + i * a.columnGap), y: bottom - row * a.rowGap + wobble });
        }
    }

    return spots;
}

// Puts `count` soldiers on the hill (see soldierSpots), at draw depth `depth`.
//   kinds: the soldier types in this army (armies.json 'soldiers'), mixed evenly
// Returns them as a list, in a random order: the order they will run away in.
// While they stand, they march on the spot.
export function addArmy (scene, count, middleX, bottom, depth, kinds)
{
    const spots = soldierSpots(count, middleX, bottom);
    const mix = Phaser.Utils.Array.Shuffle(spots.map((spot, index) => kinds[index % kinds.length]));
    const soldiers = spots.map((spot, index) => makeSoldier(scene, spot.x, spot.y, mix[index]).setDepth(depth));

    marchOnTheSpot(scene, soldiers);

    return Phaser.Utils.Array.Shuffle(soldiers);
}

// One soldier of type `kind` ('raider', 'horseman', 'janissary', 'saxon' or 'rebel'),
// from soldiers_march.png. (x, y) is between their feet. The pictures face left; those on
// the left half of the hill are flipped, so the whole army faces the middle (the gate).
export function makeSoldier (scene, x, y, kind)
{
    const soldier = scene.add.image(x, y, `march_${kind}_a`).setOrigin(0.5, 1);
    soldier.setFlipX(x < 180);
    soldier.setData({ kind, step: 'a' });

    return soldier;
}

// Every soldier still standing swaps between his two marching pictures, all on one timer.
// The dawn card uses it too.
export function marchOnTheSpot (scene, soldiers)
{
    scene.time.addEvent({
        delay: settings.marchStepMs,
        loop: true,
        callback: () => soldiers.forEach((soldier) =>
        {
            if (soldier.scene && !soldier.getData('fled'))
            {
                nextStep(soldier, 'march');
            }
        })
    });
}

// Shows a soldier's other picture: `look` is 'march' or 'flee'.
function nextStep (soldier, look)
{
    const step = soldier.getData('step') === 'a' ? 'b' : 'a';
    soldier.setData('step', step);
    soldier.setTexture(`${look}_${soldier.getData('kind')}_${step}`);
}

// ---------------------------------------------------------------- Running away

// The next `howMany` soldiers still standing turn round and run off. With `shout` true,
// one of them shouts a line from armies.json "fleeShouts" (for a combo's big group).
// Doesn't wait for them: they run while the siege goes on.
export function scareOff (scene, soldiers, howMany, shout = false)
{
    const going = soldiers.filter((soldier) => !soldier.getData('fled')).slice(0, howMany);

    going.forEach((soldier, index) =>
    {
        soldier.setData('fled', true);
        turnAndRun(scene, soldier, index * 40);
    });

    if (shout && going.length > 0)
    {
        shoutFrom(scene, going[0]);
    }
}

// How many soldiers are still standing.
export function standing (soldiers)
{
    return soldiers.filter((soldier) => !soldier.getData('fled')).length;
}

// The soldier turns round to run (soldiers_flee.png), hops in panic for a moment,
// drops his weapon (it stays on the ground) and runs up and off the nearest side of the hill.
function turnAndRun (scene, soldier, delay)
{
    scene.time.delayedCall(delay, () =>
    {
        const goLeft = soldier.x < 180;

        // The running pictures face right: flip them to run left.
        soldier.setTexture(`flee_${soldier.getData('kind')}_a`).setFlipX(goLeft);
        soldier.setData('step', 'a');

        const hop = scene.tweens.add({
            targets: soldier,
            y: soldier.y - settings.hop,
            duration: settings.hopMs,
            yoyo: true,
            repeat: -1,
            onUpdate: () => soldier.setY(Math.round(soldier.y))
        });

        scene.time.delayedCall(settings.panicMs, () =>
        {
            hop.stop();
            runAway(scene, soldier, goLeft);
        });
    });
}

// Running off the nearest side of the screen, and up the hill, his two running pictures
// swapping as he goes.
function runAway (scene, soldier, goLeft)
{
    const endX = goLeft ? -20 : 380;
    const endY = soldier.y - Phaser.Math.Between(20, 60);

    dropWeapon(scene, soldier, goLeft);

    const stride = scene.time.addEvent({
        delay: settings.runStepMs,
        loop: true,
        callback: () => nextStep(soldier, 'flee')
    });

    scene.tweens.add({
        targets: soldier,
        x: endX,
        y: endY,
        duration: pick(settings.runMs),
        ease: 'Quad.easeIn',
        onUpdate: () => soldier.setPosition(Math.round(soldier.x), Math.round(soldier.y)),
        onComplete: () =>
        {
            stride.remove();
            soldier.setVisible(false);
        }
    });
}

// His weapon (axe, sword, spear, halberd or the rebels' black banner) falls where he
// stood, behind him, and stays on the ground.
function dropWeapon (scene, soldier, goLeft)
{
    const frame = Phaser.Math.Between(0, 1) === 0 ? 'a' : 'b';
    const weapon = scene.add.image(Math.round(soldier.x + (goLeft ? 6 : -6)), Math.round(soldier.y), `drop_${soldier.getData('kind')}_${frame}`);
    weapon.setOrigin(0.5, 1).setFlipX(goLeft).setDepth(soldier.depth - 0.1);
}

// A line from armies.json "fleeShouts" above a soldier for a moment, on a dark backing.
function shoutFrom (scene, soldier)
{
    const words = Phaser.Utils.Array.GetRandom(armyData.fleeShouts);
    const label = addPixelText(scene, 0, 0, words, palette.bone, 1);
    const x = Phaser.Math.Clamp(Math.round(soldier.x), 10 + label.width / 2, 350 - label.width / 2);
    const backing = scene.add.rectangle(0, 0, label.width + 6, 11, toNumber(palette.night));
    const text = scene.add.container(x, Math.round(soldier.y - 34), [ backing, label ]).setDepth(soldier.depth + 1);

    scene.time.delayedCall(settings.shoutMs, () => text.destroy());
}

// ---------------------------------------------------------------- The charge

// The army was not beaten: every soldier still standing charges down the hill at the gate
// (gateX, gateY), marching fast. Returns a promise that ends as the first ones reach it.
export function chargeGate (scene, soldiers, gateX, gateY)
{
    const left = soldiers.filter((soldier) => !soldier.getData('fled'));

    return new Promise((resolve) =>
    {
        left.forEach((soldier, index) =>
        {
            const targetX = gateX + Phaser.Math.Between(-40, 40);
            soldier.setFlipX(targetX > soldier.x); // the pictures face left

            scene.time.addEvent({
                delay: settings.chargeStepMs,
                loop: true,
                callback: () => { if (soldier.scene) nextStep(soldier, 'march'); }
            });

            scene.tweens.add({
                targets: soldier,
                x: targetX,
                y: gateY + Phaser.Math.Between(-6, 6),
                duration: settings.chargeMs + Phaser.Math.Between(0, 200),
                delay: (index % 6) * 30,
                ease: 'Quad.easeIn',
                onUpdate: () => soldier.setPosition(Math.round(soldier.x), Math.round(soldier.y))
            });
        });

        scene.time.delayedCall(settings.chargeMs, resolve);
    });
}

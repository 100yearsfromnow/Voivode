// The big hill at dusk, shared by the sunset victory (SunsetScene), the fall of the gate
// and the end screen (EndScene): the hill picture, Vlad's forest of stakes on the near
// slope (one per impaling), the army on the hill (marching, fleeing or charging), and the
// castle wall with its gate. Numbers in src/data/army.json "hill" and effects.json "flee".
import Phaser from 'phaser';
import { pick } from '../../effects/blood.js';
import { toNumber } from '../../ui/colors.js';
import armyData from '../../data/army.json';
import effects from '../../data/effects.json';
import palette from '../../data/palette.json';

const hill = armyData.hill;
const flee = effects.flee;

// The hill picture, a little darker (dusk), at the back.
export function drawHillBackground (scene)
{
    scene.add.image(0, 0, 'siege_hill').setOrigin(0, 0).setDepth(-10);
    scene.add.rectangle(0, 0, 360, 640, toNumber(palette.night), hill.shade).setOrigin(0, 0).setDepth(-9);
}

// Vlad's forest: `count` stakes on the near slope, each with a body on top, in rows from
// the front, the middle out. `growMs` > 0: they shoot up one after another.
export function drawForest (scene, count, depth, growMs = 0)
{
    const s = hill.stakes;
    const shown = Math.min(count, s.mostStakes);
    const stakes = [];

    for (let index = 0; index < shown; index++)
    {
        const row = Math.floor(index / s.perRow);
        const column = index % s.perRow;
        const inRow = Math.min(s.perRow, shown - row * s.perRow);
        const shift = row % 2 === 1 ? Math.floor(s.columnGap / 2) : 0;
        const x = Math.round(180 - ((inRow - 1) * s.columnGap) / 2 + column * s.columnGap + shift);
        const y = s.bottom - row * s.rowGap;

        const parts = [
            scene.add.rectangle(0, 0, 1, s.height, toNumber(palette.bone)).setOrigin(0.5, 1),
            scene.add.rectangle(0, -s.height + 7, 3, 5, toNumber(palette.red)).setOrigin(0.5, 1),
            scene.add.rectangle(-2, -s.height + 3, 1, 3, toNumber(palette.red)).setOrigin(0.5, 0),
            scene.add.rectangle(1, -s.height + 2, 2, 2, toNumber(palette.bone)).setOrigin(0.5, 1)
        ];
        const stake = scene.add.container(x, y, parts).setDepth(depth - row * 0.01).setScale(s.scale);

        if (growMs > 0)
        {
            stake.setScale(s.scale, 0);
            scene.tweens.add({ targets: stake, scaleY: s.scale, delay: index * (growMs / shown), duration: 120, ease: 'Back.easeOut' });
        }

        stakes.push(stake);
    }

    return stakes;
}

// The castle wall along the bottom, with battlements and the gate in the middle.
// Returns the gate's planks, so they can burst apart.
export function drawWall (scene, depth)
{
    const top = hill.wallTop;
    const stone = toNumber(palette.earth);
    const add = (x, y, width, height, color) => scene.add.rectangle(x, y, width, height, color).setOrigin(0, 0).setDepth(depth);

    add(0, top, 360, 640 - top, stone);
    for (let x = 0; x < 360; x += 24) add(x, top - 8, 14, 8, stone);
    add(0, top, 360, 1, toNumber(palette.night));

    const left = 180 - hill.gateWidth / 2;
    add(left - 4, top + 6, hill.gateWidth + 8, 640 - top - 6, toNumber(palette.night));

    const planks = [];
    for (let x = left; x < left + hill.gateWidth; x += 9)
    {
        planks.push(add(x, top + 10, 8, 640 - top - 10, toNumber(palette.wood)));
    }
    [ 24, 52 ].forEach((dy) => planks.push(add(left, top + dy, hill.gateWidth, 3, toNumber(palette.iron))));

    return planks;
}

// ---------------------------------------------------------------- The army

// `count` soldiers on the hill of the types in `kinds`, marching on the spot. Returns them.
export function addArmy (scene, count, kinds, depth)
{
    const rows = Math.ceil(count / hill.perRow);
    const soldiers = [];

    for (let row = rows - 1; row >= 0; row--)
    {
        const inRow = Math.min(hill.perRow, count - row * hill.perRow);
        const shift = row % 2 === 1 ? Math.floor(hill.columnGap / 2) : 0;
        const first = 180 - ((inRow - 1) * hill.columnGap) / 2 + shift;

        for (let i = 0; i < inRow; i++)
        {
            const kind = kinds[(i + row) % kinds.length];
            const x = Math.round(first + i * hill.columnGap);
            const soldier = scene.add.image(x, hill.bottom - row * hill.rowGap, `march_${kind}_a`).setOrigin(0.5, 1).setDepth(depth);
            soldier.setFlipX(x < 180).setData({ kind, step: 'a' });
            soldiers.push(soldier);
        }
    }

    scene.time.addEvent({
        delay: flee.marchStepMs,
        loop: true,
        callback: () => soldiers.forEach((s) => { if (s.scene && !s.getData('fled')) nextStep(s, 'march'); })
    });

    return soldiers;
}

function nextStep (soldier, look)
{
    const step = soldier.getData('step') === 'a' ? 'b' : 'a';
    soldier.setData('step', step).setTexture(`${look}_${soldier.getData('kind')}_${step}`);
}

// Every soldier turns and runs off in panic, dropping his weapon, one after another
// within `withinMs`.
export function armyFlees (scene, soldiers, withinMs)
{
    Phaser.Utils.Array.Shuffle([ ...soldiers ]).forEach((soldier, index) =>
    {
        soldier.setData('fled', true);
        scene.time.delayedCall(index * (withinMs / soldiers.length), () => run(scene, soldier));
    });
}

function run (scene, soldier)
{
    const goLeft = soldier.x < 180;
    soldier.setTexture(`flee_${soldier.getData('kind')}_a`).setFlipX(goLeft);

    const weapon = scene.add.image(soldier.x + (goLeft ? 6 : -6), soldier.y, `drop_${soldier.getData('kind')}_a`);
    weapon.setOrigin(0.5, 1).setFlipX(goLeft).setDepth(soldier.depth - 0.1);

    const stride = scene.time.addEvent({ delay: flee.runStepMs, loop: true, callback: () => nextStep(soldier, 'flee') });

    scene.tweens.add({
        targets: soldier,
        x: goLeft ? -30 : 390,
        y: soldier.y - Phaser.Math.Between(20, 70),
        duration: pick(flee.runMs),
        ease: 'Quad.easeIn',
        onUpdate: () => soldier.setPosition(Math.round(soldier.x), Math.round(soldier.y)),
        onComplete: () => { stride.remove(); soldier.setVisible(false); }
    });
}

// The army charges down at the gate. Calls `onArrive` as the first ones reach it.
export function armyCharges (scene, soldiers, onArrive)
{
    const gateY = hill.wallTop + 4;

    soldiers.forEach((soldier, index) =>
    {
        const targetX = 180 + Phaser.Math.Between(-60, 60);
        soldier.setFlipX(targetX > soldier.x).setDepth(30);
        scene.time.addEvent({ delay: flee.chargeStepMs, loop: true, callback: () => { if (soldier.scene) nextStep(soldier, 'march'); } });
        scene.tweens.add({
            targets: soldier,
            x: targetX,
            y: gateY + Phaser.Math.Between(-6, 6),
            duration: flee.chargeMs + Phaser.Math.Between(0, 300),
            delay: (index % 8) * 40,
            ease: 'Quad.easeIn',
            onUpdate: () => soldier.setPosition(Math.round(soldier.x), Math.round(soldier.y))
        });
    });

    scene.time.delayedCall(flee.chargeMs, onArrive);
}

// The big hill at dusk, shared by the sunset victory (SunsetScene) and the end screen
// (EndScene): the hill picture, Vlad's forest of stakes on the near slope (one per
// impaling), and the army on the hill (marching, or fleeing in panic). Numbers in src/data/army.json "hill" and effects.json "flee".
import Phaser from 'phaser';
import { pick } from '../../effects/blood.js';
import { toNumber } from '../../ui/colors.js';
import armyData from '../../data/army.json';
import effects from '../../data/effects.json';
import palette from '../../data/palette.json';

const hill = armyData.hill;
const flee = effects.flee;

// The hill picture (`picture`: 'siege_hill', or 'hill_dusk_rain' at sunset), darkened by
// `shade` (0..1, dusk), at the back.
export function drawHillBackground (scene, picture = 'siege_hill', shade = hill.shade)
{
    scene.add.image(0, 0, picture).setOrigin(0, 0).setDepth(-10);
    scene.add.rectangle(0, 0, 360, 640, toNumber(palette.night), shade).setOrigin(0, 0).setDepth(-9);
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

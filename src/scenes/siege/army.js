// The army on the hill: a crowd of little soldiers, more of them for a stronger army
// (soldiersFor in src/ui/showCounts.js). At the siege, the stakes and combos scare them:
// soldiers turn round and run off up the hill, banner carriers dropping their banners.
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
// Returns them as a list, in a random order: the order they will run away in.
export function addArmy (scene, count, middleX, bottom, depth)
{
    const soldiers = soldierSpots(count, middleX, bottom).map((spot, index) =>
    {
        const soldier = makeSoldier(scene, spot.x, spot.y, index % show.army.bannerEvery === 0);
        return soldier.setDepth(depth);
    });

    return Phaser.Utils.Array.Shuffle(soldiers);
}

// One little soldier, about 5 x 11 pixels drawn at twice the size: a pale face and a dark
// body, with legs. (0, 0) is between their feet. A banner carrier holds a pole with a red flag.
export function makeSoldier (scene, x, y, hasBanner)
{
    const body = toNumber(settings.bodyColor);
    const parts = [
        scene.add.rectangle(0, -10, 3, 3, toNumber(settings.headColor)).setOrigin(0.5, 0), // head
        scene.add.rectangle(0, -7, 5, 5, body).setOrigin(0.5, 0),                          // body
        scene.add.rectangle(-1, -2, 1, 2, body).setOrigin(0.5, 0),                         // left leg
        scene.add.rectangle(1, -2, 1, 2, body).setOrigin(0.5, 0)                           // right leg
    ];

    const soldier = scene.add.container(x, y, parts).setScale(2);

    if (hasBanner)
    {
        const pole = scene.add.rectangle(3, -17, 1, 15, toNumber(settings.poleColor)).setOrigin(0.5, 0);
        const flag = scene.add.rectangle(4, -17, 5, 4, toNumber(settings.flagColor)).setOrigin(0, 0);
        const banner = scene.add.container(0, 0, [ pole, flag ]);
        soldier.add(banner);
        soldier.setData('banner', banner);
    }

    return soldier;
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

// The soldier turns round (his face is replaced by the back of his head), hops in panic
// for a moment, drops his banner and runs up and off the nearest side of the hill.
function turnAndRun (scene, soldier, delay)
{
    scene.time.delayedCall(delay, () =>
    {
        soldier.list[0].setFillStyle(toNumber(settings.backColor));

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
            runAway(scene, soldier);
        });
    });
}

// Running off the nearest side of the screen, and up the hill, legs swapping as he goes.
function runAway (scene, soldier)
{
    const goLeft = soldier.x < 180;
    const endX = goLeft ? -20 : 380;
    const endY = soldier.y - Phaser.Math.Between(20, 60);

    dropBanner(scene, soldier);

    const legs = [ soldier.list[2], soldier.list[3] ];
    const stride = scene.time.addEvent({
        delay: 70,
        loop: true,
        callback: () => legs.forEach((leg) => leg.setY(leg.y === -2 ? -3 : -2))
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

// The banner leaves the soldier's hands and falls flat (turned a quarter) on the ground,
// where it stays.
function dropBanner (scene, soldier)
{
    const banner = soldier.getData('banner');

    if (!banner)
    {
        return;
    }

    soldier.remove(banner);
    banner.setPosition(soldier.x, soldier.y - 4);
    banner.setScale(2);
    banner.setDepth(soldier.depth);
    scene.add.existing(banner);

    // It falls, and halfway down tips flat in one go: a quarter turn keeps the pixels square.
    scene.tweens.add({
        targets: banner,
        y: Math.round(soldier.y + 6),
        duration: 220,
        ease: 'Quad.easeIn'
    });
    scene.time.delayedCall(110, () => banner.setAngle(soldier.x < 180 ? 90 : -90));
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
// (gateX, gateY). Returns a promise that ends as the first ones reach it.
export function chargeGate (scene, soldiers, gateX, gateY)
{
    const left = soldiers.filter((soldier) => !soldier.getData('fled'));

    return new Promise((resolve) =>
    {
        left.forEach((soldier, index) =>
        {
            const legs = [ soldier.list[2], soldier.list[3] ];
            scene.time.addEvent({
                delay: 60,
                loop: true,
                callback: () => legs.forEach((leg) => leg.setY(leg.y === -2 ? -3 : -2))
            });

            scene.tweens.add({
                targets: soldier,
                x: gateX + Phaser.Math.Between(-40, 40),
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

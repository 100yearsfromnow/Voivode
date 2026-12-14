// A beaten army runs away in comic panic: a crowd of little soldiers jumps about, a few
// shout, then they all scatter off the screen. The banner carriers drop their banners,
// which fall flat and are left behind.
// Numbers are in src/data/effects.json under "flee"; the shouts in armies.json "fleeShouts".
import Phaser from 'phaser';
import { pick } from '../../effects/blood.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import armyData from '../../data/armies.json';
import effects from '../../data/effects.json';
import palette from '../../data/palette.json';
import { DEPTH } from './layout.js';

const settings = effects.flee;

// Plays the whole panic. Returns a promise that ends when the last soldier is gone.
export function armyFlees (scene)
{
    const soldiers = [];

    for (let i = 0; i < settings.soldiers; i++)
    {
        const x = 180 + Phaser.Math.Between(settings.spread[0], settings.spread[1]);
        const y = settings.y + Phaser.Math.Between(-8, 8);
        const hasBanner = i % settings.bannerEvery === 0;

        soldiers.push(makeSoldier(scene, x, y, hasBanner));
    }

    // A few of them shout as they panic, one after another, so the words don't pile up.
    Phaser.Utils.Array.Shuffle([ ...soldiers ]).slice(0, settings.shouts).forEach((soldier, index) =>
    {
        scene.time.delayedCall(index * settings.shoutGapMs, () => shout(scene, soldier, index));
    });

    // Panic: everybody hops up and down on the spot for a moment.
    soldiers.forEach((soldier) => hop(scene, soldier));

    // Then they scatter: each one runs off the nearest side, at their own speed.
    return new Promise((resolve) =>
    {
        scene.time.delayedCall(settings.panicMs, () =>
        {
            let running = soldiers.length;

            soldiers.forEach((soldier) =>
            {
                runAway(scene, soldier, () =>
                {
                    running -= 1;
                    if (running === 0)
                    {
                        resolve();
                    }
                });
            });
        });
    });
}

// One little soldier, about 5 x 11 pixels drawn at twice the size: a pale head and a dark
// body, with legs. (0, 0) is between their feet. A banner carrier holds a pole with a red flag.
function makeSoldier (scene, x, y, hasBanner)
{
    const body = toNumber(settings.bodyColor);
    const parts = [
        scene.add.rectangle(0, -10, 3, 3, toNumber(settings.headColor)).setOrigin(0.5, 0), // head
        scene.add.rectangle(0, -7, 5, 5, body).setOrigin(0.5, 0),                          // body
        scene.add.rectangle(-1, -2, 1, 2, body).setOrigin(0.5, 0),                         // left leg
        scene.add.rectangle(1, -2, 1, 2, body).setOrigin(0.5, 0)                           // right leg
    ];

    const soldier = scene.add.container(x, y, parts).setDepth(DEPTH.flee).setScale(2);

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

// Hops up and down a few pixels, over and over, until the soldier runs off.
function hop (scene, soldier)
{
    const tween = scene.tweens.add({
        targets: soldier,
        y: soldier.y - settings.hop,
        duration: settings.hopMs,
        delay: Phaser.Math.Between(0, settings.hopMs),
        yoyo: true,
        repeat: -1,
        onUpdate: () => soldier.setY(Math.round(soldier.y))
    });

    soldier.setData('hop', tween);
}

// A line from armies.json "fleeShouts" above the crowd, for a moment, on a dark backing.
// `index` (0, 1, 2...) puts each shout on its own row, so they never overlap.
function shout (scene, soldier, index)
{
    const words = Phaser.Utils.Array.GetRandom(armyData.fleeShouts);
    const label = addPixelText(scene, 0, 0, words, palette.bone, 1);
    const x = Phaser.Math.Clamp(Math.round(soldier.x), 10 + label.width / 2, 350 - label.width / 2);
    const y = settings.y - 44 - index * 12;
    const backing = scene.add.rectangle(0, 0, label.width + 6, 11, toNumber(palette.night));
    const text = scene.add.container(x, y, [ backing, label ]).setDepth(DEPTH.flee);

    scene.time.delayedCall(settings.shoutMs, () => text.destroy());
}

// The soldier turns and runs off the nearest side of the screen, a little up or down.
// A banner carrier drops his banner first: it falls flat on the ground and stays there.
function runAway (scene, soldier, onGone)
{
    soldier.getData('hop').stop();

    const goLeft = soldier.x < 180;
    const endX = goLeft ? -20 : 380;
    const endY = soldier.y + Phaser.Math.Between(-30, 30);

    dropBanner(scene, soldier);

    // Running: the legs swap places every few frames.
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
            soldier.destroy();
            onGone();
        }
    });
}

// The banner leaves the soldier's hands and falls flat (turned a quarter) on the ground.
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
    banner.setDepth(DEPTH.flee);
    scene.add.existing(banner);

    // It falls, and halfway down tips flat on the ground in one go: a quarter turn keeps
    // the pixels square and sharp (turning a little at a time would blur them).
    scene.tweens.add({
        targets: banner,
        y: Math.round(soldier.y + 6),
        duration: 220,
        ease: 'Quad.easeIn'
    });
    scene.time.delayedCall(110, () => banner.setAngle(soldier.x < 180 ? 90 : -90));
}

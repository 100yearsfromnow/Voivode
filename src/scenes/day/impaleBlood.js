// The blood of an impaling (Impaling 2.0, beats 3-5; the beats are in impaleFx.js):
// the spray bursting from the wound with the bloody tip, then the AFTERMATH: the stake
// turns blood-stained, blood runs down it in streams, drips fall and grow a pool on the
// floor, splatters land on the floor and the desk (and stay till dawn), and the body
// sags and twitches once. In a frenzy, blood also flies up into the chalice.
// With GORE: REDUCED every picture is its dark-dust twin ('ash_...', made by npm run art).
// Numbers in src/data/effects.json "impale".
import Phaser from 'phaser';
import { goreColors } from '../../effects/blood.js';
import { showBlood } from '../../settings.js';
import { inRange } from '../../game/random.js';
import effects from '../../data/effects.json';
import { LAYOUT, DEPTH } from './layout.js';
import { addBlood, stampBlood } from './bloodPool.js';

const settings = effects.impale;

// The picture to use for blood: the blood one, or its dust twin with GORE: REDUCED.
// (Dust puffs, stones and the clean stake have no blood, so they never change.)
export function gore (key)
{
    const bloody = /^(splat|spray|drip|pool)_|^stake_(tip|bloody)$/.test(key);
    return bloody && !showBlood() ? 'ash_' + key : key;
}

// Where a point inside a prisoner's container (which may be turned) is on the screen.
export function toWorld (figure, x, y)
{
    const turn = figure.rotation;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);

    return {
        x: Math.round(figure.x + (x * cos - y * sin) * figure.scaleX),
        y: Math.round(figure.y + (x * sin + y * cos) * figure.scaleY)
    };
}

// A whole number of pieces, from a range, times how much this one bleeds.
function howMany (range, bleed)
{
    return Math.round(inRange(range) * bleed);
}

// ---------------------------------------------------------------- The spray

// The spray bursts from the wound above his shoulder, along the stake (turned a little
// differently every time), growing through its 4 frames and then fading. In a frenzy it
// is drawn twice as big, and drops fly up into the chalice.
export function burstSpray (scene, view)
{
    const fx = view.fx;
    const { exit, dir, angle } = fx.line;
    const spray = scene.add.image(Math.round(exit.x + dir.x * 30), Math.round(exit.y + dir.y * 30), gore('spray_1'))
        .setOrigin(0.5, 1).setAngle(angle + fx.sprayTurn).setScale(fx.frenzy ? 2 : 1);
    view.figure.add(spray);

    for (let frame = 2; frame <= 4; frame++)
    {
        fx.timers.push(scene.time.delayedCall(settings.sprayFrameMs * (frame - 1), () => spray.setTexture(gore('spray_' + frame))));
    }

    scene.tweens.add({ targets: spray, alpha: 0, delay: settings.sprayFrameMs * 4, duration: 200, onComplete: () => spray.destroy() });

    if (fx.frenzy)
    {
        bloodToChalice(scene, toWorld(view.figure, exit.x, exit.y));
    }
}

// Drops of blood fly in an arc from the wound into the chalice's mouth.
function bloodToChalice (scene, from)
{
    const mouth = { x: LAYOUT.chalice.x, y: scene.chaliceTop + LAYOUT.chalice.mouthY };
    const colors = goreColors();

    for (let i = 0; i < Math.round(inRange(settings.toChalice)); i++)
    {
        const drop = scene.add.rectangle(from.x, from.y, 3, 3, colors[i % colors.length]).setDepth(DEPTH.spray);
        const ms = inRange(settings.toChaliceMs);

        scene.tweens.add({ targets: drop, x: mouth.x + Phaser.Math.Between(-6, 6), duration: ms, ease: 'Sine.easeIn' });
        scene.tweens.add({ targets: drop, y: Math.min(from.y, mouth.y) - Phaser.Math.Between(30, 70), duration: ms * 0.45, ease: 'Quad.easeOut' });
        scene.tweens.add({
            targets: drop, y: mouth.y, delay: ms * 0.45, duration: ms * 0.55, ease: 'Quad.easeIn',
            onUpdate: () => drop.setPosition(Math.round(drop.x), Math.round(drop.y)),
            onComplete: () => drop.destroy()
        });
    }
}

// ---------------------------------------------------------------- 5 AFTERMATH

export function startAftermath (scene, view)
{
    const fx = view.fx;
    const fig = view.figure;
    const ms = settings.aftermathMs;

    fx.stake?.setTexture(gore('stake_bloody'));
    streams(scene, view);
    pool(scene, view);
    drips(scene, view);
    splatters(scene, view);
    addBlood(scene, fig.x, fx.bleed);

    // He sags down the stake and leans a little further, and twitches once.
    scene.tweens.add({ targets: fig, y: fig.y + settings.sag, angle: fig.angle + Math.sign(fx.tilt || 1) * settings.sagTilt, duration: ms, ease: 'Sine.easeInOut' });
    fx.timers.push(scene.time.delayedCall(ms * inRange([ 0.3, 0.6 ]), () =>
    {
        scene.tweens.add({ targets: view.picture, y: -settings.twitch, duration: 50, yoyo: true });
    }));
}

// Blood runs from the wound down along the stake (over his body, in front of him).
function streams (scene, view)
{
    const fx = view.fx;
    const { exit, angle } = fx.line;
    const colors = goreColors();

    if (!showBlood())
    {
        return;
    }

    for (let i = 0; i < howMany(settings.streams, fx.bleed); i++)
    {
        const stream = scene.add.rectangle(exit.x + Phaser.Math.Between(-3, 3), exit.y + Phaser.Math.Between(0, 6), 2, 1, colors[i % colors.length])
            .setOrigin(0.5, 0).setAngle(angle + 180);
        view.figure.add(stream);

        const length = Math.round(inRange(settings.streamLength));
        scene.tweens.addCounter({
            from: 1, to: length, duration: settings.aftermathMs * 0.8, delay: i * 60, ease: 'Quad.easeIn',
            onUpdate: (tween) => stream.scene && stream.setSize(2, Math.round(tween.getValue()))
        });
    }
}

// The pool on the floor under him grows (small, then big); at the end it is stamped
// into the floor, where it stays till dawn.
function pool (scene, view)
{
    const fx = view.fx;
    const x = view.figure.x;
    const big = fx.bleed > 1;
    const image = scene.add.image(x, settings.floorY, gore(big ? 'pool_2' : 'pool_1')).setDepth(DEPTH.floorBlood + 0.05).setAlpha(0);

    scene.tweens.add({ targets: image, alpha: 1, duration: 120, delay: 150 });
    fx.timers.push(scene.time.delayedCall(settings.aftermathMs * 0.6, () => image.setTexture(gore('pool_2'))));

    fx.finishBlood = () =>
    {
        stampBlood(scene, 'floor', image.texture.key, image.x, image.y);
        image.destroy();
    };
}

// Drops fall from the wound to the floor, stretching as they fall.
function drips (scene, view)
{
    const fx = view.fx;
    const from = toWorld(view.figure, fx.line.exit.x, fx.line.exit.y);

    for (let i = 0; i < howMany(settings.drips, fx.bleed); i++)
    {
        const drop = scene.add.image(from.x + Phaser.Math.Between(-12, 12), from.y + Phaser.Math.Between(0, 30), gore('drip_1'))
            .setOrigin(0.5, 0).setDepth(DEPTH.dust).setVisible(false);
        const delay = Phaser.Math.Between(0, settings.aftermathMs * 0.5);
        const fall = settings.floorY - drop.y;

        scene.tweens.add({
            targets: drop, y: settings.floorY - 4, delay, duration: Math.max(120, fall * 2.2), ease: 'Quad.easeIn',
            onStart: () => drop.setVisible(true),
            onUpdate: (tween) =>
            {
                drop.setY(Math.round(drop.y));
                drop.setTexture(gore(tween.progress < 0.35 ? 'drip_1' : tween.progress < 0.7 ? 'drip_2' : 'drip_3'));
            },
            onComplete: () => drop.destroy()
        });
    }
}

// Splatters fly off him and land on the floor and the desk, where they stay till dawn.
function splatters (scene, view)
{
    const fx = view.fx;
    const x = view.figure.x;
    const from = toWorld(view.figure, fx.line.exit.x, fx.line.exit.y);
    const landings = [];

    for (let i = 0; i < howMany(settings.floorSplats, fx.bleed); i++)
    {
        landings.push({ where: 'floor', x: x + (i % 2 ? 1 : -1) * Phaser.Math.Between(30, 80), y: inRange([ 266, settings.floorY ]) });
    }

    for (let i = 0; i < howMany(settings.deskSplats, fx.bleed); i++)
    {
        landings.push({ where: 'desk', x: x + Phaser.Math.Between(-90, 90), y: inRange([ LAYOUT.deskTop + 8, LAYOUT.deskTop + 60 ]) });
    }

    landings.forEach((land, i) =>
    {
        const key = gore('splat_' + Phaser.Math.Between(1, 6));
        const flying = scene.add.image(from.x, from.y, key).setDepth(DEPTH.spray).setAngle(90 * Phaser.Math.Between(0, 3)).setVisible(false);

        scene.tweens.add({
            targets: flying, x: land.x, y: land.y, delay: i * 40, duration: 140, ease: 'Quad.easeIn',
            onStart: () => flying.setVisible(true),
            onUpdate: () => flying.setPosition(Math.round(flying.x), Math.round(flying.y)),
            onComplete: () =>
            {
                stampBlood(scene, land.where, key, land.x, land.y, flying.angle);
                flying.destroy();
            }
        });
    });
}

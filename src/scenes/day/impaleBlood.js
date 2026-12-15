// The blood of an impaling (the beats are in impaleFx.js): the big burst from the exit
// wound at his shoulder, then the bleeding: the stake turns blood-stained, streams run
// down the shaft, blood splashes and pools where the shaft comes up past the desk edge,
// drops fall, and splatters land on the floor and the desk (they stay till dawn). In a
// frenzy, blood also flies up into the chalice.
// With GORE: REDUCED every picture is its dark-dust twin ('ash_...', made by npm run art).
// Numbers in src/data/effects.json "impale".
import Phaser from 'phaser';
import { goreColors } from '../../effects/blood.js';
import { showBlood } from '../../settings.js';
import { inRange } from '../../game/random.js';
import { fire } from '../../game/gameEvents.js';
import effects from '../../data/effects.json';
import { LAYOUT, DEPTH } from './layout.js';
import { addBlood, stampBlood, deskHasRoom } from './bloodPool.js';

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

// ---------------------------------------------------------------- The burst

// The blood bursts from the exit wound at his shoulder: the splash grows through its 4
// frames, drawn 2 times as big (3 in a frenzy), along the stake and turned a little
// differently every time, and big splatters fly out round it. In a frenzy, drops also fly
// up into the chalice.
export function burstSpray (scene, view)
{
    const fx = view.fx;
    const { exit, dir, angle } = fx.line;
    const scale = fx.frenzy ? settings.frenzySprayScale : settings.sprayScale;
    const spray = scene.add.image(Math.round(exit.x + dir.x * 4), Math.round(exit.y + dir.y * 4), gore('spray_1'))
        .setOrigin(0.5, 1).setAngle(angle + fx.sprayTurn).setScale(scale);
    view.figure.add(spray);

    for (let frame = 2; frame <= 4; frame++)
    {
        fx.timers.push(scene.time.delayedCall(settings.sprayFrameMs * (frame - 1), () => spray.scene && spray.setTexture(gore('spray_' + frame))));
    }

    scene.tweens.add({ targets: spray, alpha: 0, delay: settings.sprayFrameMs * 4, duration: 120, onComplete: () => spray.destroy() });

    const from = toWorld(view.figure, exit.x, exit.y);
    flyingSplats(scene, fx, from);

    if (fx.frenzy)
    {
        bloodToChalice(scene, from);
    }
}

// Big splatters fly out from the wound, mostly up and to the sides, and fade.
function flyingSplats (scene, fx, from)
{
    const scale = settings.splatScale;

    for (let i = 0; i < howMany(settings.burstSplats, fx.bleed); i++)
    {
        const turn = Phaser.Math.DegToRad(Phaser.Math.Between(-80, 80));
        const reach = inRange(settings.splatReach);
        const splat = scene.add.image(from.x, from.y, gore('splat_' + Phaser.Math.Between(1, 6)))
            .setScale(scale).setDepth(DEPTH.spray).setAngle(90 * Phaser.Math.Between(0, 3));

        scene.tweens.add({
            targets: splat,
            x: Math.round(from.x + Math.sin(turn) * reach),
            y: Math.round(from.y - Math.cos(turn) * reach),
            duration: 160, ease: 'Quad.easeOut',
            onUpdate: () => splat.setPosition(Math.round(splat.x), Math.round(splat.y))
        });
        scene.tweens.add({ targets: splat, alpha: 0, delay: 140, duration: 120, onComplete: () => splat.destroy() });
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

// ---------------------------------------------------------------- The bleeding

// Right after the jolt: the stake turns blood-stained, a splat marks the wound in his
// belly, streams run down the shaft to the desk edge, where blood splashes and pools,
// drops fall, and splatters land on the floor and the desk (they stay till dawn).
export function bleed (scene, view)
{
    const fx = view.fx;
    const fig = view.figure;

    fx.stake?.setTexture(gore('stake_bloody'));

    // How far down the shaft from the wound the desk edge is (in his own pixels).
    const { dir } = fx.line;
    const deskY = (LAYOUT.deskTop - fig.y) / fig.scaleY;
    fx.shaftDown = Math.max(8, (deskY - fx.wound.y) / -dir.y);

    const wound = scene.add.image(Math.round(fx.wound.x), Math.round(fx.wound.y), gore('splat_' + Phaser.Math.Between(1, 6)));
    fig.add(wound);
    if (fx.tip) fig.bringToTop(fx.tip);

    streams(scene, view);
    baseSplash(scene, view);
    drips(scene, view);
    splatters(scene, view);
    addBlood(scene, fig.x, fx.bleed);
}

// Blood runs from the wound down the shaft (in front of him) to the desk edge.
function streams (scene, view)
{
    const fx = view.fx;
    const { dir, angle } = fx.line;
    const colors = goreColors();

    if (!showBlood())
    {
        return;
    }

    for (let i = 0; i < howMany(settings.streams, fx.bleed); i++)
    {
        const across = (i % 2 ? 1 : -1) * Phaser.Math.Between(1, 4);
        const stream = scene.add.rectangle(
            Math.round(fx.wound.x - dir.y * across), Math.round(fx.wound.y + dir.x * across),
            2, 1, colors[i % colors.length]).setOrigin(0.5, 0).setAngle(angle + 180);
        view.figure.add(stream);

        const length = Math.round(fx.shaftDown * inRange([ 0.7, 1 ]));
        scene.tweens.addCounter({
            from: 1, to: length, duration: settings.streamMs, delay: i * 40, ease: 'Quad.easeIn',
            onUpdate: (tween) => stream.scene && stream.setSize(2, Math.round(tween.getValue()))
        });
    }
}

// Where the shaft comes up past the desk edge, blood splashes up and pools on the desk.
// This fresh pool goes when he leaves; the day's own pool there has grown (bloodPool.js).
function baseSplash (scene, view)
{
    const fx = view.fx;
    const { dir } = fx.line;
    const base = toWorld(view.figure, fx.wound.x - dir.x * fx.shaftDown, fx.wound.y - dir.y * fx.shaftDown);
    const y = LAYOUT.deskTop + 2;
    const splash = scene.add.image(base.x, y, gore('spray_1')).setOrigin(0.5, 1)
        .setDepth(DEPTH.deskBlood + 0.1).setScale(fx.frenzy ? 2 : 1);

    for (let frame = 2; frame <= 3; frame++)
    {
        fx.timers.push(scene.time.delayedCall(settings.sprayFrameMs * (frame - 1) + 60, () => splash.scene && splash.setTexture(gore('spray_' + frame))));
    }
    scene.tweens.add({ targets: splash, alpha: 0, delay: 200, duration: 140, onComplete: () => splash.destroy() });

    const key = gore(fx.bleed > 1 ? 'pool_2' : 'pool_1');
    const pool = scene.add.image(base.x, y + 4, key).setDepth(DEPTH.deskBlood + 0.05).setAlpha(0);
    scene.tweens.add({ targets: pool, alpha: 1, duration: 80, delay: 60 });

    fx.finishBlood = () => scene.tweens.add({ targets: pool, alpha: 0, duration: 200, onComplete: () => pool.destroy() });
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
        const delay = Phaser.Math.Between(0, settings.holdMs * 0.5);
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

    // A few land on the desk; once the desk has had its share today, on the floor.
    for (let i = 0; i < howMany(settings.deskSplats, fx.bleed); i++)
    {
        if (deskHasRoom(scene)) landings.push({ where: 'desk', x: x + Phaser.Math.Between(-90, 90), y: inRange([ LAYOUT.deskTop + 8, LAYOUT.deskTop + 60 ]) });
        else landings.push({ where: 'floor', x: x + Phaser.Math.Between(-90, 90), y: inRange([ 266, settings.floorY ]) });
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

                // The first splatter to land makes the splash sound.
                if (i === 0) fire(scene, 'bloodLands');
            }
        });
    });
}

// The impaling, brutal and quick (the stake is through him 80 ms after the swipe), with
// every time and size in src/data/effects.json "impale":
//   1 WARNING   the floor cracks under him, a dust puff, a tiny tremor
//   2 BURST     the stake shoots up from below the desk edge, in front of him, in a few
//               jumps with speed lines, and stone chunks fly out of the floor
//   3 IMPACT    a hit-stop of 2-3 frames, he flashes white, the camera punches in, a small shake
//   4 THROUGH   the shaft runs from the desk edge into his belly, the bloody tip bursts out
//               of his shoulder; he is jolted up the stake, shakes, his arms spasm, and the
//               blood bursts out (impaleBlood.js): a big splash from the exit wound, streams
//               down the shaft, a splash and a pool at its base
//   5 OFF       after hanging there about 1.2 s, twitching then still, he sinks down
//               behind the desk still on his stake, or slides off its side and the bare
//               bloody stake sinks after him; his stake pops up on the hill
// The rules free his place soon after the impact, so the next prisoner is never blocked:
// the rest plays on by itself, and the next prisoner kneels in front of the body.
// Also the armoured soldier's CLANG: the same warning and burst, but the stake glances off.
import Phaser from 'phaser';
import { crowBurst } from '../../effects/crows.js';
import { batBurst } from '../../effects/bats.js';
import { toNumber } from '../../ui/colors.js';
import { ringAmount } from '../../game/run.js';
import { inRange } from '../../game/random.js';
import { showBlood } from '../../settings.js';
import effects from '../../data/effects.json';
import variants from '../../data/variants.json';
import palette from '../../data/palette.json';
import { DEPTH } from './layout.js';
import { addWindowStake } from './hallArt.js';
import { stumbleArmy } from './armyView.js';
import { gore, burstSpray, bleed, toWorld } from './impaleBlood.js';

const settings = effects.impale;

// Plays the impaling of the prisoner drawn by `view`. `event` is the rules' 'impale'
// event (event.frenzy: a Dracula frenzy, everything bigger and redder).
export function playImpale (scene, view, event)
{
    view.dying = true;
    clearClang(view);
    view.extras.dagger?.destroy();
    view.extras.purse?.destroy();
    view.shout?.destroy();

    // This impaling's own variety: a tilt, a spray direction, how much he bleeds.
    const fx = view.fx = {
        timers: [],
        frenzy: !!event.frenzy,
        bleed: (view.prisoner.noble ? settings.noble : 1) * (event.frenzy ? settings.frenzy : 1),
        tilt: inRange(settings.tilt),
        lift: Math.round(inRange(settings.lift)),
        sprayTurn: inRange(settings.sprayAngle),
        forestIndex: scene.run.forest - 1,
        line: stakeLine(view)
    };

    // The ruby ring makes the warning and the burst quicker.
    const quick = ringAmount(scene.run, 'stakeSpeed', 1);
    const warningMs = settings.warningMs * quick;
    const burstMs = settings.burstMs * quick;

    warning(scene, view);
    later(scene, view, warningMs, () => burst(scene, view, burstMs, 'clean'));
    later(scene, view, warningMs + burstMs, () => impact(scene, view, event));
}

// Runs `fn` after `ms` of game time, unless the body has already gone to the hill.
function later (scene, view, ms, fn)
{
    view.fx.timers.push(scene.time.delayedCall(ms, fn));
}

// Where the stake goes through this prisoner (variants.json types.<type>.stake), in his
// container's pixels (0, 0 = the middle of his knees), and the stake's angle.
function stakeLine (view)
{
    const points = variants.types[view.prisoner.typeId]?.stake ?? { entry: [ 0, -12 ], exit: [ -40, -150 ] };
    const side = view.mirrored ? -1 : 1;
    const entry = { x: points.entry[0] * side, y: points.entry[1] };
    const exit = { x: points.exit[0] * side, y: points.exit[1] };
    const length = Math.hypot(exit.x - entry.x, exit.y - entry.y);
    const dir = { x: (exit.x - entry.x) / length, y: (exit.y - entry.y) / length };

    return { entry, exit, dir, angle: Phaser.Math.RadToDeg(Math.atan2(dir.x, -dir.y)) };
}

// ---------------------------------------------------------------- 1 WARNING

// The floor cracks either side of him, dust puffs up, the ground trembles a little.
function warning (scene, view)
{
    const x = view.figure.x;
    const floorY = settings.floorY;
    const cracks = scene.add.graphics().setDepth(DEPTH.floorBlood + 0.1);
    cracks.fillStyle(toNumber(palette.night));

    for (let i = 0; i < Math.round(inRange(settings.cracks)); i++)
    {
        // A crack runs sideways from under him, stepping up or down a pixel now and then.
        const side = i % 2 ? 1 : -1;
        let cx = x + side * Phaser.Math.Between(16, 30);
        let cy = floorY + Phaser.Math.Between(-3, 2);

        for (let step = 0; step < inRange(settings.crackLength); step++)
        {
            cracks.fillRect(Math.round(cx), Math.round(cy), 1, 1);
            cx += side;
            if (Math.random() < 0.3) cy += Phaser.Math.Between(-1, 1);
        }
    }

    view.fx.cracks = cracks;
    view.fx.dust = scene.add.image(x, floorY + 2, gore('dust_1')).setOrigin(0.5, 1).setDepth(DEPTH.dust);
    scene.cameras.main.shake(settings.warningMs, settings.tremor);
}

// ---------------------------------------------------------------- 2 BURST

// The stake shoots up from below the desk edge, in front of him, in a few jumps (no smooth
// slide: it is too fast for that), with speed lines beside it, and stones fly from the floor.
function burst (scene, view, ms, look)
{
    const fx = view.fx;
    const { exit, dir, angle } = fx.line;
    const travel = 120;

    // The stake's point ends a little past his shoulder (the bloody tip will cover it).
    const end = { x: exit.x + dir.x * 4, y: exit.y + dir.y * 4 };
    const stake = scene.add.image(end.x - dir.x * travel, end.y - dir.y * travel, gore('stake_' + look))
        .setOrigin(0.5, 0).setAngle(angle);
    view.figure.add(stake);
    fx.stake = stake;
    fx.stakeEnd = end;

    const frames = settings.burstFrames;
    for (let f = 1; f <= frames; f++)
    {
        const share = f / frames;
        // (A jump that comes late, once the stake is already through him, is skipped.)
        later(scene, view, (ms * f) / frames, () => fx.through || stake.setPosition(
            Math.round(end.x - dir.x * travel * (1 - share)),
            Math.round(end.y - dir.y * travel * (1 - share))));
    }

    speedLines(scene, view, end);
    flyStones(scene, view.figure.x);
    fx.dust?.setTexture(gore('dust_2'));
    later(scene, view, ms, () => fx.dust?.setTexture(gore('dust_3')));
    later(scene, view, ms + 60, () => fadeAway(scene, fx.dust, 120));
}

// Thin pale lines streaking beside the stake, fading fast.
function speedLines (scene, view, end)
{
    const { dir, angle } = view.fx.line;

    for (let i = 0; i < Math.round(inRange(settings.speedLines)); i++)
    {
        const across = (i % 2 ? 1 : -1) * Phaser.Math.Between(14, 26);
        const length = Math.round(inRange(settings.speedLineLength));
        const along = Phaser.Math.Between(20, 90);
        const line = scene.add.rectangle(
            Math.round(end.x - dir.x * along - dir.y * across),
            Math.round(end.y - dir.y * along + dir.x * across),
            1, length, toNumber(palette.bone)).setOrigin(0.5, 0).setAngle(angle);

        view.figure.add(line);
        scene.tweens.add({ targets: line, alpha: 0, duration: settings.speedLineMs, onComplete: () => line.destroy() });
    }
}

// Stone chunks jump out of the cracked floor, fly up and over, and fall onto the desk.
function flyStones (scene, x)
{
    for (let i = 0; i < Math.round(inRange(settings.stones)); i++)
    {
        const stone = scene.add.image(x, settings.floorY, 'stone_' + Phaser.Math.Between(1, 4))
            .setDepth(DEPTH.spray).setAngle(90 * Phaser.Math.Between(0, 3));
        const side = i % 2 ? 1 : -1;
        const height = inRange(settings.stoneHeight);
        const ms = settings.stoneMs;

        // Sideways at an even speed, up then down: an arc.
        scene.tweens.add({ targets: stone, x: Math.round(x + side * inRange(settings.stoneReach)), duration: ms });
        scene.tweens.add({ targets: stone, y: settings.floorY - height, duration: ms * 0.4, ease: 'Quad.easeOut' });
        scene.tweens.add({
            targets: stone, y: settings.floorY + Phaser.Math.Between(16, 50), delay: ms * 0.4, duration: ms * 0.6, ease: 'Quad.easeIn',
            onUpdate: () => stone.setPosition(Math.round(stone.x), Math.round(stone.y)),
            onComplete: () => fadeAway(scene, stone, 300)
        });
    }
}

// ---------------------------------------------------------------- 3 IMPACT, 4 THROUGH

function impact (scene, view, event)
{
    const fx = view.fx;
    const fig = view.figure;
    const picture = view.picture.setTexture(view.art.jolt).setFlipX(view.mirrored).setY(0);

    // Hit-stop: everything stops for 2-3 frames. He flashes white for one frame (real
    // time, as the game clock is stopped), the camera punches in, and a small shake.
    scene.freeze(settings.freezeMs);
    picture.setTint(toNumber(palette.bone)).setTintMode(Phaser.TintModes.FILL);
    scene.realLater(settings.flashMs, () => picture.scene && picture.clearTint());
    punchZoom(scene);

    const streakShake = Math.min(0.01, (event.streak ?? 0) * 0.0005);
    scene.cameras.main.shake(settings.shakeMs, settings.shake + streakShake + (fx.frenzy ? 0.006 : 0));

    showThrough(scene, view);
    burstSpray(scene, view);

    // He is jolted up the stake and tilted, then shakes and spasms. From now on he is
    // drawn behind the next prisoner.
    fig.setDepth(DEPTH.dyingBody + view.prisoner.id * 0.0001);
    scene.tweens.add({ targets: fig, y: fig.y - fx.lift, angle: fx.tilt, duration: settings.throughMs, ease: 'Back.easeOut' });
    later(scene, view, settings.throughMs, () => spasm(scene, view));
    later(scene, view, settings.throughMs, () => bleed(scene, view));

    const top = toWorld(fig, fx.line.exit.x, fx.line.exit.y - 30);
    for (let i = 0; i < settings.crows; i++) crowBurst(scene, top.x, top.y, DEPTH.flyers);
    if (scene.run.stage >= 4)
    {
        for (let i = 0; i < settings.bats; i++) batBurst(scene, top.x, top.y + 10, DEPTH.flyers);
    }

    stumbleArmy(scene, view.prisoner.noble ? 2 : 1);

    later(scene, view, settings.holdMs, () => offTheStake(scene, view));
}

// The stake is now through him: the shaft shows in front of him from the desk edge up to
// the wound in his belly (the rest of it is inside him), and the bloody tip bursts out of
// his shoulder, in front.
function showThrough (scene, view)
{
    const fx = view.fx;
    const { entry, exit, dir, angle } = fx.line;
    // The stake has finished its jump: its point is just past his shoulder.
    fx.through = true;
    const stake = fx.stake.setPosition(Math.round(fx.stakeEnd.x), Math.round(fx.stakeEnd.y));

    // The wound where the shaft goes into him, part of the way from the entry to the exit.
    const share = settings.woundShare;
    fx.wound = { x: entry.x + (exit.x - entry.x) * share, y: entry.y + (exit.y - entry.y) * share };

    // Hide the part of the stake picture above the wound (it is measured from the point).
    const hidden = Math.round(Math.hypot(stake.x - fx.wound.x, stake.y - fx.wound.y));
    stake.setCrop(0, hidden, stake.width, stake.height - hidden);

    fx.tip = scene.add.image(Math.round(exit.x + dir.x * 6), Math.round(exit.y + dir.y * 6), gore('stake_tip'))
        .setOrigin(0.5, 0.8).setAngle(angle);
    view.figure.add(fx.tip);
}

// He twitches on the stake, then goes still: his arms snap in (the kneeling picture, for
// a moment) and fling out again (the jolted one), and he shudders a pixel or two either
// way. Each twitch comes a little later and smaller than the one before ('spasmGrowth'),
// so the life runs out of him; after the last one he hangs still until he comes off.
function spasm (scene, view)
{
    const picture = view.picture;
    let at = 0;

    for (let i = 1; i <= settings.spasms; i++)
    {
        at += settings.spasmMs * settings.spasmGrowth ** (i - 1);
        later(scene, view, at, () =>
        {
            const last = i === settings.spasms;
            const side = i % 2 ? 1 : -1;
            const armsIn = !last && i % 2 === 1;
            // The shudder shrinks from 'shakePx' to 1 pixel as he dies.
            const px = Math.max(1, Math.round(settings.shakePx * (1 - i / settings.spasms)));
            picture.setTexture(armsIn ? view.art.kneel : view.art.jolt)
                .setPosition(last ? 0 : side * px, last ? 0 : -Phaser.Math.Between(0, px))
                .setAngle(last ? 0 : side * Math.min(2, px));
        });
    }
}

// The camera zooms in a little and back (real time: it plays through the freeze).
function punchZoom (scene)
{
    const camera = scene.cameras.main;
    const half = settings.zoomMs / 2;

    camera.zoomTo(settings.zoom, half, 'Sine.easeOut', true, (cam, progress) =>
    {
        if (progress === 1) cam.zoomTo(1, half, 'Sine.easeIn', true);
    });
}

// ---------------------------------------------------------------- 5 OFF THE STAKE

// He leaves the stake: he sinks down behind the desk still on it, or slides off its side
// and the bare bloody stake sinks after him. His stake pops up on the hill in the window.
// He hangs there 'holdMs' first; the next prisoner can kneel on his spot meanwhile, in
// front of him (a dying body is drawn behind the living), so nobody waits.
function offTheStake (scene, view)
{
    const fx = view.fx;

    if (fx.gone)
    {
        return;
    }

    fx.gone = true;
    fx.timers.forEach((timer) => timer.remove(false));
    fx.finishBlood?.();
    fadeAway(scene, fx.cracks, settings.offMs);
    addWindowStake(scene, fx.forestIndex, true, showBlood());

    const fig = view.figure;
    const ms = settings.offMs;
    view.picture.setTexture(view.art.jolt).setPosition(0, 0).setAngle(0);
    const done = () => { fig.destroy(); view.shout?.destroy(); scene.views.delete(view.prisoner.id); };
    scene.tweens.killTweensOf(fig);

    if (Math.random() >= settings.slideChance)
    {
        // Down he goes, still on his stake, behind the desk.
        scene.tweens.add({ targets: fig, y: fig.y + settings.sinkPx, duration: ms, ease: 'Quad.easeIn', onComplete: done });
        return;
    }

    // He slides off the side of the stake and drops behind the desk; the whole bloody
    // stake shows for a moment, then sinks into the floor.
    const side = fx.tilt < 0 ? -1 : 1;
    fx.stake?.setCrop().setTexture(gore('stake_bloody'));
    scene.tweens.add({
        targets: view.picture,
        x: side * settings.slidePx, y: settings.slideDrop, angle: side * settings.slideTurn,
        duration: ms, ease: 'Quad.easeIn'
    });
    scene.tweens.add({ targets: fig, y: fig.y + settings.sinkPx, delay: ms * 0.6, duration: ms * 0.6, ease: 'Quad.easeIn', onComplete: done });
}

// Fades a game object out and removes it.
function fadeAway (scene, thing, ms = 200)
{
    if (!thing || !thing.scene) return;
    scene.tweens.add({ targets: thing, alpha: 0, duration: ms, onComplete: () => thing.destroy() });
}

// ---------------------------------------------------------------- CLANG

// The armoured soldier takes the first swipe: the floor cracks and the stake bursts up as
// usual, but it glances off his armour: sparks instead of blood, he flashes white and
// rocks back, a small shake, and the stake sinks back into the floor.
export function playClang (scene, view)
{
    const c = settings.clang;
    // Kept here too: if a second swipe impales him before the clang is over, view.fx
    // becomes that impaling's, and this clang must still finish with its own stake.
    const fx = view.fx = { timers: [], line: stakeLine(view), forestIndex: -1 };

    warning(scene, view);
    later(scene, view, settings.warningMs, () => burst(scene, view, settings.burstMs, 'clean'));
    later(scene, view, settings.warningMs + settings.burstMs, () =>
    {
        const { exit } = fx.line;
        const hit = toWorld(view.figure, exit.x, exit.y);

        scene.cameras.main.shake(c.shakeMs, c.shake);
        view.picture.setTint(toNumber(palette.bone)).setTintMode(Phaser.TintModes.FILL);
        scene.time.delayedCall(70, () => view.picture.clearTint());
        sparks(scene, hit.x, hit.y, c.sparks);
        scene.tweens.add({ targets: view.picture, y: -6, duration: 70, yoyo: true });

        // The stake drops back down out of sight.
        const stake = fx.stake;
        if (!stake) return;
        scene.tweens.add({
            targets: stake, y: stake.y + 200, duration: 220, ease: 'Quad.easeIn',
            onComplete: () => { stake.destroy(); fadeAway(scene, fx.cracks, 400); }
        });
    });
}

// A second swipe impaled him while the first one's clang was still playing: that clang
// stops here, and its stake and cracks go, so the impaling starts clean.
function clearClang (view)
{
    const old = view.fx;

    if (!old)
    {
        return;
    }

    old.timers.forEach((timer) => timer.remove(false));
    old.stake?.destroy();
    old.cracks?.destroy();
    old.dust?.destroy();
}

// Gold and white sparks flying out from (x, y).
function sparks (scene, x, y, count)
{
    for (let i = 0; i < count; i++)
    {
        const spark = scene.add.rectangle(x, y, 2, 2, toNumber(i % 2 ? palette.gold : palette.bone)).setDepth(DEPTH.spray);
        const angle = Math.random() * Math.PI * 2;

        scene.tweens.add({
            targets: spark,
            x: Math.round(x + Math.cos(angle) * Phaser.Math.Between(10, 34)),
            y: Math.round(y + Math.sin(angle) * Phaser.Math.Between(10, 34)),
            alpha: 0,
            duration: 260,
            onComplete: () => spark.destroy()
        });
    }
}

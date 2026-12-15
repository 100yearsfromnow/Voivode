// Death by the assassin's dagger, seen through Vlad's eyes, still in the hall:
//   1 the dagger STRIKES: the screen cracks red and shakes;
//   2 a big SPLASH of blood hits the screen (like blood on his eyes) and slowly slips down;
//   3 his view TIPS sideways and FALLS to the floor (the camera turns and drops), a thud;
//   4 the screen FADES to red, then to black, and the ending goes on (EndScene).
// With GORE: REDUCED the splash is dark dust. All numbers are in ending.json "dagger".
//
// The splash and the fades must not tip over with the hall: they are on Vlad's "eyes",
// not in the room. So they go in a layer drawn by a second camera (the LENS) that never
// moves, while the main camera turns and falls.
import Phaser from 'phaser';
import { fire } from '../../game/gameEvents.js';
import { pick } from '../../effects/blood.js';
import { showBlood } from '../../settings.js';
import { toNumber } from '../../ui/colors.js';
import { crackScreen } from './screenFx.js';
import ending from '../../data/ending.json';
import palette from '../../data/palette.json';

const dagger = ending.dagger;

// Plays the whole death. (x, y): where the dagger struck. `onDone` runs once the screen
// is black.
export function daggerDeath (scene, x, y, onDone)
{
    scene.dying = true;
    scene.input.enabled = false; // no more swipes: he is dead
    makeLens(scene);

    // 1 The strike.
    fire(scene, 'daggerStrike');
    toLens(scene, crackScreen(scene, x, y, 'red', 0));
    scene.cameras.main.shake(dagger.shakeMs, dagger.shake);

    // 2, 3, 4 one after the other.
    scene.time.delayedCall(dagger.splashAfterMs, () => bloodSplash(scene, x, y));
    scene.time.delayedCall(dagger.fallAfterMs, () => fallOver(scene));
    scene.time.delayedCall(dagger.redAfterMs, () => fadeRedThenBlack(scene, onDone));
}

// ---------------------------------------------------------------- The lens

// A layer on top of everything, drawn only by a camera that stays still.
function makeLens (scene)
{
    scene.lensLayer = scene.add.layer();
    scene.cameras.main.ignore(scene.lensLayer);

    // The lens camera draws the layer and nothing else: it ignores everything in the
    // scene now, and everything added later (blood still flying in the hall, say).
    const lens = scene.cameras.add(0, 0, scene.scale.width, scene.scale.height);
    lens.ignore(scene.children.list.filter((child) => child !== scene.lensLayer));
    scene.lensCam = lens;

    const ignoreNew = (child) =>
    {
        if (!scene.addingToLens) lens.ignore(child);
    };
    scene.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, ignoreNew);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
    {
        scene.events.off(Phaser.Scenes.Events.ADDED_TO_SCENE, ignoreNew);
        scene.lensCam = null;
        scene.lensLayer = null;
    });
}

// Moves a game object onto the lens. (It was ignored by the lens camera when it was
// made: take that back, then put it in the lens layer.)
function toLens (scene, object)
{
    object.cameraFilter &= ~scene.lensCam.id;
    scene.addingToLens = true;
    scene.lensLayer.add(object);
    scene.addingToLens = false;
    return object;
}

// A blood picture, or its dark-dust twin with GORE: REDUCED.
function gore (key)
{
    return showBlood() ? key : 'ash_' + key;
}

// ---------------------------------------------------------------- 2 The splash

// A big spray from the wound, and splatters thrown all over the screen. Everything is
// blown up by whole numbers, so the pixels stay square.
function bloodSplash (scene, x, y)
{
    fire(scene, 'deathSplash');

    // The spray bursts out from where he struck, growing in two whole-number steps.
    const scale = pick(dagger.sprayScale);
    const spray = toLens(scene, scene.add.image(Math.round(x), Math.round(y), gore(dagger.spray)))
        .setScale(Math.max(1, scale - 1)).setFlipX(Math.random() < 0.5).setAngle(Phaser.Math.Between(-30, 30));
    scene.time.delayedCall(dagger.sprayGrowMs, () => spray.setScale(scale));
    slipDown(scene, spray);

    // Splatters land all over the screen, each a moment after the last.
    const count = pick(dagger.splats);
    for (let i = 0; i < count; i++)
    {
        scene.time.delayedCall(i * 25, () =>
        {
            const splat = toLens(scene, scene.add.image(
                Phaser.Math.Between(20, 340), Phaser.Math.Between(40, 600),
                gore('splat_' + Phaser.Math.Between(1, 6))))
                .setScale(pick(dagger.splatScale)).setFlipX(Math.random() < 0.5).setFlipY(Math.random() < 0.5);
            slipDown(scene, splat);
        });
    }
}

// Blood on the eyes slowly slips down. Whole pixels only, so it stays sharp.
function slipDown (scene, picture)
{
    const startY = picture.y;
    scene.tweens.addCounter({
        from: 0,
        to: pick(dagger.slide),
        duration: pick(dagger.slideMs),
        ease: 'Quad.easeIn',
        onUpdate: (tween) => picture.setY(startY + Math.round(tween.getValue()))
    });
}

// ---------------------------------------------------------------- 3 The fall

// Vlad's view tips sideways and drops to the floor: the main camera turns and falls,
// slowly at first then fast, and hits the floor with a thud.
function fallOver (scene)
{
    fire(scene, 'vladFalls');
    const camera = scene.cameras.main;
    const side = Math.random() < 0.5 ? -1 : 1;
    const tilt = Phaser.Math.DegToRad(pick(dagger.tilt) * side);
    const startY = camera.scrollY;

    scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: dagger.fallMs,
        ease: 'Quad.easeIn',
        onUpdate: (tween) =>
        {
            const t = tween.getValue();
            camera.setRotation(tilt * t);
            camera.setScroll(camera.scrollX, startY + Math.round(dagger.drop * t));
        },
        onComplete: () =>
        {
            fire(scene, 'vladHitsFloor');
            camera.shake(dagger.thudMs, dagger.thudShake);
        }
    });
}

// ---------------------------------------------------------------- 4 Red, then black

// A red sheet over the lens fades in, then a black one, then the ending goes on.
function fadeRedThenBlack (scene, onDone)
{
    const red = toLens(scene, scene.add.rectangle(0, 0, 360, 640, toNumber(palette[dagger.redColor]))
        .setOrigin(0, 0).setAlpha(0));
    const black = toLens(scene, scene.add.rectangle(0, 0, 360, 640, toNumber(palette.night))
        .setOrigin(0, 0).setAlpha(0));

    scene.tweens.add({
        targets: red,
        alpha: dagger.redAlpha,
        duration: dagger.redMs,
        onComplete: () => scene.tweens.add({
            targets: black,
            alpha: 1,
            duration: dagger.blackMs,
            onComplete: onDone
        })
    });
}

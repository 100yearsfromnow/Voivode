// The impaling cutaway: a short scene shown over the court when a prisoner is impaled.
//
//   1. Cut to a dusk sky made of flat bands (no gradients).
//   2. A stake rises from the bottom with the prisoner on it, as a dark silhouette.
//   3. It lands with a thud: the screen shakes, blood bursts and runs down the stake,
//      and three crows flap away.
//   4. Cut back to the court. A tap anywhere skips straight to this step.
//
// The day's first impaling plays the full version. Later ones play a short version:
// a quick rise, the thud and the blood burst, then straight back (no crows, no drips).
// Each time, one of the variations in effects.json (sky, crows, stake position) is picked.
//
// Everything is drawn with plain rectangles. Timings and colours are in src/data/effects.json.
import Phaser from 'phaser';
import effects from '../data/effects.json';
import { spray, drip, pick } from './blood.js';

// Turns '#8C1C1C' into 0x8C1C1C, the number form Phaser shapes want.
const toNumber = (hex) => Phaser.Display.Color.HexStringToColor(hex).color;

const settings = effects.cutaway;

// How high the stake's tip ends up once it has risen.
const STAKE_TOP = 120;

// The stake and prisoner are drawn small, then shown at twice the size (whole numbers only,
// so every pixel stays a sharp square).
const ART_SCALE = 2;

// Where on the body the blood bursts from, and where the drips start (below the hips),
// measured down from the tip in unscaled pixels. They match drawStakeAndPrisoner below.
const BODY_MIDDLE = 24;
const BELOW_BODY = 38;

// How far below its resting place the stake starts (off the bottom of the screen).
const RISE_FROM = 380;

// Plays the cutaway, then calls onDone() once it is over (or skipped).
//   depth: draw order, so it covers the whole court
//   short: true for the quick version (impalings after the first one of the day)
export function playCutaway (scene, depth, short, onDone)
{
    // The timings for this length, and a random look (sky, crows, stake position).
    const pace = short ? settings.short : settings.full;
    const look = Phaser.Utils.Array.GetRandom(settings.variations);

    // Everything in the cutaway goes in one Container, so it can be removed in one go.
    const layer = scene.add.container(0, 0);
    layer.setDepth(depth);

    const timers = [];   // flapping wings, removed when the cutaway ends
    let finished = false;

    // Ends the cutaway: stops every animation in it, removes it and goes back to court.
    const finish = () =>
    {
        if (finished)
        {
            return;
        }

        finished = true;

        scene.tweens.killTweensOf(allChildren(layer));
        timers.forEach((timer) => timer.remove());
        layer.destroy();

        onDone();
    };

    const sky = drawSky(scene, layer, look.skyBands);
    drawGround(scene, layer);

    // A tap anywhere skips the rest.
    sky.setInteractive();
    sky.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, finish);

    // No crows in the short version: there's no time to watch them fly.
    const crows = pace.crows ? drawCrows(scene, layer, look) : [];

    // The stake and the prisoner, built together so they rise as one.
    const stake = drawStakeAndPrisoner(scene);
    stake.setPosition(look.stakeX, STAKE_TOP + RISE_FROM);
    stake.setScale(ART_SCALE);
    layer.add(stake);

    // The rise. 'easeIn' speeds up as it goes, so it hits the top hard: the thud.
    scene.tweens.add({
        targets: stake,
        y: STAKE_TOP,
        duration: pace.riseMs,
        ease: 'Quad.easeIn',
        onComplete: () => thud(scene, layer, look.stakeX, pace, crows, timers)
    });

    // Cut back to the court after the set time, if the player hasn't skipped already.
    scene.time.delayedCall(pace.totalMs, finish);
}

// The moment the stake lands: shake, blood, crows.
//   stakeX: where the stake stands; pace: settings.full or settings.short
function thud (scene, layer, stakeX, pace, crows, timers)
{
    scene.cameras.main.shake(settings.shakeMs, settings.shakeIntensity);

    // Blood bursts from the prisoner's body.
    spray(scene, stakeX, STAKE_TOP + BODY_MIDDLE * ART_SCALE, {
        count: settings.burstCount,
        distance: settings.burstDistance,
        ms: settings.burstMs,
        pixelSize: [1, 2]
    }, { parent: layer });

    // Drips run down the stake, from between the legs. Only in the full version.
    if (pace.stakeDrips)
    {
        const drips = pick(settings.stakeDrips);

        for (let i = 0; i < drips; i++)
        {
            const x = stakeX + Phaser.Math.Between(-2, 2);
            drip(scene, x, STAKE_TOP + BELOW_BODY * ART_SCALE, pick(settings.stakeDripLength), pick(settings.stakeDripMs), layer);
        }
    }

    crows.forEach((crow) => flyAway(scene, crow, timers));
}

// ---------------------------------------------------------------- Drawing

// Flat horizontal bands of colour, top to bottom, from effects.json.
// Drawn a little bigger than the screen, so the screen shake never shows an edge.
//   bands: the list of { color, height } from the chosen variation
function drawSky (scene, layer, bands)
{
    // One big band behind everything: it also catches the tap to skip.
    const back = scene.add.rectangle(135, 240, 300, 520, toNumber(bands[0].color));
    layer.add(back);

    let y = -20;

    bands.forEach((band) =>
    {
        const rect = scene.add.rectangle(-15, y, 300, band.height, toNumber(band.color));
        rect.setOrigin(0, 0);
        layer.add(rect);
        y += band.height;
    });

    return back;
}

// The dark ground the stake stands in.
function drawGround (scene, layer)
{
    const top = settings.groundTop;
    const ground = scene.add.rectangle(-15, top, 300, 520 - top, toNumber(settings.groundColor));
    ground.setOrigin(0, 0);
    layer.add(ground);
}

// The stake with the prisoner's silhouette on it. (0, 0) is the stake's tip.
// Each part is a rectangle: [left, top, width, height], measured from the tip.
// The stake goes in between the legs and comes out at the shoulders, so its tip sticks up
// above them. The head has dropped to one side, and the arms and legs hang straight down.
// One-pixel gaps between the arms and the body let the sky show through, so each limb reads.
//
//              |          <- the tip, above the shoulders
//          ##########     <- shoulders
//    ### ## # ##### #     <- the head hangs off the left shoulder; arms hang at the sides
//    ###    # ##### #
//           # ##### #
//              # #        <- legs dangle either side of the stake
//              #|#
//               |         <- the stake carries on down to the ground
function drawStakeAndPrisoner (scene)
{
    const wood = toNumber(settings.stakeColor);
    const dark = toNumber(settings.silhouetteColor);

    // Helper: one rectangle, positioned by its top-left corner.
    const box = (left, top, width, height, color) =>
    {
        return scene.add.rectangle(left, top, width, height, color).setOrigin(0, 0);
    };

    // Drawn in order, so later parts cover earlier ones: the stake first, the body over it.
    return scene.add.container(0, 0, [
        // The stake: a long pole with a thin sharp point.
        box(-1, 6, 3, 260, wood),
        box(0, 0, 1, 6, wood),

        // Shoulders. The stake shows above them.
        box(-8, 12, 15, 3, dark),

        // Head, dropped down off the left shoulder on a bent neck.
        box(-10, 13, 2, 2, dark),     // neck
        box(-14, 14, 4, 6, dark),     // head...
        box(-15, 15, 6, 4, dark),     // ...rounded off at the corners

        // Body and hips.
        box(-5, 15, 9, 19, dark),
        box(-4, 34, 7, 3, dark),

        // Arms hanging straight down, with small hands.
        box(-8, 15, 2, 17, dark),     // left arm
        box(-8, 32, 2, 2, dark),      // left hand
        box(5, 15, 2, 17, dark),      // right arm
        box(5, 32, 2, 2, dark),       // right hand

        // Legs dangling either side of the stake, toes pointing down.
        box(-5, 37, 3, 16, dark),     // left leg
        box(-5, 53, 2, 3, dark),      // left foot
        box(2, 37, 3, 15, dark),      // right leg
        box(3, 52, 2, 3, dark)        // right foot
    ]);
}

// Small black crows sitting on the ground, waiting.
//   look: the chosen variation, which says how many crows and where the stake is
function drawCrows (scene, layer, look)
{
    const crows = [];
    const color = toNumber(settings.crowColor);

    for (let i = 0; i < look.crows; i++)
    {
        // Spread them out, left and right of the stake, but always on the screen.
        const side = i % 2 === 0 ? -1 : 1;
        const x = Phaser.Math.Clamp(look.stakeX + side * Phaser.Math.Between(24, 100), 8, 262);
        const y = settings.groundTop - 3 - Phaser.Math.Between(0, 6);

        const body = scene.add.rectangle(0, 0, 6, 3, color);
        const head = scene.add.rectangle(3 * side, -2, 2, 2, color);
        const wingUp = scene.add.rectangle(0, -3, 8, 2, color);
        const wingDown = scene.add.rectangle(0, 2, 8, 2, color);

        wingUp.setVisible(false);
        wingDown.setVisible(false);

        const crow = scene.add.container(x, y, [ body, head, wingUp, wingDown ]);
        crow.setData({ side, wingUp, wingDown });

        layer.add(crow);
        crows.push(crow);
    }

    return crows;
}

// A crow flaps its wings and flies up and away, off the screen.
function flyAway (scene, crow, timers)
{
    const side = crow.getData('side');
    const wingUp = crow.getData('wingUp');
    const wingDown = crow.getData('wingDown');

    // Flap: swap between wings-up and wings-down every few frames.
    wingUp.setVisible(true);

    const flap = scene.time.addEvent({
        delay: settings.crowFlapMs,
        loop: true,
        callback: () =>
        {
            wingUp.setVisible(!wingUp.visible);
            wingDown.setVisible(!wingUp.visible);
        }
    });

    timers.push(flap);

    scene.tweens.add({
        targets: crow,
        x: crow.x + side * Phaser.Math.Between(120, 200),
        y: crow.y - Phaser.Math.Between(260, 360),
        duration: pick(settings.crowFlyMs),
        ease: 'Quad.easeIn'
    });
}

// Every object inside a Container, including inside Containers within it.
// Used to stop all their animations at once.
function allChildren (container)
{
    const list = [];

    container.list.forEach((child) =>
    {
        list.push(child);

        if (child.list)
        {
            list.push(...allChildren(child));
        }
    });

    return list;
}

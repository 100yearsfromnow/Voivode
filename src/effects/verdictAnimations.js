// Short animations on the prisoner in the top half of the court, one per verdict:
//
//   IMPALE: the screen shakes, a stake shoots up through the prisoner, they jerk upwards,
//           blood bursts from the top (dark dust in REDUCED gore), then it all slides down.
//   JAIL:   a door of iron bars drops in front of the prisoner and slams with a small shake.
//           The prisoner slumps behind the bars, then it all slides away.
//   SPARE:  the prisoner turns and walks off the side of the frame.
//
// And one for the next prisoner arriving: they walk in from the side.
//
// Everything is greybox rectangles for now. All timings are in src/data/effects.json,
// under "verdicts".
import Phaser from 'phaser';
import effects from '../data/effects.json';
import palette from '../data/palette.json';
import { spray } from './blood.js';

// Turns '#8C1C1C' into 0x8C1C1C, the number form Phaser shapes want.
const toNumber = (hex) => Phaser.Display.Color.HexStringToColor(hex).color;

const settings = effects.verdicts;

// ---------------------------------------------------------------- The stage

// The stage is the window in the prisoner box where the prisoner stands.
// Anything that moves outside this window is cut off (clipped), so the prisoner can slide
// "out of view" without drawing over the name, the plea or the rest of the court.
//   area: { x, y, width, height } of the window, in screen pixels
// Returns the stage. Add it to the prisoner's other parts so it is removed with them.
export function makeStage (scene, area)
{
    // A CustomContext is a Container that can change how its children are drawn.
    // Here it sets a "scissor box": nothing inside it is drawn outside that rectangle.
    // (Only WebGL can clip like this. On the rare phone that falls back to Canvas, the
    // animations still play, just without the clipping.)
    const stage = scene.add.customcontext(0, 0, [], (context) =>
    {
        context.setScissorBox(area.x, area.y, area.width, area.height);
    });

    stage.setData('area', area);
    return stage;
}

// ---------------------------------------------------------------- The prisoner figure

// A simple standing figure: head, body, arms and legs, with eyes to show which way they face.
// (x, y) is the point between the prisoner's feet.
export function makeFigure (scene, x, y)
{
    const body = toNumber(palette.wood);
    const dark = toNumber(palette.iron);

    // Helper: a rectangle placed by its top-left corner, measured from the feet.
    const box = (left, top, width, height, color) =>
    {
        return scene.add.rectangle(left, top, width, height, color).setOrigin(0, 0);
    };

    const leftLeg = box(-14, -26, 12, 26, body);
    const rightLeg = box(2, -26, 12, 26, body);
    const torso = box(-17, -66, 34, 40, body);
    const leftArm = box(-25, -64, 7, 34, body);
    const rightArm = box(18, -64, 7, 34, body);
    const head = box(-10, -84, 20, 18, body);

    // Two eyes when facing the player; one, on the near side, when facing left or right.
    const leftEye = box(-6, -78, 3, 3, dark);
    const rightEye = box(3, -78, 3, 3, dark);

    const figure = scene.add.container(x, y, [ leftLeg, rightLeg, torso, leftArm, rightArm, head, leftEye, rightEye ]);
    figure.setData({ head, leftEye, rightEye, leftLeg, rightLeg, leftArm, rightArm });

    return figure;
}

// Turns the figure to face 'front', 'left' or 'right'.
export function setFacing (figure, facing)
{
    const leftEye = figure.getData('leftEye');
    const rightEye = figure.getData('rightEye');

    if (facing === 'front')
    {
        leftEye.setPosition(-6, -78).setVisible(true);
        rightEye.setPosition(3, -78).setVisible(true);
    }
    else
    {
        // Side view: one eye, near the edge of the head the figure is looking towards.
        leftEye.setPosition(facing === 'left' ? -9 : 6, -78).setVisible(true);
        rightEye.setVisible(false);
    }
}

// Makes the figure walk on the spot: the legs take turns to lift, and the body bobs.
// Returns the timer, so the caller can stop it with timer.remove().
function startWalking (scene, figure)
{
    const leftLeg = figure.getData('leftLeg');
    const rightLeg = figure.getData('rightLeg');
    let step = 0;

    return scene.time.addEvent({
        delay: settings.walk.stepMs,
        loop: true,
        callback: () =>
        {
            if (!figure.scene)
            {
                return; // the figure has been removed
            }

            step += 1;
            const leftUp = step % 2 === 0;

            leftLeg.setY(leftUp ? -28 : -26);
            rightLeg.setY(leftUp ? -26 : -28);
        }
    });
}

// Puts both legs back down after walking.
function stopWalking (figure, timer)
{
    timer.remove();

    if (figure.scene)
    {
        figure.getData('leftLeg').setY(-26);
        figure.getData('rightLeg').setY(-26);
    }
}

// ---------------------------------------------------------------- Arriving

// The next prisoner walks in from one side to the middle of the stage, then faces you.
//   fromSide: 'left' or 'right'
export function walkIn (scene, stage, figure, fromSide, onDone)
{
    const area = stage.getData('area');
    const homeX = figure.x;

    // Start just outside the stage, on the given side, facing the middle.
    figure.setX(fromSide === 'left' ? area.x - 30 : area.x + area.width + 30);
    setFacing(figure, fromSide === 'left' ? 'right' : 'left');

    const walking = startWalking(scene, figure);

    scene.tweens.add({
        targets: figure,
        x: homeX,
        duration: settings.walk.inMs,
        ease: 'Linear',
        onComplete: () =>
        {
            stopWalking(figure, walking);
            setFacing(figure, 'front');
            onDone();
        }
    });
}

// ---------------------------------------------------------------- SPARE

// The prisoner turns and walks out of the frame.
//   toSide: 'left' or 'right'
export function playSpare (scene, stage, figure, toSide, onDone)
{
    const area = stage.getData('area');
    const timing = settings.spare;

    setFacing(figure, toSide);

    // A short pause after turning, so you see them turn before they go.
    scene.time.delayedCall(timing.turnMs, () =>
    {
        const walking = startWalking(scene, figure);
        const offX = toSide === 'left' ? area.x - 30 : area.x + area.width + 30;

        scene.tweens.add({
            targets: figure,
            x: offX,
            duration: timing.walkMs,
            ease: 'Quad.easeIn',
            onComplete: () =>
            {
                stopWalking(figure, walking);
                onDone();
            }
        });
    });
}

// ---------------------------------------------------------------- IMPALE

// Shake, stake up through the prisoner, a jerk upwards, blood from the top, then slide down.
export function playImpale (scene, stage, figure, onDone)
{
    const area = stage.getData('area');
    const timing = settings.impale;
    const feetY = figure.y;
    const stageBottom = area.y + area.height;

    scene.cameras.main.shake(timing.shakeMs, timing.shakeIntensity);

    // The stake: a pale pole with a thin point, starting below the stage (so it's hidden).
    const stakeColor = toNumber(timing.stakeColor);
    const pole = scene.add.rectangle(0, 4, 6, 200, stakeColor).setOrigin(0.5, 0);
    const tip = scene.add.rectangle(0, 0, 2, 4, stakeColor).setOrigin(0.5, 0);
    const stake = scene.add.container(figure.x, stageBottom + 10, [ pole, tip ]);

    // The stake goes behind the figure: you see it below the feet and poking out above
    // the head, so it looks as if it passes right through.
    stage.addAt(stake, stage.getIndex(figure));

    // Where the tip ends up: a little above the prisoner's head.
    const tipY = feetY - 84 - timing.tipAboveHead - timing.jerk;

    scene.tweens.add({
        targets: stake,
        y: tipY,
        duration: timing.stakeMs,
        ease: 'Quad.easeOut'
    });

    // As the stake hits, the prisoner jerks upwards with it.
    scene.time.delayedCall(timing.jerkDelayMs, () =>
    {
        scene.tweens.add({
            targets: figure,
            y: feetY - timing.jerk,
            duration: timing.stakeMs - timing.jerkDelayMs,
            ease: 'Quad.easeOut'
        });
    });

    // Blood bursts from the top of the stake (dust in REDUCED gore).
    scene.time.delayedCall(timing.stakeMs, () =>
    {
        spray(scene, figure.x, tipY + 2, {
            count: timing.burstCount,
            distance: timing.burstDistance,
            ms: timing.burstMs,
            pixelSize: timing.burstPixelSize
        }, { parent: stage });
    });

    // After a moment, the prisoner and the stake slide down out of view together.
    scene.time.delayedCall(timing.stakeMs + timing.holdMs, () =>
    {
        scene.tweens.add({
            targets: [ figure, stake ],
            y: `+=${area.height + 110}`,
            duration: timing.slideMs,
            ease: 'Quad.easeIn',
            onComplete: onDone
        });
    });
}

// ---------------------------------------------------------------- JAIL

// A door of iron bars drops in front, slams with a small shake; the prisoner slumps;
// then the bars and the prisoner slide away to the side together.
export function playJail (scene, stage, figure, onDone)
{
    const area = stage.getData('area');
    const timing = settings.jail;

    const door = makeBarsDoor(scene);
    const doorBottom = figure.y + 4;

    // Start above the stage, hidden, and drop down in front of the prisoner.
    door.setPosition(figure.x, area.y - 4);
    stage.add(door);

    scene.tweens.add({
        targets: door,
        y: doorBottom,
        duration: timing.dropMs,
        ease: 'Quad.easeIn',
        onComplete: () =>
        {
            // The slam.
            scene.cameras.main.shake(timing.shakeMs, timing.shakeIntensity);
            slump(scene, figure, timing.slumpMs);
        }
    });

    // Then everything slides away to the side.
    scene.time.delayedCall(timing.dropMs + timing.holdMs, () =>
    {
        scene.tweens.add({
            targets: [ figure, door ],
            x: `-=${area.width}`,
            duration: timing.slideMs,
            ease: 'Quad.easeIn',
            onComplete: onDone
        });
    });
}

// The door: a frame with upright iron bars. (0, 0) is the middle of its bottom edge,
// so it can be placed level with the prisoner's feet.
function makeBarsDoor (scene)
{
    const iron = toNumber(settings.jail.barColor);
    const width = 64;
    const height = 100;
    const parts = [];

    // Helper: a rectangle placed by its top-left corner, measured from the door's bottom middle.
    const box = (left, top, w, h) => scene.add.rectangle(left, top, w, h, iron).setOrigin(0, 0);

    // Top and bottom rails, and one across the middle.
    parts.push(box(-width / 2, -height, width, 4));
    parts.push(box(-width / 2, -height / 2, width, 3));
    parts.push(box(-width / 2, -4, width, 4));

    // Upright bars, evenly spaced.
    for (let x = -width / 2; x <= width / 2 - 3; x += 9)
    {
        parts.push(box(x, -height, 3, height));
    }

    return scene.add.container(0, 0, parts);
}

// The prisoner sags: head drops, arms hang lower, the whole body sinks a little.
function slump (scene, figure, ms)
{
    const head = figure.getData('head');
    const leftEye = figure.getData('leftEye');
    const rightEye = figure.getData('rightEye');

    scene.tweens.add({
        targets: [ head, leftEye, rightEye ],
        y: '+=6',
        duration: ms,
        ease: 'Quad.easeOut'
    });

    scene.tweens.add({
        targets: figure,
        y: '+=4',
        duration: ms,
        ease: 'Quad.easeOut'
    });
}

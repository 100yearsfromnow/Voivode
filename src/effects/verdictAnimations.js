// Short animations on the prisoner standing in the court, one per verdict:
//
//   IMPALE: the screen shakes, a stake shoots up through the prisoner, they jerk upwards,
//           blood bursts from the top (dark dust in REDUCED gore), then it all slides down.
//   JAIL:   a door of iron bars drops in front of the prisoner and slams with a small shake.
//           The prisoner slumps behind the bars, then it all slides away.
//   SPARE:  the prisoner turns and walks off the side of the frame.
//
// And one for the next prisoner arriving: they walk in from the side.
//
// The prisoner figure itself (art pictures or a plain box figure) is in prisonerFigure.js.
// All timings are in src/data/effects.json, under "verdicts".
import { toNumber } from '../ui/colors.js';
import effects from '../data/effects.json';
import { spray } from './blood.js';
import { setPose, figureHeight, figureWidth, impaledHeight, offstageX, setFacing, startWalking, stopWalking, slump } from './prisonerFigure.js';

const settings = effects.verdicts;

// ---------------------------------------------------------------- The stage

// The stage is the window in the prisoner box where the prisoner stands.
// Anything that moves outside this window is cut off (clipped), so the prisoner can slide
// "out of view" without drawing over the name, the plea or the rest of the court.
//   area: { x, y, width, height } of the window, in screen pixels
// Returns the stage. The court removes it when the next prisoner comes in.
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

// ---------------------------------------------------------------- Arriving

// The next prisoner walks in from one side to the middle of the stage, then faces you.
//   fromSide: 'left' or 'right'
export function walkIn (scene, stage, figure, fromSide, onDone)
{
    const area = stage.getData('area');
    const homeX = figure.x;

    // Start just outside the stage, on the given side, facing the middle.
    figure.setX(offstageX(area, fromSide, figure));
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
        const offX = offstageX(area, toSide, figure);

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
    const pole = scene.add.rectangle(0, 5, 5, 267, stakeColor).setOrigin(0.5, 0);
    const tip = scene.add.rectangle(0, 0, 3, 5, stakeColor).setOrigin(0.5, 0);
    const stake = scene.add.container(figure.x, stageBottom + 13, [ pole, tip ]);

    // The stake goes behind the figure: you see it below the feet and poking out above
    // the head, so it looks as if it passes right through.
    stage.addAt(stake, stage.getIndex(figure));

    // An art figure is jolted upwards: its picture changes as the stake hits.
    const art = figure.getData('art');
    const height = impaledHeight(scene, figure);

    // Where the tip ends up: a little above the prisoner's head.
    const tipY = feetY - height - timing.tipAboveHead - timing.jerk;

    scene.tweens.add({
        targets: stake,
        y: tipY,
        duration: timing.stakeMs,
        ease: 'Quad.easeOut'
    });

    // As the stake hits, the prisoner jerks upwards with it.
    scene.time.delayedCall(timing.jerkDelayMs, () =>
    {
        if (art && figure.scene)
        {
            setPose(figure, 'impaled');
        }

        scene.tweens.add({
            targets: figure,
            y: feetY - timing.jerk,
            duration: timing.stakeMs - timing.jerkDelayMs,
            ease: 'Quad.easeOut'
        });
    });

    // Blood bursts from the top of the stake (dust in REDUCED gore). It is bigger the
    // higher the BLOODLUST streak (scene.bloodGrowth, set in courtBlood.js: 1 = normal).
    const growth = scene.bloodGrowth ?? 1;

    scene.time.delayedCall(timing.stakeMs, () =>
    {
        spray(scene, figure.x, tipY + 3, {
            count: Math.round(timing.burstCount * growth),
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
            y: `+=${area.height + 147}`,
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

    // The door is a little taller and wider than the prisoner.
    const door = makeBarsDoor(scene, figureHeight(figure) + 20, figureWidth(figure) + 14);
    const doorBottom = figure.y + 1;

    // Start above the stage, hidden, and drop down in front of the prisoner.
    door.setPosition(figure.x, area.y - 5);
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
//   height, width: the size of the door, in pixels
function makeBarsDoor (scene, height, width)
{
    const iron = toNumber(settings.jail.barColor);
    const parts = [];

    // Helper: a rectangle placed by its top-left corner, measured from the door's bottom middle.
    const box = (left, top, w, h) => scene.add.rectangle(left, top, w, h, iron).setOrigin(0, 0);

    // Top and bottom rails, and one across the middle.
    parts.push(box(-width / 2, -height, width, 5));
    parts.push(box(-width / 2, -height / 2, width, 4));
    parts.push(box(-width / 2, -5, width, 5));

    // Upright bars, evenly spaced.
    for (let x = -width / 2; x <= width / 2 - 3; x += 11)
    {
        parts.push(box(x, -height, 3, height));
    }

    return scene.add.container(0, 0, parts);
}

// The prisoner sags: head drops, arms hang lower, the whole body sinks a little.
// An art figure changes to its slumped picture instead.

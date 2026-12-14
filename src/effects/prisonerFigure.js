// The prisoner figure that stands in the court, and the small moves the verdict
// animations (verdictAnimations.js) make it do: face a way, walk, slump.
//
// A prisoner whose type has art (the "art" poses in src/data/prisoners.json) is drawn with
// those pictures: kneeling while waiting, walking when coming in or spared, jolted upwards
// when impaled, slumped when jailed. Other prisoners are a plain box figure until their
// art arrives.
import { toNumber } from '../ui/colors.js';
import effects from '../data/effects.json';
import palette from '../data/palette.json';

const settings = effects.verdicts;

// How tall the plain box figure is, in pixels, from its feet to the top of its head.
const FIGURE_HEIGHT = 77;

// The box figure is blown up BOX_SCALE times (a whole number, so its pixels stay sharp),
// to stand about as tall as the prisoners with art.
const BOX_SCALE = 2;

// Where the eyes sit, and where the top of each leg is (measured up from the feet).
const EYE_Y = -71;
const LEG_TOP = -24;

// Makes the prisoner figure. (x, y) is the point between the prisoner's feet.
//   art: the poses from prisoners.json ({ waiting, walking, impaled, jailed }), or null
//        for the plain box figure
export function makeFigure (scene, x, y, art)
{
    if (art)
    {
        return makeArtFigure(scene, x, y, art);
    }

    return makeBoxFigure(scene, x, y);
}

// A prisoner drawn with their pictures. The picture's bottom middle is at the feet.
function makeArtFigure (scene, x, y, art)
{
    const picture = scene.add.image(0, 0, art.waiting).setOrigin(0.5, 1);
    const figure = scene.add.container(x, y, [ picture ]);
    figure.setData({ art, picture });

    return figure;
}

// Changes an art figure to another pose: 'waiting', 'walking', 'impaled' or 'jailed'.
// Facing 'left' flips the picture (the walking picture faces right).
export function setPose (figure, pose, facing = 'right')
{
    const picture = figure.getData('picture');

    picture.setTexture(figure.getData('art')[pose]);
    picture.setFlipX(facing === 'left');
}

// How tall the figure will be when impaled (art figures change to their jolted picture).
export function impaledHeight (scene, figure)
{
    const art = figure.getData('art');

    return art ? scene.textures.get(art.impaled).getSourceImage().height : FIGURE_HEIGHT * BOX_SCALE;
}

// How tall the figure is right now, from its feet to the top of its head.
export function figureHeight (figure)
{
    const picture = figure.getData('picture');

    return picture ? picture.height : FIGURE_HEIGHT * BOX_SCALE;
}

// How wide the figure is right now.
export function figureWidth (figure)
{
    const picture = figure.getData('picture');

    return picture ? picture.width : 48 * BOX_SCALE;
}

// Where the figure stands when it is just outside the stage on `side` ('left' or 'right').
export function offstageX (area, side, figure)
{
    const margin = Math.ceil(figureWidth(figure) / 2) + 8;

    return side === 'left' ? area.x - margin : area.x + area.width + margin;
}

// A simple standing figure: head, body, arms and legs, with eyes to show which way they face.
// (x, y) is the point between the prisoner's feet.
function makeBoxFigure (scene, x, y)
{
    const body = toNumber(palette.wood);
    const dark = toNumber(palette.iron);

    // Helper: a rectangle placed by its top-left corner, measured from the feet.
    const box = (left, top, width, height, color) =>
    {
        return scene.add.rectangle(left, top, width, height, color).setOrigin(0, 0);
    };

    const leftLeg = box(-13, LEG_TOP, 11, 24, body);
    const rightLeg = box(2, LEG_TOP, 11, 24, body);
    const torso = box(-16, -61, 32, 37, body);
    const leftArm = box(-24, -60, 7, 32, body);
    const rightArm = box(17, -60, 7, 32, body);
    const head = box(-9, -FIGURE_HEIGHT, 18, 16, body);

    // Two eyes when facing the player; one, on the near side, when facing left or right.
    const leftEye = box(-5, EYE_Y, 3, 3, dark);
    const rightEye = box(2, EYE_Y, 3, 3, dark);

    const figure = scene.add.container(x, y, [ leftLeg, rightLeg, torso, leftArm, rightArm, head, leftEye, rightEye ]);
    figure.setScale(BOX_SCALE);
    figure.setData({ head, leftEye, rightEye, leftLeg, rightLeg, leftArm, rightArm });

    return figure;
}

// Turns the figure to face 'front', 'left' or 'right'.
// An art figure kneels when facing you, and walks when facing the side.
export function setFacing (figure, facing)
{
    if (figure.getData('art'))
    {
        setPose(figure, facing === 'front' ? 'waiting' : 'walking', facing);
        return;
    }

    const leftEye = figure.getData('leftEye');
    const rightEye = figure.getData('rightEye');

    if (facing === 'front')
    {
        leftEye.setPosition(-5, EYE_Y).setVisible(true);
        rightEye.setPosition(2, EYE_Y).setVisible(true);
    }
    else
    {
        // Side view: one eye, near the edge of the head the figure is looking towards.
        leftEye.setPosition(facing === 'left' ? -8 : 5, EYE_Y).setVisible(true);
        rightEye.setVisible(false);
    }
}

// Makes the figure walk on the spot: the legs take turns to lift, and the body bobs.
// Returns the timer, so the caller can stop it with timer.remove().
// An art figure has no legs to move, so it bobs up and down a pixel instead.
export function startWalking (scene, figure)
{
    if (figure.getData('art'))
    {
        return startBobbing(scene, figure);
    }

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

            leftLeg.setY(leftUp ? LEG_TOP - 2 : LEG_TOP);
            rightLeg.setY(leftUp ? LEG_TOP : LEG_TOP - 3);
        }
    });
}

function startBobbing (scene, figure)
{
    const picture = figure.getData('picture');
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
            picture.setY(step % 2 === 0 ? -1 : 0);
        }
    });
}

// Puts both legs back down after walking.
export function stopWalking (figure, timer)
{
    timer.remove();

    if (figure.scene && figure.getData('art'))
    {
        figure.getData('picture').setY(0);
    }
    else if (figure.scene)
    {
        figure.getData('leftLeg').setY(LEG_TOP);
        figure.getData('rightLeg').setY(LEG_TOP);
    }
}


export function slump (scene, figure, ms)
{
    if (figure.getData('art'))
    {
        setPose(figure, 'jailed');
        return;
    }

    const head = figure.getData('head');
    const leftEye = figure.getData('leftEye');
    const rightEye = figure.getData('rightEye');

    scene.tweens.add({
        targets: [ head, leftEye, rightEye ],
        y: '+=5',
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

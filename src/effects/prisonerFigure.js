// The prisoner figure that kneels in the court, and the small moves the verdict
// animations (verdictAnimations.js) make it do: face a way, walk, cower, slump.
//
// Every prisoner type has pictures (the "art" poses in src/data/prisoners.json), already
// recoloured for this prisoner's look (src/effects/prisonerLooks.js):
//   waiting  kneeling, while being judged
//   walking  walking in, or off when spared (it faces right; flipped to walk left)
//   impaled  jolted upwards when the stake hits
//   jailed   slumped behind the bars
// and, only for types that have them (so far the Noble):
//   steps    two walking pictures (left foot, right foot) to swap while walking
//   fear     afraid, while a seal is held over him
//   cower    cowering, while the IMPALE seal is held over him
// A type without steps bobs a pixel as it walks; one without fear shakes on its kneeling
// picture instead.
import effects from '../data/effects.json';

const settings = effects.verdicts;

// Makes the prisoner figure. (x, y) is the point between the prisoner's feet (or knees).
//   art: the poses ({ waiting, walking, impaled, jailed, ... }), texture keys
//   mirrored: true to kneel facing the other way (the kneeling pictures are flipped)
export function makeFigure (scene, x, y, art, mirrored = false)
{
    const picture = scene.add.image(0, 0, art.waiting).setOrigin(0.5, 1).setFlipX(mirrored);
    const figure = scene.add.container(x, y, [ picture ]);
    figure.setData({ art, picture, mirrored });

    return figure;
}

// Changes the figure to another pose: 'waiting', 'walking', 'impaled', 'jailed', 'fear'
// or 'cower'. Facing 'left' flips a walking picture (it faces right as painted). The
// other poses face the way the prisoner kneels (mirrored or not).
export function setPose (figure, pose, facing = 'front')
{
    const picture = figure.getData('picture');
    const art = figure.getData('art');

    picture.setTexture(art[pose] ?? art.waiting);
    picture.setFlipX(facing === 'front' ? figure.getData('mirrored') : facing === 'left');
}

// How tall the figure will be when impaled (it changes to its jolted picture).
export function impaledHeight (scene, figure)
{
    return scene.textures.get(figure.getData('art').impaled).getSourceImage().height;
}

// How tall the figure is right now, from its feet to the top of its head.
export function figureHeight (figure)
{
    return figure.getData('picture').height;
}

// How wide the figure is right now.
export function figureWidth (figure)
{
    return figure.getData('picture').width;
}

// Where the figure stands when it is just outside the stage on `side` ('left' or 'right').
export function offstageX (area, side, figure)
{
    const margin = Math.ceil(figureWidth(figure) / 2) + 8;

    return side === 'left' ? area.x - margin : area.x + area.width + margin;
}

// Turns the figure to face 'front' (kneeling), 'left' or 'right' (walking).
export function setFacing (figure, facing)
{
    setPose(figure, facing === 'front' ? 'waiting' : 'walking', facing);
}

// Makes the figure walk on the spot: with two step pictures it swaps them, otherwise
// it bobs up and down a pixel. Returns the timer, so the caller can stop it.
export function startWalking (scene, figure)
{
    const picture = figure.getData('picture');
    const steps = figure.getData('art').steps;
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

            if (steps)
            {
                picture.setTexture(steps[step % steps.length]);
            }
            else
            {
                picture.setY(step % 2 === 0 ? -1 : 0);
            }
        }
    });
}

// Stops walking: back to the plain walking picture, feet on the ground.
export function stopWalking (figure, timer)
{
    timer.remove();

    if (figure.scene)
    {
        figure.getData('picture').setY(0);
    }
}

// The prisoner slumps (jail): his slumped picture.
export function slump (scene, figure)
{
    setPose(figure, 'jailed');
}

// ---------------------------------------------------------------- Fear

// The prisoner is afraid: a seal is held over him. `cower` is true for the IMPALE seal.
// A type with fear pictures shows them; any other trembles on his kneeling picture
// (a 1-pixel shake left and right). Call stopFear to end it.
export function startFear (scene, figure, cower)
{
    if (!figure.scene || figure.getData('afraid') === (cower ? 'cower' : 'fear'))
    {
        return;
    }

    stopFear(figure);

    const art = figure.getData('art');
    const pose = cower && art.cower ? 'cower' : 'fear';
    figure.setData('afraid', cower ? 'cower' : 'fear');

    if (art[pose])
    {
        setPose(figure, pose);
        return;
    }

    const picture = figure.getData('picture');
    let step = 0;

    figure.setData('shake', scene.time.addEvent({
        delay: settings.fear.shakeMs,
        loop: true,
        callback: () =>
        {
            step += 1;
            if (picture.scene) picture.setX(step % 2 === 0 ? -1 : 1);
        }
    }));
}

// The seal has gone: the prisoner kneels as before.
export function stopFear (figure)
{
    if (!figure.scene || !figure.getData('afraid'))
    {
        return;
    }

    figure.getData('shake')?.remove();
    figure.setData({ afraid: null, shake: null });
    figure.getData('picture').setX(0);
    setPose(figure, 'waiting');
}

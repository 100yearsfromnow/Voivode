// Drawing the prisoners. The rules (src/game/prisoner.js) say where each one is and what
// he is doing; this file draws him there every frame: kneeling, dragged in, running,
// pulling a dagger, lunging (growing bigger), holding up a bag of gold, or carrying
// Vlad's own banner. The impaling itself is in impaleFx.js.
//
// Each prisoner gets a look (clothes, hair, skin, marks: variants.json). Making a look
// repaints his pictures, which takes a moment, so a few looks per type are made once per
// game, before the first prisoner comes in, and then reused.
import Phaser from 'phaser';
import { chooseLook } from '../../effects/prisonerLook.js';
import { makeLookTextures } from '../../effects/prisonerLooks.js';
import { addPixelText } from '../../ui/pixelFont.js';
import { toNumber } from '../../ui/colors.js';
import { pickOne } from '../../game/random.js';
import cast from '../../data/cast.json';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';

const LOOKS_PER_TYPE = 3;
let lookPool = null;

// Makes the looks once (they stay for the whole game).
export function prepareLooks (scene)
{
    if (lookPool)
    {
        return;
    }

    lookPool = {};
    const today = { keys: [], names: [] };

    Object.entries(cast.types).forEach(([ typeId, type ]) =>
    {
        const poses = { kneel: type.art.kneel, walk: type.art.walk, jolt: type.art.jolt };
        if (type.art.steps) poses.steps = type.art.steps;

        lookPool[typeId] = Array.from({ length: LOOKS_PER_TYPE }, () =>
        {
            const look = chooseLook(typeId, today);
            return { look, art: makeLookTextures(scene, typeId, poses, look).art };
        });
    });
}

// ---------------------------------------------------------------- Making one

// The drawing of a new prisoner: a container at his knees holding his picture, and any
// dagger, bag of gold or banner. Kept in scene.views, by the prisoner's id.
export function addView (scene, prisoner)
{
    const { look, art } = pickOne(lookPool[prisoner.typeId]);
    const picture = scene.add.image(0, 0, art.kneel).setOrigin(0.5, 1).setFlipX(look.mirrored);
    const figure = scene.add.container(prisoner.x, LAYOUT.feetY, [ picture ]).setDepth(DEPTH.stage + prisoner.id * 0.0001);
    const view = { prisoner, figure, picture, art, mirrored: look.mirrored, step: 0, extras: {} };

    if (prisoner.kind === 'messenger') view.extras.banner = addBanner(scene, view);
    if (prisoner.kind === 'briber') view.extras.purse = addPurse(scene, view);

    scene.views.set(prisoner.id, view);
    return view;
}

// Vlad's eagle banner: a pole with a big red flag edged in gold, and a gold eagle,
// held up high beside him, so his own man is obvious at a glance.
function addBanner (scene, view)
{
    const height = view.picture.height;
    const side = view.mirrored ? -1 : 1;
    const poleX = side * 46;
    const flagTop = -height - 44;
    const flagX = side > 0 ? poleX + 2 : poleX - 44;
    const gold = toNumber(palette.gold);
    const parts = [
        scene.add.rectangle(poleX, 0, 3, height + 50, toNumber(palette.wood)).setOrigin(0.5, 1),
        scene.add.rectangle(poleX, flagTop - 8, 5, 5, gold),
        scene.add.rectangle(flagX - 2, flagTop - 2, 46, 34, gold).setOrigin(0, 0),
        scene.add.rectangle(flagX, flagTop, 42, 30, toNumber(palette.red)).setOrigin(0, 0)
    ];

    // A gold eagle: body, head, spread wings, tail.
    const ex = flagX + 21;
    const ey = flagTop + 15;
    parts.push(scene.add.rectangle(ex, ey, 6, 12, gold));
    parts.push(scene.add.rectangle(ex, ey - 8, 4, 4, gold));
    parts.push(scene.add.rectangle(ex, ey - 3, 26, 4, gold));
    parts.push(scene.add.rectangle(ex - 11, ey - 6, 4, 4, gold));
    parts.push(scene.add.rectangle(ex + 11, ey - 6, 4, 4, gold));
    parts.push(scene.add.rectangle(ex, ey + 8, 10, 3, gold));

    const banner = scene.add.container(0, 0, parts);
    view.figure.add(banner);

    // It waves: the flag swings a pixel now and then.
    scene.tweens.add({ targets: banner, x: 1, duration: 260, yoyo: true, repeat: -1, onUpdate: () => banner.setX(Math.round(banner.x)) });
    return banner;
}

// A bag of gold held up over his head, bobbing.
function addPurse (scene, view)
{
    const purse = scene.add.image(0, -view.picture.height + 6, 'obj_purse').setOrigin(0.5, 1);
    view.figure.add(purse);
    scene.tweens.add({ targets: purse, y: purse.y - 4, duration: 220, yoyo: true, repeat: -1, onUpdate: () => purse.setY(Math.round(purse.y)) });
    return purse;
}

// The dagger, drawn in code: an iron blade with a pale edge, a brass guard and a hilt.
export function addDagger (scene, view)
{
    if (view.extras.dagger)
    {
        return view.extras.dagger;
    }

    const side = view.mirrored ? -1 : 1;
    const y = -Math.round(view.picture.height * 0.55);
    const dagger = scene.add.container(side * 24, y, [
        scene.add.rectangle(0, 0, 5, 28, toNumber(palette.dusk)).setOrigin(0.5, 1),
        scene.add.rectangle(1, -2, 2, 25, toNumber(palette.bone)).setOrigin(0.5, 1),
        scene.add.rectangle(0, -29, 3, 2, toNumber(palette.bone)),
        scene.add.rectangle(0, 0, 13, 3, toNumber(palette.brass)),
        scene.add.rectangle(0, 3, 4, 8, toNumber(palette.wood)).setOrigin(0.5, 0)
    ]);

    view.figure.add(dagger);
    view.extras.dagger = dagger;
    view.extras.purse?.setVisible(false);
    return dagger;
}

// The dagger glints: a bright cross that blinks on the blade.
export function glintDagger (scene, view)
{
    const dagger = addDagger(scene, view);
    const sparkle = scene.add.container(0, -22, [
        scene.add.rectangle(0, 0, 1, 9, toNumber(palette.bone)),
        scene.add.rectangle(0, 0, 9, 1, toNumber(palette.bone))
    ]);

    dagger.add(sparkle);
    scene.tweens.add({ targets: sparkle, alpha: 0, duration: 80, yoyo: true, repeat: 3, onComplete: () => sparkle.destroy() });
}

// ---------------------------------------------------------------- Every frame

// Moves and poses every prisoner's drawing to match the rules.
export function syncViews (scene, realDt)
{
    scene.views.forEach((view) =>
    {
        if (!view.dying)
        {
            syncView(scene, view, realDt);
        }
    });
}

function syncView (scene, view, realDt)
{
    const p = view.prisoner;
    const fig = view.figure;

    if (p.state === 'gone')
    {
        removeView(scene, view);
        return;
    }

    if (p.state === 'leaving')
    {
        const dir = p.runDir || (p.x < 180 ? -1 : 1);
        p.x += dir * 300 * realDt;
        walkPose(view, dir, realDt);
    }
    else if (p.state === 'bolting' || (p.state === 'arriving' && p.kind === 'messenger'))
    {
        walkPose(view, p.state === 'bolting' ? p.runDir : -p.fromSide, realDt);
    }
    else
    {
        view.picture.setTexture(view.art.kneel).setFlipX(view.mirrored).setY(0);
    }

    // An assassin lunging: he comes at Vlad, bigger and lower (nearer) as he comes.
    // (The one place art is scaled by a fraction: he must grow smoothly.)
    const lunge = p.state === 'lunging' ? p.lunge : 0;
    const shake = p.state === 'glint' || p.state === 'drawing' ? Phaser.Math.Between(-1, 1) : 0;
    fig.setScale(1 + 0.65 * lunge * lunge);
    fig.setPosition(Math.round(p.x + shake), Math.round(LAYOUT.feetY + 70 * lunge));
}

// The walking picture facing `dir` (-1 left, 1 right), with steps.
function walkPose (view, dir, realDt)
{
    view.step += realDt;
    const stepping = Math.floor(view.step / 0.09) % 2;
    const steps = view.art.steps;

    view.picture.setTexture(steps ? steps[stepping] : view.art.walk).setFlipX(dir < 0);
    view.picture.setY(steps ? 0 : -stepping);
}

export function removeView (scene, view)
{
    view.figure.destroy();
    view.shout?.destroy();
    scene.views.delete(view.prisoner.id);
}

// ---------------------------------------------------------------- Shouts

// He shouts a line (cast.json "shouts"): pixel words over his head for a moment.
export function shout (scene, view, kind)
{
    const lines = cast.shouts[kind];

    if (!lines)
    {
        return;
    }

    view.shout?.destroy();

    const words = addPixelText(scene, 0, 0, pickOne(lines), palette.bone, 2);
    const x = Phaser.Math.Clamp(Math.round(view.prisoner.homeX), words.displayWidth / 2 + 6, 354 - words.displayWidth / 2);
    const backing = scene.add.rectangle(0, 0, words.displayWidth + 8, words.displayHeight + 6, toNumber(palette.night), 0.75);
    // Each place has its own height, so shouts side by side don't cover each other.
    const home = view.prisoner.homeX;
    const y = LAYOUT.shoutY - (home < 140 ? 0 : home < 220 ? 18 : 36);
    const bubble = scene.add.container(x, y, [ backing, words ]).setDepth(DEPTH.shout);

    view.shout = bubble;
    scene.tweens.add({ targets: bubble, alpha: 0, delay: cast.shoutSeconds * 1000, duration: 200, onComplete: () => bubble.destroy() });
}

// The two guards who drag each prisoner in front of the desk (guards_sheet): one ahead of
// him, hauling, one behind him, pushing. When he reaches his place they shove him to his
// knees, then walk back out of view the way they came. They are only for show: the
// prisoner can be swiped the whole time, and they never stand in the way of a swipe.
// Vlad's own messenger walks in by himself, without guards.
// Numbers in src/data/cast.json "guards".
import cast from '../../data/cast.json';
import { fire } from '../../game/gameEvents.js';
import { LAYOUT, DEPTH } from './layout.js';

const settings = cast.guards;

// Two guards for the prisoner drawn by `view`, as he is dragged in.
export function addGuards (scene, view)
{
    const p = view.prisoner;

    if (p.kind === 'messenger')
    {
        return;
    }

    // They walk the way he is dragged: away from the side he comes from.
    const dir = -p.fromSide;
    const y = LAYOUT.feetY + settings.feetBelow;
    // Drawn just behind the prisoners, but in front of a body still on its stake.
    const depth = DEPTH.stage - 0.2 + p.id * 0.0001;
    const make = (picture) => scene.add.image(p.x, y, picture).setOrigin(0.5, 1).setFlipX(dir < 0).setDepth(depth);

    view.guards = {
        dir,
        ahead: make(settings.drag),
        behind: make(settings.push),
        leaving: false
    };
    placeGuards(view);
}

// Keeps the guards either side of him while he is dragged in (called every frame).
export function placeGuards (view)
{
    const g = view.guards;

    if (!g || g.leaving)
    {
        return;
    }

    const x = Math.round(view.prisoner.x);
    g.ahead.setX(x + g.dir * settings.apart);
    g.behind.setX(x - g.dir * settings.apart);
}

// He has reached his place: the guards shove him down (he drops and bounces back), then
// turn and walk out of view the way they came. Also called if he dies on the way in.
export function guardsLeave (scene, view, shove = true)
{
    const g = view.guards;

    if (!g || g.leaving)
    {
        return;
    }

    g.leaving = true;
    placeGuardsAt(view, view.prisoner.homeX);

    if (shove)
    {
        // Both turn to him and push down; he drops a few pixels and comes back up.
        g.ahead.setTexture(settings.push).setFlipX(g.dir > 0);
        g.behind.setTexture(settings.push).setFlipX(g.dir < 0);
        [ g.ahead, g.behind ].forEach((guard) => guard.setY(guard.y + 2));
        scene.tweens.add({ targets: view.picture, y: settings.shovePx, duration: settings.shoveMs / 2, yoyo: true,
            onUpdate: () => view.picture.setY(Math.round(view.picture.y)) });
        fire(scene, 'shove');
    }

    scene.time.delayedCall(shove ? settings.shoveMs : 0, () => walkOut(scene, g));
}

// Puts the guards either side of `x` (where he kneels).
function placeGuardsAt (view, x)
{
    const g = view.guards;
    g.ahead.setX(Math.round(x + g.dir * settings.apart));
    g.behind.setX(Math.round(x - g.dir * settings.apart));
}

// They walk back out of view, the way they came, and are gone.
function walkOut (scene, g)
{
    const out = -g.dir;
    const y = LAYOUT.feetY + settings.walkFeetBelow;

    [ g.ahead, g.behind ].forEach((guard) =>
    {
        if (!guard.scene) return;

        guard.setTexture(settings.walk).setFlipX(out < 0).setY(y);
        const endX = out < 0 ? -80 : 440;
        const ms = (Math.abs(endX - guard.x) / settings.leaveSpeed) * 1000;

        scene.tweens.add({
            targets: guard, x: endX, duration: ms,
            // A step every few frames: the guard bobs a pixel.
            onUpdate: (tween) => guard.setPosition(Math.round(guard.x), y - (Math.floor(tween.elapsed / 90) % 2)),
            onComplete: () => guard.destroy()
        });
    });
}

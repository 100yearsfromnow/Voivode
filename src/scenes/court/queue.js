// The queue: a door on the left wall of the hall, and small figures waiting by it.
// Each day prisonersPerDay prisoners (src/data/court.json) wait in the queue. One figure
// goes each time a prisoner steps up to the desk, so the player can see how many are left.
// The day ends when the queue is empty or the sun sets, whichever comes first.
import { toNumber } from '../../ui/colors.js';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';

// How many prisoners are still waiting by the door (not counting the one at the desk).
export function prisonersWaiting (scene)
{
    return Math.max(0, rules.prisonersPerDay - scene.prisonerNumber);
}

// True once every prisoner in today's queue has been brought to the desk.
export function queueIsEmpty (scene)
{
    return prisonersWaiting(scene) === 0;
}

// Draws the door and one small figure for each prisoner still waiting.
// Called at the start of the day and each time a prisoner steps up to the desk.
export function drawQueue (scene)
{
    if (scene.queue)
    {
        scene.queue.destroy();
    }

    const q = LAYOUT.queue;
    scene.queue = scene.add.container(0, 0);
    scene.queue.setDepth(DEPTH.queue); // behind the prisoner at the desk

    // The door: a dark opening with a wooden frame, standing on the hall floor.
    const doorWidth = 20;
    const doorHeight = 36;
    const frame = scene.add.rectangle(q.doorX, q.feetY, doorWidth + 4, doorHeight + 2, toNumber(palette.wood)).setOrigin(0.5, 1);
    const opening = scene.add.rectangle(q.doorX, q.feetY, doorWidth, doorHeight, toNumber(palette.iron)).setOrigin(0.5, 1);
    scene.queue.add([ frame, opening ]);

    // The waiting prisoners: the first in line stands furthest from the door.
    const waiting = prisonersWaiting(scene);

    for (let i = 0; i < waiting; i++)
    {
        const x = q.firstX + (waiting - 1 - i) * q.gap;
        scene.queue.add(drawWaitingFigure(scene, x, q.feetY));
    }
}

// One small waiting prisoner: a dark body and a pale head, 7 pixels wide and 19 tall.
// (x, y) is the point between their feet. Plain rectangles, so the pixels stay sharp.
function drawWaitingFigure (scene, x, y)
{
    const body = scene.add.rectangle(x, y, 7, 14, toNumber(palette.earth)).setOrigin(0.5, 1);
    body.setStrokeStyle(1, toNumber(palette.night));
    const head = scene.add.rectangle(x, y - 15, 5, 5, toNumber(palette.bone)).setOrigin(0.5, 1);

    return scene.add.container(0, 0, [ body, head ]);
}

// First-day hints: a small note that tells a new player what to do, shown the first
// time each thing happens. Only on day 1, and each hint only once per reign.
// The words and positions live in src/data/hints.json.
import { toNumber } from './colors.js';
import { addPixelParagraph } from './pixelFont.js';
import hintData from '../data/hints.json';
import palette from '../data/palette.json';

// Hints sit over the desk but below full-screen cards (which use depth 50 and up).
const HINT_DEPTH = 45;

// True if hint `id` exists and hasn't been shown yet this reign.
function isNew (run, id)
{
    return Boolean(hintData.hints[id]) && !run.hintsSeen.includes(id);
}

// Shows the first hint in `ids` (keys in hints.json) that the player hasn't seen yet,
// but only on day 1. `scene.run` must be the current run: it remembers which hints were shown.
// Ids that are null or not in hints.json are skipped, so callers can pass maybes.
export function showFirstHint (scene, ids)
{
    const run = scene.run;

    if (!run || run.day !== 1)
    {
        return;
    }

    // A run started before hints existed may not have the list yet, so make it if needed.
    run.hintsSeen = run.hintsSeen || [];

    const id = ids.find((each) => isNew(run, each));

    if (!id)
    {
        return;
    }

    run.hintsSeen.push(id);
    const hint = hintData.hints[id];

    // Only one hint at a time: a new one replaces the old one.
    if (scene.hintNote && scene.hintNote.active)
    {
        scene.tweens.killTweensOf(scene.hintNote);
        scene.hintNote.destroy();
    }

    scene.hintNote = drawHint(scene, hint);

    // Fade it out after a few seconds, then remove it.
    scene.tweens.add({
        targets: scene.hintNote,
        alpha: 0,
        delay: hintData.seconds * 1000,
        duration: 400,
        onComplete: (tween, targets) => targets[0].destroy()
    });
}

// Draws the note: gold words on a dark box with a gold edge. Returns the Container.
// It does not catch taps, so the player can keep playing underneath it.
//   - A hint with 'bottom' (the court) is a slim strip across the screen whose bottom edge
//     is at that y: on the desk front, so it never covers the prisoner or the evidence. Size 2 words.
//   - A hint with 'y' (the siege) is a bigger box centred on that y. Size 3 words.
function drawHint (scene, hint)
{
    const strip = hint.bottom !== undefined;
    const size = strip ? 2 : 3;
    const words = addPixelParagraph(scene, 180, 0, hint.text, palette.gold, size, strip ? 344 : 315);
    const height = words.height + (strip ? 8 : 21);
    const middle = strip ? hint.bottom - height / 2 : hint.y;

    const box = scene.add.rectangle(180, middle, strip ? 360 : 339, height, toNumber(palette.iron));
    box.setStrokeStyle(strip ? 1 : 3, toNumber(palette.gold));

    words.setY(Math.round(middle - words.height / 2));

    const note = scene.add.container(0, 0, [ box, words ]);
    note.setDepth(HINT_DEPTH);
    return note;
}

// Shows hint `id` on day 1, if it hasn't been shown yet this reign.
export function showHint (scene, id)
{
    showFirstHint(scene, [ id ]);
}

// Quickly fades away the hint on screen, if there is one (for example when a seal is
// stamped, so the hint never covers the verdict animation).
export function hideHint (scene)
{
    if (!scene.hintNote || !scene.hintNote.active)
    {
        return;
    }

    scene.tweens.killTweensOf(scene.hintNote);
    scene.tweens.add({
        targets: scene.hintNote,
        alpha: 0,
        duration: 150,
        onComplete: (tween, targets) => targets[0].destroy()
    });
}

// First-day hints: a small note that tells a new player what to do, shown the first
// time each thing happens. Only on day 1, and each hint only once per reign.
// The words and positions live in src/data/hints.json.
import Phaser from 'phaser';
import { addPixelParagraph } from './pixelFont.js';
import hintData from '../data/hints.json';
import palette from '../data/palette.json';

// Turns '#8C1C1C' into 0x8C1C1C, the number form Phaser shapes want.
const toNumber = (hex) => Phaser.Display.Color.HexStringToColor(hex).color;

// Hints sit above the desk but below full-screen cards (which use depth 50 and up).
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
function drawHint (scene, hint)
{
    const words = addPixelParagraph(scene, 135, 0, hint.text, palette.gold, 2, 236);
    const height = words.height + 16;

    const box = scene.add.rectangle(135, hint.y, 254, height, toNumber(palette.iron));
    box.setStrokeStyle(2, toNumber(palette.gold));

    words.setY(Math.round(hint.y - words.height / 2));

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

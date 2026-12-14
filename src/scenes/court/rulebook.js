// The RULEBOOK: the decrees in force (src/data/decrees.json), newest first, each as a small
// picture of right and wrong (a tick and a cross) with one short line.
// The sun keeps moving while the book is open, so reading costs daylight.
import Phaser from 'phaser';
import { activeDecrees, decreeDay } from '../../court/decrees.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText, addPixelParagraph } from '../../ui/pixelFont.js';
import { addIcon } from '../../ui/pixelIcons.js';
import { makeObject } from './evidenceCards.js';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';

// The rulebook lies open on the desk: the book picture is the button, with a small
// RULES under it.
export function createRulebookButton (scene)
{
    const b = LAYOUT.rulebook;

    const book = scene.add.image(b.x, b.y, 'rulebook_open');
    book.setInteractive();
    book.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => openRulebook(scene));

    const label = addPixelText(scene, b.x, b.labelY, 'RULES', palette.gold, 1);

    scene.rulebookButton = scene.add.container(0, 0, [ book, label ]).setDepth(DEPTH.objects);
}

// Opens the rulebook over the court. Tap anywhere to close it.
// Each decree in force is one row: a small picture of the rule (the right object with a
// tick, the wrong one with a cross, from decrees.json 'picture') and one short line
// ('short'). Newest first: today's new decree is at the top, marked NEW in red.
export function openRulebook (scene)
{
    if (scene.rulebook || scene.bigCard || scene.debugMenu || scene.dawnCard)
    {
        return;
    }

    const parts = [];

    // A dark sheet over everything. It catches taps, so the seals can't be used while reading.
    const shade = scene.add.rectangle(180, 320, 360, 640, toNumber(palette.night), 0.9);
    parts.push(shade);

    // Newest first: the decree that came in today is at the top.
    const decrees = activeDecrees(scene.day).slice().reverse();

    // Make each row first (measured from its own top), then size the page to fit them.
    const rows = [];
    let y = 0;

    decrees.forEach((decree) =>
    {
        const isNew = decreeDay(decree) === scene.day && scene.day > 1;
        const row = makeRuleRow(scene, decree, isNew);
        rows.push({ row, y });
        y += row.getData('height') + ROW_GAP;
    });

    const pageHeight = y - ROW_GAP + 52;
    const pageTop = Math.round(320 - pageHeight / 2);

    const page = scene.add.rectangle(180, 320, 344, pageHeight, toNumber(palette.bone));
    page.setStrokeStyle(3, toNumber(palette.brass));
    parts.push(page);

    parts.push(addPixelText(scene, 180, pageTop + 17, 'RULEBOOK', palette.blood, 3));

    // Move each row down onto the page, below the title.
    rows.forEach((entry) =>
    {
        entry.row.setY(pageTop + 38 + entry.y);
        parts.push(entry.row);
    });

    parts.push(addPixelText(scene, 180, pageTop + pageHeight + 14, 'Tap to close', palette.bone, 2));

    scene.rulebook = scene.add.container(0, 0, parts);
    scene.rulebook.setDepth(DEPTH.overlay);

    shade.setInteractive();
    shade.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => closeRulebook(scene));
}

// The space between two rows of the rulebook, in pixels.
const ROW_GAP = 8;

// Where the parts of a row sit across the page: the right picture, the wrong picture, and
// the middle of the short line (and how wide it may be).
const COLUMNS = { right: 46, wrong: 112, textX: 246, textWidth: 172 };

// One rulebook row as a Container whose top edge is at y = 0: the rule's two pictures with
// a tick and a cross under them, and its short line (red with NEW above it if it is new
// today). Its height is kept in its data.
function makeRuleRow (scene, decree, isNew)
{
    const right = makeObject(scene, decree.picture.right, COLUMNS.right, 0, 1);
    const wrong = makeObject(scene, decree.picture.wrong, COLUMNS.wrong, 0, 1);
    const pictureHeight = Math.max(right.getData('height'), wrong.getData('height'));

    // Each picture sits on the row's middle line, with its mark under it.
    right.setY(Math.round(pictureHeight / 2));
    wrong.setY(Math.round(pictureHeight / 2));
    const markY = pictureHeight + 8;
    const tick = addIcon(scene, 'tick', COLUMNS.right, markY, 2);
    const cross = addIcon(scene, 'cross', COLUMNS.wrong, markY, 2);

    const words = addPixelParagraph(scene, COLUMNS.textX, 0, decree.short, isNew ? palette.blood : palette.earth, 2, COLUMNS.textWidth);
    const parts = [ right, wrong, tick, cross, words ];

    const height = Math.max(markY + 7, words.height + (isNew ? 12 : 0));
    let textTop = Math.round((height - words.height) / 2);

    if (isNew)
    {
        parts.push(addPixelText(scene, COLUMNS.textX, Math.max(3, textTop - 3), 'NEW', palette.red, 1));
        textTop = Math.max(textTop, 11);
    }

    words.setY(textTop);

    const row = scene.add.container(0, 0, parts);
    row.setData('height', height);
    return row;
}

export function closeRulebook (scene)
{
    if (scene.rulebook)
    {
        scene.rulebook.destroy();
        scene.rulebook = null;
    }
}

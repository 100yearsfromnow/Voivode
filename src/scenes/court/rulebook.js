// The RULEBOOK: the decrees in force (src/data/decrees.json), newest first.
// The sun keeps moving while the book is open, so reading costs daylight.
import Phaser from 'phaser';
import { activeDecrees, decreeDay } from '../../court/decrees.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText, addPixelParagraph } from '../../ui/pixelFont.js';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';

// A small book on the desk, above the red pot.
export function createRulebookButton (scene)
{
    const b = LAYOUT.rulebook;

    const book = scene.add.rectangle(b.x, b.y, b.width, b.height, toNumber(palette.dusk));
    book.setStrokeStyle(1, toNumber(palette.gold));

    // The spine: a darker strip down the left edge, so it reads as a book.
    const spine = scene.add.rectangle(b.x - b.width / 2 + 3, b.y, 4, b.height - 3, toNumber(palette.sky));

    const top = addPixelText(scene, b.x + 1, b.y - 5, 'RULE', palette.bone, 1);
    const bottom = addPixelText(scene, b.x + 1, b.y + 7, 'BOOK', palette.bone, 1);

    book.setInteractive();
    book.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => openRulebook(scene));

    // The words go in last, so they are drawn on top of the book.
    scene.rulebookButton = scene.add.container(0, 0, [ book, spine, top, bottom ]);
}

// Opens the rulebook over the court. Tap anywhere to close it.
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

    // Lay out the entries from the top, then size the page to fit them.
    const entries = [];
    let y = 0;

    decrees.forEach((decree) =>
    {
        const isNew = decreeDay(decree) === scene.day && scene.day > 1;
        const label = isNew ? `DAY ${decreeDay(decree)}  NEW` : `DAY ${decreeDay(decree)}`;
        const labelText = addPixelText(scene, 180, y, label, isNew ? palette.red : palette.wood, 1);
        const words = addPixelParagraph(scene, 180, y + 13, decree.text, palette.earth, 1, 288);

        entries.push({ labelText, words, y });
        y += 13 + words.height + 13;
    });

    const pageHeight = y + 53;
    const pageTop = 320 - pageHeight / 2;

    const page = scene.add.rectangle(180, 320, 315, pageHeight, toNumber(palette.bone));
    page.setStrokeStyle(3, toNumber(palette.brass));
    parts.push(page);

    parts.push(addPixelText(scene, 180, pageTop + 19, 'RULEBOOK', palette.blood, 3));

    // Move each entry down onto the page, below the title.
    entries.forEach((entry) =>
    {
        entry.labelText.setY(pageTop + 45 + entry.y);
        entry.words.setY(pageTop + 59 + entry.y);
        parts.push(entry.labelText, entry.words);
    });

    parts.push(addPixelText(scene, 180, pageTop + pageHeight + 13, 'Tap to close', palette.bone, 1));

    scene.rulebook = scene.add.container(0, 0, parts);
    scene.rulebook.setDepth(DEPTH.overlay);

    shade.setInteractive();
    shade.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => closeRulebook(scene));
}

export function closeRulebook (scene)
{
    if (scene.rulebook)
    {
        scene.rulebook.destroy();
        scene.rulebook = null;
    }
}

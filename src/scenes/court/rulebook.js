// The RULEBOOK: the decrees in force (src/data/decrees.json), newest first.
// The sun keeps moving while the book is open, so reading costs daylight.
import Phaser from 'phaser';
import { activeDecrees, decreeDay } from '../../court/decrees.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText, addPixelParagraph } from '../../ui/pixelFont.js';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';

// The rulebook lies on the desk: the book picture is the button. Its name sits on a
// dark strip across the book, in two big lines (RULE / BOOK), so it is easy to read.
export function createRulebookButton (scene)
{
    const b = LAYOUT.rulebook;

    const book = scene.add.image(b.x, b.y, 'rulebook');
    book.setInteractive();
    book.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => openRulebook(scene));

    const strip = scene.add.rectangle(b.x, b.y, 54, 36, toNumber(palette.night));
    strip.setStrokeStyle(1, toNumber(palette.gold));
    const top = addPixelText(scene, b.x, b.y - 8, 'RULE', palette.bone, 2);
    const bottom = addPixelText(scene, b.x, b.y + 8, 'BOOK', palette.bone, 2);

    // The words go in last, so they are drawn on top of the book.
    scene.rulebookButton = scene.add.container(0, 0, [ book, strip, top, bottom ]);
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
    // Big text (size 2), so it can be read on a phone. With all 8 decrees in force it
    // still fits on the screen. Today's new decree is red, with NEW above it.
    const entries = [];
    let y = 0;

    decrees.forEach((decree) =>
    {
        const isNew = decreeDay(decree) === scene.day && scene.day > 1;

        if (isNew)
        {
            entries.push({ item: addPixelText(scene, 180, 0, 'NEW', palette.red, 2), y: y + 7 });
            y += 18;
        }

        const words = addPixelParagraph(scene, 180, 0, decree.text, isNew ? palette.blood : palette.earth, 2, 324);
        entries.push({ item: words, y: y });
        y += words.height + 13;
    });

    const pageHeight = y + 42;
    const pageTop = 320 - pageHeight / 2;

    const page = scene.add.rectangle(180, 320, 344, pageHeight, toNumber(palette.bone));
    page.setStrokeStyle(3, toNumber(palette.brass));
    parts.push(page);

    parts.push(addPixelText(scene, 180, pageTop + 17, 'RULEBOOK', palette.blood, 3));

    // Move each entry down onto the page, below the title.
    entries.forEach((entry) =>
    {
        entry.item.setY(pageTop + 36 + entry.y);
        parts.push(entry.item);
    });

    parts.push(addPixelText(scene, 180, pageTop + pageHeight + 14, 'Tap to close', palette.bone, 2));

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

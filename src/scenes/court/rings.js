// The relics Vlad wears, as rings on his left hand (drawn by drawRingsOnHand in
// courtArt.js). Tap a hand to see them all large; tap a ring to read what it does.
import Phaser from 'phaser';
import { ownedRelics } from '../../relics/relics.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText, addPixelParagraph } from '../../ui/pixelFont.js';
import { relicWords } from '../../ui/relicBox.js';
import { showNumbers } from '../../settings.js';
import palette from '../../data/palette.json';
import relicData from '../../data/relics.json';
import { closeCard } from './evidenceCards.js';
import { DEPTH } from './layout.js';

// Vlad's rings are his relics. Tapping either hand opens the rings card. (drawRings is
// called again when relics change; the card reads the relics each time it opens.)
export function drawRings (scene)
{
    if (scene.handsTappable)
    {
        return;
    }

    scene.handsTappable = true;

    [ scene.leftHand, scene.rightHand ].forEach((hand) =>
    {
        hand.setInteractive({ pixelPerfect: true });
        hand.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => openRings(scene));
    });
}

// The rings card: a dark sheet, YOUR RINGS, and one row per ring Vlad wears: the ring,
// large, with the relic's name and one plain line saying what it does. Tap a ring's row to
// read it on its own (with SHOW NUMBERS ON, with the numbers); tap anywhere else to close.
export function openRings (scene)
{
    if (scene.bigCard || scene.rulebook || scene.dawnCard || scene.debugMenu)
    {
        return;
    }

    const owned = ownedRelics(scene.run);
    const shade = scene.add.rectangle(180, 320, 360, 640, toNumber(palette.night), 0.88);
    const parts = [ shade ];
    const rowHeight = 74;
    const listHeight = Math.max(1, owned.length) * rowHeight;
    const top = Math.round(320 - listHeight / 2);

    parts.push(addPixelText(scene, 180, top - 34, 'YOUR RINGS', palette.gold, 3));
    if (showNumbers())
    {
        parts.push(addPixelText(scene, 180, top - 14, `${owned.length} of ${relicData.slots} worn`, palette.bone, 1));
    }

    if (owned.length === 0)
    {
        parts.push(addPixelParagraph(scene, 180, top + 10, 'Bare hands. Win a siege and buy a ring at the Feast.', palette.bone, 2, 280));
    }

    owned.forEach((relic, i) =>
    {
        const y = top + i * rowHeight + rowHeight / 2;

        // The row: a dark box with a gold edge. Tap it to read this ring alone.
        const box = scene.add.rectangle(180, y, 330, rowHeight - 6, toNumber(palette.earth));
        box.setStrokeStyle(2, toNumber(palette.brass));
        box.setInteractive();
        box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () =>
        {
            closeCard(scene);
            openRelic(scene, relic);
        });

        const ring = scene.add.image(50, y, relic.ring);
        const name = addPixelParagraph(scene, 220, 0, relic.name, palette.gold, 2, 240);
        const words = addPixelParagraph(scene, 220, 0, relic.plain, palette.bone, 1, 240);
        const textTop = Math.round(y - (name.height + 5 + words.height) / 2);
        name.setY(textTop);
        words.setY(textTop + name.height + 5);

        parts.push(box, ring, name, words);
    });

    parts.push(addPixelText(scene, 180, top + listHeight + 16, 'Tap a ring to read it', palette.bone, 1));

    scene.bigCard = scene.add.container(0, 0, parts).setDepth(DEPTH.overlay);

    shade.setInteractive();
    shade.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => closeCard(scene));
}

// Shows one ring: the relic's name, big, and one short plain line saying what it does
// (with SHOW NUMBERS ON, its line with the numbers). Tap anywhere to close it.
// Uses the same spot as the big evidence card, so only one can be open at a time.
export function openRelic (scene, relic)
{
    if (scene.bigCard)
    {
        return;
    }

    const shade = scene.add.rectangle(180, 320, 360, 640, toNumber(palette.night), 0.85);
    const ringHeight = scene.textures.get(relic.ring).getSourceImage().height;
    const name = addPixelParagraph(scene, 180, 0, relic.name, palette.gold, 3, 300);
    const words = addPixelParagraph(scene, 180, 0, relicWords(relic), palette.bone, 2, 290);
    const height = ringHeight + name.height + words.height + 52;
    const top = Math.round(320 - height / 2);

    const box = scene.add.rectangle(180, 320, 320, height, toNumber(palette.earth));
    box.setStrokeStyle(2, toNumber(palette.gold));
    const ring = scene.add.image(180, top + 12, relic.ring).setOrigin(0.5, 0);
    name.setY(top + 12 + ringHeight + 12);
    words.setY(top + 12 + ringHeight + 12 + name.height + 12);

    const hint = addPixelText(scene, 180, top + height + 18, 'Tap to close', palette.bone, 2);

    scene.bigCard = scene.add.container(0, 0, [ shade, box, ring, name, words, hint ]);
    scene.bigCard.setDepth(DEPTH.overlay);

    shade.setInteractive();
    shade.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => closeCard(scene));
}

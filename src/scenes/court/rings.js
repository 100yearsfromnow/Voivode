// The relics Vlad wears, as rings on his hands. Tap a hand to see them all; tap a ring
// to read what it does.
import Phaser from 'phaser';
import { ownedRelics } from '../../relics/relics.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import { addRelicBox } from '../../ui/relicBox.js';
import palette from '../../data/palette.json';
import relicData from '../../data/relics.json';
import { closeCard } from './evidenceCards.js';
import { DEPTH } from './layout.js';

// Vlad's rings are his relics. Tapping either hand opens the rings card: the 5 ring
// slots, worn ones gold with their short name, empty ones dark. Tap a worn ring there to
// read what it does. (drawRings is called again when relics change; the card reads the
// relics each time it opens, so there is nothing to redraw on the desk.)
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

// The rings card: a dark sheet, RINGS, and the 5 slots in a row. Tap a worn ring to
// read it; tap anywhere else to close.
export function openRings (scene)
{
    if (scene.bigCard || scene.rulebook || scene.dawnCard || scene.debugMenu)
    {
        return;
    }

    const owned = ownedRelics(scene.run);
    const shade = scene.add.rectangle(180, 320, 360, 640, toNumber(palette.night), 0.85);
    const parts = [ shade ];

    parts.push(addPixelText(scene, 180, 250, 'YOUR RINGS', palette.gold, 3));
    parts.push(addPixelText(scene, 180, 274, `${owned.length} of ${relicData.slots} worn`, palette.bone, 1));

    for (let i = 0; i < relicData.slots; i++)
    {
        const x = 180 + (i - (relicData.slots - 1) / 2) * 60;
        const y = 320;
        const relic = owned[i];
        const ring = scene.add.circle(x, y, 24, toNumber(palette.earth));
        parts.push(ring);

        if (relic)
        {
            ring.setStrokeStyle(4, toNumber(palette.gold));
            ring.setInteractive();
            ring.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () =>
            {
                closeCard(scene);
                openRelic(scene, relic);
            });
            parts.push(addPixelText(scene, x, y, relic.short, palette.gold, 1));
        }
        else
        {
            ring.setStrokeStyle(1, toNumber(palette.wood));
        }
    }

    parts.push(addPixelText(scene, 180, 372, 'Tap a ring to read it', palette.bone, 1));

    scene.bigCard = scene.add.container(0, 0, parts).setDepth(DEPTH.overlay);

    shade.setInteractive();
    shade.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => closeCard(scene));
}

// Shows one relic's box in the middle of the screen. Tap anywhere to close it.
// Uses the same spot as the big evidence card, so only one can be open at a time.
export function openRelic (scene, relic)
{
    if (scene.bigCard)
    {
        return;
    }

    const shade = scene.add.rectangle(180, 320, 360, 640, toNumber(palette.night), 0.85);
    const box = addRelicBox(scene, 180, 320, 320, relic);
    const hint = addPixelText(scene, 180, 372, 'Tap to close', palette.bone, 2);

    scene.bigCard = scene.add.container(0, 0, [ shade, box, hint ]);
    scene.bigCard.setDepth(DEPTH.overlay);

    shade.setInteractive();
    shade.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => closeCard(scene));
}

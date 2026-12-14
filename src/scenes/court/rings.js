// The 5 ring slots beside the warrant (3 on top, 2 below): the relics Vlad wears.
// They sit clear of Vlad's resting hands, so neither hides the other.
// Tap a worn ring to read what it does.
import Phaser from 'phaser';
import { ownedRelics } from '../../relics/relics.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import { addRelicBox } from '../../ui/relicBox.js';
import palette from '../../data/palette.json';
import relicData from '../../data/relics.json';
import { closeCard } from './evidenceCards.js';
import { LAYOUT, DEPTH } from './layout.js';

// 5 ring slots (LAYOUT.rings.spots). A worn relic shows as a gold ring with its short name;
// an empty slot is a dark ring. Tap a worn ring to read what it does.
export function drawRings (scene)
{
    if (scene.rings)
    {
        scene.rings.destroy();
    }

    const r = LAYOUT.rings;
    const owned = ownedRelics(scene.run);

    scene.rings = scene.add.container(0, 0);
    scene.rings.setDepth(DEPTH.rings);

    for (let i = 0; i < relicData.slots; i++)
    {
        const [ x, y ] = r.spots[i];
        const relic = owned[i];
        const ring = scene.add.circle(x, y, r.radius, toNumber(palette.earth));

        if (relic)
        {
            ring.setStrokeStyle(3, toNumber(palette.gold));
            ring.setInteractive();
            ring.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => openRelic(scene, relic));
            scene.rings.add([ ring, addPixelText(scene, x, y, relic.short, palette.gold, 1) ]);
        }
        else
        {
            ring.setStrokeStyle(1, toNumber(palette.wood));
            scene.rings.add(ring);
        }
    }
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

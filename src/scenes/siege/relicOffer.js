// After a won siege: up to 3 relics are offered. Tap one to wear it, or SKIP.
// With all rings full, taking one first asks which ring to give up.
import { ownedRelics, ringsAreFull, pickOffer } from '../../relics/relics.js';
import { addButton } from '../../ui/button.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import { addRelicBox, RELIC_BOX_HEIGHT } from '../../ui/relicBox.js';
import palette from '../../data/palette.json';
import { DEPTH } from './layout.js';

// Offers up to 3 random relics Vlad doesn't own yet. Tap one to take it, or SKIP.
// With all 5 rings full, taking one first asks which ring to give up.
// `onDone` runs once the offer is closed, whatever was chosen.
export function offerRelics (scene, onDone)
{
    const offer = pickOffer(scene.run);

    if (offer.length === 0)
    {
        onDone();
        return;
    }

    showOffer(scene, offer, onDone);
}

// Shows the offered relics as boxes, one under another.
export function showOffer (scene, offer, onDone)
{
    openRelicPanel(scene, 'CHOOSE A RING');

    offer.forEach((relic, index) =>
    {
        const y = 173 + index * (RELIC_BOX_HEIGHT + 13);
        scene.relicPanel.add(addRelicBox(scene, 180, y, 320, relic, () => takeRelic(scene, relic, offer, onDone)));
    });

    scene.relicPanel.add(addButton(scene, 180, 440, 'SKIP', () => closeRelicPanel(scene, onDone), 1));
}

// Opens a dark panel over the siege with a title. Parts are added to scene.relicPanel.
export function openRelicPanel (scene, title)
{
    closeRelicPanel(scene);

    // A dark sheet over everything. It also catches taps, so nothing behind it can be touched.
    const shade = scene.add.rectangle(180, 320, 360, 640, toNumber(palette.night));
    shade.setInteractive();

    const heading = addPixelText(scene, 180, 107, title, palette.gold, 3);

    scene.relicPanel = scene.add.container(0, 0, [ shade, heading ]);
    scene.relicPanel.setDepth(DEPTH.relicOffer);
}

// Removes the relic panel (if any), then runs `onDone` (if given).
export function closeRelicPanel (scene, onDone)
{
    if (scene.relicPanel)
    {
        scene.relicPanel.destroy();
        scene.relicPanel = null;
    }

    if (onDone)
    {
        onDone();
    }
}

// The player tapped a relic: wear it in a free ring, or pick a ring to replace.
export function takeRelic (scene, relic, offer, onDone)
{
    if (ringsAreFull(scene.run))
    {
        chooseRingToReplace(scene, relic, offer, onDone);
        return;
    }

    scene.run.relics.push(relic.id);
    closeRelicPanel(scene, onDone);
}

// All rings are full: show the 5 owned relics. Tapping one swaps it for the new relic.
// BACK goes back to the same offer, in case the player changes their mind.
export function chooseRingToReplace (scene, relic, offer, onDone)
{
    openRelicPanel(scene, 'REPLACE A RING');

    scene.relicPanel.add(addPixelText(scene, 180, 131, `FOR: ${relic.name}`, palette.bone, 1));

    ownedRelics(scene.run).forEach((owned, index) =>
    {
        const y = 181 + index * (RELIC_BOX_HEIGHT + 8);

        scene.relicPanel.add(addRelicBox(scene, 180, y, 320, owned, () =>
        {
            scene.run.relics[index] = relic.id;
            closeRelicPanel(scene, onDone);
        }));
    });

    scene.relicPanel.add(addButton(scene, 180, 549, 'BACK', () => showOffer(scene, offer, onDone), 1));
}

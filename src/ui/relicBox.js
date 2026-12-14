// Greybox relic card: a plain box with the relic's name and what it does. No art yet.
// Used by the relic offer after a siege, the ring list in the court, and the debug menu.
import Phaser from 'phaser';
import { toNumber } from './colors.js';
import { addPixelText, addPixelParagraph } from './pixelFont.js';
import { showNumbers } from '../settings.js';
import palette from '../data/palette.json';

// How tall one relic box is, so callers can stack them.
export const RELIC_BOX_HEIGHT = 61;

// What a relic does, in words: its 'plain' line without numbers (SHOW NUMBERS OFF, the
// default), or its 'text' with them (SHOW NUMBERS ON). From src/data/relics.json.
export function relicWords (relic)
{
    return showNumbers() ? relic.text : (relic.plain ?? relic.text);
}

// Adds a relic box centred on (x, y), `width` pixels wide.
//   relic: one entry from src/data/relics.json
//   onTap: runs when the box is tapped (leave it out for a box that can't be tapped)
// Returns a Container, so the box can be moved or destroyed as one piece.
export function addRelicBox (scene, x, y, width, relic, onTap)
{
    const top = -RELIC_BOX_HEIGHT / 2;

    const box = scene.add.rectangle(0, 0, width, RELIC_BOX_HEIGHT, toNumber(palette.earth));
    box.setStrokeStyle(1, toNumber(palette.brass));

    const name = addPixelText(scene, 0, top + 13, relic.name, palette.gold, 1);
    const text = addPixelParagraph(scene, 0, top + 27, relicWords(relic), palette.bone, 1, width - 16);

    const container = scene.add.container(x, y, [ box, name, text ]);

    if (onTap)
    {
        box.setInteractive();
        box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => onTap(relic));
    }

    return container;
}

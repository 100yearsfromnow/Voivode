// Greybox relic card: a plain box with the relic's name and what it does. No art yet.
// Used by the relic offer after a siege, the ring list in the court, and the debug menu.
import Phaser from 'phaser';
import { addPixelText, addPixelParagraph } from './pixelFont.js';
import palette from '../data/palette.json';

// Turns '#8C1C1C' into 0x8C1C1C, the number form Phaser shapes want.
const toNumber = (hex) => Phaser.Display.Color.HexStringToColor(hex).color;

// How tall one relic box is, so callers can stack them.
export const RELIC_BOX_HEIGHT = 46;

// Adds a relic box centred on (x, y), `width` pixels wide.
//   relic: one entry from src/data/relics.json
//   onTap: runs when the box is tapped (leave it out for a box that can't be tapped)
// Returns a Container, so the box can be moved or destroyed as one piece.
export function addRelicBox (scene, x, y, width, relic, onTap)
{
    const top = -RELIC_BOX_HEIGHT / 2;

    const box = scene.add.rectangle(0, 0, width, RELIC_BOX_HEIGHT, toNumber(palette.earth));
    box.setStrokeStyle(1, toNumber(palette.brass));

    const name = addPixelText(scene, 0, top + 10, relic.name, palette.gold, 1);
    const text = addPixelParagraph(scene, 0, top + 20, relic.text, palette.bone, 1, width - 12);

    const container = scene.add.container(x, y, [ box, name, text ]);

    if (onTap)
    {
        box.setInteractive();
        box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => onTap(relic));
    }

    return container;
}

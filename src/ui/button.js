// A simple tappable button: a coloured box with a pixel-text label.
import Phaser from 'phaser';
import { addPixelText } from './pixelFont.js';
import palette from '../data/palette.json';

// Turns '#8C1C1C' into 0x8C1C1C, the number form Phaser shapes want.
const toNumber = (hex) => Phaser.Display.Color.HexStringToColor(hex).color;

// Adds a button centred on (x, y). `onTap` runs when the player lifts their finger on it.
// `size` is the text size: 2 (the default) for big buttons, 1 for small ones such as in the debug menu.
// Returns a Container, so the button can be moved or destroyed as one piece.
export function addButton (scene, x, y, label, onTap, size = 2)
{
    // Size the box to fit the label: 6 pixels per letter at text size 1 (12 at size 2), plus padding.
    const width = label.length * 6 * size + 12 * size;
    const height = size === 1 ? 20 : 30;

    const box = scene.add.rectangle(0, 0, width, height, toNumber(palette.blood));
    box.setStrokeStyle(2, toNumber(palette.gold));

    const text = addPixelText(scene, 0, 0, label, palette.bone, size);

    const button = scene.add.container(x, y, [ box, text ]);

    box.setInteractive();
    box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onTap);

    return button;
}

// A simple tappable button: a coloured box with a pixel-text label.
import Phaser from 'phaser';
import { addPixelText } from './pixelFont.js';
import palette from '../data/palette.json';

// Turns '#8C1C1C' into 0x8C1C1C, the number form Phaser shapes want.
const toNumber = (hex) => Phaser.Display.Color.HexStringToColor(hex).color;

// Adds a button centred on (x, y). `onTap` runs when the player lifts their finger on it.
// Returns a Container, so the button can be moved or destroyed as one piece.
export function addButton (scene, x, y, label, onTap)
{
    // Size the box to fit the label: 12 pixels per letter at text size 2, plus some padding.
    const width = label.length * 12 + 24;
    const height = 30;

    const box = scene.add.rectangle(0, 0, width, height, toNumber(palette.blood));
    box.setStrokeStyle(2, toNumber(palette.gold));

    const text = addPixelText(scene, 0, 0, label, palette.bone, 2);

    const button = scene.add.container(x, y, [ box, text ]);

    box.setInteractive();
    box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onTap);

    return button;
}

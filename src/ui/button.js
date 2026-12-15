// A simple tappable button: a coloured box with a pixel-text label.
import Phaser from 'phaser';
import { toNumber } from './colors.js';
import { addPixelText } from './pixelFont.js';
import palette from '../data/palette.json';
import { fire } from '../game/gameEvents.js';

// Adds a button centred on (x, y). `onTap` runs when the player lifts their finger on it.
// `size` is the text size: 2 (the default) for big buttons, 1 for small ones such as in the debug menu.
// Returns a Container, so the button can be moved or destroyed as one piece.
export function addButton (scene, x, y, label, onTap, size = 3)
{
    // Size the box to fit the label: 6 pixels per letter at text size 1 (12 at size 2), plus padding.
    const width = label.length * 6 * size + 12 * size;
    const height = size === 1 ? 27 : 40;

    const box = scene.add.rectangle(0, 0, width, height, toNumber(palette.blood));
    box.setStrokeStyle(3, toNumber(palette.gold));

    const text = addPixelText(scene, 0, 0, label, palette.bone, size);

    const button = scene.add.container(x, y, [ box, text ]);

    box.setInteractive();
    box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (...args) =>
    {
        onTap(...args);
        fire(scene, 'click');   // after: switching sound on is heard at once
    });

    return button;
}

// A button drawn on one of the painted plaques (menu_pieces.png, such as 'button_red'):
// the plaque picture centred on (x, y) with the label in the middle of its panel (a little
// below the picture's middle, as the eagle sits on top). `textDrop` moves the label down.
export function addPlaqueButton (scene, x, y, picture, label, onTap, size = 3, textDrop = 6)
{
    const plaque = scene.add.image(0, 0, picture);
    const text = addPixelText(scene, 0, textDrop, label, palette.bone, size);
    const button = scene.add.container(x, y, [ plaque, text ]);

    plaque.setInteractive();
    plaque.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (...args) =>
    {
        onTap(...args);
        fire(scene, 'click');   // after: switching sound on is heard at once
    });

    return button;
}

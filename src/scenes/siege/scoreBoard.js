// The siege's score board: the CHIPS and MULT boxes, the SCORE, and the bar that fills
// against the army's STRENGTH. The numbers that change are kept in scene.numbers,
// so each new value replaces the old one.
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import palette from '../../data/palette.json';
import siegeRules from '../../data/siege.json';
import { LAYOUT } from './layout.js';

// Shows a number (or short text) at a spot, replacing whatever was shown there before.
//   name: which spot, e.g. 'chips' or 'score'
export function showNumber (scene, name, x, y, value, color, size)
{
    if (scene.numbers[name])
    {
        scene.numbers[name].destroy();
    }

    scene.numbers[name] = addPixelText(scene, x, y, String(value), color, size);
    return scene.numbers[name];
}

// Writes a Mult nicely: 3 stays "3", 1.5 stays "1.5", 4.5000001 becomes "4.5".
export function formatMult (scene, mult)
{
    return String(Math.round(mult * 100) / 100);
}

// Two boxes side by side: CHIPS (blue) x MULT (red), like a sum waiting to happen.
export function createScoreBoxes (scene)
{
    const chips = LAYOUT.chipsBox;
    const mult = LAYOUT.multBox;

    const chipsFrame = scene.add.rectangle(chips.x, chips.y, 139, 59, toNumber(palette.sky));
    chipsFrame.setStrokeStyle(1, toNumber(palette.brass));
    addPixelText(scene, chips.x, chips.y - 17, 'CHIPS', palette.bone, 1);

    const multFrame = scene.add.rectangle(mult.x, mult.y, 139, 59, toNumber(palette.blood));
    multFrame.setStrokeStyle(1, toNumber(palette.brass));
    addPixelText(scene, mult.x, mult.y - 17, 'MULT', palette.bone, 1);

    addPixelText(scene, 180, chips.y, 'X', palette.gold, 3);

    showChips(scene, 0);
    showMult(scene, siegeRules.startMult);
}

export function showChips (scene, value)
{
    showNumber(scene, 'chips', LAYOUT.chipsBox.x, LAYOUT.chipsBox.y + 7, value, palette.gold, 3);
}

export function showMult (scene, value, size = 3)
{
    return showNumber(scene, 'mult', LAYOUT.multBox.x, LAYOUT.multBox.y + 7, formatMult(scene, value), palette.gold, size);
}

// The bar that fills as the score climbs. Full means the army's Resolve is beaten.
export function createBar (scene)
{
    const left = 180 - LAYOUT.barWidth / 2;

    addPixelText(scene, 180, LAYOUT.scoreY - 25, 'SCORE', palette.brass, 1);
    showScore(scene, 0);

    // The dark groove behind the bar.
    const groove = scene.add.rectangle(180, LAYOUT.barY, LAYOUT.barWidth, 13, toNumber(palette.earth));
    groove.setStrokeStyle(1, toNumber(palette.brass));

    // The bar itself. Its origin is its left edge, so it grows to the right.
    scene.bar = scene.add.rectangle(left, LAYOUT.barY, 0, 13, toNumber(palette.red));
    scene.bar.setOrigin(0, 0.5);

    addPixelText(scene, left, LAYOUT.barY + 17, '0', palette.bone, 1).setOrigin(0, 0.5);
    addPixelText(scene, left + LAYOUT.barWidth, LAYOUT.barY + 17, String(scene.resolve), palette.bone, 1).setOrigin(1, 0.5);
}

export function showScore (scene, value)
{
    showNumber(scene, 'score', 180, LAYOUT.scoreY, value, palette.gold, 4);
}

// Fills the bar to match `score`. It turns gold once the Resolve is beaten.
export function drawBar (scene, score)
{
    const fraction = Math.min(1, score / scene.resolve);

    // Whole pixels only, to keep the pixel-art look.
    scene.bar.setSize(Math.round(LAYOUT.barWidth * fraction), 13);
    scene.bar.setFillStyle(toNumber(fraction >= 1 ? palette.gold : palette.red));
}

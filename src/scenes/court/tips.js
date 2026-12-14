// Small notes that show for a moment when you tap something on the desk: the chalice
// ("BLOODLUST 3"), the coins ("GOLD 9"), the hourglass, the stakes or the army.
// The court shows information as objects; their words only come when you ask for them.
// Only one note shows at a time. It does not catch taps, so play carries on under it.
import { toNumber } from '../../ui/colors.js';
import { addPixelParagraph } from '../../ui/pixelFont.js';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import { DEPTH } from './layout.js';

// How wide a note may be, in game pixels.
const MOST_WIDTH = 200;

// Shows `text` in a small dark box with a gold edge, centred near (x, y) but kept on the
// screen. It fades away after tipSeconds (court.json).
export function showTip (scene, x, y, text)
{
    if (scene.tip && scene.tip.active)
    {
        scene.tweens.killTweensOf(scene.tip);
        scene.tip.destroy();
    }

    const words = addPixelParagraph(scene, 0, 0, text, palette.gold, 2, MOST_WIDTH - 10);
    const widest = Math.max(...words.list.map((line) => line.displayWidth));
    const width = Math.min(MOST_WIDTH, widest + 12);
    const height = words.height + 10;

    // Keep the whole box on the screen.
    const middleX = Math.round(Math.min(360 - width / 2 - 2, Math.max(width / 2 + 2, x)));
    const middleY = Math.round(Math.min(638 - height / 2, Math.max(height / 2 + 26, y)));

    const box = scene.add.rectangle(middleX, middleY, width, height, toNumber(palette.night));
    box.setStrokeStyle(1, toNumber(palette.gold));
    words.setPosition(middleX, Math.round(middleY - words.height / 2));

    scene.tip = scene.add.container(0, 0, [ box, words ]).setDepth(DEPTH.tip);

    scene.tweens.add({
        targets: scene.tip,
        alpha: 0,
        delay: rules.tipSeconds * 1000,
        duration: 300,
        onComplete: (tween, targets) => targets[0].destroy()
    });
}

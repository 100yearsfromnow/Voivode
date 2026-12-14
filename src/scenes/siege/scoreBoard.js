// SHOW NUMBERS ON only: the siege's sums in small words under the army's name, as the soldiers
// run: "120 CHIPS X 3 MULT" and "SCORE 360 / 290" (the army's STRENGTH after the slash).
// With SHOW NUMBERS OFF nothing is drawn: the soldiers on the hill show it all.
import { addPixelText } from '../../ui/pixelFont.js';
import { showNumbers } from '../../settings.js';
import palette from '../../data/palette.json';
import { LAYOUT } from './layout.js';

// Writes a Mult nicely: 3 stays "3", 1.5 stays "1.5", 4.5000001 becomes "4.5".
export function formatMult (mult)
{
    return String(Math.round(mult * 100) / 100);
}

// Shows the sums so far (with SHOW NUMBERS ON), replacing the last ones.
export function showSums (scene, chips, mult)
{
    if (!showNumbers())
    {
        return;
    }

    if (scene.sums)
    {
        scene.sums.forEach((words) => words.destroy());
    }

    const score = Math.floor(chips * mult);
    scene.sums = [
        addPixelText(scene, 180, LAYOUT.scoreY - 12, `${chips} CHIPS X ${formatMult(mult)} MULT`, palette.bone, 1),
        addPixelText(scene, 180, LAYOUT.scoreY, `SCORE ${score} / ${scene.resolve}`, score >= scene.resolve ? palette.gold : palette.fire, 1)
    ];
}

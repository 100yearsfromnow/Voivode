// A compact, readable summary of the reign. Keep a small ceremonial stake/skull
// illustration but report the actual values, even when they exceed the old display cap.
import { royalText, royalPanel, ink } from '../../ui/royalUI.js';
import { pixelPicture } from '../../ui/pixelPicture.js';
import ending from '../../data/ending.json';

export function drawTally (scene, run, depth)
{
    // A compact 2 x 2 tally, so the lifetime forest (src/scenes/end/forestPanel.js) fits below.
    const panel = royalPanel(scene, 180, 87, 320, 150);
    panel.setDepth(depth);
    royalText(scene, 180, 30, 'THE END OF YOUR REIGN', { size: 19, color: ink.gold }).setDepth(depth + 1);
    const cells = [
        { label: 'Days survived', value: Math.max(0, run.day - 1) },
        { label: 'Condemned', value: run.impaled ?? 0 },
        { label: 'Spared', value: run.spared ?? 0 },
        { label: 'Wrongful verdicts', value: run.wrongfulVerdicts ?? 0 }
    ];
    cells.forEach(({ label, value }, i) =>
    {
        const x = i % 2 === 0 ? 103 : 257;
        const y = 76 + Math.floor(i / 2) * 54;
        royalPanel(scene, x, y, 146, 47, { fill: '#2c1d19', corners: false }).setDepth(depth + 0.5);
        royalText(scene, x, y - 7, String(value), { size: 22, maxWidth: 130, color: ink.gold }).setDepth(depth + 1);
        royalText(scene, x, y + 13, label, { size: 11, maxWidth: 136, bold: false, color: ink.ivory }).setDepth(depth + 1);
    });
}

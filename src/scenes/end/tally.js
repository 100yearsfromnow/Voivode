// A compact, readable summary of the reign. Keep a small ceremonial stake/skull
// illustration but report the actual values, even when they exceed the old display cap.
import { royalText, royalPanel, ink } from '../../ui/royalUI.js';
import { pixelPicture } from '../../ui/pixelPicture.js';
import ending from '../../data/ending.json';

export function drawTally (scene, run, depth)
{
    const panel = royalPanel(scene, 180, 162, 320, 284);
    panel.setDepth(depth);
    royalText(scene, 180, 47, 'THE END OF YOUR REIGN', { size: 19, color: ink.gold }).setDepth(depth + 1);
    const rows = [
        { label: 'Days survived', value: Math.max(0, run.day - 1) },
        { label: 'Prisoners condemned', value: run.impaled ?? 0 },
        { label: 'Subjects spared', value: run.spared ?? 0 },
        { label: 'Wrongful verdicts', value: run.wrongfulVerdicts ?? 0 }
    ];
    rows.forEach(({ label, value }, i) =>
    {
        const y = 93 + i * 58;
        const cell = royalPanel(scene, 180, y, 288, 49, { fill: '#2c1d19', corners: false });
        cell.setDepth(depth + 0.5);
        royalText(scene, 113, y, label, { size: 16, maxWidth: 164, bold: false, color: ink.ivory }).setDepth(depth + 1);
        royalText(scene, 274, y, String(value), { size: 25, maxWidth: 80, color: ink.gold }).setDepth(depth + 1);
    });
}

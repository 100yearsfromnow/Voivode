// The end of a run: a big title, a summary card of the reign, and RESTART.
import { addButton } from '../../ui/button.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText, addPixelParagraph } from '../../ui/pixelFont.js';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';

// The end of a run: a big title, then a summary card and a RESTART button.
//   title:    the big words, e.g. THE ARMY BREAKS THROUGH
//   subtitle: smaller second line, or null
//   daysSurvived: shown on the card
export async function showEnding (scene, title, subtitle, color, daysSurvived)
{
    const parts = [];

    // A dark sheet over everything. It also catches taps, so nothing behind it can be touched.
    const shade = scene.add.rectangle(135, 240, 270, 480, toNumber(palette.night));
    shade.setInteractive();
    parts.push(shade);

    parts.push(addPixelParagraph(scene, 135, 70, title, color, 2, 250));

    if (subtitle)
    {
        parts.push(addPixelText(scene, 135, 130, subtitle, palette.gold, 3));
    }

    const ending = scene.add.container(0, 0, parts);
    ending.setDepth(DEPTH.ending);

    await scene.wait(1200);

    ending.add(makeSummaryCard(scene, daysSurvived));

    // A fresh run: passing {} means the court starts a new reign from day 1.
    ending.add(addButton(scene, 135, LAYOUT.buttonY, 'RESTART', () => scene.scene.start('Story')));
}

// The summary card: how the reign went, one line per number.
export function makeSummaryCard (scene, daysSurvived)
{
    const stats = scene.run.stats;
    const top = 180;
    const parts = [];

    const card = scene.add.rectangle(135, top + 80, 230, 170, toNumber(palette.bone));
    card.setStrokeStyle(2, toNumber(palette.brass));
    parts.push(card);

    parts.push(addPixelText(scene, 135, top + 14, 'YOUR REIGN', palette.blood, 2));

    const rows = [
        [ 'DAYS SURVIVED', daysSurvived ],
        [ 'PRISONERS IMPALED', stats.impaled ],
        [ 'INNOCENTS IMPALED', stats.innocentsImpaled ]
    ];

    rows.forEach(([ label, value ], index) =>
    {
        const y = top + 42 + index * 18;
        parts.push(addPixelText(scene, 32, y, label, palette.earth, 1).setOrigin(0, 0.5));
        parts.push(addPixelText(scene, 238, y, String(value), palette.blood, 2).setOrigin(1, 0.5));
    });

    const best = stats.bestCombo ? stats.bestCombo.name : 'None';
    parts.push(addPixelText(scene, 135, top + 106, 'BEST COMBO', palette.earth, 1));
    // A long combo name wraps onto two lines so it stays on the card.
    parts.push(addPixelParagraph(scene, 135, top + 118, best, palette.blood, 2, 210));

    return parts;
}

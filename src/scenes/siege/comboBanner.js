// The banner across the middle of the siege when a combo (or a scoring relic, or a bonus
// from today's news) fires, and what it does to Chips and Mult.
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import palette from '../../data/palette.json';
import siegeRules from '../../data/siege.json';
import { LAYOUT, DEPTH } from './layout.js';
import { showChips, showMult } from './scoreBoard.js';

// Step 2: one combo (or scoring relic, or bonus from today's news) as a banner across the
// middle, then its effect on Chips and Mult. Combos get a gold banner, relics a
// bone-coloured one, news bonuses an orange one.
export async function showCombo (scene, step)
{
    const combo = step.combo;
    let color = palette.gold;

    if (combo.isRelic)
    {
        color = palette.bone;
    }
    else if (combo.isNews)
    {
        color = palette.fire;
    }


    const box = scene.add.rectangle(180, LAYOUT.bannerY, 339, 75, toNumber(color));
    box.setStrokeStyle(3, toNumber(palette.blood));

    const name = addPixelText(scene, 180, LAYOUT.bannerY - 17, combo.name, palette.night, 3);
    const effect = addPixelText(scene, 180, LAYOUT.bannerY + 8, describeEffect(scene, combo.effect), palette.blood, 1);
    const note = addPixelText(scene, 180, LAYOUT.bannerY + 24, combo.description, palette.earth, 1);

    const banner = scene.add.container(0, 0, [ box, name, effect, note ]);
    banner.setDepth(DEPTH.banner);

    showChips(scene, step.chipsAfter);
    showMult(scene, step.multAfter);
    if (!combo.isRelic && !combo.isNews)
    {
        rememberBestCombo(scene, combo, step.gain);
    }

    await scene.wait(siegeRules.timing.comboBanner);
    banner.destroy();
}

// Turns a combo's effect into words, e.g. "+40 CHIPS  X2 MULT  -1 LOYALTY".
export function describeEffect (scene, effect)
{
    const parts = [];

    if (effect.chips)
    {
        parts.push(`+${effect.chips} CHIPS`);
    }
    if (effect.addMult)
    {
        parts.push(`+${effect.addMult} MULT`);
    }
    if (effect.timesMult)
    {
        parts.push(`X${effect.timesMult} MULT`);
    }
    if (effect.loyalty)
    {
        const sign = effect.loyalty > 0 ? '+' : '';
        parts.push(`${sign}${effect.loyalty} LOYALTY`);
    }

    return parts.join('  ');
}

// Keeps the combo that added the most score in one go, for the summary card.
export function rememberBestCombo (scene, combo, gain)
{
    const best = scene.run.stats.bestCombo;

    if (!best || gain > best.gain)
    {
        scene.run.stats.bestCombo = { name: combo.name, gain: gain };
    }
}

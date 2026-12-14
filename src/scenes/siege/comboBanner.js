// The banner across the middle of the siege when a combo (or a scoring relic, or a bonus
// from today's news) fires, and what it does to Chips and Mult.
import { isRealCombo } from '../../siege/scoreSiege.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import palette from '../../data/palette.json';
import siegeRules from '../../data/siege.json';
import { LAYOUT, DEPTH } from './layout.js';
import { showChips, showMult } from './scoreBoard.js';

// Step 2: one combo (or scoring relic, or bonus from today's news) as a banner across the
// middle, then its effect on Chips and Mult. Combos get a gold banner, relics a
// bone-coloured one, news bonuses an orange one, bloodlust banners a blood-red one.
export async function showCombo (scene, step)
{
    const combo = step.combo;
    const colors = bannerColors(combo);

    const box = scene.add.rectangle(180, LAYOUT.bannerY, 339, 75, toNumber(colors.box));
    box.setStrokeStyle(3, toNumber(colors.edge));

    // Long names (FOREST OF THE DAMNED) are written a size smaller, so they fit the banner.
    const nameSize = combo.name.length * 6 * 3 > 330 ? 2 : 3;
    const name = addPixelText(scene, 180, LAYOUT.bannerY - 17, combo.name, colors.name, nameSize);
    // A real combo also wins Grip (gripPerCombo in siege.json), but a whole night wins at
    // most maxGripGain, so the banner leaves it out: the Grip won is shown once, at the end.
    // A combo's own Grip (Clean Streets: -1) is still shown.
    const isCombo = isRealCombo(combo);
    const words = describeEffect(scene, combo.effect);
    const effect = addPixelText(scene, 180, LAYOUT.bannerY + 8, words, colors.effect, 1);
    const note = addPixelText(scene, 180, LAYOUT.bannerY + 24, combo.description, colors.note, 1);

    const banner = scene.add.container(0, 0, [ box, name, effect, note ]);
    banner.setDepth(DEPTH.banner);

    showChips(scene, step.chipsAfter);
    showMult(scene, step.multAfter);
    if (isCombo)
    {
        rememberBestCombo(scene, combo, step.gain);
    }

    await scene.wait(siegeRules.timing.comboBanner);
    banner.destroy();
}

// The banner's colours: the box, its edge, the name, the effect line and the small note.
function bannerColors (combo)
{
    if (combo.isStreak)
    {
        return { box: palette.blood, edge: palette.red, name: palette.bone, effect: palette.gold, note: palette.bone };
    }

    let box = palette.gold;

    if (combo.isRelic)
    {
        box = palette.bone;
    }
    else if (combo.isNews)
    {
        box = palette.fire;
    }

    return { box, edge: palette.blood, name: palette.night, effect: palette.blood, note: palette.earth };
}

// Turns a combo's effect into words, e.g. "+40 CHIPS  X2 MULT  +1 GRIP".
// `gripGain` is Grip the combo gives on top of its own 'grip' (the +1 every combo gives).
export function describeEffect (scene, effect, gripGain = 0)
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
    const grip = (effect.grip ?? 0) + gripGain;
    if (grip)
    {
        const sign = grip > 0 ? '+' : '';
        parts.push(`${sign}${grip} GRIP`);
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

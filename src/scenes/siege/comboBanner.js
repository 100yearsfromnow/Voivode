// The banner across the middle of the siege when a combo (or a scoring relic, or a bonus
// from today's news, or a bloodlust banner) fires: its name and what made it fire. With
// SHOW NUMBERS ON it also says what it does to Chips and Mult. SiegeScene scares off a
// group of soldiers as it lands.
import { isRealCombo } from '../../siege/scoreSiege.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import { showNumbers } from '../../settings.js';
import palette from '../../data/palette.json';
import siegeRules from '../../data/siege.json';
import { LAYOUT, DEPTH } from './layout.js';
import { showSums } from './scoreBoard.js';

// One combo (or scoring relic, or bonus from today's news) as a banner across the middle.
// Combos get a gold banner, relics a bone-coloured one, news bonuses an orange one,
// bloodlust banners a blood-red one. `onLand` runs as the banner appears (the soldiers
// run); the promise ends when the banner goes.
export async function showCombo (scene, step, onLand)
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
    const parts = [ box, name ];

    // What it does, in numbers: only with SHOW NUMBERS ON. What made it fire: always.
    if (showNumbers())
    {
        parts.push(addPixelText(scene, 180, LAYOUT.bannerY + 8, describeEffect(scene, combo.effect), colors.effect, 1));
        parts.push(addPixelText(scene, 180, LAYOUT.bannerY + 24, combo.description, colors.note, 1));
    }
    else
    {
        parts.push(addPixelText(scene, 180, LAYOUT.bannerY + 14, combo.description, colors.note, 1));
    }

    const banner = scene.add.container(0, 0, parts);
    banner.setDepth(DEPTH.banner);

    showSums(scene, step.chipsAfter, step.multAfter);
    onLand();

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

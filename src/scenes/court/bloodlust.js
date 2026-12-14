// BLOODLUST in the court: the chalice on the desk filling with blood (deskThings.js), the crows over the hill,
// the red light, the red pulse round the screen edges, and the streak banners
// (BLOODBATH, FOREST OF THE DAMNED...) slammed onto the screen.
// The rules (what adds to the streak, what resets it) are in src/court/bloodlust.js,
// the banners in src/data/streaks.json, and the effect numbers in src/data/effects.json.
import { setCrows, crowsForStreak } from '../../effects/crows.js';
import { setEdgePulse } from '../../effects/edgePulse.js';
import { hallWindow } from '../../ui/art.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import { showNumbers } from '../../settings.js';
import effects from '../../data/effects.json';
import palette from '../../data/palette.json';
import { drawRedLight } from './courtBlood.js';
import { drawChalice } from './deskThings.js';
import { LAYOUT, DEPTH } from './layout.js';

const settings = effects.bloodlust;

// How much bigger the blood is at this streak: 1 = normal, up to maxGrowth.
export function bloodGrowth (streak)
{
    return Math.min(settings.maxGrowth, 1 + streak * settings.growthPerStreak);
}

// Draws everything that depends on the streak again: the chalice, the crows, the red
// light and the edge pulse. Called at dawn and after every verdict.
export function refreshBloodlust (scene)
{
    const streak = scene.run.bloodlust;

    drawChalice(scene); // the chalice on the desk fills with blood
    drawRedLight(scene);

    // The crows fly in the hall window. They sit in front of the red light (so they are easy
    // to see), and are cut off at the window's edges, so they never fly over the hall walls.
    if (!scene.crowLayer)
    {
        const glass = hallWindow();
        scene.crowLayer = scene.add.customcontext(0, 0, [], (context) =>
        {
            context.setScissorBox(glass.x, glass.y, glass.width, glass.height);
        });
        scene.crowLayer.setDepth(DEPTH.crows);
    }

    // They fly in the part of the window below the top bar.
    const glass = hallWindow();
    const top = LAYOUT.topBar.height + 4;
    const flyArea = { x: glass.x, y: top, width: glass.width, height: glass.y + glass.height - top };
    setCrows(scene, scene.crowLayer, flyArea, crowsForStreak(streak));

    setEdgePulse(scene, streak >= settings.edgePulse.fromStreak, DEPTH.edgePulse);
}

// ---------------------------------------------------------------- Streak banner

// The banner's big words slam down onto the screen, the screen shakes, and a small line
// says tonight's bonus. Taps are blocked while it shows. Calls onDone when it is gone.
export function showStreakBanner (scene, banner, onDone)
{
    const look = settings.banner;
    const lineGap = 8;
    const centreY = 230;

    // The biggest whole letter size at which the longest line still fits the screen.
    // Each letter is 6 pixels wide at size 1 (5 for the letter, 1 gap).
    const longest = Math.max(...banner.lines.map((line) => line.length));
    const size = Math.max(1, Math.min(look.maxSize, Math.floor(340 / (longest * 6 - 1))));
    const lineHeight = 7 * size + lineGap;
    const textHeight = banner.lines.length * lineHeight - lineGap;

    // A dark strip across the screen with red edges, behind the words.
    const stripHeight = textHeight + 48;
    const strip = scene.add.rectangle(180, centreY, 360, stripHeight, toNumber(palette.night));
    strip.setStrokeStyle(3, toNumber(palette.red));
    strip.setInteractive(); // blocks taps while it shows

    const words = banner.lines.map((line, index) =>
    {
        const y = centreY - stripHeight / 2 + 16 + index * lineHeight + (7 * size) / 2;
        return addPixelText(scene, 180, Math.round(y), line, palette.red, size + look.startExtraSize);
    });

    const bonus = addPixelText(scene, 180, Math.round(centreY + stripHeight / 2 - 14), `${bonusWords(banner.effect)} TONIGHT`, palette.gold, 1);
    bonus.setVisible(false);

    const parts = scene.add.container(0, 0, [ strip, ...words, bonus ]);
    parts.setDepth(DEPTH.verdict);

    // The slam: the words shrink one whole size at a time, down to their real size...
    let extra = look.startExtraSize;
    scene.time.addEvent({
        delay: look.slamStepMs,
        repeat: look.startExtraSize - 1,
        callback: () =>
        {
            extra -= 1;
            words.forEach((word) => word.setScale(size + extra));

            // ...and when they land, the screen shakes and the bonus shows.
            if (extra === 0)
            {
                scene.cameras.main.shake(look.shakeMs, look.shakeIntensity);
                bonus.setVisible(true);
            }
        }
    });

    scene.time.delayedCall(look.slamStepMs * look.startExtraSize + look.holdMs, () =>
    {
        parts.destroy();
        onDone();
    });
}

// A banner's bonus in words, e.g. "+30 CHIPS" or "+2 MULT". With SHOW NUMBERS OFF just
// "MORE FEAR", as the siege shows it with fleeing soldiers.
function bonusWords (effect)
{
    if (!showNumbers())
    {
        return 'MORE FEAR';
    }

    const parts = [];

    if (effect.chips)
    {
        parts.push(`+${effect.chips} CHIPS`);
    }
    if (effect.addMult)
    {
        parts.push(`+${effect.addMult} MULT`);
    }

    return parts.join(' ');
}

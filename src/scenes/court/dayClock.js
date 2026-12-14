// The day clock: the sun bar at the top of the court.
// A day lasts dayLengthSeconds (src/data/court.json), plus any extra from relics.
// The sun crosses the bar; when it reaches the right end it sets and the siege begins.
// scene.timeLeft is the seconds of daylight left; CourtScene.update() counts it down.
// The sun never stops for animations or cards, so everything that happens costs daylight.
import Phaser from 'phaser';
import { sumOfEffects } from '../../relics/relics.js';
import { toNumber } from '../../ui/colors.js';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import { LAYOUT } from './layout.js';
import { giveVerdict } from './verdicts.js';

// How long today lasts, in seconds: dayLengthSeconds from court.json, plus the
// Sand of Wallachia relic's extra seconds.
export function dayLengthToday (scene)
{
    return rules.dayLengthSeconds + sumOfEffects(scene.run, 'extraDaySeconds', 'seconds');
}

// The bar at the top: a dark groove for the sky, a strip that fills in behind the sun
// as the day goes by, and the sun itself.
export function createSunBar (scene)
{
    const bar = LAYOUT.sunBar;

    // The groove: the whole day, from dawn (left) to sunset (right).
    scene.add.rectangle(bar.left + bar.width / 2, bar.y, bar.width, 5, toNumber(palette.sky));

    // The part of the day already gone. Its origin is its left edge, so it grows to the right.
    scene.sunTrail = scene.add.rectangle(bar.left, bar.y, 0, 5, toNumber(palette.brass));
    scene.sunTrail.setOrigin(0, 0.5);

    // The sun: a round blob that moves along the groove.
    scene.sun = scene.add.circle(bar.left, bar.y, 7, toNumber(palette.gold));

    drawSun(scene);
}

// Moves the sun to match the time of day. It goes from gold to orange to red as it sets.
export function drawSun (scene)
{
    const bar = LAYOUT.sunBar;
    const dayGone = Phaser.Math.Clamp(1 - scene.timeLeft / scene.dayLength, 0, 1);

    // Whole pixels only, to keep the pixel-art look.
    const travelled = Math.round(bar.width * dayGone);
    scene.sun.setPosition(bar.left + travelled, bar.y);
    scene.sunTrail.setSize(travelled, 5);

    let color = palette.gold;
    if (dayGone > 0.9)
    {
        color = palette.red;
    }
    else if (dayGone > 0.75)
    {
        color = palette.fire;
    }

    scene.sun.setFillStyle(toNumber(color));
    scene.sunTrail.setFillStyle(toNumber(dayGone > 0.75 ? palette.blood : palette.brass));
}

// The sun has set. Called every frame once the time is up, so it must be safe to call again.
//   - A prisoner at the desk ('judging') is sent away (it counts as sparing them for combos),
//     and after their truth is shown the siege starts (see afterVerdict).
//   - If a verdict is still playing out, nothing more happens here: when it ends,
//     afterVerdict sees scene.sunHasSet and goes to the siege.
//   - If a prisoner is still walking in, they reach the desk, are judged 'judging' for a
//     moment, and the next frame sends them away.
export function sunset (scene)
{
    scene.timeLeft = 0;
    scene.sunHasSet = true;
    drawSun(scene);

    if (scene.state === 'judging')
    {
        giveVerdict(scene, 'sunset');
    }
}

// Takes `seconds` of daylight away (used by the QUESTION button). Never below 0:
// the sun sets on the next frame if it reaches 0.
export function spendDaylight (scene, seconds)
{
    scene.timeLeft = Math.max(0, scene.timeLeft - seconds);
    drawSun(scene);
}

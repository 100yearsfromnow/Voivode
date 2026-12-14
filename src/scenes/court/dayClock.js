// The day clock: the hourglass on the desk, with a candle on top.
// A day lasts dayLengthSeconds (src/data/court.json), plus any extra from relics.
// The sand drains as the day goes by; when the top bulb is empty the sun sets and the
// siege begins. (The functions keep their old names, createSunBar and drawSun, from when
// the clock was a sun crossing a bar.)
// scene.timeLeft is the seconds of daylight left; CourtScene.update() counts it down.
// The sun never stops for animations or cards, so everything that happens costs daylight.
import Phaser from 'phaser';
import { addCandleFlame } from '../../effects/candleFlame.js';
import { sumOfEffects } from '../../relics/relics.js';
import { toNumber } from '../../ui/colors.js';
import effects from '../../data/effects.json';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';
import { showTip } from './tips.js';
import { giveVerdict } from './verdicts.js';
import { showNumbers } from '../../settings.js';

// How long today lasts, in seconds: dayLengthSeconds from court.json, plus the
// Sand of Wallachia relic's extra seconds.
export function dayLengthToday (scene)
{
    return rules.dayLengthSeconds + sumOfEffects(scene.run, 'extraDaySeconds', 'seconds');
}

// Where the sand can lie inside the hourglass picture (hourglass_empty, made by npm run art
// with its painted sand taken out). Measured in pixels from the picture's top-left corner:
// the middle column of the glass, and for each row of each bulb how many pixels the glass
// reaches to each side of the middle. The top bulb's rows run down to the neck; the bottom
// bulb's rows run down from the neck to the base.
const GLASS = {
    middleX: 22,
    neckY: 41,
    top: { firstRow: 29, halfWidths: [ 5, 5, 5, 5, 5, 4, 4, 4, 3, 2, 1, 1 ] },
    bottom: { firstRow: 42, halfWidths: [ 1, 1, 2, 3, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5 ] },
    wick: { x: 22, height: 2 } // the wick on top of the candle (the picture's top edge)
};

// The hourglass on the desk is the day clock. Its sand drains from the top bulb into the
// bottom bulb as the day goes by, and the candle on top flickers. When the top bulb is
// empty, the sun has set. Tap it to see how much daylight is left.
export function createSunBar (scene)
{
    const spot = LAYOUT.hourglass;
    const picture = scene.add.image(spot.x, spot.bottom, 'hourglass_empty').setOrigin(0.5, 1).setDepth(DEPTH.objects);

    // The picture's top-left corner, in whole pixels: the sand is placed from here.
    scene.hourglassCorner = { x: Math.round(picture.getTopLeft().x), y: Math.round(picture.getTopLeft().y) };

    // The sand is drawn with plain boxes, redrawn when the amount changes (see drawSun).
    scene.sand = scene.add.graphics().setDepth(DEPTH.objects);
    scene.sandLook = null;

    // The candle on top: a short dark wick and a flickering flame.
    const corner = scene.hourglassCorner;
    const wickX = corner.x + GLASS.wick.x;
    scene.add.rectangle(wickX, corner.y, 1, GLASS.wick.height, toNumber(palette.iron)).setOrigin(0.5, 1).setDepth(DEPTH.objects);
    addCandleFlame(scene, { x: wickX, y: corner.y - GLASS.wick.height }, effects.hourglassFlame, DEPTH.objects);

    picture.setInteractive();
    picture.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () =>
    {
        // With SHOW NUMBERS OFF the sand says how long is left; the note only says what it means.
        const seconds = Math.ceil(scene.timeLeft);
        const before = showNumbers() ? `SUNSET IN ${seconds} SEC` : 'The sun sets when the sand runs out.';
        showTip(scene, spot.x - 60, spot.bottom - 90, seconds > 0 ? before : 'THE SUN HAS SET');
    });

    drawSun(scene);
}

// How many grains (pixels of sand) each bulb can hold: the sand that fills one bulb
// must fit in the other, so it is the smaller of the two.
function sandCapacity ()
{
    const count = (bulb) => bulb.halfWidths.reduce((sum, half) => sum + half * 2, 0);

    return Math.min(count(GLASS.top), count(GLASS.bottom));
}

// Fills a bulb with `grains` pixels of sand, row by row, starting from the row at the
// bottom of the bulb (sand lies at the bottom) and going up. Returns the top row reached.
function fillBulb (scene, bulb, grains)
{
    const corner = scene.hourglassCorner;
    let left = grains;
    let topRow = null;

    for (let i = bulb.halfWidths.length - 1; i >= 0 && left > 0; i--)
    {
        const half = bulb.halfWidths[i];
        const width = Math.min(half * 2, left);
        const x = corner.x + GLASS.middleX - Math.ceil(width / 2);
        const y = corner.y + bulb.firstRow + i;

        // Gold sand with a darker grain at its left edge, so it looks heaped.
        scene.sand.fillStyle(toNumber(palette.gold));
        scene.sand.fillRect(x, y, width, 1);
        scene.sand.fillStyle(toNumber(palette.brass));
        scene.sand.fillRect(x, y, 1, 1);

        left -= width;
        topRow = y;
    }

    return topRow;
}

// Drains the sand to match the time of day: the top bulb holds the daylight left, the
// bottom bulb the daylight gone, and a thin stream falls between them while the day runs.
export function drawSun (scene)
{
    const capacity = sandCapacity();
    const dayLeft = Phaser.Math.Clamp(scene.timeLeft / scene.dayLength, 0, 1);
    const grainsLeft = Math.round(capacity * dayLeft);
    const flowing = scene.dayStarted && grainsLeft > 0 && grainsLeft < capacity;

    // Only redraw when a grain has moved (this is called every frame, see CourtScene.update).
    const look = `${grainsLeft} ${flowing}`;
    if (scene.sandLook === look)
    {
        return;
    }
    scene.sandLook = look;

    scene.sand.clear();
    fillBulb(scene, GLASS.top, grainsLeft);
    const pileTop = fillBulb(scene, GLASS.bottom, capacity - grainsLeft);

    if (flowing)
    {
        const corner = scene.hourglassCorner;
        const streamTop = corner.y + GLASS.neckY - 1;
        const streamBottom = pileTop ?? corner.y + GLASS.bottom.firstRow + GLASS.bottom.halfWidths.length;

        scene.sand.fillStyle(toNumber(palette.gold));
        scene.sand.fillRect(corner.x + GLASS.middleX - 1, streamTop, 1, streamBottom - streamTop);
    }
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

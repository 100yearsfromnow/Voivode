// The end screen's tally, in pictures instead of words: a row of small stakes, one for
// every day Vlad survived, and a pile of skulls for everyone he impaled, with one big
// number beside it (the only number on the screen). Numbers in src/data/ending.json "tally".
import { addPixelText } from '../../ui/pixelFont.js';
import { pixelPicture } from '../../ui/pixelPicture.js';
import { toNumber } from '../../ui/colors.js';
import ending from '../../data/ending.json';
import palette from '../../data/palette.json';

const tally = ending.tally;

// Draws the whole tally for `run` on a dark band at the top of the screen.
export function drawTally (scene, run, depth)
{
    scene.add.rectangle(180, tally.bandY, 360, tally.bandHeight, toNumber(palette.night), tally.bandAlpha)
        .setOrigin(0.5, 0).setDepth(depth);
    dayStakes(scene, run.day - 1, depth + 1);
    skullPile(scene, run.impaled, depth + 1);
}

// One stake for each day survived, in rows, popping up one after another.
function dayStakes (scene, days, depth)
{
    const d = tally.days;
    const key = pixelPicture(scene, 'tally_day_stake', d.picture, tally.colors);
    const shown = Math.min(days, d.most);

    for (let i = 0; i < shown; i++)
    {
        const row = Math.floor(i / d.perRow);
        const inRow = Math.min(d.perRow, shown - row * d.perRow);
        const column = i % d.perRow;
        const x = Math.round(180 - ((inRow - 1) * d.gap) / 2 + column * d.gap);
        const y = d.y + row * d.rowGap;
        const stake = scene.add.image(x, y, key).setOrigin(0.5, 1).setDepth(depth).setScale(d.scale, 0);

        scene.tweens.add({ targets: stake, scaleY: d.scale, delay: i * d.growMs, duration: 120, ease: 'Back.easeOut' });
    }
}

// The skulls in a pile (rows getting shorter towards the top), dropping in one by one
// from the bottom row up, then the big number beside them. The pile and the number
// together are centred on the screen.
function skullPile (scene, impaled, depth)
{
    const s = tally.skulls;
    const n = tally.number;
    const key = pixelPicture(scene, 'tally_skull', s.picture, tally.colors);
    const spots = pileSpots(Math.min(impaled, s.most));
    const skullWidth = s.picture[0].length * s.scale;
    const skullHeight = s.picture.length * s.scale;

    // How wide the pile is (its bottom row), and the number, to centre them both.
    const bottomRow = spots.filter((spot) => spot.row === 0).length;
    const pileWidth = bottomRow > 0 ? (bottomRow - 1) * s.gapX + skullWidth : 0;
    const number = addPixelText(scene, 0, 0, `${impaled}`, palette[n.color], n.size).setDepth(depth).setAlpha(0);
    const gap = bottomRow > 0 ? n.gap : 0;
    const left = Math.round(180 - (pileWidth + gap + number.displayWidth) / 2);
    const middle = left + pileWidth / 2;

    spots.forEach((spot, i) =>
    {
        const x = Math.round(middle + spot.column * s.gapX);
        const y = Math.round(s.bottom - spot.row * s.gapY);
        const skull = scene.add.image(x, y - s.drop, key).setOrigin(0.5, 1).setDepth(depth + spot.row * 0.01).setScale(s.scale).setAlpha(0);

        scene.tweens.add({ targets: skull, y, alpha: 1, delay: s.firstAfterMs + i * s.dropMs, duration: 140, ease: 'Bounce.easeOut' });
    });

    // The number sits beside the pile, level with its lower half.
    const rows = spots.length > 0 ? spots[spots.length - 1].row + 1 : 1;
    const pileTop = s.bottom - (rows - 1) * s.gapY - skullHeight;
    number.setPosition(Math.round(left + pileWidth + gap + number.displayWidth / 2), Math.round(Math.max(pileTop + number.displayHeight / 2, s.bottom - number.displayHeight)));
    scene.time.delayedCall(s.firstAfterMs + spots.length * s.dropMs, () => number.setAlpha(1));
}

// Where `count` skulls go: the bottom row as short as it can be, each row above one skull
// shorter, sitting in the gaps of the row below. column is from the pile's middle (in
// skulls, halves allowed), row from the bottom.
function pileSpots (count)
{
    let base = 1;
    while ((base * (base + 1)) / 2 < count) base += 1;

    const spots = [];
    for (let row = 0; spots.length < count; row++)
    {
        const width = Math.min(base - row, count - spots.length);
        for (let i = 0; i < width; i++)
        {
            spots.push({ row, column: i - (width - 1) / 2 });
        }
    }
    return spots;
}

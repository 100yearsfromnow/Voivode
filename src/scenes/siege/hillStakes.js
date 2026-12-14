// The siege's near slope and the castle: Vlad's stakes standing in rows (each with its
// victim on top), which glow one at a time as they scare the army, and the castle wall
// with its gate at the bottom of the screen.
// Plain boxes in palette colours (greybox), like the stakes in the court's window.
import { toNumber } from '../../ui/colors.js';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';

// Draws one stake per step of the siege plan (plan.stakeSteps), in rows on the near slope.
// Fresh stakes (put up today) are pale bone; rotting ones (their second siege) brown.
// Returns the stakes as a list, in the same order as the steps.
export function drawSiegeStakes (scene, stakeSteps)
{
    const s = LAYOUT.stakes;

    return stakeSteps.map((step, index) =>
    {
        // Front row first (the lowest), filling from the middle out, then rows further back.
        const row = Math.floor(index / s.perRow);
        const column = index % s.perRow;
        const inRow = Math.min(s.perRow, stakeSteps.length - row * s.perRow);
        const shift = row % 2 === 1 ? Math.floor(s.columnGap / 2) : 0;
        const x = Math.round(180 - ((inRow - 1) * s.columnGap) / 2 + column * s.columnGap + shift);
        const y = s.bottom - row * s.rowGap;

        return drawStake(scene, x, y, step.stake.sieges === 0, DEPTH.stakes - row * 0.01);
    });
}

// One stake standing at (x, bottom): a pole with a body slumped on its top, drawn at
// scale 1 inside a Container blown up LAYOUT.stakes.scale times.
function drawStake (scene, x, bottom, fresh, depth)
{
    const s = LAYOUT.stakes;
    const poleColor = fresh ? palette.bone : palette.wood;

    const pole = scene.add.rectangle(0, 0, 1, s.height, toNumber(poleColor)).setOrigin(0.5, 1);
    const body = scene.add.rectangle(0, -s.height + 7, 3, 5, toNumber(palette.red)).setOrigin(0.5, 1);
    const arm = scene.add.rectangle(-2, -s.height + 3, 1, 3, toNumber(palette.red)).setOrigin(0.5, 0);
    const head = scene.add.rectangle(1, -s.height + 2, 2, 2, toNumber(palette.bone)).setOrigin(0.5, 1);

    const stake = scene.add.container(x, bottom, [ pole, body, arm, head ]).setDepth(depth).setScale(s.scale);
    stake.setData('pole', pole);
    stake.setData('poleColor', poleColor);
    return stake;
}

// The stake's moment: it glows (its pole turns gold, with a few sparks of fire round it)
// for `ms` milliseconds, then goes back to how it was.
export function glowStake (scene, stake, ms)
{
    const pole = stake.getData('pole');
    pole.setFillStyle(toNumber(palette.gold));

    // Sparks of fire round it, in screen pixels (the stake itself is blown up).
    const tall = LAYOUT.stakes.height * LAYOUT.stakes.scale;
    const sparks = [ [ -7, -tall - 2 ], [ 7, -tall + 4 ], [ -6, -14 ], [ 6, -24 ], [ 0, -tall - 8 ], [ -8, -tall + 14 ] ].map(([ dx, dy ]) =>
    {
        return scene.add.rectangle(stake.x + dx, stake.y + dy, 2, 2, toNumber(palette.fire)).setDepth(stake.depth + 0.001);
    });

    scene.time.delayedCall(ms, () =>
    {
        pole.setFillStyle(toNumber(stake.getData('poleColor')));
        sparks.forEach((spark) => spark.destroy());
    });
}

// The castle wall along the bottom of the screen, with battlements and the gate in the
// middle: dark stone, an iron-banded wooden gate.
export function drawWall (scene)
{
    const w = LAYOUT.wall;
    const stone = toNumber(palette.earth);
    const add = (x, y, width, height, color) => scene.add.rectangle(x, y, width, height, color).setOrigin(0, 0).setDepth(DEPTH.wall);

    add(0, w.top, 360, 640 - w.top, stone);

    // Battlements: a tooth every 24 pixels, with a dark edge on top of the wall.
    for (let x = 0; x < 360; x += 24)
    {
        add(x, w.top - 8, 14, 8, stone);
    }
    add(0, w.top, 360, 1, toNumber(palette.night));

    // The gate: wooden planks with two iron bands, in a dark arch.
    const left = w.gateX - w.gateWidth / 2;
    add(left - 4, w.top + 6, w.gateWidth + 8, 640 - w.top - 6, toNumber(palette.night));
    add(left, w.top + 10, w.gateWidth, 640 - w.top - 10, toNumber(palette.wood));
    [ 24, 52 ].forEach((dy) => add(left, w.top + dy, w.gateWidth, 3, toNumber(palette.iron)));
    for (let x = left + 9; x < left + w.gateWidth; x += 9)
    {
        add(x, w.top + 10, 1, 640 - w.top - 10, toNumber(palette.earth));
    }
}

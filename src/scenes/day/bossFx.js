// How a boss day looks (rules in src/game/boss.js, words in src/data/bosses.json): his
// banner when he is dragged in, a row of blood-red marks under the day's title (one per
// swipe he can still take), the court shaking at every hit, and a great banner, crows and
// bats when he is finally on the stake.
import { slamBanner } from './screenFx.js';
import { DEPTH } from './layout.js';
import { toNumber } from '../../ui/colors.js';
import { crowBurst } from '../../effects/crows.js';
import { batBurst } from '../../effects/bats.js';
import palette from '../../data/palette.json';

const MARK = 9;       // a mark's size (game pixels)
const GAP = 4;        // between marks
const Y = 60;         // the row's height on the screen, under the day's title

// The swipes left in all the bosses still kneeling, and how many there were at the start.
function hitsLeft (scene)
{
    const fight = scene.day.fight;
    if (!fight) return { left: 0, most: 0 };

    const alive = scene.day.prisoners.filter((p) => p.boss && !['impaled', 'gone'].includes(p.state));
    const left = alive.reduce((sum, p) => sum + p.hitsLeft, 0);

    return { left: fight.state === 'slain' ? 0 : left, most: fight.boss.count * fight.boss.hits };
}

// Draws (or redraws) the row of marks: bright for each swipe left, dark for each landed.
export function drawBossMarks (scene)
{
    scene.bossMarks?.forEach((mark) => mark.destroy());
    scene.bossMarks = [];

    const { left, most } = hitsLeft(scene);
    if (most === 0 || left === 0) return;

    const width = most * MARK + (most - 1) * GAP;
    for (let i = 0; i < most; i++)
    {
        const x = Math.round(180 - width / 2 + i * (MARK + GAP) + MARK / 2);
        const lit = i < left;
        const mark = scene.add.rectangle(x, Y, MARK, MARK, toNumber(lit ? palette.blood : palette.night))
            .setAngle(45).setStrokeStyle(1, toNumber(lit ? palette.gold : palette.brass)).setDepth(DEPTH.shout);
        scene.bossMarks.push(mark);
    }
}

// He is dragged in: his banner, a heavy shake, and his marks.
export function bossArrives (scene, boss)
{
    slamBanner(scene, boss.title, 0.035, palette.red);
    scene.cameras.main.flash(160, 90, 10, 10);
    scene.time.delayedCall(60, () => drawBossMarks(scene));
}

// A swipe landed but he still stands: a hard shake and one mark goes dark.
export function bossHit (scene)
{
    scene.cameras.main.shake(140, 0.014);
    drawBossMarks(scene);
}

// He is on the stake: the great banner, a long shake, crows and bats everywhere.
export function bossSlain (scene, boss)
{
    drawBossMarks(scene);
    scene.time.delayedCall(250, () =>
    {
        slamBanner(scene, boss.slain, 0.045, palette.gold);
        scene.cameras.main.shake(500, 0.03);
        for (let i = 0; i < 10; i++) crowBurst(scene, 180, 200, DEPTH.flyers);
        for (let i = 0; i < 8; i++) batBurst(scene, 180, 220, DEPTH.flyers);
    });
}

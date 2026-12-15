// Blood that builds up through the day: on the hall floor in front of the desk, on the
// desk top and running down its carved front, and on Vlad's sleeves. Cleaned at dawn
// (the court is drawn fresh each day). With GORE: REDUCED it is dark dust.
// Numbers in src/data/feel.json "blood".
//
// The desk gets a few blood.png pools where the stakes come up, which grow bigger as more
// die on the same spot, and runs of blood over its near edge and down the front, which
// grow longer and more. All of it is capped, so the carving on the desk always shows.
import Phaser from 'phaser';
import { goreColors } from '../../effects/blood.js';
import { showBlood } from '../../settings.js';
import { inRange } from '../../game/random.js';
import feel from '../../data/feel.json';
import { LAYOUT, DEPTH } from './layout.js';

const settings = feel.blood;
const desk = settings.desk;

// The picture for blood: the blood one, or its dust twin with GORE: REDUCED.
const goreKey = (key) => (showBlood() ? key : 'ash_' + key);

// The layers of blood. The floor and desk splatters are stamped into two pictures the
// size of the screen, so a day's worth of them costs no more to draw than one. The
// sleeves are one Graphics object. The desk pools and runs are a handful of pictures.
export function createBloodPool (scene)
{
    scene.bloodPool = {
        sleeves: scene.add.graphics().setDepth(DEPTH.sleeveBlood),
        floorStamps: scene.add.renderTexture(0, 0, 360, 640).setOrigin(0, 0).setDepth(DEPTH.floorBlood),
        deskStamps: scene.add.renderTexture(0, 0, 360, 640).setOrigin(0, 0).setDepth(DEPTH.deskBlood),
        pools: [],           // { x, fill, picture, runs: [ { picture, startFill } ] }
        deskSplats: 0,       // splatters landed on the desk today
        sleeveSplats: 0
    };
}

// Leaves the picture `key` on the floor (or the desk) for the rest of the day, centred
// on (x, y), turned `angle` degrees (a multiple of 90, so its pixels stay square).
export function stampBlood (scene, where, key, x, y, angle = 0)
{
    const layer = where === 'desk' ? scene.bloodPool.deskStamps : scene.bloodPool.floorStamps;
    layer.stamp(key, null, Math.round(x), Math.round(y), { angle }).render();
}

// May one more flying splatter land on the desk today? (After 'deskSplatsMost' they land
// on the floor instead, so the desk never turns into red noise.)
export function deskHasRoom (scene)
{
    const pool = scene.bloodPool;

    if (pool.deskSplats >= settings.deskSplatsMost)
    {
        return false;
    }

    pool.deskSplats += 1;
    return true;
}

// One impaling's worth of blood round the prisoner at `x`: his pool on the desk grows,
// and a little lands on each sleeve. `bigger`: a noble or a frenzy bleeds more.
export function addBlood (scene, x, bigger = 1)
{
    growPool(scene, x, bigger);
    splatSleeves(scene, bigger);
}

// ---------------------------------------------------------------- The desk

// The pool nearest `x` grows (or a new one starts there), and so do its runs.
function growPool (scene, x, amount)
{
    const pools = scene.bloodPool.pools;
    const nearest = pools.reduce((best, p) => (!best || Math.abs(p.x - x) < Math.abs(best.x - x) ? p : best), null);
    let pool = nearest;

    if (!nearest || (Math.abs(nearest.x - x) > desk.merge && pools.length < desk.most))
    {
        pool = { x: Math.round(Phaser.Math.Clamp(x, 40, 320)), fill: 0, runs: [] };
        pool.picture = scene.add.image(pool.x, desk.y, goreKey(desk.levels[0].picture)).setDepth(DEPTH.deskBlood + 0.02);
        pools.push(pool);
    }

    pool.fill += amount;
    showPoolSize(pool);
    growRuns(scene, pool);
}

// The pool's picture and size: the last level its fill has reached.
function showPoolSize (pool)
{
    const level = [ ...desk.levels ].reverse().find((l) => pool.fill >= l.at);
    pool.picture.setTexture(goreKey(level.picture)).setScale(level.scale);
}

// Blood runs over the desk's near edge and down its front: from 'runsFrom' one run, then
// one more every 'runEvery', at most 'mostRuns'. Each run gets longer as its pool fills.
function growRuns (scene, pool)
{
    const wanted = pool.fill < desk.runsFrom ? 0 : Math.min(desk.mostRuns, 1 + Math.floor((pool.fill - desk.runsFrom) / desk.runEvery));

    while (pool.runs.length < wanted)
    {
        // Runs sit either side of the pool, in turn: middle, left, right.
        const n = pool.runs.length;
        const offset = n === 0 ? 0 : (n % 2 ? -1 : 1) * desk.runSpread * (0.6 + Math.random() * 0.4);
        const picture = scene.add.image(Math.round(Phaser.Math.Clamp(pool.x + offset, 8, 352)), desk.runY, goreKey(desk.runPicture))
            .setOrigin(0.5, 0).setDepth(DEPTH.deskBlood + 0.01);
        pool.runs.push({ picture, startFill: pool.fill });
    }

    // Longer as the pool fills: stretched downwards by a whole number, at most the last.
    pool.runs.forEach((run) =>
    {
        const step = [ ...desk.runScale ].reverse().find((s) => pool.fill - run.startFill >= s.at);
        run.picture.setScale(1, step.scale);
    });
}

// ---------------------------------------------------------------- The sleeves

// A few pixels of blood on each sleeve, up to 'sleeveMost' a sleeve.
function splatSleeves (scene, bigger)
{
    const pool = scene.bloodPool;

    if (pool.sleeveSplats >= settings.sleeveMost)
    {
        return;
    }

    const count = Math.round(inRange(settings.sleeveSplats) * bigger);
    LAYOUT.sleeves.forEach((sleeve) =>
    {
        for (let i = 0; i < count; i++)
        {
            splatInto(pool.sleeves, sleeve.x + Math.random() * sleeve.width, sleeve.y + Math.random() * sleeve.height,
                Math.ceil(inRange(settings.splatPixels) / 2));
        }
    });

    pool.sleeveSplats += count;
}

// A clump of whole pixels round (x, y): a splat.
function splatInto (graphics, x, y, pixels)
{
    const colors = goreColors();

    for (let i = 0; i < pixels; i++)
    {
        const size = Phaser.Math.Between(1, 3);
        graphics.fillStyle(colors[i % colors.length]);
        graphics.fillRect(Math.round(x + Phaser.Math.Between(-6, 6)), Math.round(y + Phaser.Math.Between(-2, 2)), size, size);
    }
}

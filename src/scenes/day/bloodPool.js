// Blood that builds up through the day: on the hall floor in front of the desk, on the
// desk top and running down its carved front, and on Vlad's sleeves. Cleaned at dawn
// (the court is drawn fresh each day). With GORE: REDUCED it is dark dust and no runs.
// Numbers in src/data/feel.json "blood".
import Phaser from 'phaser';
import { goreColors } from '../../effects/blood.js';
import { showBlood } from '../../settings.js';
import { inRange } from '../../game/random.js';
import feel from '../../data/feel.json';
import { LAYOUT, DEPTH } from './layout.js';

const settings = feel.blood;

// The three layers of blood, each one Graphics object that only ever gets more drawn on it.
export function createBloodPool (scene)
{
    scene.bloodPool = {
        floor: scene.add.graphics().setDepth(DEPTH.floorBlood),
        desk: scene.add.graphics().setDepth(DEPTH.deskBlood),
        sleeves: scene.add.graphics().setDepth(DEPTH.sleeveBlood),
        // The splatter and pool pictures of Impaling 2.0 are stamped into these two
        // pictures the size of the screen, so a day's worth of them costs no more to draw
        // than one.
        floorStamps: scene.add.renderTexture(0, 0, 360, 640).setOrigin(0, 0).setDepth(DEPTH.floorBlood),
        deskStamps: scene.add.renderTexture(0, 0, 360, 640).setOrigin(0, 0).setDepth(DEPTH.deskBlood),
        splats: 0
    };
}

// Leaves the picture `key` on the floor (or the desk) for the rest of the day, centred
// on (x, y), turned `angle` degrees (a multiple of 90, so its pixels stay square).
export function stampBlood (scene, where, key, x, y, angle = 0)
{
    const layer = where === 'desk' ? scene.bloodPool.deskStamps : scene.bloodPool.floorStamps;
    layer.stamp(key, null, Math.round(x), Math.round(y), { angle }).render();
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

// One impaling's worth of blood round the prisoner at `x`: some on the floor, some on the
// desk (and a run down its front), a little on each sleeve.
export function addBlood (scene, x, bigger = 1)
{
    const pool = scene.bloodPool;

    if (pool.splats > settings.most)
    {
        return;
    }

    const count = (range) => Math.round(inRange(range) * bigger);
    const pixels = () => Math.round(inRange(settings.splatPixels));

    for (let i = 0; i < count(settings.floorSplats); i++)
    {
        splatInto(pool.floor, x + Phaser.Math.Between(-60, 60), inRange(settings.floorY), pixels());
    }

    for (let i = 0; i < count(settings.deskSplats); i++)
    {
        const deskX = x + Phaser.Math.Between(-90, 90);
        const deskY = inRange([ LAYOUT.deskTop + 4, LAYOUT.deskTop + 40 ]);
        splatInto(pool.desk, deskX, deskY, pixels());

        // Now and then the blood runs down over the edge of the desk.
        if (showBlood() && Math.random() < 0.35)
        {
            runDown(pool.desk, deskX, LAYOUT.deskTop + 88, Phaser.Math.Between(8, 40));
        }
    }

    LAYOUT.sleeves.forEach((sleeve) =>
    {
        for (let i = 0; i < count(settings.sleeveSplats); i++)
        {
            splatInto(pool.sleeves, sleeve.x + Math.random() * sleeve.width, sleeve.y + Math.random() * sleeve.height, Math.ceil(pixels() / 2));
        }
    });

    pool.splats += 10;
}

// A thin run of blood down the desk front from (x, y), `length` pixels long.
function runDown (graphics, x, y, length)
{
    const colors = goreColors();
    graphics.fillStyle(colors[1] ?? colors[0]);
    graphics.fillRect(Math.round(x), Math.round(y), 2, length);
    graphics.fillStyle(colors[0]);
    graphics.fillRect(Math.round(x), Math.round(y + length), 3, 2);
}

// Blood in the court: spray from the IMPALE wax on the prisoner, drips on the hill, splats on the desk, and the
// background getting redder with each impaling. All of it is cleared at dawn, because the
// court scene starts afresh each day. The bigger the BLOODLUST streak, the bigger the
// spray and the more drips and splats (bloodGrowth in bloodlust.js), and the redder the light.
// Timings, counts and colours are in src/data/effects.json.
// In REDUCED gore, the helpers in src/effects/blood.js swap blood for dark dust.
import Phaser from 'phaser';
import { spray, splat, pick, hillDrip } from '../../effects/blood.js';
import { ditherTexture } from '../../effects/redDither.js';
import effects from '../../data/effects.json';
import { bloodGrowth } from './bloodlust.js';
import { stakeSpot } from './courtArt.js';
import { DEPTH } from './layout.js';
import { animateVerdict } from './seals.js';
import { giveVerdict } from './verdicts.js';

// The two layers that build up through the day. The court scene starts afresh each
// day, so both are clean again at dawn.
export function createBloodLayers (scene)
{
    // The red speckle over the background. Invisible until the first impaling.
    scene.stain = scene.add.tileSprite(180, 320, 360, 640, ditherTexture(scene, 0, effects.buildUp.redTint));
    scene.stain.setDepth(DEPTH.background);

    // Blood splats on the desk. They stay all day.
    scene.splats = scene.add.container(0, 0);
    scene.splats.setDepth(DEPTH.splats);

    // Drips down the stakes on the hill in the hall window. They get their own layer because
    // drawHill() throws the stakes away and redraws them each time a stake is added.
    // Like the stakes, they sit behind the hall, so they only show through the window glass.
    scene.hillDrips = scene.add.container(0, 0);
    scene.hillDrips.setDepth(DEPTH.windowStakes);
}

// A small red drip runs down from the top of the newest stake on the hill in the window.
// The stakes are drawn in drawWindowStakes() (courtArt.js): 2 x 9 pixels, standing on stakeSpot(index).
export function dripOnNewStake (scene)
{
    const index = scene.run.stakes.length - 1;
    const spot = stakeSpot(index);

    hillDrip(scene, spot.x, spot.y - 8, scene.hillDrips);
}

// The black seal's wax has landed on the prisoner at (x, y): blood sprays out from there,
// and the desk gets splats, while the prisoner is impaled. When that ends, the verdict
// (and the new stake on the hill).
export function impale (scene, x, y)
{
    const stampSettings = effects.stamp;

    // This impaling adds 1 to the streak: the blood grows with it. The burst on the
    // prisoner (playImpale in verdictAnimations.js) reads scene.bloodGrowth too.
    const streak = scene.run.bloodlust + 1;
    const growth = bloodGrowth(streak);
    scene.bloodGrowth = growth;

    // Blood sprays out from the wax mark. Wherever a drop lands on the desk, it leaves a
    // splat. A bigger streak throws more drops, further.
    spray(scene, x, y, {
        count: Math.round(stampSettings.sprayCount * growth),
        distance: stampSettings.sprayDistance.map((d) => Math.round(d * (1 + (growth - 1) / 2))),
        ms: stampSettings.sprayMs,
        pixelSize: stampSettings.pixelSize
    }, {
        depth: DEPTH.spray,
        onLand: (landX, landY) => addSplat(scene, landX, landY)
    });

    // A few more splats around the desk, so the mess grows with each impaling.
    const extra = Math.round(pick(effects.buildUp.extraSplatsPerImpaling) * growth);
    const desk = effects.buildUp.deskArea;

    for (let i = 0; i < extra; i++)
    {
        const splatX = Phaser.Math.Between(desk.x, desk.x + desk.width);
        const splatY = Phaser.Math.Between(desk.y, desk.y + desk.height);
        addSplat(scene, splatX, splatY);
    }

    // The impaling animation. When it ends, the truth is shown as usual (and the court
    // gets redder: see drawRedLight, called after every verdict).
    animateVerdict(scene, 'impale', () => giveVerdict(scene, 'impale'));
}

// Leaves a blood splat at (x, y), but only on the desk area.
export function addSplat (scene, x, y)
{
    const desk = effects.buildUp.deskArea;
    const onDesk = x >= desk.x && x <= desk.x + desk.width && y >= desk.y && y <= desk.y + desk.height;

    if (onDesk)
    {
        splat(scene, x, y, pick(effects.buildUp.splatPixels), scene.splats);
    }
}

// The red light over the court: a few red pixels for each prisoner impaled today, and a
// few more for each impaling in the current BLOODLUST streak (numbers in effects.json,
// "bloodlust"). A spare, a fine or a jail ends the streak, so the light drops back a little.
export function drawRedLight (scene)
{
    const light = effects.bloodlust;
    const level = scene.impaledToday * light.redPerImpaling + scene.run.bloodlust * light.redPerStreak;

    scene.stain.setTexture(ditherTexture(scene, Math.min(Math.floor(level), light.redMax), effects.buildUp.redTint));
}

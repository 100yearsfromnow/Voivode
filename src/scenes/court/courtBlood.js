// Blood in the court: spray from the IMPALE seal, drips, splats on the desk, and the
// background getting redder with each impaling. All of it is cleared at dawn, because the
// court scene starts afresh each day. The bigger the BLOODLUST streak, the bigger the
// spray and the more drips and splats (bloodGrowth in bloodlust.js), and the redder the light.
// Timings, counts and colours are in src/data/effects.json.
// In REDUCED gore, the helpers in src/effects/blood.js swap blood for dark dust.
import Phaser from 'phaser';
import { spray, drip, splat, pick, hillDrip } from '../../effects/blood.js';
import { ditherTexture } from '../../effects/redDither.js';
import effects from '../../data/effects.json';
import { bloodGrowth } from './bloodlust.js';
import { stakeSpot } from './courtArt.js';
import { LAYOUT, DEPTH } from './layout.js';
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

// The black seal has landed: blood sprays and drips on the desk while the prisoner is
// impaled in the top half. When that ends, the verdict (and the new stake on the hill).
export function impale (scene)
{
    const w = LAYOUT.warrant;
    const stampSettings = effects.stamp;

    // This impaling adds 1 to the streak: the blood grows with it. The burst on the
    // prisoner (playImpale in verdictAnimations.js) reads scene.bloodGrowth too.
    const streak = scene.run.bloodlust + 1;
    const growth = bloodGrowth(streak);
    scene.bloodGrowth = growth;

    // Blood sprays out from the seal. Wherever a drop lands on the desk, it leaves a splat.
    // A bigger streak throws more drops, further.
    spray(scene, w.x, w.y + LAYOUT.waxY, {
        count: Math.round(stampSettings.sprayCount * growth),
        distance: stampSettings.sprayDistance.map((d) => Math.round(d * (1 + (growth - 1) / 2))),
        ms: stampSettings.sprayMs,
        pixelSize: stampSettings.pixelSize
    }, {
        depth: DEPTH.spray,
        onLand: (x, y) => addSplat(scene, x, y)
    });

    dripDownWarrant(scene, streak);

    // A few more splats around the desk, so the mess grows with each impaling.
    const extra = Math.round(pick(effects.buildUp.extraSplatsPerImpaling) * growth);
    const desk = effects.buildUp.deskArea;

    for (let i = 0; i < extra; i++)
    {
        const x = Phaser.Math.Between(desk.x, desk.x + desk.width);
        const y = Phaser.Math.Between(desk.y, desk.y + desk.height);
        addSplat(scene, x, y);
    }

    // The impaling animation. When it ends, the truth is shown as usual (and the court
    // gets redder: see drawRedLight, called after every verdict).
    animateVerdict(scene, 'impale', () => giveVerdict(scene, 'impale'));
}

// 2 or 3 drips run from the bottom of the wax seal down the warrant paper, and more as
// the streak grows. They belong to this prisoner's warrant, so they are cleared with it.
export function dripDownWarrant (scene, streak)
{
    const w = LAYOUT.warrant;
    const sealRadius = 21; // the wax mark (see stamp in seals.js)
    const centreY = w.y + LAYOUT.waxY;
    const warrantBottom = w.y + w.height / 2 - 3;
    const bloodlust = effects.bloodlust;
    const drips = Math.min(bloodlust.maxDrips, pick(effects.stamp.drips) + Math.floor(streak * bloodlust.extraDripsPerStreak));

    for (let i = 0; i < drips; i++)
    {
        // Pick a spot along the bottom edge of the round seal...
        const offset = Phaser.Math.Between(-16, 16);
        const x = w.x + offset;
        const y = Math.round(centreY + Math.sqrt(sealRadius * sealRadius - offset * offset)) - 1;

        // ...and run down from there, but never past the bottom of the warrant.
        const length = Math.min(pick(effects.stamp.dripLength), warrantBottom - y);

        if (length > 1)
        {
            drip(scene, x, y, length, pick(effects.stamp.dripMs), scene.prisonerParts);
        }
    }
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

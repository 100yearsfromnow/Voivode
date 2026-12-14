// Blood in the court: spray from the IMPALE seal, drips, splats on the desk, and the
// background getting redder with each impaling. All of it is cleared at dawn, because the
// court scene starts afresh each day.
// Timings, counts and colours are in src/data/effects.json.
// In REDUCED gore, the helpers in src/effects/blood.js swap blood for dark dust.
import Phaser from 'phaser';
import { spray, drip, splat, pick, hillDrip } from '../../effects/blood.js';
import { ditherTexture } from '../../effects/redDither.js';
import effects from '../../data/effects.json';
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
    scene.stainLevel = 0;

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

    // Blood sprays out from the seal. Wherever a drop lands on the desk, it leaves a splat.
    spray(scene, w.x, w.y + 8, {
        count: stampSettings.sprayCount,
        distance: stampSettings.sprayDistance,
        ms: stampSettings.sprayMs,
        pixelSize: stampSettings.pixelSize
    }, {
        depth: DEPTH.spray,
        onLand: (x, y) => addSplat(scene, x, y)
    });

    dripDownWarrant(scene);

    // A few more splats around the desk, so the mess grows with each impaling.
    const extra = pick(effects.buildUp.extraSplatsPerImpaling);
    const desk = effects.buildUp.deskArea;

    for (let i = 0; i < extra; i++)
    {
        const x = Phaser.Math.Between(desk.x, desk.x + desk.width);
        const y = Phaser.Math.Between(desk.y, desk.y + desk.height);
        addSplat(scene, x, y);
    }

    // The impaling animation. When it ends, the court is a little redder and the
    // truth is shown as usual.
    animateVerdict(scene, 'impale', () =>
    {
        reddenCourt(scene);
        giveVerdict(scene, 'impale');
    });
}

// 2 or 3 drips run from the bottom of the wax seal down the warrant paper.
// They belong to this prisoner's warrant, so they are cleared with it.
export function dripDownWarrant (scene)
{
    const w = LAYOUT.warrant;
    const sealRadius = 31;
    const centreY = w.y + 8;
    const warrantBottom = w.y + w.height / 2 - 3;
    const drips = pick(effects.stamp.drips);

    for (let i = 0; i < drips; i++)
    {
        // Pick a spot along the bottom edge of the round seal...
        const offset = Phaser.Math.Between(-24, 24);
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

// Each impaling adds a few more red pixels to the background speckle.
export function reddenCourt (scene)
{
    const buildUp = effects.buildUp;

    scene.stainLevel = Math.min(scene.stainLevel + buildUp.redStepPerImpaling, buildUp.redMaxStep);
    scene.stain.setTexture(ditherTexture(scene, scene.stainLevel, buildUp.redTint));
}

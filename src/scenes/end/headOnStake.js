// Vlad's head on a stake under the blood moon: the hill, a bloody stake, and his head cut
// from his portrait, blown up into big square pixels. His eyes are shut; if he had become
// DRACULA, bats circle the stake and the eyes open red. With GORE: REDUCED the head is a
// dark silhouette on a clean stake. Every number is in src/data/ending.json "head".
import Phaser from 'phaser';
import { toNumber } from '../../ui/colors.js';
import { showBlood } from '../../settings.js';
import { makeBat } from '../../effects/bats.js';
import ending from '../../data/ending.json';
import palette from '../../data/palette.json';

const head = ending.head;

// Draws the hill, the stake and the head. Returns the head picture's top-left corner and
// scale, so the eyes and the bats can be placed on it.
export function drawHeadOnStake (scene)
{
    scene.add.image(0, 0, head.background).setOrigin(0, 0).setDepth(0);

    const s = head.scale;
    const picture = scene.add.image(head.x, head.y, head.picture).setOrigin(0.5, 0).setScale(s).setDepth(3);
    const left = Math.round(head.x - picture.displayWidth / 2);
    const neck = head.y + picture.displayHeight;
    picture.setPosition(left, head.y).setOrigin(0, 0);

    // The stake, its tip hidden up inside the neck.
    const stakeName = showBlood() ? head.stake : head.reducedStake;
    const stake = scene.add.image(head.stakeX, head.stakeBottom, stakeName).setOrigin(0.5, 1).setScale(head.stakeScale).setDepth(2);
    stake.setY(Math.max(head.stakeBottom, neck - head.stakeInto + stake.displayHeight));

    if (showBlood())
    {
        drawDrips(scene, left, neck);
    }
    else
    {
        // A dark silhouette instead of his face.
        picture.setTint(toNumber(palette.iron)).setTintMode(Phaser.TintModes.FILL);
    }

    const spot = { left, top: head.y, scale: s };
    scene.headLids = shutEyes(scene, spot);

    return spot;
}

// Blood runs from the cut neck down the stake, one drip after another.
function drawDrips (scene, left, neck)
{
    head.drips.forEach(([ x, longest, ms ], index) =>
    {
        const drop = scene.add.rectangle(left + x * head.scale, neck - 2, head.scale, 1, toNumber(palette.red)).setOrigin(0.5, 0).setDepth(4);
        scene.tweens.addCounter({
            from: 1,
            to: longest,
            duration: ms,
            delay: index * 250,
            onUpdate: (t) => drop.scene && drop.setSize(head.scale, Math.round(t.getValue()))
        });
    });
}

// Shut eyelids over his painted eyes. Returns them, so they can open.
function shutEyes (scene, spot)
{
    if (!showBlood())
    {
        return [];
    }

    const [ width, height ] = head.eyeSize;

    return head.eyes.flatMap(([ ex, ey ]) =>
    {
        const x = spot.left + ex * spot.scale;
        const y = spot.top + ey * spot.scale;
        return [
            scene.add.rectangle(x, y, width * spot.scale, height * spot.scale, toNumber(palette[head.lid])).setOrigin(0, 0).setDepth(5),
            scene.add.rectangle(x, y + (height - 1) * spot.scale, width * spot.scale, spot.scale, toNumber(palette[head.lash])).setOrigin(0, 0).setDepth(5)
        ];
    });
}

// The eyes open: glowing red, with a bright pixel in the middle (red in REDUCED too).
export function openEyes (scene, spot)
{
    scene.headLids.forEach((lid) => lid.destroy());
    const [ width, height ] = head.eyeSize;

    head.eyes.forEach(([ ex, ey ]) =>
    {
        const x = spot.left + ex * spot.scale;
        const y = spot.top + ey * spot.scale;
        scene.add.rectangle(x, y, width * spot.scale, height * spot.scale, toNumber(palette[head.open])).setOrigin(0, 0).setDepth(5);
        scene.add.rectangle(x + spot.scale, y, spot.scale, spot.scale, toNumber(palette[head.openGlint])).setOrigin(0, 0).setDepth(5);
    });
}

// Bats circle the stake around the head.
export function circlingBats (scene, count)
{
    const [ rx, ry ] = head.batsRadius;

    for (let i = 0; i < count; i++)
    {
        const bat = makeBat(scene, head.x, head.batsY, 6, true);
        const angle = { value: (i / count) * Math.PI * 2 };
        scene.tweens.add({
            targets: angle,
            value: angle.value + Math.PI * 2,
            duration: 2200,
            repeat: -1,
            onUpdate: () => bat.setPosition(Math.round(head.x + Math.cos(angle.value) * rx), Math.round(head.batsY + Math.sin(angle.value) * ry))
        });
    }
}

// Today's stakes: a bundle of stakes at the side of the desk, with how many are left.
// Each impaling uses one. When none are left, the bundle is gone and the IMPALE pot is
// locked until tomorrow ("NO STAKES" under it in red). Tap the bundle to read the count.
// The rules (how many a day, bought stakes, the Forest Axe) are in src/court/stakes.js.
import Phaser from 'phaser';
import { stakesLeft, canImpale } from '../../court/stakes.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';
import { lockPot } from './seals.js';
import { showTip } from './tips.js';

// Draws the bundle again with today's count. Call it at dawn and after every impaling.
export function drawStakePile (scene)
{
    if (scene.stakePile)
    {
        scene.stakePile.destroy();
    }

    const spot = LAYOUT.stakes;
    const left = stakesLeft(scene.run);
    const parts = [];

    if (left > 0)
    {
        const bundle = scene.add.image(spot.x, spot.y, 'obj_stakes');
        bundle.setInteractive();
        bundle.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () =>
        {
            showTip(scene, spot.x - 60, spot.y - 40, `STAKES ${stakesLeft(scene.run)} left today`);
        });
        parts.push(bundle);

        // The count on a small dark tag at the bundle's top-right corner.
        const count = addPixelText(scene, spot.countX - 3, spot.y - 13, `${left}`, palette.bone, 2).setOrigin(1, 0.5);
        const tag = scene.add.rectangle(spot.countX, spot.y - 13, count.displayWidth + 6, 18, toNumber(palette.night), 0.8).setOrigin(1, 0.5);
        parts.push(tag, count);
    }

    scene.stakePile = scene.add.container(0, 0, parts).setDepth(DEPTH.objects);

    lockImpaleSeal(scene);
}

// With no stakes left, the IMPALE pot can't be used: it goes dark and says NO STAKES.
// With stakes again (the debug menu gave the Forest Axe), it is unlocked.
// The court scene starts afresh each day, so the pot is unlocked again at dawn.
function lockImpaleSeal (scene)
{
    const pot = scene.impaleSeal;

    if (!pot)
    {
        return;
    }

    const locked = !canImpale(scene.run);
    lockPot(pot, locked);

    if (scene.impaleLabel)
    {
        scene.impaleLabel.destroy();
    }

    scene.impaleLabel = addPixelText(scene, LAYOUT.pots.xs.impale, LAYOUT.pots.labelY, locked ? 'NO STAKES' : 'IMPALE', locked ? palette.red : palette.bone, 1);
    scene.impaleLabel.setDepth(DEPTH.words);
}

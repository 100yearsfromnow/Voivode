// Today's stakes: a bundle of stakes lying at the side of the desk, one stake for each
// one left, tied with a rope. Each impaling takes one away. When none are left, the bundle
// is gone and the IMPALE pot is locked until tomorrow ("NO STAKES" under it in red).
// Tap the bundle for a note; with SHOW NUMBERS ON the count is on a tag as well.
// The rules (how many a day, bought stakes, the Forest Axe) are in src/court/stakes.js.
import Phaser from 'phaser';
import { stakesLeft, canImpale } from '../../court/stakes.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import { showNumbers } from '../../settings.js';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';
import { lockPot, setPotLabel } from './seals.js';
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
        const bundle = drawBundle(scene, spot.x, spot.bottom, left, () =>
        {
            const count = showNumbers() ? ` ${stakesLeft(scene.run)}` : '';
            showTip(scene, spot.x - 60, spot.y - 40, `STAKES${count} left today`);
        });
        parts.push(bundle);

        if (showNumbers())
        {
            // The count on a small dark tag at the bundle's top-right corner.
            const count = addPixelText(scene, spot.countX - 3, spot.y - 13, `${left}`, palette.bone, 2).setOrigin(1, 0.5);
            const tag = scene.add.rectangle(spot.countX, spot.y - 13, count.displayWidth + 6, 18, toNumber(palette.night), 0.8).setOrigin(1, 0.5);
            parts.push(tag, count);
        }
    }

    scene.stakePile = scene.add.container(0, 0, parts).setDepth(DEPTH.objects);

    lockImpaleSeal(scene);
}

// The bundle: `count` stakes standing side by side, points up, tied with a rope, so the
// stakes left can be counted at a glance. (x, bottom) is the middle of the bundle's foot.
// Each stake is 3 pixels wide: a light edge, the wood, a dark edge, with a sharp pale
// point. At most 'mostShown' are drawn (more than that and the bundle looks full).
// Tapping the bundle runs onTap. Returns a Container.
function drawBundle (scene, x, bottom, count, onTap)
{
    const s = LAYOUT.stakes;
    const shown = Math.min(count, s.mostShown);
    const width = shown * s.gap - 2;
    const left = -Math.floor(width / 2);
    const parts = [];

    for (let i = 0; i < shown; i++)
    {
        // Every other stake stands a pixel lower, so the bundle looks tied by hand.
        const stakeX = left + i * s.gap;
        const top = -s.height + (i % 2);

        parts.push(scene.add.rectangle(stakeX, top + 3, 1, s.height - 3, toNumber(palette.fire)).setOrigin(0, 0));
        parts.push(scene.add.rectangle(stakeX + 1, top + 2, 1, s.height - 2, toNumber(palette.wood)).setOrigin(0, 0));
        parts.push(scene.add.rectangle(stakeX + 2, top + 3, 1, s.height - 3, toNumber(palette.earth)).setOrigin(0, 0));
        // The sharp point: a pale tip on top.
        parts.push(scene.add.rectangle(stakeX + 1, top, 1, 2, toNumber(palette.bone)).setOrigin(0, 0));
    }

    // The rope round the bundle, a third of the way up.
    parts.push(scene.add.rectangle(left - 1, -Math.round(s.height / 3), width + 2, 2, toNumber(palette.brass)).setOrigin(0, 0));

    // An invisible box over the whole bundle catches the tap.
    const tap = scene.add.zone(0, -s.height / 2, Math.max(width, 20) + 6, s.height + 6);
    tap.setInteractive();
    tap.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onTap);
    parts.push(tap);

    return scene.add.container(x, bottom, parts);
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

    scene.impaleLabel = addPixelText(scene, LAYOUT.pots.xs.impale, LAYOUT.pots.labelY, locked ? 'NO STAKES' : 'IMPALE', locked ? palette.red : palette.bone, 1);
    scene.impaleLabel.setDepth(DEPTH.words);
    setPotLabel(scene, 'impale', scene.impaleLabel, locked);
}

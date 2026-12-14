// The army in the hall window, marching down the hill towards the castle. Where it is
// comes from the rules (day.army: 0 far away, 1 at the gate). Far off the soldiers are
// small (far_... pictures); once close they are full size (march_...). Each impaling
// makes them stumble back; at stage 5 (DRACULA) they tremble. Numbers in army.json.
import Phaser from 'phaser';
import { soldiersFor } from '../../game/army.js';
import army from '../../data/army.json';
import { hallWindow } from '../../ui/art.js';
import { ditherTexture } from '../../effects/redDither.js';
import palette from '../../data/palette.json';
import { DEPTH } from './layout.js';

const look = army.window;

// The soldiers, each with a fixed place in the crowd (dx, dy from its middle).
export function createArmyView (scene)
{
    const today = soldiersFor(scene.run.day);
    scene.armyLayer = scene.add.container(0, 0).setDepth(DEPTH.windowArmy);
    scene.soldiers = [];

    for (let i = 0; i < today.count; i++)
    {
        const row = i % look.rows;
        const kind = today.kinds[i % today.kinds.length];
        const soldier = scene.add.image(0, 0, `far_${kind}_a`).setOrigin(0.5, 1);
        soldier.setData({ kind, dx: (i / today.count - 0.5) * look.spread + (row % 2) * 4, dy: (row - 1) * look.rowGap });
        scene.armyLayer.add(soldier);
        scene.soldiers.push(soldier);
    }

    // The red pulse in the window glass when the army is close (behind the hall, so it
    // only shows through the glass).
    const glass = hallWindow();
    scene.windowDanger = scene.add.tileSprite(glass.x, glass.y, glass.width, glass.height, ditherTexture(scene, 4, palette.red))
        .setOrigin(0, 0).setDepth(DEPTH.windowCrows).setVisible(false);

    scene.armyStep = 'a';
    scene.armyStumble = 0;
    scene.time.addEvent({ delay: look.stepMs, loop: true, callback: () => { scene.armyStep = scene.armyStep === 'a' ? 'b' : 'a'; } });
}

// Puts every soldier where the army is now.
export function drawArmy (scene, place)
{
    const share = Phaser.Math.Clamp(place, 0, 1);
    const middleX = look.far.x + (look.near.x - look.far.x) * share;
    const middleY = look.far.y + (look.near.y - look.far.y) * share - scene.armyStumble;
    const big = share >= look.bigFrom;
    const tremble = scene.run.stage >= 5 ? 1 : 0;
    const spread = big ? 1.6 : 0.7 + share;

    scene.windowDanger.setVisible(share >= look.dangerFrom && Math.floor(scene.time.now / 250) % 2 === 0);

    scene.soldiers.forEach((soldier, i) =>
    {
        const kind = soldier.getData('kind');
        const jitter = tremble && (i + Math.floor(scene.time.now / 60)) % 2 ? 1 : 0;

        soldier.setTexture(`${big ? 'march' : 'far'}_${kind}_${scene.armyStep}`);
        soldier.setPosition(
            Math.round(middleX + soldier.getData('dx') * spread + jitter),
            Math.round(middleY + soldier.getData('dy') * (big ? 2 : 1))
        );
    });
}

// An impaling: the army stumbles back (a hop, bigger for a noble).
export function stumbleArmy (scene, times = 1)
{
    scene.tweens.killTweensOf(scene);
    scene.armyStumble = 0;
    scene.tweens.add({ targets: scene, armyStumble: look.stumble * times, duration: 90, yoyo: true });
}

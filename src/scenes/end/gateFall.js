// The fall of the gate, when the army reaches the castle: Vlad's castle seen close up,
// its own gate filling the lower screen, and the army charging the door. The door is
// painted over the castle's own door (cut from gate_sheet to the same size), so it can
// crack and then smash. The first charge cracks
// the gate, the second smashes it open. Every number is in src/data/ending.json "gate".
import Phaser from 'phaser';
import { soldiersFor } from '../../game/army.js';
import { fire } from '../../game/gameEvents.js';
import { toNumber } from '../../ui/colors.js';
import effects from '../../data/effects.json';
import ending from '../../data/ending.json';
import palette from '../../data/palette.json';

const gate = ending.gate;

// Plays the whole fall, then calls `then` (the black and the blade).
export function gateFalls (scene, run, then)
{
    // The castle's gate, and the door picture laid exactly over its painted door. Both
    // are darkened together by the dusk sheet on top.
    scene.add.image(0, 0, gate.background).setOrigin(0, 0).setDepth(0);
    const door = scene.add.image(gate.x, gate.y, gate.pictures[0]).setOrigin(0, 0).setDepth(1);
    scene.add.rectangle(0, 0, 360, 640, toNumber(palette.night), gate.shade).setOrigin(0, 0).setDepth(2);

    // Today's army, in rows below the gate.
    const today = soldiersFor(run.day);
    const soldiers = lineUp(scene, today.kinds);

    // The horns sound, then the first charge.
    fire(scene, 'hornsSound');
    scene.cameras.main.shake(gate.hornsMs, 0.004);
    scene.time.delayedCall(gate.hornsMs, () => charge(scene, soldiers, door, 1, then));
}

// The soldiers in rows at the bottom of the screen, marching on the spot. They use the
// big soldier pictures (charge_...), so they read as men, not specks.
function lineUp (scene, kinds)
{
    const soldiers = [];

    for (let row = 0; row < gate.rows; row++)
    {
        const shift = row % 2 === 1 ? Math.floor(gate.columnGap / 2) : 0;
        const first = 180 - ((gate.perRow - 1) * gate.columnGap) / 2 + shift;

        for (let i = 0; i < gate.perRow; i++)
        {
            const kind = kinds[(i + row) % kinds.length];
            const x = Math.round(first + i * gate.columnGap);
            const y = gate.startY + row * gate.rowGap;
            const soldier = scene.add.image(x, y, `${gate.soldier}${kind}_a`).setOrigin(0.5, 1).setDepth(10 + row);
            soldier.setFlipX(x < 180).setData({ kind, step: 'a', homeX: x, homeY: y });
            soldiers.push(soldier);
        }
    }

    // Each soldier steps (a new picture) every so often, like the army on the hill.
    scene.time.addEvent({
        delay: effects.flee.chargeStepMs,
        loop: true,
        callback: () => soldiers.forEach((s) =>
        {
            if (!s.scene) return; // gone with the black and the blade
            const step = s.getData('step') === 'a' ? 'b' : 'a';
            s.setData('step', step).setTexture(`${gate.soldier}${s.getData('kind')}_${step}`);
        })
    });

    return soldiers;
}

// Charge number `hit`: every soldier runs at the door; when they strike, the gate shows
// its next picture. Then they fall back and charge again, until the gate is smashed.
function charge (scene, soldiers, door, hit, then)
{
    soldiers.forEach((soldier, index) =>
    {
        const x = gate.door.x + Phaser.Math.Between(-gate.door.spread, gate.door.spread);
        soldier.setFlipX(x > soldier.x);
        scene.tweens.add({
            targets: soldier,
            x,
            // Back rows stay a little behind the front ones, so the charge stays a crowd.
            y: gate.door.y + (soldier.getData('homeY') - gate.startY) / 2 + Phaser.Math.Between(-4, 4),
            duration: gate.chargeMs,
            delay: (index % 5) * 30,
            ease: 'Quad.easeIn',
            onUpdate: () => soldier.setPosition(Math.round(soldier.x), Math.round(soldier.y))
        });
    });

    scene.time.delayedCall(gate.chargeMs, () =>
    {
        const smashed = hit >= gate.pictures.length - 1;
        door.setTexture(gate.pictures[hit]);
        throwStones(scene);

        if (smashed)
        {
            // The gate bursts open and the army pours in.
            fire(scene, 'gateBreaks');
            scene.cameras.main.shake(gate.shakeMs * 2, gate.smashShake);
            soldiers.forEach((soldier) => scene.tweens.add({
                targets: soldier,
                y: soldier.y - Phaser.Math.Between(30, 60),
                alpha: 0,
                duration: gate.afterMs,
                ease: 'Quad.easeIn'
            }));
            scene.time.delayedCall(gate.afterMs, then);
            return;
        }

        // The gate cracks; the soldiers stagger back for the next charge.
        fire(scene, 'gateCracks');
        scene.cameras.main.shake(gate.shakeMs, gate.shake);
        soldiers.forEach((soldier) => scene.tweens.add({
            targets: soldier,
            y: soldier.y + gate.recoil,
            x: soldier.x + Phaser.Math.Between(-10, 10),
            duration: gate.recoilMs,
            ease: 'Quad.easeOut',
            onUpdate: () => soldier.setPosition(Math.round(soldier.x), Math.round(soldier.y))
        }));
        scene.time.delayedCall(gate.recoilMs, () => charge(scene, soldiers, door, hit + 1, then));
    });
}

// Chunks of stone fly out from the door when it is struck.
function throwStones (scene)
{
    for (let i = 0; i < gate.stones; i++)
    {
        const stone = scene.add.image(gate.door.x, gate.door.y - 40, `stone_${(i % 4) + 1}`).setDepth(20);
        scene.tweens.add({
            targets: stone,
            x: stone.x + Phaser.Math.Between(-120, 120),
            y: stone.y + Phaser.Math.Between(-80, 40),
            angle: Phaser.Math.Between(-360, 360),
            alpha: 0,
            duration: Phaser.Math.Between(400, 700),
            ease: 'Quad.easeOut',
            onComplete: () => stone.destroy()
        });
    }
}

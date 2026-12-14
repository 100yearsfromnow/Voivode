// Bats (bats.png, made by npm run art): three flying pictures (wings up, level, down) and
// one hanging upside down. Used in court from stage 4 (SHADOW), on the title screen and
// circling Vlad's head at the end. Numbers in src/data/effects.json "bats".
import Phaser from 'phaser';
import { pick } from './blood.js';
import effects from '../data/effects.json';

const FLAP = [ 1, 2, 3, 2 ];

// A bat picture that flaps its wings. `big` bats are for the ending.
export function makeBat (scene, x, y, depth, big = false)
{
    const name = big ? 'bat_big_fly_' : 'bat_fly_';
    const bat = scene.add.image(x, y, name + FLAP[0]).setDepth(depth);
    let frame = 0;

    const flap = scene.time.addEvent({
        delay: pick(effects.bats.flapMs),
        loop: true,
        callback: () =>
        {
            frame = (frame + 1) % FLAP.length;
            if (bat.scene) bat.setTexture(name + FLAP[frame]);
        }
    });

    bat.once(Phaser.GameObjects.Events.DESTROY, () => flap.remove());
    return bat;
}

// One bat flies across `area` ({ x, y, width, height }) from one side to the other,
// swooping up and down, then is removed.
export function batFlyPast (scene, area, depth, speed = pick(effects.bats.speed))
{
    const goRight = Math.random() < 0.5;
    const left = area.x - 30;
    const right = area.x + area.width + 30;
    const y = Phaser.Math.Between(area.y, area.y + area.height);
    const bat = makeBat(scene, goRight ? left : right, y, depth).setFlipX(!goRight);

    scene.tweens.add({
        targets: bat,
        x: goRight ? right : left,
        duration: (right - left) / speed * 1000,
        onUpdate: () => bat.setPosition(Math.round(bat.x), y + Math.round(Math.sin(bat.x / 23) * 10)),
        onComplete: () => bat.destroy()
    });
}

// A bat bursts from (x, y) and flies up and away off the screen.
export function batBurst (scene, x, y, depth)
{
    const goRight = Math.random() < 0.5;
    const bat = makeBat(scene, x, y, depth).setFlipX(!goRight);

    scene.tweens.add({
        targets: bat,
        x: x + (goRight ? 1 : -1) * Phaser.Math.Between(140, 240),
        y: y - Phaser.Math.Between(160, 260),
        duration: Phaser.Math.Between(700, 1100),
        ease: 'Quad.easeIn',
        onUpdate: () => bat.setPosition(Math.round(bat.x), Math.round(bat.y)),
        onComplete: () => bat.destroy()
    });
}

// A bat hanging upside down at (x, y) (the top of its feet), swaying a little.
export function hangBat (scene, x, y, depth)
{
    const bat = scene.add.image(x, y, 'bat_hang').setOrigin(0.5, 0).setDepth(depth);

    scene.time.addEvent({
        delay: Phaser.Math.Between(900, 1600),
        loop: true,
        callback: () => bat.setX(x + Phaser.Math.Between(-1, 1))
    });

    return bat;
}

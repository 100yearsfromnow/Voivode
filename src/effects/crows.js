// Crows (crows.png, made by npm run art): three flying pictures that take turns as it
// flaps, and one perched. They burst off when someone is impaled, and circle over the hill
// at sunset. Numbers in src/data/effects.json "crows".
import Phaser from 'phaser';
import { pick } from './blood.js';
import effects from '../data/effects.json';

const settings = effects.crows;

// The flying pictures in the order they are shown: wings up, level, down, level, again.
const FLAP = [ 1, 2, 3, 2 ];

// A crow picture that flaps. `big` crows are for the sunset hill.
export function makeCrow (scene, x, y, depth, big = false)
{
    const name = big ? 'crow_big_fly_' : 'crow_fly_';
    const crow = scene.add.image(x, y, name + FLAP[0]).setDepth(depth);
    let frame = 0;

    const flap = scene.time.addEvent({
        delay: pick(settings.flapMs),
        loop: true,
        callback: () =>
        {
            frame = (frame + 1) % FLAP.length;
            if (crow.scene) crow.setTexture(name + FLAP[frame]);
        }
    });

    crow.once(Phaser.GameObjects.Events.DESTROY, () => flap.remove());
    return crow;
}

// A crow bursts up from (x, y) and flies off up and away, then is removed.
export function crowBurst (scene, x, y, depth)
{
    const goRight = Math.random() < 0.5;
    const crow = makeCrow(scene, x + Phaser.Math.Between(-8, 8), y, depth).setFlipX(!goRight);

    scene.tweens.add({
        targets: crow,
        x: crow.x + (goRight ? 1 : -1) * Phaser.Math.Between(90, 200),
        y: y - Phaser.Math.Between(120, 220),
        duration: pick(settings.burstMs),
        ease: 'Quad.easeIn',
        onUpdate: () => crow.setPosition(Math.round(crow.x), Math.round(crow.y)),
        onComplete: () => crow.destroy()
    });
}

// A crow that flies across `area` ({ x, y, width, height }) again and again.
export function crowCircling (scene, area, depth, big = false)
{
    const crow = makeCrow(scene, area.x, area.y, depth, big);

    const across = () =>
    {
        if (!crow.scene) return;

        const goRight = Math.random() < 0.5;
        const left = area.x - 20;
        const right = area.x + area.width + 20;
        const y = Phaser.Math.Between(area.y, area.y + area.height);
        crow.setPosition(goRight ? left : right, y).setFlipX(!goRight);

        scene.tweens.add({
            targets: crow,
            x: goRight ? right : left,
            duration: (right - left) / pick(settings.speed) * 1000,
            onUpdate: () => crow.setPosition(Math.round(crow.x), y + Math.round(Math.sin(crow.x / 9) * 2)),
            onComplete: across
        });
    };

    across();
    return crow;
}

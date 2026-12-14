// Crows circling the hill in the hall window. The bigger the BLOODLUST streak, the more
// crows come. Each crow is a picture from crows.png (made by npm run art): three flying
// pictures that take turns as it flaps, and one perched. It flies across the window, then
// comes back in from the other side. The siege has bigger crows (addSiegeCrows).
// Numbers are in src/data/effects.json under "bloodlust" > "crows".
import Phaser from 'phaser';
import { pick } from './blood.js';
import effects from '../data/effects.json';

const settings = effects.bloodlust.crows;

// The flying pictures in the order they are shown: wings up, level, down, level, again.
const FLAP = [ 1, 2, 3, 2 ];

// How many crows a streak brings.
export function crowsForStreak (streak)
{
    return Math.min(settings.max, Math.floor(streak * settings.perStreak));
}

// Makes the crows in `area` ({ x, y, width, height }) match `count`: adds new ones or
// sends some away. They live in `parent` (a Container), so they can sit behind the hall
// and only show through the window glass.
export function setCrows (scene, parent, area, count)
{
    if (!scene.crows)
    {
        scene.crows = [];
    }

    while (scene.crows.length < count)
    {
        scene.crows.push(addCrow(scene, parent, area));
    }

    while (scene.crows.length > count)
    {
        removeCrow(scene.crows.pop());
    }
}

// One crow: both pictures drawn from pixels, flying left or right across the area.
function addCrow (scene, parent, area)
{
    const crow = makeCrow(scene, parent);
    flyAcross(scene, crow, area, true);
    return crow;
}

// One crow that flies past once, from one side of the area to the other, at `speed`
// pixels a second, and is then removed. The title screen uses it now and then.
export function flyPast (scene, parent, area, speed)
{
    const crow = makeCrow(scene, parent);
    const goRight = Phaser.Math.Between(0, 1) === 0;
    const left = area.x - 8;
    const right = area.x + area.width + 8;
    const y = Phaser.Math.Between(area.y + 4, area.y + Math.floor(area.height * 0.6));

    crow.setPosition(goRight ? left : right, y);
    crow.setFlipX(!goRight);

    scene.tweens.add({
        targets: crow,
        x: goRight ? right : left,
        duration: (right - left) / speed * 1000,
        ease: 'Linear',
        onUpdate: () =>
        {
            crow.x = Math.round(crow.x);
            crow.y = y + Math.round(Math.sin(crow.x / 9) * 2);
        },
        onComplete: () => removeCrow(crow)
    });
}

// Adds a crow picture to `parent` and starts it flapping. `big` crows are for the siege.
// The pictures face right; flip it (setFlipX) to fly left.
function makeCrow (scene, parent, big = false)
{
    const name = big ? 'crow_big_fly_' : 'crow_fly_';
    const crow = scene.add.image(0, 0, name + FLAP[0]);
    parent.add(crow);

    // Flap: show the next flying picture every so often.
    let frame = 0;
    const flap = scene.time.addEvent({
        delay: pick(settings.flapMs),
        loop: true,
        callback: () =>
        {
            frame = (frame + 1) % FLAP.length;
            crow.setTexture(name + FLAP[frame]);
        }
    });

    crow.setData('flap', flap);
    return crow;
}

// The crow flies from one side of the area to the other, at a random height, then again.
// `firstTime`: start somewhere in the middle, so new crows show up at once.
function flyAcross (scene, crow, area, firstTime)
{
    if (!crow.scene)
    {
        return; // the crow was sent away
    }

    const goRight = Phaser.Math.Between(0, 1) === 0;
    const left = area.x - 8;
    const right = area.x + area.width + 8;
    const startX = firstTime ? Phaser.Math.Between(area.x, area.x + area.width) : (goRight ? left : right);
    const endX = goRight ? right : left;
    const y = Phaser.Math.Between(area.y + 4, area.y + Math.floor(area.height * 0.6));
    const speed = pick(settings.speed);

    crow.setPosition(startX, y);
    crow.setFlipX(!goRight);

    // A gentle up-and-down bob while it flies, in whole pixels.
    const tween = scene.tweens.add({
        targets: crow,
        x: endX,
        duration: Math.abs(endX - startX) / speed * 1000,
        ease: 'Linear',
        onUpdate: () =>
        {
            crow.x = Math.round(crow.x);
            crow.y = y + Math.round(Math.sin(crow.x / 9) * 2);
        },
        onComplete: () => flyAcross(scene, crow, area, false)
    });

    crow.setData('tween', tween);
}

// Sends a crow away: stops its flapping and flying, and removes it.
function removeCrow (crow)
{
    crow.getData('flap')?.remove();
    crow.getData('tween')?.stop();
    crow.destroy();
}

// ---------------------------------------------------------------- At the siege

// Big crows over the siege hill: `flying` of them circling across `area`, and one perched
// on each spot in `perches` ([{ x, y }], the tops of stakes), facing a random way.
// They live in `parent`.
export function addSiegeCrows (scene, parent, area, flying, perches)
{
    for (let i = 0; i < flying; i++)
    {
        const crow = makeCrow(scene, parent, true);
        flyAcross(scene, crow, area, true);
    }

    perches.forEach((spot) =>
    {
        const crow = scene.add.image(spot.x, spot.y, 'crow_big_perch').setOrigin(0.5, 1);
        crow.setFlipX(Phaser.Math.Between(0, 1) === 0);
        parent.add(crow);
    });
}

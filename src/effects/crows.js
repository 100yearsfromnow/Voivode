// Crows circling the hill in the hall window. The bigger the BLOODLUST streak, the more
// crows come. Each crow is a few dark pixels that flap (two pictures: wings up, wings down)
// and fly across the window, then come back in from the other side.
// Numbers are in src/data/effects.json under "bloodlust" > "crows".
import Phaser from 'phaser';
import { pick } from './blood.js';
import { toNumber } from '../ui/colors.js';
import effects from '../data/effects.json';

const settings = effects.bloodlust.crows;

// The two pictures of a crow, 7 pixels wide. '#' is a dark pixel.
const WINGS_UP = [ '#.....#', '.#...#.', '..###..' ];
const WINGS_DOWN = [ '..###..', '.#...#.', '#.....#' ];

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

// Draws a crow (wings up and wings down) in `parent` and starts it flapping.
function makeCrow (scene, parent)
{
    const color = toNumber(settings.color);
    const up = drawShape(scene, WINGS_UP, color);
    const down = drawShape(scene, WINGS_DOWN, color).setVisible(false);
    const crow = scene.add.container(0, 0, [ up, down ]);
    parent.add(crow);

    // Flap: swap the two pictures every so often.
    const flap = scene.time.addEvent({
        delay: pick(settings.flapMs),
        loop: true,
        callback: () =>
        {
            up.setVisible(!up.visible);
            down.setVisible(!down.visible);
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

// Draws a small shape from rows of '#' and '.', centred on (0, 0).
function drawShape (scene, rows, color)
{
    const pixels = [];
    const width = rows[0].length;

    rows.forEach((row, y) =>
    {
        for (let x = 0; x < width; x++)
        {
            if (row[x] === '#')
            {
                pixels.push(scene.add.rectangle(x - Math.floor(width / 2), y - 1, 1, 1, color));
            }
        }
    });

    return scene.add.container(0, 0, pixels);
}

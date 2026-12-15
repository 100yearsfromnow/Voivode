// The only teaching in the game: an arrow with a word or two, the first time something
// happens in a run, gone as soon as the player does it.
//   'swipeUp': the first prisoner on day 1: an arrow pointing up, "SWIPE UP!"
//   'drink':   the first time the chalice is full: an arrow at it, "DRINK"
//   'aside':   the first messenger or briber: arrows left and right, "SWIPE ASIDE"
// Words in src/data/tutorial.json. run.tutorial remembers which have been shown.
import { royalText, ink } from '../../ui/royalUI.js';
import { toNumber } from '../../ui/colors.js';
import tutorial from '../../data/tutorial.json';
import palette from '../../data/palette.json';
import { DEPTH } from './layout.js';

// Shows arrow `which` at (x, y) once per run. `direction`: 'up', 'down' or 'sideways'.
export function showArrow (scene, which, x, y, direction)
{
    if (scene.run.tutorial[which])
    {
        return;
    }

    scene.run.tutorial[which] = 'showing';
    hideArrow(scene);

    const color = toNumber(palette[tutorial.color]);
    const words = royalText(scene, 0, direction === 'down' ? -34 : 30, tutorial[which], { size: 19, maxWidth: 260, color: ink.gold });
    const backing = scene.add.rectangle(0, words.y, words.displayWidth + 20, words.displayHeight + 12, toNumber(ink.dark), 0.94).setStrokeStyle(1, toNumber(ink.gold));
    const parts = [ backing, words ];

    if (direction === 'sideways')
    {
        parts.push(arrow(scene, -40, 0, 'left', color), arrow(scene, 40, 0, 'right', color));
    }
    else
    {
        parts.push(arrow(scene, 0, 0, direction, color));
    }

    // Keep the words on the screen, even when the arrow points near an edge.
    const half = backing.width / 2 + 4;
    const shift = Math.max(half - x, Math.min(0, 360 - half - x));
    words.x += shift;
    backing.x += shift;

    const box = scene.add.container(x, y, parts).setDepth(DEPTH.tutorial);
    scene.arrow = { which, box };

    // It bobs in the direction to swipe.
    const along = direction === 'sideways' ? { x: x + tutorial.bobPixels } : { y: y + (direction === 'up' ? -1 : 1) * tutorial.bobPixels };
    scene.tweens.add({ targets: box, ...along, duration: tutorial.bobMs, yoyo: true, repeat: -1 });
}

// The player did it: the arrow goes, and never comes back this run.
export function doneArrow (scene, which)
{
    if (scene.arrow?.which === which)
    {
        hideArrow(scene);
    }

    scene.run.tutorial[which] = 'done';
}

function hideArrow (scene)
{
    scene.arrow?.box.destroy();
    scene.arrow = null;
}

// A chunky pixel arrow pointing `way`, its point at (x, y) offset by its length.
function arrow (scene, x, y, way, color)
{
    const parts = [];
    const tall = 22;

    for (let row = 0; row < 9; row++)
    {
        const half = row;
        // The head: rows getting wider away from the point.
        parts.push(rowOf(scene, way, row, half, color));
    }

    // The shaft.
    if (way === 'up') parts.push(scene.add.rectangle(0, 9, 6, tall - 9, color).setOrigin(0.5, 0));
    if (way === 'down') parts.push(scene.add.rectangle(0, -9, 6, tall - 9, color).setOrigin(0.5, 1));
    if (way === 'left') parts.push(scene.add.rectangle(9, 0, tall - 9, 6, color).setOrigin(0, 0.5));
    if (way === 'right') parts.push(scene.add.rectangle(-9, 0, tall - 9, 6, color).setOrigin(1, 0.5));

    const offset = { up: [ 0, -tall ], down: [ 0, tall ], left: [ -tall + 10, 0 ], right: [ tall - 10, 0 ] }[way];
    return scene.add.container(x + offset[0], y + offset[1], parts);
}

// One row of an arrow head, `row` pixels from the point, 2 x `half` + 1 wide.
function rowOf (scene, way, row, half, color)
{
    if (way === 'up') return scene.add.rectangle(0, row, half * 2 + 1, 1, color);
    if (way === 'down') return scene.add.rectangle(0, -row, half * 2 + 1, 1, color);
    if (way === 'left') return scene.add.rectangle(row, 0, 1, half * 2 + 1, color);
    return scene.add.rectangle(-row, 0, 1, half * 2 + 1, color);
}

// Tiny pixel pictures drawn from rows of letters (src/data/icons.json): skulls for a
// prisoner's worth, coins for gold and prices, a tick and a cross for the RULEBOOK.
// They are drawn with plain square pixels, so they stay sharp at any whole-number scale.
import { toNumber } from './colors.js';
import iconData from '../data/icons.json';
import palette from '../data/palette.json';

// How big an icon is, in pixels at scale 1: { width, height }.
export function iconSize (name)
{
    const rows = iconData.icons[name];
    return { width: rows[0].length, height: rows.length };
}

// Draws icon `name` with its middle at (x, y), each pixel `scale` x `scale` (a whole number).
// Returns the Graphics object, so it can be put in a Container or destroyed.
export function addIcon (scene, name, x, y, scale = 1)
{
    const rows = iconData.icons[name];
    const { width, height } = iconSize(name);
    const g = scene.add.graphics();

    // Whole pixels: the top-left corner is rounded, so the icon never sits between pixels.
    const left = Math.round(x - (width * scale) / 2);
    const top = Math.round(y - (height * scale) / 2);

    rows.forEach((row, rowIndex) =>
    {
        [ ...row ].forEach((letter, column) =>
        {
            const colorName = iconData.colors[letter];

            if (colorName)
            {
                g.fillStyle(toNumber(palette[colorName]));
                g.fillRect(left + column * scale, top + rowIndex * scale, scale, scale);
            }
        });
    });

    return g;
}

// A row of `count` icons with their middles on the line y, centred on x, `gap` pixels
// apart (from one middle to the next). Returns them in a list.
export function addIconRow (scene, name, count, x, y, gap, scale = 1)
{
    const icons = [];
    const first = x - ((count - 1) * gap) / 2;

    for (let i = 0; i < count; i++)
    {
        icons.push(addIcon(scene, name, Math.round(first + i * gap), y, scale));
    }

    return icons;
}

// A stack of `count` flat coins standing on (x, bottom): a price or a pile of gold,
// without a number. Each coin is 2 pixels above the one under it.
export function addCoinStack (scene, count, x, bottom, scale = 1)
{
    const coins = [];

    for (let i = 0; i < count; i++)
    {
        coins.push(addIcon(scene, 'coinFlat', x, bottom - (1 + i * 2) * scale, scale));
    }

    return coins;
}

// Gold without a number: `count` flat coins in stacks of `perStack`, standing side by side
// on the line `bottom`, `gap` pixels apart, the whole group centred on x. At most
// `mostStacks` stacks (more gold than that and the pile stays full).
// Used for prices at THE FEAST (a price of 8 = a stack of 5 and a stack of 3).
//   scale: how many times the size each coin is drawn (a whole number)
export function addCoinStacks (scene, count, x, bottom, perStack = 5, gap = 9, mostStacks = 8, scale = 1)
{
    const shown = Math.min(count, perStack * mostStacks);
    const stacks = Math.ceil(shown / perStack);
    const first = x - ((stacks - 1) * gap) / 2;
    const coins = [];

    for (let i = 0; i < stacks; i++)
    {
        const inStack = Math.min(perStack, shown - i * perStack);
        coins.push(...addCoinStack(scene, inStack, Math.round(first + i * gap), bottom, scale));
    }

    return coins;
}

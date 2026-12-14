// The picture at the top of THE FEAST: Vlad dines alone at a long table among the
// stakes, at dusk. Greybox for now: plain shapes in palette colours, no art yet.
// When the painting exists, put it in art/raw, add it to art/artRecipe.json, run
// npm run art, and draw it here with addArt instead of these shapes.
import { toNumber } from '../../ui/colors.js';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';

// Adds a plain rectangle centred on (x, y) at the table's depth.
function box (scene, x, y, width, height, color)
{
    return scene.add.rectangle(x, y, width, height, toNumber(color)).setDepth(DEPTH.table);
}

// Draws the whole greybox: the dusk sky, the stakes behind, the table, the food and Vlad.
export function drawFeastTable (scene)
{
    const t = LAYOUT.table;
    const width = t.right - t.left;
    const middle = (t.left + t.right) / 2;

    // A dusk sky behind it all, framed in brass.
    const sky = box(scene, middle, (t.top + t.bottom) / 2, width, t.bottom - t.top, palette.dusk);
    sky.setStrokeStyle(1, toNumber(palette.brass));

    drawStakes(scene);

    // The ground the table stands on.
    box(scene, middle, t.bottom - 8, width, 16, palette.earth);

    // The long table: its top, the front edge, and four legs.
    box(scene, middle + 10, t.y, 240, 5, palette.wood);
    box(scene, middle + 10, t.y + 5, 240, 4, palette.earth);
    [ -110, -40, 60, 130 ].forEach((offset) => box(scene, middle + 10 + offset, t.y + 15, 4, 18, palette.earth));

    drawFood(scene, middle + 10, t.y);
    drawVlad(scene, t.left + 34, t.y);
}

// A row of stakes behind the table, some taller than others, each with blood at the tip.
function drawStakes (scene)
{
    const t = LAYOUT.table;
    const heights = [ 70, 92, 60, 104, 80, 96, 66, 88, 100, 74, 90, 62, 84 ];
    const gap = (t.right - t.left - 30) / (heights.length - 1);

    heights.forEach((height, index) =>
    {
        const x = Math.round(t.left + 15 + index * gap);
        const groundY = t.bottom - 16;
        const topY = groundY - height;

        box(scene, x, topY + height / 2, 3, height, palette.wood);
        box(scene, x, topY + 2, 3, 4, palette.blood);

        // Every other stake carries a dark shape: someone Vlad judged.
        if (index % 2 === 0)
        {
            box(scene, x, topY + 14, 7, 14, palette.iron);
        }
    });
}

// Plates, goblets and a roast along the table top.
function drawFood (scene, middle, tableY)
{
    [ -80, -20, 40, 100 ].forEach((offset) =>
    {
        box(scene, middle + offset, tableY - 3, 12, 2, palette.bone); // a plate
        box(scene, middle + offset + 10, tableY - 6, 3, 7, palette.gold); // a goblet
        box(scene, middle + offset + 10, tableY - 9, 3, 2, palette.red);  // wine in it
    });

    // The roast in the middle.
    box(scene, middle + 10, tableY - 6, 18, 8, palette.fire);
}

// Vlad at the head of the table, in his chair: a plain box figure with a gold crown.
function drawVlad (scene, x, tableY)
{
    box(scene, x - 8, tableY - 14, 5, 44, palette.earth);  // the chair's high back
    box(scene, x, tableY - 6, 14, 26, palette.blood);      // his red cloak
    box(scene, x, tableY - 25, 9, 10, palette.bone);       // his face
    box(scene, x, tableY - 21, 9, 2, palette.night);       // his moustache
    box(scene, x, tableY - 31, 11, 3, palette.gold);       // his crown
    box(scene, x + 10, tableY - 6, 8, 3, palette.blood);   // an arm reaching for the cup
}

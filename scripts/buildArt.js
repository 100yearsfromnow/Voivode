// npm run art
//
// Turns the big painted pictures in art/raw into small pixel art for the game.
// It reads art/artRecipe.json to know what to make, and writes:
//   public/assets/<name>.png   one image per picture or per drawing on a sheet
//   src/data/artPalette.json   the colours the art is allowed to use
//   src/data/art.json          the size of every image, and where the hall's window is
//
// The steps for every picture:
//   1. Magenta (#FF00FF) background becomes see-through.
//   2. Sheets are split into one image per drawing.
//   3. Each image is shrunk to its size in the 360x640 game. Every game pixel is the
//      average of the square of source pixels it covers, and is either fully solid
//      or fully see-through, so there are no soft or blurry edges.
//   (Cutouts, recipe "cutouts", are pictures already on a see-through background, like the
//    title logo: they keep their own see-through parts and are shrunk to a set width.)
//   4. Recolours (recipe "recolours") make a new image from one already made, by painting
//      its grey parts in other colours (the gold wax pot is the grey jail pot, in gold).
//      Repaints (recipe "repaints") do the same for the parts of one colour (say the red
//      wax on a letter, which becomes green or black wax), and pastes (recipe "pastes") copy
//      a round part of one image onto another (the letter's wax seal onto the travel pass).
//   5. Every pixel is snapped to the nearest colour of the art palette.
//   (Spare art, "spare": true on a recipe entry, is made too but the game doesn't use it
//    yet: it doesn't load it, and its colours don't change the art palette.)
//   6. App icons (recipe "icons"): a drawing shrunk onto a square of one palette colour,
//      given a dark outline, then blown up by a whole number to each icon size.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { PNG } from 'pngjs';

const RAW = 'art/raw/';
const OUT = 'public/assets/';
const recipe = JSON.parse(readFileSync('art/artRecipe.json', 'utf8'));
const basePalette = JSON.parse(readFileSync('src/data/palette.json', 'utf8'));

// ---------- Reading and writing pictures ----------

// A picture here is { width, height, data }, where data holds 4 numbers per pixel:
// red, green, blue and alpha (0 = see-through, 255 = solid), row by row.
function loadPicture (file)
{
    const png = PNG.sync.read(readFileSync(RAW + file));

    return { width: png.width, height: png.height, data: png.data };
}

function savePicture (picture, name)
{
    const png = new PNG({ width: picture.width, height: picture.height });
    picture.data.copy(png.data);
    writeFileSync(OUT + name + '.png', PNG.sync.write(png));
}

function newPicture (width, height)
{
    return { width, height, data: Buffer.alloc(width * height * 4) };
}

// ---------- Step 1: magenta becomes see-through ----------

// Painted magenta is never exactly #FF00FF, and its edges blend into the drawing,
// so any pixel with much more red and blue than green counts as background.
function isMagenta (r, g, b)
{
    return Math.min(r, b) - g > 80;
}

function removeMagenta (picture)
{
    const d = picture.data;

    for (let i = 0; i < d.length; i += 4)
    {
        if (isMagenta(d[i], d[i + 1], d[i + 2]))
        {
            d[i + 3] = 0;
        }
    }
}

// A mask is a second picture the same size: wherever it is magenta, the picture
// becomes see-through. The hall uses one to open its window glass.
function applyMask (picture, maskFile)
{
    const mask = loadPicture(maskFile);

    for (let i = 0; i < picture.data.length; i += 4)
    {
        if (isMagenta(mask.data[i], mask.data[i + 1], mask.data[i + 2]))
        {
            picture.data[i + 3] = 0;
        }
    }
}

// Makes every pixel outside the shape (a list of [x, y] corners) see-through.
function keepInsideShape (picture, corners)
{
    for (let y = 0; y < picture.height; y++)
    {
        for (let x = 0; x < picture.width; x++)
        {
            if (!insideShape(x + 0.5, y + 0.5, corners))
            {
                picture.data[(y * picture.width + x) * 4 + 3] = 0;
            }
        }
    }
}

// Is the point (x, y) inside the shape? Counts how many of the shape's edges a line
// from the point to the right crosses: an odd number means inside.
function insideShape (x, y, corners)
{
    let inside = false;

    for (let i = 0, j = corners.length - 1; i < corners.length; j = i++)
    {
        const [ xi, yi ] = corners[i];
        const [ xj, yj ] = corners[j];

        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
        {
            inside = !inside;
        }
    }

    return inside;
}

// ---------- Step 2: cutting pictures up ----------

// Copies the rectangle (x, y, width, height) out of a picture.
function crop (picture, x, y, width, height)
{
    const out = newPicture(width, height);

    for (let row = 0; row < height; row++)
    {
        const from = ((y + row) * picture.width + x) * 4;
        picture.data.copy(out.data, row * width * 4, from, from + width * 4);
    }

    return out;
}

// Finds each separate drawing on a sheet. The sheet is looked at in squares of
// CELL pixels: a square is "used" if any pixel in it is solid. Used squares that
// touch belong to the same drawing (so a drip of wax stays with its pot).
const CELL = 16;

function findDrawings (sheet, cellSize = CELL)
{
    const cols = Math.ceil(sheet.width / cellSize);
    const rows = Math.ceil(sheet.height / cellSize);
    const used = markUsedCells(sheet, cols, rows, cellSize);
    const seen = new Uint8Array(cols * rows);
    const boxes = [];

    for (let start = 0; start < used.length; start++)
    {
        if (used[start] && !seen[start])
        {
            boxes.push(floodBox(used, seen, start, cols, rows));
        }
    }

    // Tiny specks (fewer than 6 squares) are leftover paint, not drawings.
    return boxes
        .filter(box => box.cells * cellSize * cellSize >= 6 * CELL * CELL)
        .map(box => clampBox(box, sheet, cellSize));
}

function markUsedCells (sheet, cols, rows, cellSize)
{
    const used = new Uint8Array(cols * rows);

    for (let y = 0; y < sheet.height; y++)
    {
        for (let x = 0; x < sheet.width; x++)
        {
            if (sheet.data[(y * sheet.width + x) * 4 + 3] > 0)
            {
                used[Math.floor(y / cellSize) * cols + Math.floor(x / cellSize)] = 1;
            }
        }
    }

    return used;
}

// Walks over all used squares touching `start` and returns the box around them.
function floodBox (used, seen, start, cols, rows)
{
    const box = { left: Infinity, top: Infinity, right: -1, bottom: -1, cells: 0 };
    const todo = [ start ];
    seen[start] = 1;

    while (todo.length > 0)
    {
        const cell = todo.pop();
        const cx = cell % cols;
        const cy = Math.floor(cell / cols);

        box.left = Math.min(box.left, cx);
        box.right = Math.max(box.right, cx);
        box.top = Math.min(box.top, cy);
        box.bottom = Math.max(box.bottom, cy);
        box.cells++;

        // Look at the 8 squares around this one.
        for (let dy = -1; dy <= 1; dy++)
        {
            for (let dx = -1; dx <= 1; dx++)
            {
                const nx = cx + dx;
                const ny = cy + dy;
                const next = ny * cols + nx;

                if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && used[next] && !seen[next])
                {
                    seen[next] = 1;
                    todo.push(next);
                }
            }
        }
    }

    return box;
}

// Turns a box of squares into a box of pixels that stays inside the sheet.
function clampBox (box, sheet, cellSize)
{
    const x = box.left * cellSize;
    const y = box.top * cellSize;

    return {
        x, y,
        width: Math.min(sheet.width, (box.right + 1) * cellSize) - x,
        height: Math.min(sheet.height, (box.bottom + 1) * cellSize) - y
    };
}

// Puts the drawings in reading order and gives them the names from the recipe:
// the top row first (left to right), then the next row.
function nameDrawings (boxes, rowsOfNames, sheetName)
{
    const total = rowsOfNames.flat().length;

    if (boxes.length !== total)
    {
        throw new Error(`${sheetName}: found ${boxes.length} drawings but the recipe names ${total}`);
    }

    const byHeight = [ ...boxes ].sort((a, b) => (a.y + a.height / 2) - (b.y + b.height / 2));
    const named = [];

    rowsOfNames.forEach(names =>
    {
        const row = byHeight.splice(0, names.length).sort((a, b) => a.x - b.x);
        row.forEach((box, i) => named.push({ name: names[i], box }));
    });

    return named;
}

// ---------- Step 3: shrinking with square pixels ----------

// Shrinks a picture so that every `shrink` x `shrink` square of source pixels
// becomes one game pixel. The colour is the average of the solid source pixels;
// the game pixel is solid only if at least half of its square was solid.
// solidAlpha: how solid (1..255) a source pixel must be to count. Paintings on magenta
// are either solid or see-through, so 1 is enough; a cutout's soft halo needs more.
function shrinkPicture (picture, shrink, solidAlpha = 1)
{
    const width = Math.max(1, Math.round(picture.width / shrink));
    const height = Math.max(1, Math.round(picture.height / shrink));
    const out = newPicture(width, height);

    for (let y = 0; y < height; y++)
    {
        for (let x = 0; x < width; x++)
        {
            averageSquare(picture, out, x, y, picture.width / width, picture.height / height, solidAlpha);
        }
    }

    return out;
}

function averageSquare (picture, out, x, y, stepX, stepY, solidAlpha)
{
    const x0 = Math.floor(x * stepX);
    const x1 = Math.max(x0 + 1, Math.floor((x + 1) * stepX));
    const y0 = Math.floor(y * stepY);
    const y1 = Math.max(y0 + 1, Math.floor((y + 1) * stepY));
    let r = 0, g = 0, b = 0, solid = 0;

    for (let sy = y0; sy < y1; sy++)
    {
        for (let sx = x0; sx < x1; sx++)
        {
            const i = (sy * picture.width + sx) * 4;

            if (picture.data[i + 3] >= solidAlpha)
            {
                r += picture.data[i];
                g += picture.data[i + 1];
                b += picture.data[i + 2];
                solid++;
            }
        }
    }

    const o = (y * out.width + x) * 4;
    const count = (x1 - x0) * (y1 - y0);

    if (solid * 2 >= count)
    {
        out.data[o] = Math.round(r / solid);
        out.data[o + 1] = Math.round(g / solid);
        out.data[o + 2] = Math.round(b / solid);
        out.data[o + 3] = 255;
    }
}

// "cover": shrink until the picture just covers width x height, then cut off the
// sides (keeping the part at focusX) or the bottom/top (keeping the middle).
function coverPicture (picture, width, height, focusX)
{
    const shrink = Math.min(picture.width / width, picture.height / height);
    const cutWidth = Math.round(width * shrink);
    const cutHeight = Math.round(height * shrink);
    const x = Math.round((picture.width - cutWidth) * focusX);
    const y = Math.round((picture.height - cutHeight) / 2);
    const small = shrinkPicture(crop(picture, x, y, cutWidth, cutHeight), shrink);

    // Rounding can leave the result one pixel off; trim it to the exact size.
    return crop(small, 0, 0, Math.min(width, small.width), Math.min(height, small.height));
}

// ---------- Step 4: the art palette ----------

// How different two colours look. Plain RGB distance, with red and blue weighted
// by how bright the colours are ("redmean"), which matches the eye better.
function colourDistance (a, b)
{
    const meanRed = (a[0] + b[0]) / 2;
    const dr = a[0] - b[0];
    const dg = a[1] - b[1];
    const db = a[2] - b[2];

    return (2 + meanRed / 256) * dr * dr + 4 * dg * dg + (2 + (255 - meanRed) / 256) * db * db;
}

function hexToRgb (hex)
{
    const n = parseInt(hex.slice(1), 16);

    return [ (n >> 16) & 255, (n >> 8) & 255, n & 255 ];
}

function rgbToHex (rgb)
{
    return '#' + rgb.map(v => v.toString(16).padStart(2, '0').toUpperCase()).join('');
}

// Counts the colours used by all the shrunk images, grouped into small buckets
// so there are a few thousand to compare instead of hundreds of thousands.
function countColours (pictures)
{
    const counts = new Map();

    pictures.forEach(picture =>
    {
        for (let i = 0; i < picture.data.length; i += 4)
        {
            if (picture.data[i + 3] === 0) continue;

            const key = ((picture.data[i] >> 2) << 12) | ((picture.data[i + 1] >> 2) << 6) | (picture.data[i + 2] >> 2);
            counts.set(key, (counts.get(key) || 0) + 1);
        }
    });

    return [ ...counts ].map(([ key, count ]) =>
        ({ rgb: [ ((key >> 12) << 2) + 2, (((key >> 6) & 63) << 2) + 2, ((key & 63) << 2) + 2 ], count }));
}

// In-between shades: a third, half and two thirds of the way between every two
// colours of palette.json. These are the only extra colours the art may use.
function shadeCandidates (base)
{
    const shades = [];

    for (let i = 0; i < base.length; i++)
    {
        for (let j = i + 1; j < base.length; j++)
        {
            [ 1 / 3, 1 / 2, 2 / 3 ].forEach(t =>
                shades.push(base[i].map((v, k) => Math.round(v + (base[j][k] - v) * t))));
        }
    }

    return shades;
}

// Builds the art palette: the 12 colours of palette.json, then one at a time the
// in-between shade that makes the art look most like the original, until there
// are paletteShades extra shades.
function buildArtPalette (pictures)
{
    const base = Object.values(basePalette).map(hexToRgb);
    const colours = countColours(pictures);
    const candidates = shadeCandidates(base);
    const best = colours.map(c => Math.min(...base.map(p => colourDistance(c.rgb, p))));
    const chosen = [];

    for (let round = 0; round < recipe.paletteShades; round++)
    {
        const pick = bestCandidate(candidates, colours, best);
        chosen.push(pick);
        colours.forEach((c, i) => { best[i] = Math.min(best[i], colourDistance(c.rgb, pick)); });
    }

    return [ ...base, ...chosen ];
}

// The candidate shade that lowers the total colour error the most.
function bestCandidate (candidates, colours, best)
{
    let pick = candidates[0];
    let pickGain = -1;

    candidates.forEach(shade =>
    {
        let gain = 0;

        colours.forEach((c, i) =>
        {
            const d = colourDistance(c.rgb, shade);
            if (d < best[i]) gain += (best[i] - d) * c.count;
        });

        if (gain > pickGain)
        {
            pick = shade;
            pickGain = gain;
        }
    });

    return pick;
}

// Replaces every solid pixel with the nearest palette colour.
function snapToPalette (picture, palette)
{
    const d = picture.data;

    for (let i = 0; i < d.length; i += 4)
    {
        if (d[i + 3] === 0) continue;

        const rgb = [ d[i], d[i + 1], d[i + 2] ];
        let nearest = palette[0];

        palette.forEach(p =>
        {
            if (colourDistance(rgb, p) < colourDistance(rgb, nearest)) nearest = p;
        });

        d[i] = nearest[0];
        d[i + 1] = nearest[1];
        d[i + 2] = nearest[2];
    }
}

// ---------- Putting it together ----------

// Makes one whole picture (hall, hill, desk) at its game size.
function makePicture (entry)
{
    let picture = loadPicture(entry.source);
    removeMagenta(picture);

    if (entry.seeThroughMask)
    {
        applyMask(picture, entry.seeThroughMask);
    }

    // keepShape: a list of [x, y] corners in source pixels. Only the part of the painting
    // inside that shape is kept; the rest becomes see-through (Vlad's head cut out of
    // his portrait).
    if (entry.keepShape)
    {
        keepInsideShape(picture, entry.keepShape);
    }

    if (entry.cropTop)
    {
        picture = crop(picture, 0, entry.cropTop, picture.width, picture.height - entry.cropTop);
    }

    // crop: [x, y, width, height] in source pixels: only this part of the painting is used.
    if (entry.crop)
    {
        picture = crop(picture, ...entry.crop);
    }

    const small = coverPicture(picture, entry.width, entry.height, entry.focusX ?? 0.5);

    // darken: 0..1, how bright to keep the picture (0.6 = a little darker), for a part
    // of the scene that should sit back in the shadows.
    if (entry.darken)
    {
        darkenPicture(small, entry.darken);
    }

    return { name: entry.name, picture: small, spare: entry.spare };
}

// grid: [columns, rows]. For a sheet whose drawings are too close to find one by one (a
// spear tip touching the row above): the sheet is cut into equal cells, one drawing each,
// named by 'rows' in reading order. In each cell the biggest drawing is the one named;
// with 'pieceRows', everything else in the cell (a weapon dropped beside a running soldier)
// becomes a second image, named by 'pieceRows'. findCell: the size of the squares used to
// tell drawings apart (16 if left out); smaller tells apart drawings that nearly touch.
function cutGrid (sheet, entry)
{
    const [ columns, rows ] = entry.grid;
    const cellWidth = Math.floor(sheet.width / columns);
    const cellHeight = Math.floor(sheet.height / rows);
    const named = [];

    for (let row = 0; row < rows; row++)
    {
        for (let column = 0; column < columns; column++)
        {
            const x = column * cellWidth;
            const y = row * cellHeight;
            const cell = crop(sheet, x, y, cellWidth, cellHeight);
            const pieces = findDrawings(cell, entry.findCell ?? CELL).sort((a, b) => b.width * b.height - a.width * a.height);

            if (pieces.length === 0)
            {
                throw new Error(`${entry.source}: cell ${column + 1}, ${row + 1} is empty`);
            }

            const shift = (box) => ({ ...box, x: box.x + x, y: box.y + y });
            named.push({ name: entry.rows[row][column], box: shift(pieces[0]) });

            if (entry.pieceRows)
            {
                if (pieces.length < 2)
                {
                    throw new Error(`${entry.source}: cell ${column + 1}, ${row + 1} has no second piece`);
                }

                named.push({ name: entry.pieceRows[row][column], box: shift(joinBoxes(pieces.slice(1))) });
            }
        }
    }

    return named;
}

// The smallest box round several boxes.
function joinBoxes (boxes)
{
    const left = Math.min(...boxes.map(b => b.x));
    const top = Math.min(...boxes.map(b => b.y));
    const right = Math.max(...boxes.map(b => b.x + b.width));
    const bottom = Math.max(...boxes.map(b => b.y + b.height));

    return { x: left, y: top, width: right - left, height: bottom - top };
}

// A sheet of runners, each with a dropped weapon lying beside him, like the fleeing
// soldiers. The weapons touch the runners' feet and shadows in places, so where each one
// lies is given by hand: 'weaponAreas' holds, for each runner in reading order, one or
// more boxes [x, y, width, height] in sheet pixels; every solid pixel in them is the
// weapon, named by 'pieceRows'. Of the rest, the big drawings (at least 'minRunner'
// pixels) are the runners, named by 'rows' in reading order; leftover bits (painted
// shadows lying apart) are dropped.
function makeRunnerSheet (entry)
{
    const sheet = loadPicture(entry.source);
    removeMagenta(sheet);

    const areas = entry.weaponAreas;
    const label = new Int32Array(sheet.width * sheet.height);
    const inCut = (x, y) => areas.findIndex(boxes => boxes.some(([ ax, ay, aw, ah ]) => x >= ax && y >= ay && x < ax + aw && y < ay + ah));
    const pieces = [];

    for (let start = 0; start < label.length; start++)
    {
        if (label[start] || sheet.data[start * 4 + 3] === 0) continue;

        pieces.push(fillPiece(sheet, label, start, pieces.length + 1, inCut));
    }

    const runners = pieces.filter(p => p.cut === -1 && p.count >= entry.minRunner);
    const named = nameDrawings(runners, entry.rows, entry.source);
    const weaponNames = entry.pieceRows.flat();
    const images = named.map(({ name, box }) => ({ name, picture: pieceImage(sheet, label, [ box.id ], box, entry.shrink) }));

    areas.forEach((boxes, index) =>
    {
        const weapon = pieces.filter(p => p.cut === index);
        images.push({ name: weaponNames[index], picture: pieceImage(sheet, label, weapon.map(p => p.id), joinBoxes(weapon), entry.shrink) });
    });

    return images;
}

// Walks over every solid pixel touching `start` (and in the same cut area) and marks it
// with `id`. Returns the box round them and how many there were.
function fillPiece (sheet, label, start, id, inCut)
{
    const w = sheet.width;
    const area = inCut(start % w, Math.floor(start / w));
    const piece = { id, count: 0, cut: area };
    let left = Infinity, top = Infinity, right = -1, bottom = -1;
    const todo = [ start ];
    label[start] = id;

    while (todo.length > 0)
    {
        const at = todo.pop();
        const x = at % w;
        const y = Math.floor(at / w);

        piece.count++;
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);

        for (let dy = -1; dy <= 1; dy++)
        {
            for (let dx = -1; dx <= 1; dx++)
            {
                const nx = x + dx;
                const ny = y + dy;
                const next = ny * w + nx;

                if (nx < 0 || ny < 0 || nx >= w || ny >= sheet.height || label[next] || sheet.data[next * 4 + 3] === 0) continue;
                if (inCut(nx, ny) !== area) continue;

                label[next] = id;
                todo.push(next);
            }
        }
    }

    return Object.assign(piece, { x: left, y: top, width: right - left + 1, height: bottom - top + 1 });
}

// The pixels marked with any of `ids`, inside `box`, shrunk like a sheet drawing.
function pieceImage (sheet, label, ids, box, shrink)
{
    const out = crop(sheet, box.x, box.y, box.width, box.height);

    for (let y = 0; y < box.height; y++)
    {
        for (let x = 0; x < box.width; x++)
        {
            if (!ids.includes(label[(box.y + y) * sheet.width + box.x + x]))
            {
                out.data[(y * box.width + x) * 4 + 3] = 0;
            }
        }
    }

    const small = shrinkPicture(out, shrink);
    removeLonePixels(small);

    return trimEmptyEdges(small);
}

// Splits a sheet and makes one game-size image per drawing.
function makeSheet (entry)
{
    const sheet = loadPicture(entry.source);
    removeMagenta(sheet);

    const named = entry.boxes ? namedBoxes(entry.boxes)
        : entry.grid ? cutGrid(sheet, entry)
        : nameDrawings(findDrawings(sheet), entry.rows, entry.source);

    // A name of null in the recipe: a drawing on the sheet that the game doesn't use.
    return named.filter(({ name }) => name !== null).map(({ name, box }) =>
    {
        const shrink = (entry.shrinkFor && entry.shrinkFor[name]) || entry.shrink;

        // trimTopFor: source pixels cut off the top of a drawing (the hourglass's painted
        // candle flame, which the game draws itself so that it can flicker).
        const trim = (entry.trimTopFor && entry.trimTopFor[name]) || 0;
        const drawing = crop(sheet, box.x, box.y + trim, box.width, box.height - trim);

        const small = shrinkPicture(drawing, shrink);
        removeLonePixels(small);

        // dropEdgeBits: clear small bits at the edge that belong to the next drawing on the
        // sheet (a fingertip of the prisoner beside this one).
        if (entry.dropEdgeBits)
        {
            dropEdgeBits(small);
        }

        return { name, picture: trimEmptyEdges(small), spare: entry.spare };
    });
}

// boxes: { name: [x, y, width, height] } in source pixels. For a sheet whose drawings
// touch or are too tiny to be found one by one (a plaque's eagle touching the plaque
// above it, little sparks): each drawing is cut out of its own box.
function namedBoxes (boxes)
{
    return Object.entries(boxes).map(([ name, [ x, y, width, height ] ]) => ({ name, box: { x, y, width, height } }));
}

// Makes a cutout: a picture that already has a see-through background (no magenta),
// like the title logo. Source pixels less solid than solidAlpha count as see-through
// (this drops a soft glow around the edges). Shrunk so it is `width` game pixels wide.
function makeCutout (entry)
{
    const solidAlpha = entry.solidAlpha ?? 128;
    const picture = trimEmptyEdges(loadPicture(entry.source), solidAlpha);
    const small = shrinkPicture(picture, picture.width / entry.width, solidAlpha);
    removeLonePixels(small);

    return { name: entry.name, picture: trimEmptyEdges(small), spare: entry.spare };
}

// Makes the app icons from one drawing (on magenta). The drawing is shrunk to fit a
// square of `pixels` x `pixels`, leaving `margin` (0..0.5) of empty space on each side
// (phones may cut the corners off a "maskable" icon), centred on the `background`
// colour, and given a 1-pixel `outline`. Then it is snapped to the art palette and
// blown up by a whole number to each file's size, so its pixels stay square and sharp.
function makeIcons (entry, palette)
{
    const drawing = loadPicture(entry.source);
    removeMagenta(drawing);

    const trimmed = trimEmptyEdges(drawing);
    const room = Math.floor(entry.pixels * (1 - 2 * entry.margin));
    const small = shrinkPicture(trimmed, Math.max(trimmed.width, trimmed.height) / room);
    removeLonePixels(small);

    const square = newPicture(entry.pixels, entry.pixels);
    fillPicture(square, hexToRgb(basePalette[entry.background]));
    addOutline(small, hexToRgb(basePalette[entry.outline]));
    pastePicture(square, small, Math.floor((entry.pixels - small.width) / 2), Math.floor((entry.pixels - small.height) / 2));
    snapToPalette(square, palette);

    entry.files.forEach(file =>
    {
        const scale = file.size / entry.pixels;

        if (!Number.isInteger(scale))
        {
            throw new Error(`Icon ${file.path}: ${file.size} is not a whole number times ${entry.pixels}`);
        }

        const png = new PNG({ width: file.size, height: file.size });
        blowUp(square, scale).data.copy(png.data);
        writeFileSync(file.path, PNG.sync.write(png));
        console.log(`${file.path}  ${file.size} x ${file.size}`);
    });
}

// Paints every pixel of a picture one solid colour.
function fillPicture (picture, rgb)
{
    for (let i = 0; i < picture.data.length; i += 4)
    {
        picture.data[i] = rgb[0];
        picture.data[i + 1] = rgb[1];
        picture.data[i + 2] = rgb[2];
        picture.data[i + 3] = 255;
    }
}

// Draws a 1-pixel line of `rgb` around the solid part of a picture, just outside it.
// The picture grows by 1 pixel on every side to make room.
function addOutline (picture, rgb)
{
    const out = newPicture(picture.width + 2, picture.height + 2);
    pastePicture(out, picture, 1, 1);

    const solid = (x, y) => x >= 0 && y >= 0 && x < out.width && y < out.height &&
        out.data[(y * out.width + x) * 4 + 3] === 255;
    const edge = [];

    for (let y = 0; y < out.height; y++)
    {
        for (let x = 0; x < out.width; x++)
        {
            if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)))
            {
                edge.push((y * out.width + x) * 4);
            }
        }
    }

    edge.forEach(i => { out.data.set([ ...rgb, 255 ], i); });

    picture.width = out.width;
    picture.height = out.height;
    picture.data = out.data;
}

// Copies the solid pixels of `small` onto `big`, with small's top-left corner at (x, y).
function pastePicture (big, small, x, y)
{
    for (let sy = 0; sy < small.height; sy++)
    {
        for (let sx = 0; sx < small.width; sx++)
        {
            const from = (sy * small.width + sx) * 4;

            if (small.data[from + 3] === 0) continue;

            small.data.copy(big.data, ((y + sy) * big.width + x + sx) * 4, from, from + 4);
        }
    }
}

// Makes every pixel into a `scale` x `scale` square (no smoothing).
function blowUp (picture, scale)
{
    const out = newPicture(picture.width * scale, picture.height * scale);

    for (let y = 0; y < out.height; y++)
    {
        for (let x = 0; x < out.width; x++)
        {
            const from = (Math.floor(y / scale) * picture.width + Math.floor(x / scale)) * 4;
            picture.data.copy(out.data, (y * out.width + x) * 4, from, from + 4);
        }
    }

    return out;
}

// Makes a recoloured copy of an image: every grey pixel (colour weaker than
// 'maxSaturation', 0..1) that is not near-black is repainted along 'greyTo', a list of
// palette.json colour names from dark to light, by how bright it was. The coloured parts
// (like the pot's wooden body) and the dark outline stay as they were.
function makeRecolour (entry, images)
{
    const source = images.find(image => image.name === entry.from);

    if (!source)
    {
        throw new Error(`Recolour "${entry.name}": no image called "${entry.from}"`);
    }

    const picture = crop(source.picture, 0, 0, source.picture.width, source.picture.height);
    const ramp = entry.greyTo.map(name => hexToRgb(basePalette[name]));
    const d = picture.data;

    for (let i = 0; i < d.length; i += 4)
    {
        if (d[i + 3] === 0) continue;

        const high = Math.max(d[i], d[i + 1], d[i + 2]);
        const low = Math.min(d[i], d[i + 1], d[i + 2]);
        const saturation = high === 0 ? 0 : (high - low) / high;

        if (saturation > entry.maxSaturation || high < entry.keepDarkerThan) continue;

        // Brightness 0..1 picks a spot along the ramp; blend the two nearest colours.
        const spot = (high / 255) * (ramp.length - 1);
        const below = Math.min(ramp.length - 2, Math.floor(spot));
        const mix = spot - below;

        for (let c = 0; c < 3; c++)
        {
            d[i + c] = Math.round(ramp[below][c] * (1 - mix) + ramp[below + 1][c] * mix);
        }
    }

    return { name: entry.name, picture };
}

// Multiplies every colour of a picture by `keep` (0..1): smaller is darker.
function darkenPicture (picture, keep)
{
    for (let i = 0; i < picture.data.length; i += 4)
    {
        for (let c = 0; c < 3; c++)
        {
            picture.data[i + c] = Math.round(picture.data[i + c] * keep);
        }
    }
}

// The hue (0..360 degrees round the colour wheel: 0 red, 60 yellow, 120 green, 240 blue)
// and saturation (0 grey .. 1 strong colour) of one pixel.
function hueOf (r, g, b)
{
    const high = Math.max(r, g, b);
    const low = Math.min(r, g, b);
    const range = high - low;
    let hue = 0;

    if (range > 0)
    {
        if (high === r) hue = 60 * (((g - b) / range + 6) % 6);
        else if (high === g) hue = 60 * ((b - r) / range + 2);
        else hue = 60 * ((r - g) / range + 4);
    }

    return { hue, saturation: high === 0 ? 0 : range / high };
}

// True if `hue` is inside [from, to]. A range like [340, 15] wraps round through red (0).
function hueInRange (hue, [ from, to ])
{
    return from <= to ? hue >= from && hue <= to : hue >= from || hue <= to;
}

// Turns an area given as fractions of a picture ([x, y, width, height], each 0..1)
// into whole pixels. No area means the whole picture.
function areaInPixels (picture, area = [ 0, 0, 1, 1 ])
{
    return {
        x: Math.round(area[0] * picture.width),
        y: Math.round(area[1] * picture.height),
        width: Math.round(area[2] * picture.width),
        height: Math.round(area[3] * picture.height)
    };
}

// True if pixel (x, y) is inside the oval that just fits in `box`.
function insideOval (box, x, y)
{
    const dx = (x + 0.5 - box.x - box.width / 2) / (box.width / 2);
    const dy = (y + 0.5 - box.y - box.height / 2) / (box.height / 2);

    return dx * dx + dy * dy <= 1;
}

// Makes a repainted copy of an image: inside 'area' (fractions of the image; the whole
// image if left out; with 'oval': true, only the oval that fits in the area), every pixel whose hue is in 'hue' and whose saturation is at least
// 'minSaturation' is painted along 'ramp' (palette.json colour names, dark to light) by
// how bright it is compared with the other picked pixels. The red wax on a letter becomes
// green or black wax this way, and a gold coin becomes copper.
function makeRepaint (entry, images)
{
    const source = findImage(images, entry.from, entry.name);
    const picture = crop(source, 0, 0, source.width, source.height);
    const area = areaInPixels(picture, entry.area);
    const ramp = entry.ramp.map(name => hexToRgb(basePalette[name]));
    const picked = [];

    for (let y = area.y; y < area.y + area.height; y++)
    {
        for (let x = area.x; x < area.x + area.width; x++)
        {
            const i = (y * picture.width + x) * 4;
            const d = picture.data;

            if (d[i + 3] === 0 || (entry.oval && !insideOval(area, x, y))) continue;

            const { hue, saturation } = hueOf(d[i], d[i + 1], d[i + 2]);

            if (hueInRange(hue, entry.hue) && saturation >= entry.minSaturation)
            {
                picked.push(i);
            }
        }
    }

    // The darkest and brightest picked pixels go to the two ends of the ramp.
    const brightness = picked.map(i => Math.max(picture.data[i], picture.data[i + 1], picture.data[i + 2]));
    const darkest = Math.min(...brightness);
    const spread = Math.max(1, Math.max(...brightness) - darkest);

    picked.forEach((i, n) =>
    {
        const spot = ((brightness[n] - darkest) / spread) * (ramp.length - 1);
        const below = Math.min(ramp.length - 2, Math.floor(spot));
        const mix = spot - below;

        for (let c = 0; c < 3; c++)
        {
            picture.data[i + c] = Math.round(ramp[below][c] * (1 - mix) + ramp[below + 1][c] * mix);
        }
    });

    return { name: entry.name, picture };
}

// Makes a copy of image 'onto' with a round part of image 'from' pasted over it.
// 'fromArea' is the box round that part (fractions of 'from'); only the solid pixels
// inside the circle (or oval) that fits the box are copied. 'at' is where the middle
// of the part lands (fractions of 'onto'). The real travel pass is the forged one
// with the letter's wax seal pasted over the Turkish seal.
function makePaste (entry, images)
{
    const base = findImage(images, entry.onto, entry.name);
    const part = findImage(images, entry.from, entry.name);
    const picture = crop(base, 0, 0, base.width, base.height);
    const box = areaInPixels(part, entry.fromArea);
    const left = Math.round(entry.at[0] * picture.width - box.width / 2);
    const top = Math.round(entry.at[1] * picture.height - box.height / 2);

    for (let y = 0; y < box.height; y++)
    {
        for (let x = 0; x < box.width; x++)
        {
            // Inside the oval? (Measured from its middle, in halves of the box.)
            const dx = (x + 0.5 - box.width / 2) / (box.width / 2);
            const dy = (y + 0.5 - box.height / 2) / (box.height / 2);
            const tx = left + x;
            const ty = top + y;

            if (dx * dx + dy * dy > 1 || tx < 0 || ty < 0 || tx >= picture.width || ty >= picture.height) continue;

            const from = ((box.y + y) * part.width + box.x + x) * 4;

            if (part.data[from + 3] === 0) continue;

            part.data.copy(picture.data, (ty * picture.width + tx) * 4, from, from + 4);
        }
    }

    return { name: entry.name, picture };
}

// The picture of the image called `name`, already made; `forName` is for the error message.
function findImage (images, name, forName)
{
    const image = images.find(each => each.name === name);

    if (!image)
    {
        throw new Error(`"${forName}": no image called "${name}"`);
    }

    return image.picture;
}

// Clears every separate bit of a picture that touches its edge and is much smaller (under
// a tenth) than the biggest bit: a piece of a neighbouring drawing caught in the box.
function dropEdgeBits (picture)
{
    const { width, height, data } = picture;
    const label = new Int32Array(width * height);
    const bits = [];

    for (let start = 0; start < label.length; start++)
    {
        if (label[start] || data[start * 4 + 3] === 0) continue;

        const bit = { id: bits.length + 1, pixels: [], edge: false };
        const todo = [ start ];
        label[start] = bit.id;

        while (todo.length > 0)
        {
            const at = todo.pop();
            const x = at % width;
            const y = Math.floor(at / width);
            bit.pixels.push(at);
            if (x === 0 || y === 0 || x === width - 1 || y === height - 1) bit.edge = true;

            for (let dy = -1; dy <= 1; dy++)
            {
                for (let dx = -1; dx <= 1; dx++)
                {
                    const nx = x + dx;
                    const ny = y + dy;
                    const next = ny * width + nx;

                    if (nx < 0 || ny < 0 || nx >= width || ny >= height || label[next] || data[next * 4 + 3] === 0) continue;

                    label[next] = bit.id;
                    todo.push(next);
                }
            }
        }

        bits.push(bit);
    }

    const biggest = Math.max(...bits.map(bit => bit.pixels.length));

    bits.filter(bit => bit.edge && bit.pixels.length < biggest / 10)
        .forEach(bit => bit.pixels.forEach(at => { data[at * 4 + 3] = 0; }));
}

// Clears solid pixels that touch at most one other solid pixel: stray specks of
// paint that would look like dirt next to a drawing.
function removeLonePixels (picture)
{
    const solid = (x, y) => x >= 0 && y >= 0 && x < picture.width && y < picture.height &&
        picture.data[(y * picture.width + x) * 4 + 3] > 0;
    const lonely = [];

    for (let y = 0; y < picture.height; y++)
    {
        for (let x = 0; x < picture.width; x++)
        {
            if (!solid(x, y)) continue;

            let neighbours = 0;
            for (let dy = -1; dy <= 1; dy++)
            {
                for (let dx = -1; dx <= 1; dx++)
                {
                    if ((dx || dy) && solid(x + dx, y + dy)) neighbours++;
                }
            }

            if (neighbours <= 1) lonely.push((y * picture.width + x) * 4 + 3);
        }
    }

    lonely.forEach(alpha => { picture.data[alpha] = 0; });
}

// Cuts off see-through rows and columns around a drawing. A pixel counts as solid
// when its alpha is at least solidAlpha.
function trimEmptyEdges (picture, solidAlpha = 1)
{
    let left = picture.width, right = -1, top = picture.height, bottom = -1;

    for (let y = 0; y < picture.height; y++)
    {
        for (let x = 0; x < picture.width; x++)
        {
            if (picture.data[(y * picture.width + x) * 4 + 3] >= solidAlpha)
            {
                left = Math.min(left, x);
                right = Math.max(right, x);
                top = Math.min(top, y);
                bottom = Math.max(bottom, y);
            }
        }
    }

    return crop(picture, left, top, right - left + 1, bottom - top + 1);
}

// Where the see-through window glass of the hall is, in game pixels, so the
// court can put the hill picture behind it.
function findWindow (hall)
{
    let left = hall.width, right = -1, top = hall.height, bottom = -1;

    for (let y = 0; y < hall.height; y++)
    {
        for (let x = 0; x < hall.width; x++)
        {
            if (hall.data[(y * hall.width + x) * 4 + 3] === 0)
            {
                left = Math.min(left, x);
                right = Math.max(right, x);
                top = Math.min(top, y);
                bottom = Math.max(bottom, y);
            }
        }
    }

    return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

function main ()
{
    mkdirSync(OUT, { recursive: true });

    const images = [
        ...recipe.pictures.map(makePicture),
        ...recipe.sheets.flatMap(makeSheet),
        ...(recipe.cutouts ?? []).map(makeCutout),
        ...(recipe.runnerSheets ?? []).flatMap(makeRunnerSheet)
    ];

    // A new image with the same name as one already made replaces it (a repaint whose
    // 'name' is its own 'from', like the rebels' banner painted black).
    const addImage = (image) =>
    {
        const old = images.findIndex(each => each.name === image.name);
        if (old >= 0) images[old] = image;
        else images.push(image);
    };

    (recipe.recolours ?? []).forEach(entry => addImage(makeRecolour(entry, images)));
    (recipe.repaints ?? []).forEach(entry => addImage(makeRepaint(entry, images)));
    (recipe.pastes ?? []).forEach(entry => addImage(makePaste(entry, images)));

    // Only the art the game uses picks the palette, so spare art can't change its look.
    const palette = buildArtPalette(images.filter(image => !image.spare).map(image => image.picture));
    const sizes = {};

    images.forEach(({ name, picture }) =>
    {
        snapToPalette(picture, palette);
        savePicture(picture, name);
        sizes[name] = { width: picture.width, height: picture.height };
        console.log(`${name}.png  ${picture.width} x ${picture.height}`);
    });

    (recipe.icons ?? []).forEach(entry => makeIcons(entry, palette));

    const hall = images.find(image => image.name === 'court_hall').picture;

    writeJson('src/data/artPalette.json', {
        about: 'Made by npm run art. The 12 colours of palette.json, then in-between shades. Art images use only these.',
        colours: palette.map(rgbToHex)
    });
    writeJson('src/data/art.json', {
        about: 'Made by npm run art. Size of every image in public/assets, the spare ones the game does not load yet, and where the court hall window is.',
        images: sizes,
        spare: images.filter(image => image.spare).map(image => image.name),
        hallWindow: findWindow(hall)
    });

    console.log(`Art palette: ${palette.length} colours.`);
}

function writeJson (file, value)
{
    writeFileSync(file, JSON.stringify(value, null, 4) + '\n');
}

main();

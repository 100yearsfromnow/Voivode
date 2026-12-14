// Makes the pictures for one prisoner's look (src/effects/prisonerLook.js): a copy of each of
// their type's pictures with the clothes, hair and skin repainted, and a bruise, dirt or a
// bandage drawn on. Every new colour is snapped to the art palette (artPalette.json), so
// the art keeps the game's colours, and pixels stay fully solid or fully see-through.
// The copies are canvas textures named after the prisoner; removeLookTextures throws
// them away when the prisoner has gone.
import variants from '../data/variants.json';
import artPalette from '../data/artPalette.json';
import palette from '../data/palette.json';

// ---------------------------------------------------------------- Colours

function hexToRgb (hex)
{
    const n = parseInt(hex.slice(1), 16);
    return [ (n >> 16) & 255, (n >> 8) & 255, n & 255 ];
}

const ART_COLOURS = artPalette.colours.map(hexToRgb);
const nearestCache = new Map();

// The art palette colour nearest to (r, g, b), the same way npm run art measures it.
function nearestArtColour (r, g, b)
{
    const key = (r << 16) | (g << 8) | b;

    if (nearestCache.has(key))
    {
        return nearestCache.get(key);
    }

    let best = ART_COLOURS[0];
    let bestDistance = Infinity;

    ART_COLOURS.forEach((c) =>
    {
        const meanRed = (r + c[0]) / 2;
        const dr = r - c[0];
        const dg = g - c[1];
        const db = b - c[2];
        const distance = (2 + meanRed / 256) * dr * dr + 4 * dg * dg + (2 + (255 - meanRed) / 256) * db * db;

        if (distance < bestDistance)
        {
            best = c;
            bestDistance = distance;
        }
    });

    nearestCache.set(key, best);
    return best;
}

// Hue (0..360), saturation (0..1) and brightness (0..1) of one pixel.
function hsb (r, g, b)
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

    return { hue, saturation: high === 0 ? 0 : range / high, brightness: high / 255 };
}

// True if a pixel's colour fits a 'find' rule from variants.json.
function fits (colour, rule)
{
    const [ from, to ] = rule.hue ?? [ 0, 360 ];
    const inHue = from <= to ? colour.hue >= from && colour.hue <= to : colour.hue >= from || colour.hue <= to;

    return inHue &&
        colour.saturation >= (rule.minSaturation ?? 0) && colour.saturation <= (rule.maxSaturation ?? 1) &&
        colour.brightness >= (rule.minBrightness ?? 0) && colour.brightness <= (rule.maxBrightness ?? 1);
}

// Paints the pixels at `spots` (indexes into `data`) along `ramp` (palette.json names,
// dark to light), by how bright each was compared with the others.
function paintAlong (data, spots, ramp)
{
    if (spots.length === 0 || !ramp)
    {
        return;
    }

    const colours = ramp.map((name) => hexToRgb(palette[name]));
    const brightness = spots.map((i) => Math.max(data[i], data[i + 1], data[i + 2]));
    const darkest = Math.min(...brightness);
    const spread = Math.max(1, Math.max(...brightness) - darkest);

    spots.forEach((i, n) =>
    {
        const spot = ((brightness[n] - darkest) / spread) * (colours.length - 1);
        const below = Math.min(colours.length - 2, Math.floor(spot));
        const mix = spot - below;
        const rgb = [ 0, 1, 2 ].map((c) => Math.round(colours[below][c] * (1 - mix) + colours[below + 1][c] * mix));

        setPixel(data, i, rgb);
    });
}

// Writes a colour, snapped to the art palette.
function setPixel (data, i, rgb)
{
    const snapped = nearestArtColour(rgb[0], rgb[1], rgb[2]);
    data[i] = snapped[0];
    data[i + 1] = snapped[1];
    data[i + 2] = snapped[2];
}

// ---------------------------------------------------------------- One picture

// Repaints one picture's pixels for a look. `kneeling` pictures also get the mark.
function repaint (image, typeId, look, kneeling)
{
    const { data, width, height } = image;
    const type = variants.types[typeId];
    const skinRule = variants.skin.find;
    const hairRule = variants.hair.find;
    const top = solidTop(image);
    const hairBottom = top + (height - top) * hairRule.topShare;
    const clothesTop = top + (height - top) * variants.clothesBelow;
    const skin = [];
    const hair = [];
    const clothes = [];

    for (let y = 0; y < height; y++)
    {
        for (let x = 0; x < width; x++)
        {
            const i = (y * width + x) * 4;

            if (data[i + 3] === 0) continue;

            const colour = hsb(data[i], data[i + 1], data[i + 2]);

            if (fits(colour, skinRule)) skin.push(i);
            else if (y < hairBottom && fits(colour, hairRule)) hair.push(i);
            else if (y >= clothesTop && fits(colour, type.clothes)) clothes.push(i);
        }
    }

    paintAlong(data, clothes, variants.clothesRamps[look.clothes]);
    paintAlong(data, hair, variants.hair.colours[look.hair]);

    // Skin: lighter or darker, keeping its shading.
    const tone = variants.skin.tones[look.skin];
    if (tone !== 1)
    {
        skin.forEach((i) => setPixel(data, i, [ 0, 1, 2 ].map((c) => Math.min(255, Math.round(data[i + c] * tone)))));
    }

    if (kneeling && look.mark)
    {
        drawMark(image, look.mark, skin, top);
    }
}

// The first row with a solid pixel.
function solidTop (image)
{
    for (let i = 3; i < image.data.length; i += 4)
    {
        if (image.data[i] > 0) return Math.floor(i / 4 / image.width);
    }

    return 0;
}

// The face: the middle and size of the skin pixels in the top third of the picture.
function findFace (image, skin, top)
{
    const limit = top + (image.height - top) * 0.33;
    const spots = skin.map((i) => ({ x: (i / 4) % image.width, y: Math.floor(i / 4 / image.width) })).filter((p) => p.y < limit);

    if (spots.length === 0)
    {
        return null;
    }

    const xs = spots.map((p) => p.x);
    const ys = spots.map((p) => p.y);

    return {
        x: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length),
        y: Math.round(ys.reduce((a, b) => a + b, 0) / ys.length),
        top: Math.min(...ys),
        left: Math.min(...xs),
        right: Math.max(...xs)
    };
}

// Draws a bruise (on the cheek), dirt (specks over the lower body) or a bandage (a band
// across the forehead). Only on solid pixels, so nothing pokes out of the outline.
function drawMark (image, mark, skin, top)
{
    const settings = variants.marks[mark];
    const solid = (x, y) => x >= 0 && y >= 0 && x < image.width && y < image.height && image.data[(y * image.width + x) * 4 + 3] > 0;
    const paint = (x, y, name) =>
    {
        if (solid(x, y)) setPixel(image.data, (y * image.width + x) * 4, hexToRgb(palette[name]));
    };
    const face = findFace(image, skin, top);

    if (mark === 'dirt')
    {
        for (let n = 0; n < settings.specks; n++)
        {
            const x = Math.floor(Math.random() * image.width);
            const y = Math.floor(image.height * (0.45 + Math.random() * 0.5));
            paint(x, y, settings.color);
            paint(x + 1, y, settings.color);
        }
        return;
    }

    if (!face)
    {
        return;
    }

    if (mark === 'bruise')
    {
        const size = settings.size;
        const x0 = face.x + 2;
        const y0 = face.y;

        for (let dy = 0; dy < size; dy++)
        {
            for (let dx = 0; dx < size; dx++)
            {
                paint(x0 + dx, y0 + dy, settings.colors[(dx + dy) % settings.colors.length]);
            }
        }
        return;
    }

    // bandage: a band across the top of the face, with a red spot of blood
    for (let dy = 0; dy < settings.height; dy++)
    {
        for (let x = face.left - 1; x <= face.right + 1; x++)
        {
            paint(x, face.top + dy, settings.color);
        }
    }
    paint(face.left + 2, face.top + 1, settings.stain);
    paint(face.left + 3, face.top + 1, settings.stain);
}

// ---------------------------------------------------------------- All the pictures

// Every prisoner's pictures get their own number in their names, so they never mix up.
let nextId = 0;

// Makes the repainted pictures for a prisoner with `look`, from `art` (the type's poses
// in prisoners.json). Returns a copy of `art` naming the new pictures, and
// the list of new texture keys (to throw away later with removeLookTextures).
export function makeLookTextures (scene, typeId, art, look)
{
    const id = nextId++;
    const newArt = {};
    const keys = [];

    Object.entries(art).forEach(([ pose, value ]) =>
    {
        const names = Array.isArray(value) ? value : [ value ];
        const made = names.map((name) =>
        {
            const key = `look${id}_${name}`;

            if (!scene.textures.exists(key))
            {
                const source = scene.textures.get(name).getSourceImage();
                const canvas = scene.textures.createCanvas(key, source.width, source.height);
                canvas.context.drawImage(source, 0, 0);

                const image = canvas.context.getImageData(0, 0, source.width, source.height);
                repaint(image, typeId, look, pose === 'kneel' || pose === 'fear');
                canvas.context.putImageData(image, 0, 0);
                canvas.refresh();
                keys.push(key);
            }

            return key;
        });

        newArt[pose] = Array.isArray(value) ? made : made[0];
    });

    return { art: newArt, keys };
}

// Throws away pictures made by makeLookTextures.
export function removeLookTextures (scene, keys)
{
    keys.forEach((key) =>
    {
        if (scene.textures.exists(key))
        {
            scene.textures.remove(key);
        }
    });
}

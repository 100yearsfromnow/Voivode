// A pixel glow for a picture without any blur: a one-pixel outline round its solid
// pixels, in one palette colour, made once as its own texture. Blinking it on and off
// (or two of them, one a pixel further out) makes a thing look like it glows.
import palette from '../data/palette.json';

// Returns the key of the outline texture of picture `key`, `width` pixels thick, in
// palette colour `colorName`. The outline picture is `width` pixels bigger on every side.
export function outlineTexture (scene, key, colorName, width = 1)
{
    const outKey = `${key}_outline_${colorName}_${width}`;

    if (scene.textures.exists(outKey))
    {
        return outKey;
    }

    const source = scene.textures.get(key).getSourceImage();
    const w = source.width + width * 2;
    const h = source.height + width * 2;
    const canvas = scene.textures.createCanvas(outKey, w, h);
    const ctx = canvas.context;

    ctx.drawImage(source, width, width);
    const solid = ctx.getImageData(0, 0, w, h).data;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette[colorName];

    const isSolid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && solid[(y * w + x) * 4 + 3] > 0;

    for (let y = 0; y < h; y++)
    {
        for (let x = 0; x < w; x++)
        {
            if (isSolid(x, y)) continue;

            let near = false;
            for (let dy = -width; dy <= width && !near; dy++)
            {
                for (let dx = -width; dx <= width && !near; dx++)
                {
                    near = isSolid(x + dx, y + dy);
                }
            }

            if (near) ctx.fillRect(x, y, 1, 1);
        }
    }

    canvas.refresh();
    return outKey;
}

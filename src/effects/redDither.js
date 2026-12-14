// Makes the court background look "redder" without using any colour outside the palette.
//
// Instead of mixing colours (which would make new, off-palette shades), we sprinkle single
// blood-red pixels over the dark background in a fixed, even pattern. This is called
// "dithering", and old pixel-art games used it all the time. More red pixels = redder.
//
// The pattern repeats every 4 x 4 pixels. `level` is how many of those 16 pixels are red:
// 0 = none, 16 = all of them.

// The order in which the 16 pixels turn red (a "Bayer matrix"): spreads them out evenly.
const ORDER = [
    [ 0, 8, 2, 10 ],
    [ 12, 4, 14, 6 ],
    [ 3, 11, 1, 9 ],
    [ 15, 7, 13, 5 ]
];

// Draws the 4 x 4 tile for this level once, and returns the name of its texture.
// The tile has a see-through background, so it can lie over anything.
export function ditherTexture (scene, level, color)
{
    const key = `dither:${level}:${color}`;

    if (!scene.textures.exists(key))
    {
        const texture = scene.textures.createCanvas(key, 4, 4);
        const ctx = texture.getContext();

        ctx.fillStyle = color;

        ORDER.forEach((row, y) =>
        {
            row.forEach((rank, x) =>
            {
                if (rank < level)
                {
                    ctx.fillRect(x, y, 1, 1);
                }
            });
        });

        texture.refresh();
    }

    return key;
}

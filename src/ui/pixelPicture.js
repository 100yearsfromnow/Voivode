// Tiny pictures drawn from rows of letters (like the pixel font): each letter is one
// pixel in the palette colour its key names, '.' is see-through. Used for small things
// there is no painting of, such as the skulls and day stakes on the end screen.
import palette from '../data/palette.json';

// Makes the texture `key` (once) from `rows` (a list of strings, all the same length)
// and `colors` ({ letter: palette colour name }). Returns the key.
export function pixelPicture (scene, key, rows, colors)
{
    if (scene.textures.exists(key))
    {
        return key;
    }

    const canvas = scene.textures.createCanvas(key, rows[0].length, rows.length);
    const ctx = canvas.context;

    rows.forEach((row, y) => row.split('').forEach((letter, x) =>
    {
        if (letter === '.') return;
        ctx.fillStyle = palette[colors[letter]];
        ctx.fillRect(x, y, 1, 1);
    }));

    canvas.refresh();
    return key;
}

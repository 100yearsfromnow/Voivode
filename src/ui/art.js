// The game's art pictures: loading them, and looking them up.
// The pictures live in public/assets. They are made from the big paintings in art/raw
// by `npm run art` (scripts/buildArt.js), which also writes src/data/art.json: the list
// of pictures and their sizes. Every picture is already the right size for the
// 360 x 640 game, so it is always drawn at scale 1 (sharp square pixels).
import art from '../data/art.json';

// Asks Phaser to load every picture. Call it from a scene's preload().
// Each picture's key is its name, for example 'court_hall'.
// Spare art (made by npm run art but not in the game yet) is not loaded.
export function loadArt (scene, scope = 'all')
{
    const spare = new Set(art.spare ?? []);

    Object.keys(art.images).filter((name) => !spare.has(name) && !scene.textures.exists(name) && (scope !== 'Title' || /^(castle_exterior|title_logo|bat_fly_[123]|lightning_[1-4])$/.test(name))).forEach((name) =>
    {
        scene.load.image(name, `assets/${name}.png`);
    });
}

// Where the see-through window glass of the hall is: { x, y, width, height }.
export function hallWindow ()
{
    return art.hallWindow;
}

// Adds a picture with its top-left corner at (x, y).
export function addArt (scene, name, x, y, depth)
{
    return scene.add.image(x, y, name).setOrigin(0, 0).setDepth(depth);
}

// Textures for the 3D world: the game's own pictures (public/assets) and stone made in code.
// Every texture uses hard pixels (NearestFilter), never smoothing.
import * as THREE from 'three';
import juice from '../data/juice.json';
import army from '../data/army.json';
import ending from '../data/ending.json';

const pictures = new Map();
const loader = new THREE.TextureLoader();

// One of the game's pictures (public/assets/<name>.png) as a texture, loaded once.
export function picture (name)
{
    if (!pictures.has(name))
    {
        const texture = loader.load(`assets/${name}.png`);
        hardPixels(texture);
        pictures.set(name, texture);
    }

    return pictures.get(name);
}

// No smoothing: each texture pixel stays a hard square.
export function hardPixels (texture)
{
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

// A colour from juice.json (a hex string like "#4a3a34") as a Three.js colour.
export function color (hex)
{
    return new THREE.Color(hex);
}

// Stone blocks drawn in code: a 64 x 64 texture holding 2 x 4 blocks in rows that are
// shifted by half a block, each block a little lighter or darker, with dark mortar lines.
// `look`: { base, dark, light, mortar } colours. Repeat it to cover a wall or floor.
export function stoneTexture (look, seed = 1)
{
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    let random = seed;
    const next = () => { random = (random * 9301 + 49297) % 233280; return random / 233280; };

    ctx.fillStyle = look.mortar;
    ctx.fillRect(0, 0, size, size);

    const rows = 4;
    const blockW = size / 2;
    const blockH = size / rows;

    for (let row = 0; row < rows; row++)
    {
        const shift = row % 2 ? blockW / 2 : 0;

        for (let col = -1; col < 3; col++)
        {
            const shade = next();
            ctx.fillStyle = shade < 0.3 ? look.dark : shade > 0.75 ? look.light : look.base;
            ctx.fillRect(col * blockW + shift + 1, row * blockH + 1, blockW - 2, blockH - 2);

            // Recessed mortar, chipped edges, and small patches of mineral variation.
            const x0=col*blockW+shift,y0=row*blockH;
            ctx.fillStyle=look.light;ctx.globalAlpha=.52;
            ctx.fillRect(x0+2,y0+2,blockW-5,2);
            ctx.fillRect(x0+2,y0+3,1,blockH-6);
            ctx.fillStyle=look.dark;ctx.globalAlpha=.64;
            ctx.fillRect(x0+2,y0+blockH-4,blockW-4,2);
            ctx.fillRect(x0+blockW-4,y0+2,2,blockH-4);
            for(let i=0;i<26;i++){
                ctx.globalAlpha=.10+next()*.34;
                ctx.fillStyle=i%3===0?look.light:look.dark;
                ctx.fillRect(Math.floor(x0+3+next()*(blockW-8)),Math.floor(y0+3+next()*(blockH-8)),1+Math.floor(next()*4),1+Math.floor(next()*2));
            }
            ctx.globalAlpha=1;
        }
    }

    const texture = hardPixels(new THREE.CanvasTexture(canvas));
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
}

// A stone material covering `width` x `height` metres, blocks `block` [w, h] metres
// (one texture holds 2 x 4 blocks).
export function stoneMaterial (look, width, height, seed)
{
    const texture = stoneTexture(look, seed);
    texture.repeat.set(width / (look.block[0] * 2), height / (look.block[1] * 4));
    return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.95, metalness: 0 });
}

// Wooden planks drawn in code (the desk top): a 64 x 64 texture of 4 planks running across,
// each with dark grain lines and a few knots. `look`: { base, dark, light } colours.
export function woodTexture (look, seed = 7)
{
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    let random = seed;
    const next = () => { random = (random * 9301 + 49297) % 233280; return random / 233280; };
    const plank = size / 4;

    for (let row = 0; row < 4; row++)
    {
        ctx.fillStyle = next() < 0.5 ? look.base : look.light;
        ctx.fillRect(0, row * plank, size, plank);

        // Long, slightly wavering grain with fine highlights and shadow lines.
        for (let line=0;line<22;line++){
            const y=row*plank+2+Math.floor(next()*(plank-4));
            const phase=next()*Math.PI*2, amplitude=.25+next()*1.6;
            ctx.fillStyle=line%4===0?look.light:look.dark;
            ctx.globalAlpha=.18+next()*.50;
            for(let x=0;x<size;x++){
                const yy=Math.round(y+Math.sin(x/size*Math.PI*4+phase)*amplitude);
                ctx.fillRect(x,Math.max(row*plank+1,Math.min((row+1)*plank-1,yy)),1,1);
            }
        }
        ctx.globalAlpha=1;
        ctx.fillStyle=look.dark;

        // The gap between planks, and a knot.
        ctx.fillRect(0, row * plank, size, 1);
        ctx.fillRect(Math.floor(next() * (size - 3)), row * plank + 4 + Math.floor(next() * 8), 3, 2);
    }

    const texture = hardPixels(new THREE.CanvasTexture(canvas));
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
}

// Loads the pictures the 3D scenes use up front (the hills behind the window, the soldiers),
// so none of them pops in late the first time it is shown.
export function warmPictures ()
{
    const kinds = new Set(army.soldiers.flatMap((entry) => entry.kinds));
    const names = [ ...Object.values(juice.window.backdrop), juice.hall.wallArt.picture, juice.hall.desk.surfaceArt, juice.hall.decor.rug.emblem.picture, juice.hall.decor.deskBand.picture ];

    kinds.forEach((kind) => [ 'a', 'b' ].forEach((step) =>
    {
        names.push(`far_${kind}_${step}`, `march_${kind}_${step}`, `${ending.gate.soldier}${kind}_${step}`);
    }));

    names.forEach(picture);
}


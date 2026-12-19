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


// ------------------------------------------------------------------ The execution stake
// A hewn, rotting stake (src/scenes/day/stake3d.js, juice.json "impale" "stake"). The
// pictures are made pixel by pixel in code: every pixel picks one colour of a small set by
// thresholds (hard steps, never a blend), so they stay crisp pixel art when blown up.
// `u` goes round the shaft (0..1, wrapping), `t` up it (0 at the foot, 1 at the top).

const STAKE = juice.impale.stake;

// A number 0..1 that is the same every time for the same whole numbers (i, j, seed).
export function hash (i, j, seed)
{
    let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 982451653);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

// Smooth value noise 0..1 at (x, y), wrapping round every `wrap` cells across x (so it
// meets itself all the way round the shaft).
export function wrapNoise (x, y, wrap, seed)
{
    const i = Math.floor(x), j = Math.floor(y);
    const sx = (x - i) * (x - i) * (3 - 2 * (x - i)), sy = (y - j) * (y - j) * (3 - 2 * (y - j));
    const h = (a, b) => hash(((a % wrap) + wrap) % wrap, b, seed);
    const low = h(i, j) + (h(i + 1, j) - h(i, j)) * sx;
    const high = h(i, j + 1) + (h(i + 1, j + 1) - h(i, j + 1)) * sx;
    return low + (high - low) * sy;
}

// The distance round the shaft between two places u and v (0..0.5).
function around (u, v)
{
    const d = Math.abs(u - v) % 1;
    return Math.min(d, 1 - d);
}

// Where strips of bark are still on: true or false. The shape (stake3d.js) raises them,
// the picture paints them, so both agree.
export function stakeBark (u, t)
{
    const B = STAKE.bark;
    return wrapNoise(u * B.cells[0], t * B.cells[1], B.cells[0], 21) > B.threshold;
}

// How much of a knot is here (0 none, 1 its middle). Knots are [t, u, size] in juice.json.
export function stakeKnot (u, t)
{
    let most = 0;
    for (const [ kt, ku, size ] of STAKE.knots)
    {
        const across = around(u, ku) * STAKE.knotAround, along = Math.abs(t - kt);
        most = Math.max(most, 1 - Math.hypot(across, along) / (STAKE.knotSize * size));
    }
    return most;
}

// How deep the split near the foot is here (0 none, 1 the crack's middle): a wedge that is
// widest at its bottom and closes up the shaft.
export function stakeSplit (u, t)
{
    const s = STAKE.split;
    if (t < s.from || t > s.to) return 0;
    const half = s.width / 2 * (1 - (t - s.from) / (s.to - s.from));
    const d = around(u, s.turn);
    return d < half ? 1 - d / half : 0;
}

// Hex colours from juice.json "impale" "stake" "colours" as [r, g, b] bytes.
function rgb (name)
{
    const n = parseInt(STAKE.colours[name].slice(1), 16);
    return [ n >> 16, (n >> 8) & 255, n & 255 ];
}

// Turns a w x h picture made by `paint(x, y)` (returning [r, g, b] or [r, g, b, a]) into a
// hard-pixel texture that wraps round (x) and not along (y).
function paintTexture (w, h, paint)
{
    const data = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    {
        const c = paint(x, y);
        data.set([ c[0], c[1], c[2], c[3] ?? 255 ], (y * w + x) * 4);
    }
    const texture = hardPixels(new THREE.DataTexture(data, w, h));
    texture.wrapS = THREE.RepeatWrapping;
    texture.needsUpdate = true;
    return texture;
}

const stakeTextures = new Map();

// The stake's wood, made once per look (`clean` = GORE: REDUCED, no blood). The bottom
// rows hold the shaft from foot to top; the last `ropeRows` rows hold the rope's twisted
// fibres (the rope lashing uses them, so the shaft and the rope are one draw).
//   grain (long fibres) + dirt blotches + dark rot streaks, bark strips, knots, the split,
//   grey-green mould low down, caked mud and dried blood on the lower part, and old
//   crusted blood towards the mouth end.
export function stakeWoodTexture (clean)
{
    if (stakeTextures.has(clean)) return stakeTextures.get(clean);
    const [ w, h ] = STAKE.texture;
    const rows = h - STAKE.ropeRows;
    const C = Object.fromEntries(Object.keys(STAKE.colours).map((name) => [ name, rgb(name) ]));
    const L = STAKE.look;
    const texture = paintTexture(w, h, (x, y) =>
    {
        if (y >= rows)
        {
            // The rope: diagonal twisted strands.
            const strand = (x * 2 + (y - rows) * 3) % 6;
            return hash(x, y, 31) > 0.9 ? C.ropeLight : strand < 3 ? C.rope : C.ropeDark;
        }
        const u = (x + 0.5) / w, t = (y + 0.5) / rows;
        // Grain, dirt and rot streaks.
        const grain = wrapNoise(u * 24, t * 5, 24, 1);
        let c = grain < 0.34 ? C.woodDark : grain > 0.82 ? C.woodLight : C.wood;
        if (wrapNoise(u * 6, t * 16, 6, 2) > L.dirt) c = C.woodDark;
        if (hash(x, 0, 3) > L.streaks && hash(x, Math.floor(t * 9), 4) > 0.35) c = C.rot;
        // Bark strips (with cracks across them), knots, the split.
        if (stakeBark(u, t)) c = hash(x, y, 5) > 0.82 || y % 5 === 0 ? C.barkDark : C.bark;
        const knot = stakeKnot(u, t);
        if (knot > 0.72) c = C.rot;
        else if (knot > 0.18) c = Math.floor(knot * 9) % 2 ? C.woodDark : C.woodLight;
        if (stakeSplit(u, t) > 0) c = C.crack;
        // Grey-green mould, thickest at the foot.
        if (t < L.mouldTo)
        {
            const m = wrapNoise(u * 16, t * 44, 16, 6) + (L.mouldTo - t) / L.mouldSpan;
            if (m > 1.25) c = C.mouldLight; else if (m > 1.0) c = C.mould;
        }
        // Mud caked on the lower part, splashed thinner further up.
        if (t > L.mudFrom && t < L.mudTo)
        {
            const thick = 1 - (t - L.mudFrom) / (L.mudTo - L.mudFrom);
            if (wrapNoise(u * 9, t * 34, 9, 7) < thick * L.mud) c = hash(x, y, 8) > 0.6 ? C.mudDark : C.mud;
        }
        if (clean) return c;
        // Dried black-brown blood in patches and old runs on the lower part...
        if (t > L.dryFrom && t < L.dryTo && wrapNoise(u * 7, t * 22, 7, 9) > L.dry) c = C.dryBlood;
        if (t > L.dryFrom && hash(x, 1, 10) > L.runs && t > L.crustFrom - hash(x, 2, 11) * (L.crustFrom - L.dryFrom)) c = C.dryBlood;
        // ... and old crust towards the mouth end, under the fresh blood.
        if (t > L.crustFrom)
        {
            const cover = (t - L.crustFrom) / (1 - L.crustFrom);
            if (wrapNoise(u * 10, t * 26, 10, 12) < cover * 1.2) c = hash(x, y, 13) > 0.7 ? C.crustDark : C.crust;
        }
        return c;
    });
    stakeTextures.set(clean, texture);
    return texture;
}

let freshTexture = null;

// Fresh wet blood running down from the mouth end, for the gore sleeve over the shaft's top.
// Its alpha says how far down the run each pixel is (1 at the top, falling to 0 at the end
// of its streak), so lowering the material's alphaTest lets the streaks run down the shaft.
export function freshBloodTexture ()
{
    if (freshTexture) return freshTexture;
    const [ w, h ] = STAKE.fresh.texture;
    const C = { fresh: rgb('fresh'), bright: rgb('freshBright'), dark: rgb('freshDark') };
    freshTexture = paintTexture(w, h, (x, y) =>
    {
        // Streaks a pixel or two wide, each its own length; some columns stay short, so the
        // runs come apart into separate streaks instead of one red sheet.
        const gap = hash(x, 0, 21) < STAKE.fresh.gaps;
        const run = gap ? STAKE.fresh.shortest : STAKE.fresh.shortest + (1 - STAKE.fresh.shortest) * Math.max(hash(x >> 1, 0, 14), hash(x, 0, 19) * 0.6) ** 2;
        const down = 1 - (y + 0.5) / h;                   // 0 at the top of the sleeve
        const left = 1 - down / run;
        if (left <= 0) return [ 0, 0, 0, 0 ];
        // Darker where it thins out and in clots, a bright wet line down a few streaks.
        const c = left < 0.12 || hash(x, y, 20) > 0.8 ? C.dark : hash(x, 3, 15) > 0.88 ? C.bright : C.fresh;
        return [ ...c, Math.max(1, Math.round(left * 255)) ];
    });
    return freshTexture;
}

let ironTexture = null;

// Rusted, pitted dark iron: dark iron in two shades, rust-orange flecks, black pits.
export function rustTexture ()
{
    if (ironTexture) return ironTexture;
    const n = STAKE.iron.texture;
    const C = { iron: rgb('iron'), dark: rgb('ironDark'), rust: rgb('rust'), bright: rgb('rustBright'), pit: rgb('pit') };
    ironTexture = paintTexture(n, n, (x, y) =>
    {
        if (hash(x, y, 16) > 1 - STAKE.iron.pits) return C.pit;
        const r = wrapNoise(x / 4, y / 4, n / 4, 17);
        if (r > 1 - STAKE.iron.rust) return hash(x, y, 18) > 0.7 ? C.bright : C.rust;
        return r < 0.4 ? C.dark : C.iron;
    });
    ironTexture.wrapT = THREE.RepeatWrapping;
    return ironTexture;
}

// The execution stake (juice.json "impale" "stake", the numbers explained in "_stake"): a
// hewn, rotting tree trunk, thick at the foot and tapering unevenly, lumpy, knotted, with
// strips of bark still on, a split near the foot and a slight bend; black-brown wood with
// mould and caked mud low down, dried blood, and fresh blood running down from the mouth
// end. Its barbed, rusted iron point bursts out of his mouth; rusted spikes bristle along the
// part that shows below him, with an iron band, big square nails and a rope lashing.
//
// It is cheap: every stake is three draws (the wood and rope, the fresh blood, the iron),
// and its shapes and pictures are made once and shared by every impaling (only the fresh
// blood's material is the stake's own, because its run and its flash are its own).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { color, wrapNoise, stakeBark, stakeKnot, stakeSplit, stakeWoodTexture, freshBloodTexture, rustTexture } from '../../three/textures.js';
import juice from '../../data/juice.json';

const I = juice.impale;
const S = I.stake;
const SHAFT = I.stakeLength - I.tipLength;     // the wooden shaft, under the iron point
const ROPE_SHARE = S.ropeRows / S.texture[1];  // the rope's part of the wood picture

// ------------------------------------------------------------------ The shape

// The shaft's radius at height y (metres from its foot), before lumps: thick up to
// taperFrom, then tapering to the top, a little unevenly from ring to ring.
function baseRadius (y)
{
    const t = y / SHAFT;
    const k = THREE.MathUtils.clamp((t - S.taperFrom) / (1 - S.taperFrom), 0, 1);
    const r = I.radius[1] + (I.radius[0] - I.radius[1]) * k;
    return r * (1 + S.unevenTaper * (wrapNoise(0, t * 11, 1, 41) * 2 - 1));
}

// How far the shaft's middle line is bent away from the aimed line at height y: nothing at
// the foot and at the top, so the iron point stays exactly where it was aimed (his mouth).
function axisAt (y)
{
    const t = y / SHAFT;
    const k = t < S.bendFrom ? 0 : Math.sin(Math.PI * (t - S.bendFrom) / (1 - S.bendFrom));
    return { x: k * (S.bend + S.wobble * Math.sin(t * 29)), z: k * S.wobble * Math.sin(t * 19 + 1) };
}

// The radius of the wood at height y, `u` of the way round (0..1): lumps, bark strips and
// knots stand out of it (unless `knots` is false), the split cuts into it.
function surface (y, u, knots = true)
{
    const t = y / SHAFT, base = baseRadius(y);
    let r = base * (1 + S.lumps * (wrapNoise(u * S.lumpCells[0], t * S.lumpCells[1], S.lumpCells[0], 42) * 2 - 1));
    if (stakeBark(u, t)) r += base * S.bark.thick;
    if (knots) r += base * S.knotHeight * Math.max(0, stakeKnot(u, t)) ** 1.5;
    return r * (1 - S.split.depth * stakeSplit(u, t));
}

// How far round the shaft (0..1) a point (x, z) off its middle is.
function turnOf (x, z)
{
    return ((Math.atan2(x, z) / (Math.PI * 2)) % 1 + 1) % 1;
}

// Wrap a ring (made round the middle line at radius 1) tight onto the wood at height y:
// every vertex keeps its distance from the ring's own line but follows the lumps, `out`
// metres off the surface. Knots are left out, so they poke through the rope and the band.
function hug (g, y, out)
{
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++)
    {
        const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z);
        const r = d - 1 + surface(y + p.getY(i), turnOf(x, z), false) + out;
        p.setX(i, x / d * r); p.setZ(i, z / d * r);
    }
    g.computeVertexNormals();
    return g;
}

// A cylinder, then every vertex pushed out to the lumpy surface (times `scale`, plus `out`
// metres) and over to the bent middle line. Flat shading makes each face a hard facet.
function hewn (from, to, rings, open, scale = 1, out = 0)
{
    const g = new THREE.CylinderGeometry(1, 1, to - from, S.segments[0], rings, open);
    g.translate(0, (from + to) / 2, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++)
    {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const r = Math.hypot(x, z) > 1e-6 ? surface(y, turnOf(x, z)) * scale + out : 0;
        const a = axisAt(y);
        p.setXYZ(i, x * r + a.x, y, z * r + a.z);
    }
    g.computeVertexNormals();
    return g;
}

// The rope lashing: a few turns of rope round the shaft, each tipped a little. Its picture
// is the rope rows of the wood's picture, so it joins the shaft in one draw.
function rope ()
{
    const R = S.rope, turns = [];
    for (let i = 0; i < R.turns; i++)
    {
        const y = SHAFT * R.at + i * R.gap, a = axisAt(y);
        const coil = hug(new THREE.TorusGeometry(1, R.thick, 4, 24).rotateX(Math.PI / 2), y, R.thick * 0.6);
        coil.rotateX((i % 2 ? 1 : -1) * R.tilt * (0.5 + 0.5 * Math.sin(i * 2.3)));   // tipped a little
        coil.translate(a.x, y, a.z);
        const uv = coil.attributes.uv;
        for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * 6, 1 - ROPE_SHARE + uv.getY(j) * ROPE_SHARE);
        turns.push(coil);
    }
    return turns;
}

// The wood and the rope (one shape for both looks), made once.
let woodShape = null;
function woodGeometry ()
{
    if (woodShape) return woodShape;
    const shaft = hewn(0, SHAFT, S.segments[1], false);
    // The shaft uses the picture's wood rows, not the rope rows above them.
    const uv = shaft.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (1 - ROPE_SHARE));
    const parts = [ shaft, ...rope() ];
    woodShape = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    return woodShape;
}

// ------------------------------------------------------------------ The iron

// The iron, all one shape (one draw) per look and per stretch of spikes: the barbed point,
// the barbs, rings of spikes on bands along `along` (the part below him), the wide band
// and the nails. In the bloody look the barbs and the upper spikes are dark with blood
// (vertex colours on the rust picture).
const ironShapes = new Map();
function ironGeometry (clean, along)
{
    const key = `${clean}:${along ? along.join(':') : '-'}`;
    if (ironShapes.has(key)) return ironShapes.get(key);
    const P = I.spikes, N = S.iron;
    const dry = [], wet = [];
    const put = (list, geometry, matrix) => { if (matrix) geometry.applyMatrix4(matrix); list.push(geometry); };
    const at = (y) => { const a = axisAt(y); return new THREE.Matrix4().makeTranslation(a.x, 0, a.z); };

    // A spike sticking out of the shaft at height y, turned `angle` round it, tilted `tilt`.
    const spike = (list, y, angle, length, width, tilt) =>
    {
        const cone = new THREE.ConeGeometry(width, length, 4);
        cone.translate(0, length / 2, 0);                                   // its base at the shaft
        cone.applyMatrix4(new THREE.Matrix4().makeRotationZ(-Math.PI / 2 + tilt)); // point outwards
        cone.applyMatrix4(new THREE.Matrix4().makeTranslation(baseRadius(y) * .7, y, 0));   // driven deep into the wood
        cone.applyMatrix4(new THREE.Matrix4().makeRotationY(angle));
        put(list, cone, at(y));
    };

    // The point: a pitted four-sided iron head on top of the shaft.
    const point = new THREE.ConeGeometry(I.radius[0] * P.pointWidth, I.tipLength, 4, 3);
    const pp = point.attributes.position;
    for (let i = 0; i < pp.count; i++)
    {
        if (pp.getY(i) > I.tipLength / 2 - 1e-4) continue;                 // keep the very point sharp
        const dent = 1 - N.pits * 2 * (0.5 + 0.5 * Math.sin(i * 12.9898));
        pp.setX(i, pp.getX(i) * dent); pp.setZ(i, pp.getZ(i) * dent);
    }
    point.translate(0, SHAFT + I.tipLength / 2, 0);
    put(wet, point);

    // Barbs round the point, swept back like a harpoon's.
    for (let i = 0; i < P.barbs; i++)
        spike(wet, SHAFT + I.tipLength * P.barbAt, (i / P.barbs) * Math.PI * 2, P.barbLength, P.barbWidth, -P.barbSweep);

    // Rings of spikes along the stretch below him, each ring turned a little from the last,
    // driven straight into the wood (no neat bands: it should look hammered together).
    if (along && along[1] > along[0])
    {
        for (let y = along[0], ring = 0; y <= along[1] + 1e-6; y += P.ringEvery, ring++)
        {
            const list = (y - along[0]) / Math.max(.01, along[1] - along[0]) > P.wetFrom ? wet : dry;
            for (let i = 0; i < P.perRing; i++)
                spike(list, y, ring * P.ringTurn + (i / P.perRing) * Math.PI * 2, P.length * (.8 + .4 * ((ring + i) % 3) / 2), P.width, -P.sweep);
        }
    }

    // The wide iron band, a little dented, and the big square nails hammered into the wood.
    const bandY = SHAFT * N.band[0];
    const band = hug(new THREE.CylinderGeometry(1, 1, N.band[1], 24, 1, true), bandY, N.bandOut);
    band.translate(0, bandY, 0);
    put(dry, band, at(bandY));
    for (const [ t, u ] of N.nails)
    {
        const y = SHAFT * t, a = u * Math.PI * 2;
        const head = new THREE.BoxGeometry(N.nailOut * 2, N.nailHead, N.nailHead);
        head.translate(surface(y, u), y, 0);
        head.applyMatrix4(new THREE.Matrix4().makeRotationY(a - Math.PI / 2));
        put(dry, head, at(y));
    }

    // Blood-dark where wet (none in the clean look), the rust's own colours elsewhere. The
    // point is wet up to 'wetTo' of its height, then fades to bare rust at the very tip.
    const bare = new THREE.Color(1, 1, 1), blood = clean ? bare : color(S.colours.ironWet);
    const wetFrom = SHAFT + I.tipLength * N.wetTo, c = new THREE.Color();
    const tint = (list, wetness) => list.forEach((g) =>
    {
        const p = g.attributes.position, colours = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) c.lerpColors(bare, blood, wetness(p.getY(i))).toArray(colours, i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    });
    tint(dry, () => 0);
    tint(wet, (y) => Math.min(1, Math.max(0, 1 - (y - wetFrom) / (I.stakeLength - wetFrom))));
    const parts = [ ...dry, ...wet ];
    const merged = mergeGeometries(parts);
    parts.forEach((g) => g.dispose());
    ironShapes.set(key, merged);
    return merged;
}

// ------------------------------------------------------------------ The fresh blood

// The sleeve the fresh blood runs down: hugging the lumpy wood over the top goreGrow.
let sleeveShape = null;
function sleeveGeometry ()
{
    if (!sleeveShape) sleeveShape = hewn(SHAFT - I.goreGrow, SHAFT, Math.ceil(S.segments[1] * I.goreGrow / SHAFT), true, 1, S.fresh.out);
    return sleeveShape;
}

// ------------------------------------------------------------------ The materials

const materials = new Map();
function material (name, make)
{
    if (!materials.has(name)) materials.set(name, make());
    return materials.get(name);
}

// Rotting wood: no shine at all, flat facets, a faint warmth so it never vanishes.
function woodMaterial (clean)
{
    return material('wood' + clean, () => new THREE.MeshStandardMaterial({
        map: stakeWoodTexture(clean), roughness: S.roughness, metalness: 0, flatShading: true,
        emissive: color(S.emissive), emissiveIntensity: S.emissiveIntensity
    }));
}

// Rusted iron: rough, barely metallic, no glints.
function ironMaterial ()
{
    return material('iron', () => new THREE.MeshStandardMaterial({
        map: rustTexture(), vertexColors: true, roughness: S.iron.roughness, metalness: S.iron.metalness, flatShading: true,
        emissive: color(S.emissive), emissiveIntensity: S.iron.glow
    }));
}

// The fresh blood (cut out of its picture: hard edges, no blending).
const freshBase = () => material('fresh', () => new THREE.MeshStandardMaterial({
    map: freshBloodTexture(), roughness: S.fresh.roughness, metalness: 0, flatShading: true,
    emissive: color(S.colours.freshGlow), emissiveIntensity: S.fresh.glow[0], alphaTest: 1 - S.fresh.start
}));

// ------------------------------------------------------------------ A stake

// A new stake for one impaling (or a glancing hit). `clean`: no blood (GORE: REDUCED, and
// the armoured soldier's glancing hit); `spikesAlong`: [from, to] along the shaft, the part
// that shows below him, where the spikes go (never inside him).
export function makeStake (clean, spikesAlong = null)
{
    const group = new THREE.Group();
    // Shared spike shapes come in steps: the stretch only ever shrinks to the next step.
    const step = S.alongStep;
    const along = spikesAlong && [ Math.ceil(spikesAlong[0] / step) * step, Math.floor(spikesAlong[1] / step) * step ].map((v) => +v.toFixed(3));

    const wood = new THREE.Mesh(woodGeometry(), woodMaterial(clean));
    wood.castShadow = true;
    const iron = new THREE.Mesh(ironGeometry(clean, along), ironMaterial());
    group.add(wood, iron);

    // Turned round its own length, so the nails, knots and bend differ from stake to stake.
    group.rotation.y = (Math.random() * 2 - 1) * S.turnRange;

    const owned = [];
    let gore = null;
    if (!clean)
    {
        const fresh = freshBase().clone();
        owned.push(fresh);
        gore = new THREE.Mesh(sleeveGeometry(), fresh);
        group.add(gore);
    }
    group.userData = { gore, owned, shaftLength: SHAFT, flashMaterial: gore?.material ?? null };
    return group;
}

// How far down the shaft the fresh blood has run (0 none, 1 the whole sleeve).
export function runBlood (stake, share)
{
    const gore = stake.userData.gore;
    if (gore) gore.material.alphaTest = Math.max(0.004, 1 - share);
}

// How bright the fresh blood lights: `hit` 1 at the moment of impact, fading to 0.
export function flashBlood (stake, hit)
{
    const m = stake.userData.flashMaterial;
    if (m) m.emissiveIntensity = S.fresh.glow[0] + (S.fresh.glow[1] - S.fresh.glow[0]) * hit;
}

// Frees what belongs to this stake alone (the shared shapes and pictures stay).
export function disposeStake (stake)
{
    stake.userData.owned?.forEach((item) => item.dispose());
}

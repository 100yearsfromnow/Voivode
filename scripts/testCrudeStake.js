// The execution stake (src/scenes/day/stake3d.js, juice.json "impale" "stake"): a crude,
// filthy hewn trunk, not a turned rod. Thick at the foot, lumpy and bent, its iron point still
// exactly on the aimed line; three draws at most; made once and shared by every impaling;
// clean (no blood) with GORE: REDUCED.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createServer } from 'vite';

// The game's modules import JSON the Vite way, so load them through Vite.
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try
{
    const { default: juice } = await vite.ssrLoadModule('/src/data/juice.json');
    const { makeStake, runBlood, disposeStake } = await vite.ssrLoadModule('/src/scenes/day/stake3d.js');
    const { stakeWoodTexture } = await vite.ssrLoadModule('/src/three/textures.js');
    const I = juice.impale, S = I.stake;
    const shaft = I.stakeLength - I.tipLength;

    const bloody = makeStake(false, [ 1.48, 1.83 ]);
    const another = makeStake(false, [ 1.5, 1.8 ]);
    const clean = makeStake(true);
    const meshes = (stake) => stake.children.filter((c) => c.isMesh);

    // Cheap: wood + rope, fresh blood, iron. The clean one has no fresh blood.
    assert.equal(meshes(bloody).length, 3, 'three draws');
    assert.equal(meshes(clean).length, 2, 'clean: wood and iron only');
    assert.equal(clean.userData.gore, null);
    // Made once, shared: the same shapes and pictures for every stake; only the fresh
    // blood's material is each stake's own.
    const [ wood, iron, gore ] = meshes(bloody), [ wood2, iron2, gore2 ] = meshes(another);
    assert.equal(wood.geometry, wood2.geometry);
    assert.equal(wood.material, wood2.material);
    assert.equal(iron.geometry, iron2.geometry, 'spikes shared for nearby stretches');
    assert.equal(gore.geometry, gore2.geometry);
    assert.notEqual(gore.material, gore2.material);

    // The shape: thick at the foot, lumpy round each ring, bent along its length.
    const p = wood.geometry.attributes.position;
    const ring = (from, to) =>
    {
        const points = [];
        for (let i = 0; i < p.count; i++) if (p.getY(i) >= from && p.getY(i) < to) points.push(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)));
        const middle = points.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / points.length);
        const r = points.map((q) => Math.hypot(q.x - middle.x, q.z - middle.z));
        return { middle, mean: r.reduce((a, b) => a + b) / r.length, min: Math.min(...r), max: Math.max(...r) };
    };
    const foot = ring(shaft * 0.3, shaft * 0.34), top = ring(shaft * 0.93, shaft * 0.97);
    assert.ok(foot.mean > top.mean * 1.35, `thicker at the foot (${foot.mean.toFixed(3)} vs ${top.mean.toFixed(3)})`);
    const between = ring(shaft * 0.66, shaft * 0.7);
    assert.ok(between.max / between.min > 1.1, 'a lumpy outline, not a round rod');
    const bent = ring(shaft * 0.74, shaft * 0.78);
    assert.ok(Math.hypot(bent.middle.x, bent.middle.z) > S.bend * 0.5, 'bent along its length');

    // The iron point still ends exactly on the aimed line, at the stake's full length.
    const ip = iron.geometry.attributes.position;
    let apex = null;
    for (let i = 0; i < ip.count; i++) if (!apex || ip.getY(i) > apex.y) apex = new THREE.Vector3(ip.getX(i), ip.getY(i), ip.getZ(i));
    assert.ok(Math.abs(apex.y - I.stakeLength) < 1e-6 && Math.hypot(apex.x, apex.z) < 1e-6, 'the point is on the aimed line');

    // No shine on the wood; the iron rough and barely metallic.
    assert.equal(wood.material.roughness, 1);
    assert.equal(wood.material.metalness, 0);
    assert.ok(iron.material.roughness >= 0.85 && iron.material.metalness <= 0.35);

    // Dark, rotting wood: no pale rim. The clean look has no blood at all, the bloody one has.
    const colours = (texture) =>
    {
        const d = texture.image.data, found = new Set();
        for (let i = 0; i < d.length; i += 4) found.add((d[i] << 16 | d[i + 1] << 8 | d[i + 2]).toString(16).padStart(6, '0'));
        return found;
    };
    const blood = [ 'dryBlood', 'crust', 'crustDark' ].map((n) => S.colours[n].slice(1));
    const cleanColours = colours(stakeWoodTexture(true)), bloodyColours = colours(stakeWoodTexture(false));
    assert.ok(blood.every((c) => !cleanColours.has(c)), 'GORE: REDUCED: no blood on the wood');
    assert.ok(blood.every((c) => bloodyColours.has(c)), 'dried and crusted blood on the bloody stake');
    for (const c of bloodyColours)
    {
        const n = parseInt(c, 16), light = ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11);
        assert.ok(light < 115, 'no pale colour on the stake: #' + c);
    }

    // The fresh blood runs down as he hangs; freeing a stake frees only its own material.
    runBlood(bloody, 0.5);
    const half = gore.material.alphaTest;
    runBlood(bloody, 1);
    assert.ok(gore.material.alphaTest < half);
    disposeStake(bloody);
    assert.equal(wood2.geometry.attributes.position.count, p.count, 'shared shapes survive');

    console.log(`Crude stake: ${p.count} wood vertices, foot ${(foot.mean * 200).toFixed(0)} cm across, top ${(top.mean * 200).toFixed(0)} cm, 3 draws, shared shapes.`);
}
finally { await vite.close(); }

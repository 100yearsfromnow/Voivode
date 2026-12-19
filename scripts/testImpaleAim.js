// The stake comes up out of the floor under his pelvis, through him, and out of his mouth.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { impaleAim } from '../src/game/impaleAim.js';
const { impale: I } = JSON.parse(readFileSync(new URL('../src/data/juice.json', import.meta.url), 'utf8'));

for (const height of [ 1.45, 1.6, 1.75, 1.9 ])
{
    // A body like the measured ones: pelvis about half way up, the mouth near the top,
    // the neck a little behind the face.
    const shape = {
        pelvis: { x: .01, y: height * .5, z: .09 },
        neck: { x: .02, y: height * .79, z: .12 },
        mouth: { x: .02, y: height * .85, z: .2 }
    };
    const root = new THREE.Vector3(.2, .1, .4);
    const aim = impaleAim(root, shape, I);

    // The stake drawn the way impale3d.js draws it ends exactly at the aimed point.
    const pivot = new THREE.Group();
    pivot.position.copy(aim.entry);
    pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aim.direction);
    const stake = new THREE.Group();
    stake.position.y = aim.stakeEnd;
    pivot.add(stake);
    const tip = stake.localToWorld(new THREE.Vector3(0, I.stakeLength, 0));
    assert.ok(tip.distanceTo(aim.tip) < 1e-6);

    // It comes in from under the floor, straight below his pelvis (between his legs) ...
    assert.ok(aim.entry.y < root.y, 'enters from below the floor');
    assert.ok(Math.abs(aim.entry.x - (root.x + shape.pelvis.x)) < 1e-6 && Math.abs(aim.entry.z - (root.z + shape.pelvis.z)) < .02);
    // ... out at his mouth's height, up the middle of him (never in front of his face) ...
    assert.ok(Math.abs(aim.exit.y - (root.y + shape.mouth.y)) < 1e-6);
    assert.ok(aim.exit.z <= root.z + shape.mouth.z, 'the exit is not in front of his face');
    // ... climbing steeply, its point sticking out above his mouth.
    assert.ok(aim.direction.y > .97, 'the stake climbs almost straight up');
    assert.ok(tip.y > root.y + shape.mouth.y + I.tipOut * .9);
}
console.log('Pelvis-to-mouth stake aim checks passed.');

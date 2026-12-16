import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { impaleAim } from '../src/game/impaleAim.js';
const {impale:I}=JSON.parse(readFileSync(new URL('../src/data/juice.json',import.meta.url),'utf8'));
for(const height of [1.05,1.4,1.75,2])for(const side of [-1,1]){
    const root=new THREE.Vector3(.2,.1,.4);
    const aim=impaleAim(root,height,I,side);
    const pivot=new THREE.Group();pivot.position.copy(aim.entry);
    pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),aim.direction);
    const stake=new THREE.Group();stake.position.y=aim.stakeEnd;pivot.add(stake);
    const tip=stake.localToWorld(new THREE.Vector3(0,I.stakeLength,0));
    assert.ok(tip.distanceTo(aim.tip)<1e-6);
    assert.ok(tip.z>root.z+0.2);
    assert.ok(tip.y-root.y>height*.55 && tip.y-root.y<height*.83);
    assert.ok(aim.entry.z<root.z && aim.entry.y<root.y);
}
console.log('Chest stake world-space aim checks passed.');

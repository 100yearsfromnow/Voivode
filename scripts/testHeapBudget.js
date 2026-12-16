import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {glbInfo} from './generateCharacterLods.js';
import * as THREE from 'three';
import {bakePose,triangleCount} from '../src/three/bakePose.js';
const {models}=JSON.parse(readFileSync(new URL('../src/data/cast.json',import.meta.url)));
let worst=0;
for(const name of [...models.characters,'janissary']){
 const base=glbInfo(new URL('../public/models/'+name+'.glb',import.meta.url));
 const lod=glbInfo(new URL('../public/models/lod/'+name+'.glb',import.meta.url));
 assert.ok(lod.triangles<=15000,name+' '+lod.triangles);assert.ok(lod.skins&&base.clips.every(c=>lod.clips.includes(c)),name+' clips');
 worst=Math.max(worst,lod.triangles);
}
for(const name of ["window","throne","pillar","banner","candelabra","brazier","cage","sconce","chains"])assert.ok(glbInfo(new URL('../public/models/lod/'+name+'.glb',import.meta.url)).triangles<=(['cage','chains'].includes(name)?10000:name==='throne'?5000:2500),name+' background LOD');
const skulls=glbInfo(new URL('../public/models/skull_pile.glb',import.meta.url)).triangles;
assert.ok(worst*12+skulls+120+1200<=200000,'full heap triangle budget');
const root=new THREE.Group(),g=new THREE.BoxGeometry(),mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial());mesh.position.y=2;root.add(mesh);
const baked=bakePose(root);assert.equal(triangleCount(baked),12);assert.equal(baked.children[0].geometry.boundingBox.min.y,1.5);assert.ok(!baked.children[0].isSkinnedMesh);
console.log('Worst full imported heap triangles:',worst*12+skulls+120+1200);

// A normalized source attribute must be converted to float when a transform
// takes the baked vertex outside the [-1,1] quantization interval.
const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Int16BufferAttribute([32767,0,0,0,32767,0,0,0,32767],3,true));
const qroot=new THREE.Group(),qm=new THREE.Mesh(q,new THREE.MeshBasicMaterial());qm.position.set(4,3,2);qroot.add(qm);
const qb=bakePose(qroot).children[0].geometry.attributes.position;
assert.ok(qb.array instanceof Float32Array);assert.deepEqual([qb.getX(0),qb.getY(0),qb.getZ(0)],[5,3,2]);

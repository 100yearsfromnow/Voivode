import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const b=readFileSync(new URL('../public/models/vampire_hands.glb',import.meta.url));
assert.ok(b.length<1024*1024);
const g=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
const mesh=g.scene.getObjectByProperty('isSkinnedMesh',true);
assert.ok(mesh&&mesh.skeleton.bones.length===25);
const p=mesh.geometry.attributes.position,i=mesh.geometry.index;
let low=0,high=0,cross=0;
for(let j=0;j<i.count;j+=3){const ys=[p.getY(i.getX(j)),p.getY(i.getX(j+1)),p.getY(i.getX(j+2))];if(ys.every(y=>y<.53))low++;else if(ys.every(y=>y>.53))high++;else cross++;}
assert.ok(low>5000&&high>5000&&cross===0&&low*2<20000,JSON.stringify({low,high,cross}));
// The desk pose (vampireHands3d.js) bends these knuckle and last-joint bones and puts
// bone_1 (the wrist) on the desk; the rings sit on bones 12, 9, 6, 15, 18.
for(const n of [1,3,4,6,7,9,10,12,13,15,16,18,19])assert.ok(mesh.skeleton.bones.some(b=>b.name==='bone_'+n),'bone_'+n);
console.log('Vampire hands: rigged half '+low+' triangles; mirrored pair '+low*2+' triangles; separate unrigged half '+high);

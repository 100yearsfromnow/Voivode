import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {inPlaceClip} from '../src/three/inPlaceClip.js';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const {models}=JSON.parse(readFileSync(new URL('../src/data/cast.json',import.meta.url)));
let count=0,removed=0;
for(const name of [...models.characters,'lod/char_e']){
 const b=readFileSync(new URL('../public/models/'+name+'.glb',import.meta.url));
 const gltf=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
 gltf.scene.updateMatrixWorld(true);
 const legacy=models.legacy?.[name.replace(/^lod\//,'')];
 for(const alias of ['flee','walk','kneel_beg']){
  const clip=gltf.animations.find(a=>a.name===(legacy?.clips?.[alias]??alias));if(!clip)continue;
  const clean=inPlaceClip(gltf.scene,clip);
  for(let k=0;k<clip.tracks.length;k++){
   const src=clip.tracks[k],dst=clean.tracks[k];if(src===dst)continue;
   const node=THREE.PropertyBinding.findNode(gltf.scene,THREE.PropertyBinding.parseTrackName(src.name).nodeName);
   const mat=new THREE.Matrix3().setFromMatrix4(node.parent.matrixWorld),rest=node.position;
   const stride=src.values.length/src.times.length;
   for(let i=0;i<src.values.length;i+=3){
    const tangent=stride===9&&i%9!==3;
    const before=new THREE.Vector3().fromArray(src.values,i),after=new THREE.Vector3().fromArray(dst.values,i);
    if(!tangent){before.sub(rest);after.sub(rest);}before.applyMatrix3(mat);after.applyMatrix3(mat);
    assert.ok(Math.hypot(after.x,after.z)<1e-4,name+' planar root drift');
    assert.ok(Math.abs(after.y-before.y)<1e-4,name+' vertical motion changed');
    removed=Math.max(removed,Math.hypot(before.x,before.z));count++;
   }
  }
 }
}
assert.ok(count>100&&removed>.01,'real root motion must be tested');
console.log('Verified '+count+' real animation translation keys; max original planar offset '+removed.toFixed(3)+' rig units.');

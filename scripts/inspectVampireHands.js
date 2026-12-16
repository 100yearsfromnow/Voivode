import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const bytes=readFileSync('public/models/vampire_hands.glb');
const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
gltf.scene.updateMatrixWorld(true);
const m=gltf.scene.getObjectByProperty('isSkinnedMesh',true),g=m.geometry,p=g.attributes.position;
const positions=[],parents=Array.from({length:p.count},(_,i)=>i),keys=new Map();
const find=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
const union=(a,b)=>{a=find(a);b=find(b);if(a!==b)parents[b]=a;};
for(let i=0;i<p.count;i++){const v=m.getVertexPosition(i,new THREE.Vector3()).applyMatrix4(m.matrixWorld);positions.push(v);const key=v.toArray().map(x=>Math.round(x*1e5)).join(',');if(keys.has(key))union(i,keys.get(key));else keys.set(key,i);}
for(let i=0;i<g.index.count;i+=3){union(g.index.getX(i),g.index.getX(i+1));union(g.index.getX(i),g.index.getX(i+2));}
const groups=new Map();
for(let i=0;i<p.count;i++){const root=find(i);if(!groups.has(root))groups.set(root,[]);groups.get(root).push(i);}
const comps=[...groups.values()].sort((a,b)=>b.length-a.length).map(ids=>{const box=new THREE.Box3().setFromPoints(ids.map(i=>positions[i]));return {count:ids.length,min:box.min.toArray(),max:box.max.toArray(),center:box.getCenter(new THREE.Vector3()).toArray()};});
const report={tris:g.index.count/3,bones:m.skeleton.bones.map(b=>({name:b.name,at:b.getWorldPosition(new THREE.Vector3()).toArray()})),comps,animations:gltf.animations.map(a=>a.name)};
mkdirSync('artifacts/fix26',{recursive:true});writeFileSync('artifacts/fix26/asset-inspection.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));

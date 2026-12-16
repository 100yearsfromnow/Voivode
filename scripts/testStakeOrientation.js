import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {fitLongY,principalAxis,vertexCloud} from '../src/three/stakeAxis.js';
// Only the image decode is stubbed; positions and meshopt decode are real.
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
for(const name of ['stake_bloody','stake_clean']){
    const b=readFileSync(new URL('../public/models/'+name+'.glb',import.meta.url));
    const gltf=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
    const root=new THREE.Group();gltf.scene.rotation.y=-Math.PI/2;root.add(gltf.scene);
    fitLongY(root,2.74);
    const bounds=new THREE.Box3().setFromObject(root,true);
    assert.ok(Math.abs(bounds.min.y)<1e-5&&Math.abs(bounds.max.y-2.74)<1e-5,name+' fitted tip height');
    const result=principalAxis(vertexCloud(root));
    const angle=THREE.MathUtils.radToDeg(result.axis.angleTo(new THREE.Vector3(0,1,0)));
    assert.ok(angle<=3,name+' axis '+angle);
    assert.ok(result.tipRadius<result.baseRadius,name+' tip must taper towards +Y');
    console.log(name+' aligned '+angle.toFixed(3)+' degrees; tip/base radii '+result.tipRadius.toFixed(4)+' / '+result.baseRadius.toFixed(4));
}

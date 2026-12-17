// Keep the valley floor and ridges cheap, road continuous and texture deterministic.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createServer} from 'vite';
import {terrainSize,terrainSegments,terrainHeight} from '../src/game/sunsetTerrain.js';
const vite=await createServer({server:{middlewareMode:true},appType:'custom',logLevel:'error'});
try {
    const {groundTexture,roadMask,buildSunsetLandscape}=await vite.ssrLoadModule('/src/scenes/hill/sunsetLandscape3d.js');
    assert.equal(roadMask(0,0),1);
    for(let z=-30;z<=10;z+=.25){
        assert.equal(roadMask(0,z),1);
        assert.equal(roadMask(2,z),0);
        assert.equal(roadMask(-2,z),0);
    }
    const a=groundTexture(),b=groundTexture();
    assert.equal(a.image.width,512);
    assert.equal(a.image.data.byteLength,512*512*4);
    assert.deepEqual(a.image.data,b.image.data);
    assert.equal(a.magFilter,THREE.NearestFilter);
    assert.equal(a.minFilter,THREE.NearestMipmapNearestFilter);
    assert.equal(a.colorSpace,THREE.SRGBColorSpace);
    // Road centre is lighter/warmer than the grass; tracks are visibly darker.
    const pixel=(x,z)=>{
        const i=Math.floor((x+terrainSize/2)/terrainSize*512);
        const j=Math.floor((terrainSize/2-z)/terrainSize*512);
        return a.image.data[(j*512+i)*4];
    };
    let road=0,track=0,grass=0;
    for(let z=-15;z<9;z+=.15){road+=pixel(0,z);track+=pixel(.62,z);grass+=pixel(2.5,z);}
    assert.ok(road>track&&road>grass);
    a.dispose();b.dispose();
    const scene=new THREE.Scene(),owned=[];
    buildSunsetLandscape(scene,r=>{owned.push(r);return r;});
    assert.equal(scene.children.length,3);
    const ground=scene.children[0].geometry.attributes.position;
    for(let i=0;i<ground.count;i++)
        assert.ok(Math.abs(ground.getY(i)-terrainHeight(ground.getX(i),ground.getZ(i)))<1e-5);
    let triangles=0;
    for(const mesh of scene.children){
        const g=mesh.geometry;
        assert.ok(g.attributes.position.array.every(Number.isFinite));
        triangles+=(g.index?.count??g.attributes.position.count)/3;
    }
    assert.ok(triangles<=terrainSegments**2*2+160);
    // Every new object owns exactly its geometry/material and one map.
    assert.equal(owned.length,7);
    let disposed=0;
    for(const r of owned){r.addEventListener('dispose',()=>disposed++);r.dispose();}
    assert.equal(disposed,owned.length);
    console.log('Sunset landscape: '+triangles+' triangles, 3 draws, continuous road, deterministic 1 MiB ground map.');
}finally{await vite.close();}

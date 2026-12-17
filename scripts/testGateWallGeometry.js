// Protect the real opening, stone texel scale and small triangle count.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {gateOpeningTop,makeGateWallGeometry} from '../src/scenes/end/gateWallGeometry.js';

const {gate}=JSON.parse(readFileSync(new URL('../src/data/juice.json',import.meta.url)));
const {wallWidth,wallHeight,wallDepth,archRise}=gate.siege;
const {width:doorWidth,height:doorHeight}=gate.door;
const span=4;
const geometry=makeGateWallGeometry({wallWidth,wallHeight,wallDepth,doorWidth,doorHeight,archRise},span);
const material=new THREE.MeshBasicMaterial();
try{
    geometry.computeBoundingBox();
    const {min,max}=geometry.boundingBox;
    const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-5,`${actual} != ${expected}`);
    close(min.x,-wallWidth/2);close(max.x,wallWidth/2);
    close(min.y,0);close(max.y,wallHeight);
    close(min.z,-wallDepth/2);close(max.z,wallDepth/2);

    // The facade must remain continuous both above and beside the curved door,
    // while a ray through the open arch sees the scene behind it from either side.
    const wall=new THREE.Mesh(geometry,material);
    const hits=(x,y,side)=>new THREE.Raycaster(new THREE.Vector3(x,y,side*5),new THREE.Vector3(0,0,-side)).intersectObject(wall).length;
    for(const side of [-1,1]){
        for(const x of [-doorWidth*.46,-doorWidth*.25,0,doorWidth*.25,doorWidth*.46]){
            const top=gateOpeningTop(x,doorWidth,doorHeight,archRise);
            assert.equal(hits(x,top-.07,side),0,'opening blocked');
            assert.ok(hits(x,top+.07,side)>0,'hole above the arch');
        }
        assert.ok(hits(doorWidth*.65,1,side)>0,'side wall missing');
        assert.ok(hits(-doorWidth*.65,1,side)>0,'side wall missing');
    }

    const {position,normal,uv}=geometry.attributes;
    assert.ok(position.count/3<128,'portal exceeds its triangle budget');
    let capVertices=0;
    for(let i=0;i<position.count;i++){
        assert.ok(Number.isFinite(uv.getX(i))&&Number.isFinite(uv.getY(i)));
        if(Math.abs(normal.getZ(i))>.99){
            capVertices++;
            close(uv.getX(i),position.getX(i)/span);
            close(uv.getY(i),position.getY(i)/span);
        }
    }
    assert.ok(capVertices>0,'no front/back surfaces verified');
    console.log('Gate wall: open arch from both sides, continuous world-scale stone UVs, '+position.count/3+' triangles.');
}finally{
    geometry.dispose();
    material.dispose();
}

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {createServer} from 'vite';
import {departurePose,entrancePose} from '../src/game/entrancePath.js';

const juice=JSON.parse(readFileSync(new URL('../src/data/juice.json',import.meta.url)));
const E=juice.prisoner.entrance,P=E.portal;
const vite=await createServer({server:{middlewareMode:true},appType:'custom',logLevel:'error'});
try {
    const {portalGeometry,buildEntranceDoors}=await vite.ssrLoadModule('/src/scenes/day/palacePortal3d.js');
    const geo=portalGeometry(E);
    const triangles=geo.attributes.position.count/3;
    assert.ok(triangles<1600,'one portal exceeds 1600 triangles: '+triangles);
    for(const name of ['position','normal','color'])
        assert.ok(geo.attributes[name].array.every(Number.isFinite),name+' has non-finite data');
    const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({side:THREE.DoubleSide}));
    mesh.updateMatrixWorld(true);
    const hit=(x,y,z=1)=>new THREE.Raycaster(new THREE.Vector3(x,y,z),new THREE.Vector3(0,0,-1)).intersectObject(mesh)[0];
    // A wide open doorway, not a plane in front: the first surface is at the rear.
    for(const x of [-.32,0,.32])for(const y of [.15,1.1,1.9,2.3])
        assert.ok(Math.abs(hit(x,y).point.z+P.depth)<1e-5,'passage blocked at '+x+','+y);
    // Top crown and side jambs are actual, closed geometry.
    const r=E.doorWidth/2;
    for(const x of [-r-P.rimWidth*.5,r+P.rimWidth*.5])assert.ok(hit(x,1).point.z>=0);
    assert.ok(hit(0,E.doorHeight+P.rimWidth*.5).point.z>=0);
    assert.ok(P.depth>0.55-P.frontOffset,'rear wall is in front of the exit fade');
    // The portal must end before the window's projecting masonry and gilded trim.
    assert.ok(E.doorZ-P.frontOffset-P.depth>juice.hall.back+.48,'portal intersects window masonry');
    // Preserve centreline for both entrances, and the final retreat through the arch:
    // no change to the motion, kneel targets, or swipe positions.
    const front=E.doorZ-P.frontOffset;
    for(const side of [-1,1])for(const x of [72,180,288]){
        for(let i=0;i<=100;i++){
            const enter=entrancePose(x,side,i/100,.008,juice.prisoner);
            assert.ok(enter.z>front);
            const exit=departurePose({...entrancePose(x,side,1,.008,juice.prisoner),turn:0},side,i/100,juice.prisoner);
            if(exit.z<front+P.moulding*1.5)
                assert.ok(Math.abs(exit.x-side*E.doorX)<r-.11,'departure touches the jamb');
        }
    }
    geo.dispose();mesh.material.dispose();
    const parent=new THREE.Group();
    const dispose=buildEntranceDoors(parent,E);
    assert.equal(parent.children.length,1);
    const batch=parent.children[0];
    assert.equal(batch.count,2);
    const matrix=new THREE.Matrix4();
    for(let i=0;i<2;i++){
        batch.getMatrixAt(i,matrix);assert.ok(Math.abs(matrix.elements[12]-(i===0?-E.doorX:E.doorX))<1e-6);
    }
    let disposed=0;
    for(const resource of [batch,batch.geometry,batch.material])resource.addEventListener('dispose',()=>disposed++);
    dispose();dispose();
    assert.equal(parent.children.length,0);assert.equal(disposed,3);
    console.log('Palace portals: '+(triangles*2)+' triangles in one instanced draw; both open and disposed.');
}finally{await vite.close();}

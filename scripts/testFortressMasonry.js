// Verify the real title fortress, including running-bond fit, six square
// hipped roofs, camera clearance for their finials, and the static mobile budget.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createServer} from 'vite';
const vite=await createServer({server:{middlewareMode:true},appType:'custom',logLevel:'error'});
try{
    const {stoneCourse}=await vite.ssrLoadModule('/src/scenes/title/fortressMasonry.js');
    const {buildCastle}=await vite.ssrLoadModule('/src/scenes/title/castle3d.js');
    const {default:architecture}=await vite.ssrLoadModule('/src/data/architecture.json');
    const {default:title}=await vite.ssrLoadModule('/src/data/title.json');
    const f=architecture.titleFortress;
    for(const width of [.64,.85,1.13,1.23,1.49,1.83,2.10,3]){
        const even=stoneCourse(width,f.blockWidth,0),odd=stoneCourse(width,f.blockWidth,1);
        assert.equal(odd.length,even.length+1);
        for(const row of [even,odd]){
            let edge=-width/2;
            for(const stone of row){
                assert.ok(stone.width>f.joint);
                assert.ok(Math.abs(stone.x-stone.width/2-edge)<1e-7);
                edge=stone.x+stone.width/2;
            }
            assert.ok(Math.abs(edge-width/2)<1e-7);
        }
        assert.ok(Math.abs(odd[0].width-even[0].width/2)<1e-7);
    }
    const scene=new THREE.Scene();buildCastle(scene);
    const matrix=new THREE.Matrix4(),roofTips=[];
    let instances=0,triangles=0,draws=0;
    scene.traverse(mesh=>{
        if(!mesh.isInstancedMesh)return;
        draws++;instances+=mesh.count;
        triangles+=mesh.count*(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3;
        for(let i=0;i<mesh.count;i++){
            mesh.getMatrixAt(i,matrix);
            assert.ok(matrix.elements.every(Number.isFinite)&&matrix.determinant()>0);
            if(mesh.geometry.type==='ConeGeometry'&&mesh.geometry.parameters.radialSegments===4){
                mesh.geometry.computeBoundingBox();
                const bounds=mesh.geometry.boundingBox;
                assert.ok(Math.abs(bounds.min.x+.5)<1e-6&&Math.abs(bounds.max.x-.5)<1e-6);
                assert.ok(Math.abs(bounds.min.z+.5)<1e-6&&Math.abs(bounds.max.z-.5)<1e-6);
                roofTips.push(new THREE.Vector3(0,.5,0).applyMatrix4(matrix));
            }
        }
    });
    assert.equal(roofTips.length,6);
    // The old title had 1546 instances / 22496 triangles; no increase.
    assert.ok(draws<=6&&instances<=1546&&triangles<=22496,JSON.stringify({draws,instances,triangles}));
    const c=title.cinematic;
    let top=Infinity;
    for(let i=0;i<=16;i++){
        const cam=new THREE.PerspectiveCamera(c.fov,360/640,.05,60);
        cam.position.set(c.camera[0]+c.orbit*(i/8-1),c.camera[1],c.camera[2]);
        cam.lookAt(...c.lookAt);cam.updateMatrixWorld();
        for(const apex of roofTips){
            // Include the top of the iron finial/flag, not only the roof itself.
            const projected=apex.clone().add(new THREE.Vector3(0,.26,0)).project(cam);
            top=Math.min(top,(1-projected.y)*320);
        }
    }
    assert.ok(top>=6,'keep finial clipped: '+top);
    scene.traverse(o=>o.userData.disposeArchitecture?.());
    console.log('Running bond and 6 solid hipped roofs: '+instances+' instances, '+triangles+' triangles, '+draws+' batches, '+top.toFixed(1)+'px minimum top margin.');
}finally{await vite.close();}

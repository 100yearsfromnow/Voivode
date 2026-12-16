// Verify new solid architecture stays within a tiny draw-call budget, has
// finite matrices, positive depth, and owns its resources on scene teardown.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createServer} from 'vite';
const vite=await createServer({server:{middlewareMode:true},appType:'custom',logLevel:'error'});
try {
    const {masonry,cottage,monastery,pine,fence}=await vite.ssrLoadModule('/src/three/architecture.js');
    const {buildCastle}=await vite.ssrLoadModule('/src/scenes/title/castle3d.js');
    const {miniatureArmy}=await vite.ssrLoadModule('/src/scenes/day/windowLandscape3d.js');
    const parent=new THREE.Group(),b=masonry(parent);
    for(let i=0;i<16;i++)cottage(b,i,0,-i,.75,i*.21,i);
    monastery(b,0,0,2,1,.2);pine(b,4,0,4,1.5);fence(b,0,0,5,3,.2);
    b.finish();
    assert.ok(b.group.children.length<=6);
    const matrix=new THREE.Matrix4();let count=0;
    for(const mesh of b.group.children){
        assert.equal(mesh.isInstancedMesh,true);
        count+=mesh.count;assert.ok(mesh.boundingSphere.radius>0);
        for(let i=0;i<mesh.count;i++){
            mesh.getMatrixAt(i,matrix);
            assert.ok(matrix.elements.every(Number.isFinite));
            assert.ok(matrix.determinant()>0);
        }
    }
    assert.ok(count>500);
    b.group.userData.disposeArchitecture();b.group.userData.disposeArchitecture();
    const castle=new THREE.Scene();buildCastle(castle);
    let castleInstances=0,castleDraws=0;
    castle.traverse(m=>{if(m.isInstancedMesh){castleInstances+=m.count;castleDraws++;}});
    assert.ok(castleInstances>400&&castleDraws<=6);
    const army=miniatureArmy(parent,16);
    for(let i=0;i<16;i++)army.pose(i,i*.1,0,-1,.8,i,'janissary');
    army.flush();
    assert.ok(army.group.children.length<=7);
    army.group.traverse(m=>{if(m.isInstancedMesh){assert.ok(m.count>=16);m.getMatrixAt(m.count-1,matrix);assert.ok(matrix.determinant()>0);}});
    army.group.userData.disposeArchitecture();
    console.log('Intricate fortress, village and articulated army: valid geometry and bounded draw calls.');
}finally{await vite.close();}

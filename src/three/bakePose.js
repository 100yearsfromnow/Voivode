import * as THREE from 'three';
// Preserve the posed vertex positions in the root's local space. Shared textures
// and materials remain shared; each baked geometry belongs only to its body.
export function bakePose(root){
    root.updateMatrixWorld(true);
    const inverse=root.matrixWorld.clone().invert(),baked=new THREE.Group(),v=new THREE.Vector3();
    root.traverse(mesh=>{
        if(!mesh.isMesh||!mesh.geometry?.attributes.position)return;
        const g=mesh.geometry.clone(),count=mesh.geometry.attributes.position.count;
        const p=new THREE.Float32BufferAttribute(new Float32Array(count*3),3);
        const transform=inverse.clone().multiply(mesh.matrixWorld);
        for(let i=0;i<p.count;i++){mesh.getVertexPosition(i,v).applyMatrix4(transform);p.setXYZ(i,v.x,v.y,v.z);}
        // Meshopt exports can use normalized integer positions. Never write posed
        // metre coordinates back into those integer attributes (they can wrap).
        g.setAttribute('position',p);g.deleteAttribute('normal');
        g.deleteAttribute('skinIndex');g.deleteAttribute('skinWeight');g.morphAttributes={};
        g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
        const staticMesh=new THREE.Mesh(g,mesh.material);staticMesh.castShadow=false;staticMesh.receiveShadow=true;baked.add(staticMesh);
    });
    return baked;
}
export function copyBonePose(from,to){
    const bones=new Map();from?.traverse(b=>{if(b.isBone)bones.set(b.name,b);});
    to?.traverse(b=>{const src=b.isBone&&bones.get(b.name);if(src){b.position.copy(src.position);b.quaternion.copy(src.quaternion);b.scale.copy(src.scale);}});
    to?.updateMatrixWorld(true);
}
export function releaseRig(c){
    c.mixer?.stopAllAction();if(c.body)c.mixer?.uncacheRoot(c.body);
    const skins=new Set();c.root.traverse(p=>{if(p.isSkinnedMesh)skins.add(p.skeleton);});skins.forEach(s=>s.dispose());c.root.removeFromParent();
}
export function triangleCount(root){
    let n=0;root.traverseVisible(o=>{if(o.isMesh)n+=((o.geometry.index?.count??o.geometry.attributes.position.count)/3)*(o.isInstancedMesh?o.count:1);});return n;
}

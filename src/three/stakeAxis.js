import * as THREE from 'three';
// Measure actual transformed vertices, not a diagonal bounding box.
export function vertexCloud(root){
    root.updateMatrixWorld(true);
    const points=[],v=new THREE.Vector3();
    root.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.getAttribute('position');if(!a)return;
        for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);points.push(v.clone());}
    });return points;
}
export function principalAxis(points){
    if(points.length<3)throw Error('Stake has no vertex cloud');
    const center=new THREE.Vector3();for(const p of points)center.add(p);center.divideScalar(points.length);
    let xx=0,xy=0,xz=0,yy=0,yz=0,zz=0;
    for(const p of points){const x=p.x-center.x,y=p.y-center.y,z=p.z-center.z;xx+=x*x;xy+=x*y;xz+=x*z;yy+=y*y;yz+=y*z;zz+=z*z;}
    const a=new THREE.Vector3(xx>=yy&&xx>=zz?1:0,yy>xx&&yy>=zz?1:0,zz>xx&&zz>yy?1:0);
    for(let i=0;i<32;i++){const {x,y,z}=a;a.set(xx*x+xy*y+xz*z,xy*x+yy*y+yz*z,xz*x+yz*y+zz*z).normalize();}
    const t=points.map(p=>p.clone().sub(center).dot(a));let min=Infinity,max=-Infinity;for(const n of t){min=Math.min(min,n);max=Math.max(max,n);}
    // Compare cross-sectional spread near either end. The tapered end is the tip.
    // Use the lateral distance from the section's own centroid, not the PCA origin.
    function spread(high){
        const section=points.filter((_,i)=>{const u=(t[i]-min)/(max-min);return high?u>.86:u<.14;});
        const c=new THREE.Vector3();for(const p of section)c.add(p);c.divideScalar(Math.max(1,section.length));
        let radius=0;for(const p of section){const d=p.clone().sub(c);d.addScaledVector(a,-d.dot(a));radius=Math.max(radius,d.length());}
        return radius;
    }
    const low=spread(false),high=spread(true);
    if(high>low)a.negate();
    return {axis:a,tipRadius:Math.min(low,high),baseRadius:Math.max(low,high)};
}
export function alignLongY(root){
    const body=root.children[0],before=principalAxis(vertexCloud(root));
    const q=new THREE.Quaternion().setFromUnitVectors(before.axis,new THREE.Vector3(0,1,0));
    body.position.applyQuaternion(q);body.quaternion.premultiply(q);
    root.updateMatrixWorld(true);
    return before;
}

// Fit the same root used in the game, with its narrow tip exactly at the target height.
export function fitLongY(root,size){
    alignLongY(root);
    const box=new THREE.Box3().setFromObject(root,true),center=box.getCenter(new THREE.Vector3()),height=box.max.y-box.min.y;
    if(!Number.isFinite(height)||height<.00001){root.clear();return root;}
    root.children[0].position.sub(new THREE.Vector3(center.x,box.min.y,center.z));
    root.scale.setScalar(size/height);root.updateMatrixWorld(true);return root;
}

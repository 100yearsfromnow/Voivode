// Dedicated first-person vampire hands. The supplied GLB has two disconnected
// sculptures but its 25-bone rig covers only the lower (y < .53) one. Use the
// rigged sculpture twice, mirroring the right-hand instance. No second GPU
// renderer or texture download. Both hands retain independent skeletons.
import * as THREE from 'three';
import {makeModelInstance} from '../../three/models.js';
import juice from '../../data/juice.json';

const model='vampire_hands';
const ringBones=['bone_12','bone_9','bone_6','bone_15','bone_18'];
const colors={ruby:0x9b1a2a,onyx:0x25222d,dragon:0x927346,skull:0xe5d5b1,blood:0xb82b29,iron:0x6e777d,wolf:0xb9bbc4,crown:0xf1d68a,serpent:0x4b9260};
const cached=new WeakMap();
const axis=new THREE.Vector3(0,1,0);
const basis=new THREE.Matrix4().makeBasis(new THREE.Vector3(0,0,1),new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0));
const orientation=new THREE.Quaternion().setFromRotationMatrix(basis);
// The rig's six digits as [knuckle, last joint] bone numbers, from the outer edge of the
// hand to the thumb (juice.json "hands" "claws" lists its bends in this order). Their
// first bones (2, 5, 8, 11, 14, 17) all start at the middle of the palm, so bending those
// would fold the palm: the fingers bend at the knuckle and the last joint. bone_1 is the wrist.
const chains=[[3,4],[6,7],[9,10],[12,13],[15,16],[18,19]];
const Q=new THREE.Quaternion(),M=new THREE.Matrix4(),V=new THREE.Vector3();

// Select the actual skinned lower hand, retaining UVs and bone indices. Compact
// the vertex buffers so the unused sculpture never uploads to the GPU.
export function extractRiggedHand(mesh){
    const g=mesh.geometry;
    if(cached.has(g))return cached.get(g);
    const p=g.attributes.position,keep=[],vertices=[],remap=new Map();
    for(let i=0;i<g.index.count;i+=3){
        const ids=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)];
        if(ids.some(id=>p.getY(id)>=.53))continue;
        for(const id of ids){if(!remap.has(id)){remap.set(id,vertices.length);vertices.push(id);}keep.push(remap.get(id));}
    }
    if(keep.length<300||keep.length>=g.index.count)throw Error('Unexpected vampire hand mesh split');
    const geo=new THREE.BufferGeometry();
    for(const [name,attr] of Object.entries(g.attributes)){
        const source=attr.isInterleavedBufferAttribute?attr.data.array:attr.array;
        const stride=attr.isInterleavedBufferAttribute?attr.data.stride:attr.itemSize;
        const offset=attr.isInterleavedBufferAttribute?attr.offset:0;
        const array=new source.constructor(vertices.length*attr.itemSize);
        vertices.forEach((v,i)=>{for(let k=0;k<attr.itemSize;k++)array[i*attr.itemSize+k]=source[v*stride+offset+k];});
        const copy=new THREE.BufferAttribute(array,attr.itemSize,attr.normalized);
        if(attr.gpuType!==undefined)copy.gpuType=attr.gpuType;
        geo.setAttribute(name,copy);
    }
    geo.setIndex(new THREE.Uint16BufferAttribute(keep,1));
    const points=vertices.map(i=>mesh.getVertexPosition(i,new THREE.Vector3()).applyMatrix4(mesh.matrixWorld).applyMatrix4(basis));
    const box=new THREE.Box3().setFromPoints(points);
    const cuff=points.filter(p=>p.y<box.min.y+(box.max.y-box.min.y)*.12);
    const anchor=cuff.reduce((v,p)=>v.add(p),new THREE.Vector3()).multiplyScalar(1/cuff.length);
    anchor.y=box.min.y;
    const result={geo,anchor,length:box.max.y-box.min.y,triangles:keep.length/3};
    cached.set(g,result);return result;
}

function makeHand(left,run,owned,skins){
    const body=makeModelInstance(model);if(!body)return null;
    body.updateMatrixWorld(true);
    const mesh=body.getObjectByProperty('isSkinnedMesh',true);
    if(!mesh?.geometry.index||!mesh.skeleton)return null;
    const cut=extractRiggedHand(mesh);
    mesh.geometry=cut.geo;mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;
    skins.push(mesh.skeleton);
    const materials=[].concat(mesh.material).map(m=>{
        const c=m.clone();c.roughness=.85;c.metalness=0;
        if(c.color)c.color.set(run.stage===2?0xe4e8ef:0xffffff);owned.push(c);return c;
    });
    mesh.material=Array.isArray(mesh.material)?materials:materials[0];

    // Each finger bends round its own axis, calibrated in the native bind pose (before
    // mirroring, so the mirrored hand bends the same way): `axis` curls it towards the palm,
    // `fan` (across the finger and its curl axis) spreads it sideways.
    const curlAxis=bone=>axis.clone().applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()).invert());
    const digits=chains.map(([b,t])=>{
        const bone=body.getObjectByName('bone_'+b),tip=body.getObjectByName('bone_'+t);
        if(!bone||!tip)return null;
        const local=curlAxis(bone),along=tip.position.clone().normalize();
        return {bone,tip,rest:bone.quaternion.clone(),tipRest:tip.quaternion.clone(),axis:local,tipAxis:curlAxis(tip),
            fan:new THREE.Vector3().crossVectors(along,local).normalize()};
    });
    if(digits.some(d=>!d))throw Error('Vampire finger rig incomplete');

    // Retain gameplay rings: attach bands to finger joints rather than the old
    // painted positions. The bone names are generic, so this is a calibrated map.
    run.rings.slice(left?0:5,left?5:9).forEach((id,i)=>{
        const bone=body.getObjectByName(ringBones[i]);if(!bone)return;
        const R=juice.hands.claws.ring;
        const bandGeo=new THREE.TorusGeometry(R.band,R.thick,6,16),gemGeo=new THREE.OctahedronGeometry(R.gem);
        const metal=new THREE.MeshStandardMaterial({color:0xcaa35d,metalness:.55,roughness:.3});
        const stone=new THREE.MeshStandardMaterial({color:colors[id]??0xd8c38a,roughness:.28});
        owned.push(bandGeo,gemGeo,metal,stone);
        // Slid part-way along the finger (juice.json "hands" "claws" "ringAlong"): at the
        // knuckle itself the ring would be buried in the back of the flat hand.
        // The band's hole runs along the finger bone, so the ring wraps the finger.
        const next=bone.children.find(c=>c.isBone)?.position.clone()??new THREE.Vector3(0,1,0);
        const along=next.clone().multiplyScalar(juice.hands.claws.ringAlong);
        const band=new THREE.Mesh(bandGeo,metal);band.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),next.normalize());band.position.copy(along);
        bone.add(band);
        const gem=new THREE.Mesh(gemGeo,stone);
        gem.position.copy(new THREE.Vector3(R.gemOut,0,0).applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()).invert())).add(along);
        bone.add(gem);
    });
    const aligned=new THREE.Group();aligned.quaternion.copy(orientation);aligned.add(body);
    // Place the cuff at the origin; both arms emerge from beyond the lower edge.
    const offset=new THREE.Group();offset.position.copy(cut.anchor).negate();offset.add(aligned);
    const root=new THREE.Group();const scale=juice.hands.claws.length/cut.length;
    offset.scale.setScalar(scale); // scale the cuff offset and the model together
    offset.position.multiplyScalar(scale);
    root.add(offset);
    // Mirror the complete calibrated rig, never a flattened sprite.
    root.scale.x=left?1:-1;
    // Where the wrist is from the root (mirror included, before any turn): the pose puts
    // this point on the desk. The native hand has its fingers along +y and its back on +z.
    root.updateMatrixWorld(true);
    const wrist=root.worldToLocal(body.getObjectByName('bone_1').getWorldPosition(new THREE.Vector3())).multiply(root.scale);
    return {root,body,digits,left,wrist,stage:run.stage,triangles:cut.triangles};
}

export function createVampireHands(run,owned,skins){
    const left=makeHand(true,run,owned,skins),right=makeHand(false,run,owned,skins);
    if(!left||!right)return null;
    return {left,right,model,mode:'vampire'};
}

// Lays one claw hand on the desk as `place` (handRest.js restPlace) says: the back of the
// hand up along N, the fingers along F, the wrist on place.wrist; then bends the fingers.
export function poseVampireHand(hand,place){
    // The turn that takes the native +y (fingers) to F and +z (back of the hand) to N.
    const x=new THREE.Vector3().crossVectors(place.F,place.N);
    hand.root.quaternion.setFromRotationMatrix(M.makeBasis(x,place.F,place.N));
    hand.root.position.copy(place.wrist).sub(V.copy(hand.wrist).applyQuaternion(hand.root.quaternion));
    hand.digits.forEach((d,i)=>{
        d.bone.quaternion.copy(d.rest)
            .multiply(Q.setFromAxisAngle(d.fan,place.spread[i]))
            .multiply(Q.setFromAxisAngle(d.axis,-place.curl[i]));
        // The last joint bends a share more, so the claw tips come down to the wood.
        d.tip.quaternion.copy(d.tipRest).multiply(Q.setFromAxisAngle(d.tipAxis,-place.curl[i]*place.tipShare));
    });
    hand.root.updateMatrixWorld(true);
}

// The points that must stay clear of the prisoners and the desk things: each fingertip
// and knuckle, in foreground units.
export function vampirePoints(hand){
    return vampireBones(hand).flat();
}

// [knuckle, tip] of each finger, for the contact shadow.
// The claw's point is beyond the last joint: as far again as the knuckle-to-joint bone.
export function vampireBones(hand){
    return hand.digits.map(d=>{
        const knuckle=d.bone.getWorldPosition(new THREE.Vector3()),joint=d.tip.getWorldPosition(new THREE.Vector3());
        return [knuckle,joint.clone().lerp(knuckle,-1)];
    });
}

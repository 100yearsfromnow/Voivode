// Dedicated first-person vampire hands. The supplied GLB has two disconnected
// sculptures but its 25-bone rig covers only the lower (y < .53) one. Use the
// rigged sculpture twice, mirroring the right-hand instance. No second GPU
// renderer or texture download. Both hands retain independent skeletons.
import * as THREE from 'three';
import {makeModelInstance} from '../../three/models.js';
import {gesturePose} from '../../game/courtGestures.js';

const model='vampire_hands';
const ringBones=['bone_12','bone_9','bone_6','bone_15','bone_18'];
const colors={ruby:0x9b1a2a,onyx:0x25222d,dragon:0x927346,skull:0xe5d5b1,blood:0xb82b29,iron:0x6e777d,wolf:0xb9bbc4,crown:0xf1d68a,serpent:0x4b9260};
const cached=new WeakMap();
const axis=new THREE.Vector3(0,1,0);
const basis=new THREE.Matrix4().makeBasis(new THREE.Vector3(0,0,1),new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0));
const orientation=new THREE.Quaternion().setFromRotationMatrix(basis);
const smooth=t=>t*t*(3-2*t);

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

    // Joint axes are calibrated in the native bind pose, before mirroring.
    const digits=[3,6,9,12,15,18].map(n=>body.getObjectByName('bone_'+n)).filter(Boolean).map(bone=>({
        bone,rest:bone.quaternion.clone(),axis:axis.clone().applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()).invert())
    }));
    if(digits.length!==6)throw Error('Vampire finger rig incomplete');

    // Retain gameplay rings: attach bands to finger joints rather than the old
    // painted positions. The bone names are generic, so this is a calibrated map.
    run.rings.slice(left?0:5,left?5:9).forEach((id,i)=>{
        const bone=body.getObjectByName(ringBones[i]);if(!bone)return;
        const bandGeo=new THREE.TorusGeometry(.018,.0035,6,16),gemGeo=new THREE.OctahedronGeometry(.009);
        const metal=new THREE.MeshStandardMaterial({color:0xcaa35d,metalness:.55,roughness:.3});
        const stone=new THREE.MeshStandardMaterial({color:colors[id]??0xd8c38a,roughness:.28});
        owned.push(bandGeo,gemGeo,metal,stone);
        const band=new THREE.Mesh(bandGeo,metal);band.rotation.x=Math.PI/2;
        bone.add(band);
        const gem=new THREE.Mesh(gemGeo,stone);
        gem.position.copy(new THREE.Vector3(.023,0,0).applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()).invert()));
        bone.add(gem);
    });
    const aligned=new THREE.Group();aligned.quaternion.copy(orientation);aligned.add(body);
    // Place the cuff at the origin; both arms emerge from beyond the lower edge.
    const offset=new THREE.Group();offset.position.copy(cut.anchor).negate();offset.add(aligned);
    const root=new THREE.Group();const scale=190/cut.length;
    offset.scale.setScalar(scale); // scale the cuff offset and the model together
    offset.position.multiplyScalar(scale);
    root.add(offset);
    // Mirror the complete calibrated rig, never a flattened sprite.
    root.scale.x=left?1:-1;
    return {root,body,digits,left,stage:run.stage,triangles:cut.triangles};
}

export function createVampireHands(run,owned,skins){
    const left=makeHand(true,run,owned,skins),right=makeHand(false,run,owned,skins);
    if(!left||!right)return null;
    return {left,right,model,mode:'vampire'};
}

export function poseVampireHand(hand,reach,time,gesture=null){
    const a=gesturePose(gesture,hand.left),side=hand.left?1:-1;
    const r=Math.max(hand.left?reach*.24:reach,a.reach);
    const intro=smooth(Math.min(1,time/.42));
    const idle=Math.sin(time*2+(hand.left?0:1.2))*1.6;
    hand.root.position.set((hand.left?58:302)+side*(r*19+a.inward*.62),-12+intro*20+idle+30*r+a.lift*.78-(1-intro)*45,25+8*r);
    hand.root.rotation.set(-.13-r*.16,.05*side,-side*(.19+.11*r+a.roll*.55));
    const curl=THREE.MathUtils.clamp((hand.stage===2?.035:.12)+(1-r)*.11+a.curl*.5, -.12,.35);
    hand.digits.forEach(({bone,rest,axis},i)=>{
        bone.quaternion.copy(rest).multiply(new THREE.Quaternion().setFromAxisAngle(axis,-(curl+Math.sin(time*2.2+i*.55)*.025)));
    });
    hand.root.updateMatrixWorld(true);
}

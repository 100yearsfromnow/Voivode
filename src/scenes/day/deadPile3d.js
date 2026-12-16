// A bounded heap of skulls and frozen, clothed character poses. The run stores
// the exact total; the scene only stores the most recent visible bodies.
import * as THREE from 'three';
import juice from '../../data/juice.json';
import { visibleVictims, visibleSkulls, newPile } from '../../game/deadPile.js';
import { makeLodCharacter, modelForType, applyCharacterCloth, makeFittedProp } from '../../three/models.js';
import { characterHeight } from '../../game/characterLooks.js';
import { showBlood } from '../../settings.js';
import { color } from '../../three/textures.js';
import { spray } from '../../three/blood.js';
import { fire } from '../../game/gameEvents.js';

import {bakePose,copyBonePose,releaseRig,triangleCount} from '../../three/bakePose.js';
const P=juice.pile;
const dummy=new THREE.Object3D();
const random=(n)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};

function batch(parent,geometry,material,count)
{
    const mesh=new THREE.InstancedMesh(geometry,material,count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled=false;
    parent.add(mesh);
    return mesh;
}
function skullTransform(mesh,index,x,y,z,sx,sy,sz,turn)
{
    dummy.position.set(x,y,z);
    dummy.rotation.set(0,turn,0);
    dummy.scale.set(sx,sy,sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(index,dummy.matrix);
}
function moundShape(heap)
{
    const growth=1-Math.exp(-(heap.count*.065+Math.max(0,heap.day-1)*.10));
    return {radius:P.radius*(1.27+.42*growth),height:.35+.88*growth};
}
function rebuildSkulls(heap)
{
    const shape=moundShape(heap),r=P.skullRadius;
    const {head,jaw,eyes,nose,pools}=heap;
    if(heap.sculpt){
        heap.sculpt.visible=heap.count>0;
        const {baseScale,baseSize}=heap.sculpt.userData;
        heap.sculpt.scale.copy(baseScale).multiply(new THREE.Vector3(
            shape.radius*1.72/baseSize.x,shape.height/baseSize.y,shape.radius*1.48/baseSize.z));
    }
    // Budget the actual baked bodies and imported sculpt, reserving room for
    // all three tumbling skulls and ten pools. Spill skulls cost five low-poly pieces each.
    const fixed=[...heap.bodies.values()].reduce((sum,body)=>sum+triangleCount(body),0)
        +(heap.sculpt?triangleCount(heap.sculpt):0)+P.tumbling*4*20+120;
    const count=Math.min(visibleSkulls(heap.count),Math.max(0,Math.floor((200000-fixed)/100)));
    head.count=jaw.count=nose.count=count;
    eyes.count=count*2;
    const mound=shape.height;
    for(let i=0;i<count;i++)
    {
        const a=i*2.399963, ring=Math.sqrt((i+.5)/count);
        const radius=shape.radius*ring;
        const x=Math.cos(a)*radius,z=Math.sin(a)*radius*.90;
        const y=r*(.82+random(i)*.65)+mound*Math.max(0,1-ring*1.05);
        const turn=random(i+181)*Math.PI*2;
        const size=r*(.82+random(i+85)*.30);
        const face=(side,front)=>[x+Math.cos(turn)*side+Math.sin(turn)*front,z-Math.sin(turn)*side+Math.cos(turn)*front];
        skullTransform(head,i,x,y,z,size,size*.90,size*.86,turn);
        const [jx,jz]=face(0,size*.34);
        skullTransform(jaw,i,jx,y-size*.62,jz,size*.62,size*.36,size*.59,turn);
        for(let k=0;k<2;k++)
        {
            const [ex,ez]=face((k-.5)*size*.94,size*.72);
            skullTransform(eyes,i*2+k,ex,y+size*.02,ez,size*.27,size*.30,size*.16,turn);
        }
        const [nx,nz]=face(0,size*.78);
        skullTransform(nose,i,nx,y-size*.37,nz,size*.16,size*.21,size*.10,turn);
    }
    for(const mesh of [head,jaw,eyes,nose])mesh.instanceMatrix.needsUpdate=true;
    pools.count=heap.full ? Math.min(10,heap.count) : 0;
    for(let i=0;i<pools.count;i++)
    {
        const a=i*2.4, spread=P.radius*(.45+random(i+301)*.64);
        const size=.16+Math.min(.30,heap.count*.009);
        skullTransform(pools,i,Math.cos(a)*spread,.012+i*.0002,Math.sin(a)*spread,size,1,size*.73,a);
    }
    pools.instanceMatrix.needsUpdate=true;
}
function disposeBody(root)
{
    root.removeFromParent();
    for(const material of root.userData.heapMaterials??[]) material.dispose();
    root.traverse(part=>{if(part.isMesh)part.geometry.dispose();});
}
function restingRotation(record)
{
    return new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI*.48+random(record.seed+4)*.18,random(record.seed+11)*Math.PI*2,(random(record.seed+9)-.5)*.4,'YXZ'));
}
// Use the posed mesh bounds once, never a bone position, to put the figure ON the mound.
export function heapLanding(heap,root,record)
{
    const q=restingRotation(record);
    const oldPos=root.position.clone(),oldRot=root.quaternion.clone(),oldScale=root.scale.clone();
    root.position.set(0,0,0);root.quaternion.copy(q);root.scale.setScalar(P.bodyScale);
    root.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(root,true);
    const low=Number.isFinite(bounds.min.y)?bounds.min.y:0;
    const center=bounds.isEmpty()?new THREE.Vector3():bounds.getCenter(new THREE.Vector3());
    root.position.copy(oldPos);root.quaternion.copy(oldRot);root.scale.copy(oldScale);
    root.updateMatrixWorld(true);
    const slot=(record.serial-1)%P.maxBodies;
    const a=record.serial*2.399963;
    const shape=moundShape(heap),ring=.20+(slot%4)*.095;
    const level=shape.height*(1-ring*.45)+(slot%3)*.055;
    return {position:new THREE.Vector3(heap.root.position.x+Math.cos(a)*shape.radius*ring-center.x,heap.root.position.y+level-low,heap.root.position.z+Math.sin(a)*shape.radius*ring-center.z),quaternion:q};
}
function placeBody(heap,root,record,landing)
{
    root.position.copy(landing.position).sub(heap.root.position);
    root.quaternion.copy(landing.quaternion);
    root.scale.setScalar(P.bodyScale);
    // Move without applying a second parent transform.
    if(!heap.full&&!root.userData.heapMaterials)
    {
        root.userData.heapMaterials=[];
        root.traverse(part=>{
            if(!part.isMesh)return;
            const shade=material=>{const copy=material.clone();copy.color?.multiplyScalar(.64);root.userData.heapMaterials.push(copy);return copy;};
            part.material=Array.isArray(part.material)?part.material.map(shade):shade(part.material);
        });
    }
    heap.root.add(root);
    root.userData.heapRecord=record;
    heap.bodies.set(record.serial,root);
    const limit=heap.full?P.maxBodies:P.reducedBodies;
    while(heap.bodies.size>limit)
    {
        const oldest=Math.min(...heap.bodies.keys());
        disposeBody(heap.bodies.get(oldest));
        heap.bodies.delete(oldest);
    }
}
function restoreBody(heap,record)
{
    const c=makeLodCharacter(modelForType(record.typeId),characterHeight(record.typeId));
    if(!c.body)return;
    applyCharacterCloth(c.body,record.typeId,record.seed);
    const clip=c.clips.impaled_spasm??c.clips.kneel_beg;
    if(clip)
    {
        const action=c.mixer.clipAction(clip);action.play();
        c.mixer.update(clip.duration*.49);
    }
    // A held animation frame plus the existing limp neck/spine angles, never a T pose.
    for(const [name,angle] of [['Spine01',juice.impale.limp.spine],['Spine02',juice.impale.limp.spine],['NeckTwist01',juice.impale.limp.neck],['Head',juice.impale.limp.head]])
        c.body.getObjectByName(name)?.rotateX(angle);
    const baked=bakePose(c.root);releaseRig(c);
    placeBody(heap,baked,record,heapLanding(heap,baked,record));
}
export function buildDeadPile(parent,run)
{
    const full=showBlood(),saved=run.deadPile??newPile();
    const root=new THREE.Group();root.position.fromArray(P.at);parent.add(root);
    const sphere=new THREE.SphereGeometry(1,5,3), circle=new THREE.CircleGeometry(1,12).rotateX(-Math.PI/2);
    const bone=new THREE.MeshStandardMaterial({color:color(full?P.bone:P.reducedBone),roughness:.88});
    const socket=new THREE.MeshStandardMaterial({color:color(P.socket),roughness:1});
    const blood=new THREE.MeshStandardMaterial({color:color(P.blood),roughness:.63});
    const heap={root,full,count:saved.count,day:run.day??1,bodies:new Map(),owned:[sphere,circle,bone,socket,blood],tumbles:[]};
    heap.head=batch(root,sphere,bone,P.maxSkulls);
    heap.jaw=batch(root,sphere,bone,P.maxSkulls);
    heap.eyes=batch(root,sphere,socket,P.maxSkulls*2);
    heap.nose=batch(root,sphere,socket,P.maxSkulls);
    heap.pools=batch(root,circle,blood,10);
    if(full){const sculpt=makeFittedProp('skull_pile',P.radius*2);if(sculpt.children.length){
        sculpt.userData.baseScale=sculpt.scale.clone();
        sculpt.userData.baseSize=new THREE.Box3().setFromObject(sculpt,true).getSize(new THREE.Vector3());
        root.add(sculpt);heap.sculpt=sculpt;
    }}
    for(let i=0;i<P.tumbling;i++)
    {
        const skull=new THREE.Group();
        for(const [mat,x,y,z,sx,sy,sz] of [[bone,0,0,0,1,.9,.86],[bone,0,-.6,.30,.62,.35,.57],[socket,-.46,.02,.71,.27,.30,.16],[socket,.46,.02,.71,.27,.30,.16]])
        {
            const part=new THREE.Mesh(sphere,mat);part.position.set(x,y,z);part.scale.set(sx,sy,sz);skull.add(part);
        }
        skull.scale.setScalar(P.skullRadius);skull.visible=false;root.add(skull);
        heap.tumbles.push({skull,time:0,angle:0});
    }
    rebuildSkulls(heap);
    for(const record of visibleVictims(saved,full))restoreBody(heap,record);
    rebuildSkulls(heap);
    return heap;
}
export function landVictim(scene,view,record,landing)
{
    const heap=scene.deadHeap;
    if(!heap||!record){view.root.removeFromParent();return;}
    // Transfer the actual final pose onto the low-detail rig, bake once, then release both rigs.
    heap.count=Math.max(heap.count,record.serial);
    const c=makeLodCharacter(view.model??modelForType(record.typeId),characterHeight(record.typeId));
    if(c.body){
        applyCharacterCloth(c.body,record.typeId,record.seed);
        c.body.scale.copy(view.body.scale);copyBonePose(view.body,c.body);
        const baked=bakePose(c.root);releaseRig(c);
        placeBody(heap,baked,record,heapLanding(heap,baked,record));
    }
    releaseRig(view);
    // Re-seat the earlier bodies when the mound grows, instead of burying them.
    for(const body of heap.bodies.values()){
        const record=body.userData.heapRecord;
        // heapLanding measures unparented geometry in local coordinates.
        body.removeFromParent();
        const next=heapLanding(heap,body,record);
        body.position.copy(next.position).sub(heap.root.position);
        body.quaternion.copy(next.quaternion);heap.root.add(body);
    }
    rebuildSkulls(heap);
    heap.tumbles.forEach((t,i)=>{t.time=.01;t.angle=record.serial*1.7+i*2.1;t.skull.visible=true;});
    if(heap.full)spray(scene.blood,landing.position,12,.8);
    scene.cameras.main.shake(...P.thudShake);
    fire(scene,'heapLand',{gore:heap.full});
}
export function updateDeadPile(heap,dt)
{
    if(!heap)return;
    for(const t of heap.tumbles)
    {
        if(!t.skull.visible)continue;
        t.time+=dt;
        const u=Math.min(1,t.time/.75),r=P.radius*(.28+.9*u);
        t.skull.position.set(Math.cos(t.angle)*r,P.skullRadius+Math.max(0,.45*(1-u)+Math.abs(Math.sin(u*Math.PI*3))*.15*(1-u)),Math.sin(t.angle)*r);
        t.skull.rotation.set(u*5,t.angle,u*7);
        if(u>=1)t.skull.visible=false;
    }
}
export function disposeDeadPile(heap)
{
    if(!heap)return;
    for(const body of heap.bodies.values())disposeBody(body);
    heap.bodies.clear();
    for(const item of [heap.head,heap.jaw,heap.eyes,heap.nose,heap.pools,...heap.owned])item.dispose();
    heap.root.removeFromParent();
}

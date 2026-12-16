// Small, pooled 3D particles and breakable gate pieces, with gravity and a floor bounce.
import * as THREE from 'three';
import juice from '../../data/juice.json';
import {color,stoneTexture,woodTexture} from '../../three/textures.js';
const S=juice.gate.siege;
export function buildDebris(parent,owned)
{
    const own=r=>{owned.push(r);return r;};
    const stone=own(new THREE.IcosahedronGeometry(1,1)),box=own(new THREE.BoxGeometry(1,1,1)),dust=own(new THREE.PlaneGeometry(1,1));
    const splinter=own(new THREE.ConeGeometry(.45,1.8,5));
    const stoneMap=own(stoneTexture(juice.hall.stone,19));const woodMap=own(woodTexture(juice.hall.desk.wood,23));
    const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const ctx=canvas.getContext('2d');
    const grad=ctx.createRadialGradient(32,32,3,32,32,31);grad.addColorStop(0,'rgba(255,255,255,.85)');grad.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);const dustMap=own(new THREE.CanvasTexture(canvas));
    const materials=[
        own(new THREE.MeshStandardMaterial({map:stoneMap,roughness:1})),
        own(new THREE.MeshStandardMaterial({map:woodMap,roughness:.94})),
        own(new THREE.MeshBasicMaterial({color:color(S.dust),map:dustMap,transparent:true,opacity:.55,depthWrite:false,side:THREE.DoubleSide})),
        own(new THREE.MeshBasicMaterial({color:color(S.spark)}))
    ];
    const particles=[];
    for(let i=0;i<S.debris;i++)
    {
        const kind=i%4,mesh=new THREE.Mesh([stone,splinter,dust,box][kind],materials[kind]);
        mesh.visible=false;parent.add(mesh);
        particles.push({mesh,kind,life:0,v:new THREE.Vector3(),spin:new THREE.Vector3()});
    }
    return {parent,particles,broken:[]};
}
export function burstDebris(debris,z,last)
{
    for(const [i,p] of debris.particles.entries())
    {
        if(!last&&i>=Math.ceil(debris.particles.length*.63))continue;
        const {mesh,kind}=p;
        mesh.visible=true;
        mesh.position.set((Math.random()-.5)*1.9,.75+Math.random()*1.5,z+.06);
        const s=.05+Math.random()*.11;
        if(kind===0)mesh.scale.setScalar(s);
        else if(kind===1)mesh.scale.set(s*.43,s*2.4,s*.42);
        else if(kind===2)mesh.scale.setScalar(s*2.2);
        else mesh.scale.set(s*.18,s*.8,s*.18);
        const inward=last?-1:(Math.random()>.42?1:-1);
        p.v.set((Math.random()-.5)*4,1.0+Math.random()*2.6,inward*(1.2+Math.random()*3.4));
        p.spin.set(Math.random()*7,Math.random()*8,Math.random()*8);
        p.life=kind===2?.55+Math.random()*.25:1.05+Math.random()*.50;
    }
}
export function breakDoor(debris,gate)
{
    gate.hinge.updateMatrixWorld(true);
    for(const [i,mesh] of gate.pieces.entries())
    {
        debris.parent.attach(mesh);
        const v=new THREE.Vector3((mesh.position.x*.55)+(Math.random()-.5)*1.2,.4+Math.random()*2.0,-2.7-Math.random()*3);
        const spin=new THREE.Vector3(2+Math.random()*5,(i%2?1:-1)*3,Math.random()*4);
        debris.broken.push({mesh,v,spin,life:2});
    }
    gate.hinge.removeFromParent();
}
function stepPiece(p,dt,floor,gravity)
{
    p.v.y-=gravity*dt;
    p.mesh.position.addScaledVector(p.v,dt);
    p.mesh.rotation.x+=p.spin.x*dt;p.mesh.rotation.y+=p.spin.y*dt;p.mesh.rotation.z+=p.spin.z*dt;
    if(p.mesh.position.y<floor)
    {
        p.mesh.position.y=floor;
        p.v.y=Math.abs(p.v.y)*.32;
        p.v.x*=.72;p.v.z*=.72;p.spin.multiplyScalar(.65);
        if(p.v.y<.22)p.v.y=0;
    }
}
export function stepDebris(debris,dt,camera)
{
    for(const p of debris.particles)
    {
        if(p.life<=0)continue;
        p.life-=dt;
        if(p.life<=0){p.mesh.visible=false;continue;}
        stepPiece(p,dt,.05,p.kind===2?1:S.gravity);
        if(p.kind===2){p.mesh.scale.multiplyScalar(1+dt*1.5);if(camera)p.mesh.quaternion.copy(camera.quaternion);}
    }
    for(const p of debris.broken)
    {
        if(p.life<=0)continue;
        p.life-=dt;stepPiece(p,dt,Math.min(.27,p.mesh.scale.y*.22),S.gravity);
    }
}
export function buildRain(parent,owned)
{
    const geometry=new THREE.BufferGeometry(),points=new Float32Array(S.rainCount*6);
    const drops=Array.from({length:S.rainCount},()=>new THREE.Vector3((Math.random()-.5)*15,Math.random()*8,-9+Math.random()*19));
    geometry.setAttribute('position',new THREE.BufferAttribute(points,3).setUsage(THREE.DynamicDrawUsage));
    const material=new THREE.LineBasicMaterial({color:color(S.rain),transparent:true,opacity:.44,depthWrite:false});
    const lines=new THREE.LineSegments(geometry,material);lines.frustumCulled=false;
    parent.add(lines);owned.push(geometry,material);
    return {drops,points,geometry};
}
export function stepRain(rain,dt)
{
    rain.drops.forEach((p,i)=>{
        p.y-=dt*8;p.x+=dt*1.1;
        if(p.y<0){p.y=8;p.x=(Math.random()-.5)*15;}
        if(p.x>7.5)p.x=-7.5;
        const at=i*6;
        rain.points.set([p.x,p.y,p.z,p.x-.06,p.y+.36,p.z],at);
    });
    rain.geometry.attributes.position.needsUpdate=true;
}

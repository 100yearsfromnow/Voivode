// The gatehouse has a real opening, with individually breakable wooden planks.
import * as THREE from 'three';
import juice from '../../data/juice.json';
import {color,stoneMaterial,woodTexture} from '../../three/textures.js';
const G=juice.gate,S=G.siege,D=G.door;
export function buildGatehouse(parent,owned)
{
    const own=r=>{owned.push(r);return r;};
    const cube=own(new THREE.BoxGeometry(1,1,1));
    const stone=own(stoneMaterial(juice.hall.stone,4,4,17));
    own(stone.map);
    const arch=own(new THREE.MeshStandardMaterial({color:color(S.stone),roughness:1}));
    const woodMap=own(woodTexture({base:S.wood,dark:D.color,light:juice.hall.desk.wood.light}));
    woodMap.repeat.set(1,3);
    const wood=own(new THREE.MeshStandardMaterial({map:woodMap,roughness:.86}));
    const iron=own(new THREE.MeshStandardMaterial({color:color(S.iron),roughness:.57,metalness:.4}));
    const timber=own(new THREE.MeshStandardMaterial({color:color(S.wood),roughness:.86}));
    const doorZ=G.at[2]+D.z;
    function box(parent,material,x,y,z,w,h,d)
    {
        const mesh=new THREE.Mesh(cube,material);
        mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);return mesh;
    }
    const half=D.width/2,H=S.wallHeight,W=S.wallWidth;
    const spring=D.height-S.archRise;
    const topAt=x=>spring+S.archRise*Math.sqrt(Math.max(0,1-(x/half)**2));
    for(const side of [-1,1])
    {
        const width=(W-D.width)/2;
        box(parent,stone,side*(half+width/2),H/2,doorZ-.35,width,H,S.wallDepth);
        box(parent,stone,side*(W/2-.65),H/2+.25,doorZ-.35,1.30,H+.5,1.25);
        for(let i=0;i<3;i++)
            box(parent,arch,side*(W/2-.65)+(i-1)*.43,H+.70,doorZ-.35,.30,.55,1.2);
        box(parent,arch,side*(half+.15),spring/2,doorZ+.04,.30,spring,.28);
    }
    // Fill above the curved arch without putting a single opaque panel across the door.
    for(let i=0;i<18;i++)
    {
        const width=D.width/18,x=-half+(i+.5)*width;
        const bottom=Math.max(topAt(x-width/2),topAt(x+width/2),topAt(x));
        box(parent,stone,x,(H+bottom)/2,doorZ-.35,width+.005,H-bottom,S.wallDepth);
    }
    for(let i=0;i<11;i++)
    {
        const a=(i+.5)*Math.PI/11;
        const p=box(parent,arch,Math.cos(a)*(half+.14),spring+Math.sin(a)*(S.archRise+.13),doorZ+.045,.33,.28,.35);
        p.rotation.z=a-Math.PI/2;
    }
    box(parent,arch,0,H-.55,doorZ-.23,W,.16,.82);
    for(let i=0;i<13;i++)box(parent,stone,-W/2+.34+i*(W-.68)/12,H+.28,doorZ-.35,.43,.56,.68);
    const hinge=new THREE.Group();hinge.position.set(0,0,doorZ+.04);parent.add(hinge);
    const pieces=[];
    const plankWidth=D.width/S.planks;
    for(let i=0;i<S.planks;i++)
    {
        const x=-half+(i+.5)*plankWidth,h=topAt(x)-.025;
        const cut=h*(.43+(i%3)*.075);
        pieces.push(box(hinge,wood,x,cut/2,0,plankWidth-.017,cut-.01,.15));
        pieces.push(box(hinge,wood,x,cut+(h-cut)/2,0,plankWidth-.017,h-cut-.01,.15));
    }
    for(const y of [.57,1.58])for(const side of [-1,1])
    {
        pieces.push(box(hinge,iron,side*D.width*.25,y,.105,D.width*.5-.025,.105,.075));
        for(let i=0;i<3;i++)pieces.push(box(hinge,iron,side*D.width*.25+(i-1)*.29,y,.165,.065,.065,.045));
    }
    // A log with a metal head, rope rings and side handles. It moves with four men.
    const ramRoot=new THREE.Group();ramRoot.position.set(0,S.ramHeight,G.startZ+.5);parent.add(ramRoot);
    const logGeo=own(new THREE.CylinderGeometry(S.ramRadius,S.ramRadius*1.04,S.ramLength,12));
    logGeo.rotateX(Math.PI/2);
    ramRoot.add(new THREE.Mesh(logGeo,timber));
    const capGeo=own(new THREE.CylinderGeometry(S.ramRadius*1.10,S.ramRadius*1.1,.22,12));capGeo.rotateX(Math.PI/2);
    const cap=new THREE.Mesh(capGeo,iron);cap.position.z=-S.ramLength/2;ramRoot.add(cap);
    const ringGeo=own(new THREE.TorusGeometry(S.ramRadius*1.05,.023,5,12));
    for(const z of [-.69,.55])
    {
        const ring=new THREE.Mesh(ringGeo,iron);ring.position.z=z;ramRoot.add(ring);
        box(ramRoot,timber,0,0,z,1.42,.095,.10);
    }
    return {doorZ,hinge,pieces,ram:{root:ramRoot,carrying:true,from:ramRoot.position.clone(),to:ramRoot.position.clone(),t:1,duration:1},wood,iron};
}
export function moveRam(ram,z,ms)
{
    ram.from.copy(ram.root.position);
    ram.to.set(0,S.ramHeight,z);
    ram.t=0;ram.duration=ms/1000;
}
export function stepRam(ram,dt)
{
    if(!ram.carrying)return;
    ram.t+=dt;
    const u=Math.min(1,ram.t/ram.duration);
    ram.root.position.lerpVectors(ram.from,ram.to,u*u*(3-2*u));
    ram.root.rotation.x=Math.sin(u*Math.PI)*.085;
}

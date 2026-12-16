// The gatehouse has a real opening, with individually breakable wooden planks.
import * as THREE from 'three';
import juice from '../../data/juice.json';
import {color,stoneMaterial,woodTexture} from '../../three/textures.js';
import {masonry} from '../../three/architecture.js';
import style from '../../data/architecture.json';
import {gateOpeningTop,makeGateWallGeometry} from './gateWallGeometry.js';
const G=juice.gate,S=G.siege,D=G.door;
export function buildGatehouse(parent,owned)
{
    const own=r=>{owned.push(r);return r;};
    const cube=own(new THREE.BoxGeometry(1,1,1));
    const stoneSpan=4;
    const stone=own(stoneMaterial(juice.hall.stone,stoneSpan,stoneSpan,17));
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
    const topAt=x=>gateOpeningTop(x,D.width,D.height,S.archRise);
    // One continuous stone facade instead of narrow textured strips above the arch.
    // Strips repeated the entire stone texture across each thin slice, producing
    // vertical bars in the siege cinematic instead of horizontal masonry courses.
    const wall=new THREE.Mesh(own(makeGateWallGeometry({
        wallWidth:W,wallHeight:H,wallDepth:S.wallDepth,
        doorWidth:D.width,doorHeight:D.height,archRise:S.archRise
    },stoneSpan)),stone);
    wall.position.z=doorZ-.35;
    parent.add(wall);
    for(const side of [-1,1])
    {
        box(parent,stone,side*(W/2-.65),H/2+.25,doorZ-.35,1.30,H+.5,1.25);
        for(let i=0;i<3;i++)
            box(parent,arch,side*(W/2-.65)+(i-1)*.43,H+.70,doorZ-.35,.30,.55,1.2);
        box(parent,arch,side*(half+.15),spring/2,doorZ+.04,.30,spring,.28);
    }
    for(let i=0;i<11;i++)
    {
        const a=(i+.5)*Math.PI/11;
        const p=box(parent,arch,Math.cos(a)*(half+.14),spring+Math.sin(a)*(S.archRise+.13),doorZ+.045,.33,.28,.35);
        p.rotation.z=a-Math.PI/2;
    }
    box(parent,arch,0,H-.55,doorZ-.23,W,.16,.82);
    for(let i=0;i<13;i++)box(parent,stone,-W/2+.34+i*(W-.68)/12,H+.28,doorZ-.35,.43,.56,.68);
    // Articulated wall stones, exterior buttresses, crenellations and the
    // tunnel seen from the defender's side during the final breach.
    const detail=masonry(parent), p=style.fortress, b=detail.box, add=detail.add;
    for(const side of [-1,1]){
        for(let row=0;row<11;row++){
            const y=.26+row*.49;
            for(let col=0;col<4;col++){
                const x=side*(half+.49+col*.73+(row%2)*.12);
                b(p.stone[(row+col)%4],x,y,doorZ+.018,.63,.40,.13);
            }
            b(p.trim,side*(half+.31),y,doorZ+.12,.28,.37,.28);
        }
        const x=side*(W/2-.65);
        for(const y of [.25,1.17,3.27,H-.27])b(p.trim,x,y,doorZ-.35,1.40,.15,1.42);
        for(let j=0;j<3;j++){
            b(p.deep,x,2.1+j*.91,doorZ+.29,.16,.49,.07);
            b(p.trim,x,1.85+j*.91,doorZ+.36,.29,.06,.16);
        }
        // Torch brackets and flames, visible without requesting another light.
        b(p.iron,side*(half+.93),2.48,doorZ+.35,.09,.46,.09,0,0,-side*.24);
        add('round',p.iron,side*(half+.93),2.71,doorZ+.35,.24,.10,.24);
        add('diamond',p.light,side*(half+.93),2.87,doorZ+.35,.14,.36,.13);
        for(let i=0;i<6;i++){
            const z=doorZ-.45-i*.67;
            b(p.stone[i%4],side*(half+.17),1.5,z,.32,3.0,.60);
            b(p.trim,side*(half+.07),.20,z,.31,.15,.62);
            b(p.stone[(i+1)%4],side*(half+.22),3.15,z,.65,.30,.66);
            // Heavy tunnel ribs over the doorway (clear opening below).
            for(let k=0;k<5;k++){
                const a=(k+.5)*Math.PI/10;
                b(p.trim,side*Math.cos(a)*(half+.15),spring+Math.sin(a)*(S.archRise+.55),z,.36,.26,.36,0,0,-side*(Math.PI/2-a));
            }
        }
    }
    for(let i=0;i<13;i++){
        const x=-W/2+.34+i*(W-.68)/12;
        b(p.trim,x,H+.57,doorZ-.35,.49,.10,.80);
        b(p.stone[i%4],x,H-.40,doorZ+.06,.24,.24,.19);
    }
    detail.finish();
    const hinge=new THREE.Group();hinge.position.set(0,0,doorZ+.04);parent.add(hinge);
    const pieces=[],cracks=[];
    const plankWidth=D.width/S.planks;
    // Complementary jagged break edges. Each plank is a solid extruded mesh
    // with its own centre so it tumbles naturally through the passage.
    function shard(points,x,y){
        const shape=new THREE.Shape();
        points.forEach(([px,py],i)=>i?shape.lineTo(px,py):shape.moveTo(px,py));
        shape.closePath();
        const geo=own(new THREE.ExtrudeGeometry(shape,{depth:.15,bevelEnabled:false}));
        geo.translate(0,0,-.075);
        const uv=geo.attributes.uv;
        for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*2,uv.getY(i)*.8);
        const mesh=new THREE.Mesh(geo,wood);mesh.position.set(x,y,0);hinge.add(mesh);pieces.push(mesh);
        return mesh;
    }
    for(let i=0;i<S.planks;i++){
        const x=-half+(i+.5)*plankWidth,h=topAt(x)-.025,w=plankWidth-.013;
        const cut=h*(.43+(i%3)*.075),edge=[[-w/2,cut-.045],[-w*.18,cut+.055],[w*.10,cut-.067],[w/2,cut+.025]];
        shard([[-w/2,0],[w/2,0],...edge.slice().reverse()].map(([a,b])=>[a,b-cut/2]),x,cut/2);
        shard([...edge,[w/2,h],[-w/2,h]].map(([a,b])=>[a,b-(h+cut)/2]),x,(h+cut)/2);
        const dark=own(new THREE.MeshStandardMaterial({color:p.deep,roughness:1}));
        for(let j=0;j<edge.length-1;j++){
            const [a,b]=edge[j],[c,d]=edge[j+1], crack=box(hinge,dark,x+(a+c)/2,(b+d)/2,.083,Math.hypot(c-a,d-b),.022,.015);
            crack.rotation.z=Math.atan2(d-b,c-a);crack.visible=false;
            cracks.push({mesh:crack,hit:1+(i%2)});
        }
    }
    for(const y of [.57,1.58])for(const side of [-1,1]){
        pieces.push(box(hinge,iron,side*D.width*.25,y,.105,D.width*.5-.025,.105,.075));
        for(let i=0;i<3;i++)pieces.push(box(hinge,iron,side*D.width*.25+(i-1)*.29,y,.165,.065,.065,.045));
    }
    for(const side of [-1,1]){
        const ringGeo=own(new THREE.TorusGeometry(.10,.025,6,14));
        const ring=new THREE.Mesh(ringGeo,iron);ring.position.set(side*.20,1.10,.15);hinge.add(ring);pieces.push(ring);
        for(const y of [.32,1.77])pieces.push(box(hinge,iron,side*(half-.1),y,.10,.15,.21,.12));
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
    return {doorZ,hinge,pieces,cracks,ram:{root:ramRoot,carrying:true,from:ramRoot.position.clone(),to:ramRoot.position.clone(),t:1,duration:1},wood,iron};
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



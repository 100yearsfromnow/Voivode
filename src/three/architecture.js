// Static medieval architecture: hundreds of solid details, only a handful of draw
// calls. Each batch owns its geometry/material, and is disposed on world changes.
import * as THREE from 'three';
import style from '../data/architecture.json';

export function masonry(parent, {unlit=false}={})
{
    const group=new THREE.Group(), bins=new Map(), resources=[];
    parent.add(group);
    const geometries={
        box:()=>new THREE.BoxGeometry(1,1,1),
        round:()=>new THREE.CylinderGeometry(.5,.5,1,12),
        taper:()=>new THREE.CylinderGeometry(.29,.5,1,10),
        cone:()=>new THREE.ConeGeometry(.5,1,10),
        // Square base aligns exactly with the four faces of a tower.
        hip:()=>new THREE.ConeGeometry(Math.SQRT1_2,1,4,1).rotateY(Math.PI/4),
        rock:()=>new THREE.IcosahedronGeometry(.5,1),
        diamond:()=>new THREE.OctahedronGeometry(.5)
    };
    const dummy=new THREE.Object3D(), frame=new THREE.Matrix4(), tint=new THREE.Color();
    function add(kind,color,x,y,z,w,h,d,rx=0,ry=0,rz=0,transform=null)
    {
        const key=kind;
        if(!bins.has(key))bins.set(key,[]);
        dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz);
        dummy.updateMatrix();
        frame.copy(dummy.matrix);
        if(transform)frame.premultiply(transform);
        bins.get(key).push({matrix:frame.clone(),color:tint.set(color).clone()});
    }
    const box=(...args)=>add('box',...args);
    function finish()
    {
        for(const [kind,items] of bins){
            const geometry=geometries[kind](),material=unlit?
                new THREE.MeshBasicMaterial({color:0xffffff}):
                new THREE.MeshStandardMaterial({color:0xffffff,roughness:.87,flatShading:true});
            const mesh=new THREE.InstancedMesh(geometry,material,items.length);
            items.forEach((p,i)=>{mesh.setMatrixAt(i,p.matrix);mesh.setColorAt(i,p.color);});
            mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
            mesh.computeBoundingSphere();mesh.receiveShadow=!unlit;group.add(mesh);
            resources.push(geometry,material,mesh);
        }
        bins.clear();
        return group;
    }
    group.userData.disposeArchitecture=()=>{resources.forEach(r=>r.dispose());resources.length=0;};
    return {group,add,box,finish};
}

function local(batch,x,y,z,s,turn)
{
    const root=new THREE.Object3D();
    root.position.set(x,y,z);root.rotation.y=turn;root.scale.setScalar(s);root.updateMatrix();
    return (kind,col,px,py,pz,w,h,d,rx=0,ry=0,rz=0)=>
        batch.add(kind,col,px,py,pz,w,h,d,rx,ry,rz,root.matrix);
}

// 15th-century timber-and-plaster cottages with tiled gables, shutters,
// exposed braces, foundation stones, chimney caps and projecting eaves.
export function cottage(batch,x,y,z,s=1,turn=0,variant=0)
{
    const p=style.village, a=local(batch,x,y,z,s,turn);
    const b=(...args)=>a('box',...args);
    const w=1+(variant%3)*.14,d=.78+(variant%2)*.13,h=.85+(variant%2)*.12;
    const half=w/2+.09,rise=.45,angle=Math.atan2(rise,half),slope=Math.hypot(half,rise);
    b(p.foundation,0,.09,0,w+.10,.18,d+.12);
    b(p.plaster[variant%p.plaster.length],0,h/2+.08,0,w,h,d);
    for(const side of [-1,1]){
        // Roof slabs slope in real space, with raised rows of tile courses.
        b(p.roofs[variant%p.roofs.length],side*half/2,h+.08+rise/2,0,slope,.10,d+.27,0,0,-side*angle);
        for(let j=0;j<6;j++){
            const t=(j+.5)/6;
            b(p.roofEdge,side*half*t,h+.12+rise*(1-t),0,.027,.035,d+.28,0,0,-side*angle);
        }
        for(const zf of [-1,1]){
            const zz=zf*(d/2+.024);
            b(p.timber,side*(w/2-.04),h/2+.08,zz,.085,h,.055);
            b(p.timber,side*w*.315,h*.66,zz,.053,h*.49,.05,0,0,side*zf*.55);
            b(p.timber,side*w*.29,h*.30,zz,.11,.27,.045);
            b(p.window,side*w*.29,h*.48,zz+zf*.027,.15,.21,.035);
            b(p.timber,side*w*.29,h*.48,zz+zf*.052,.022,.22,.026);
            b(p.timber,side*w*.29,h*.48,zz+zf*.052,.15,.022,.026);
            b(p.timber,side*(w/2-.035),.18,0,.06,.30,d);
        }
    }
    for(const zz of [-d/2-.027,d/2+.027]){
        b(p.timber,0,.23,zz,.24,.42,.06);
        b(p.roofEdge,0,.11,zz,.35,.055,.13);
        for(const yy of [.17,h*.57,h+.05]) b(p.timber,0,yy,zz,w,.055,.06);
        // Stacked shrinking gable infill sits behind the sloping roof.
        for(let j=0;j<5;j++)b(p.plaster[variant%p.plaster.length],0,h+.08+(j+.5)*rise/5,zz,w*(1-(j+.5)/5),rise/5+.01,.055);
    }
    b(p.roofEdge,0,h+.09+rise,0,.085,.08,d+.30);
    b(p.foundation,w*.30,h+.38,-d*.20,.15,.53,.17);
    b(p.timber,w*.30,h+.66,-d*.20,.21,.075,.23);
}

export function monastery(batch,x,y,z,s=1,turn=0)
{
    const p=style.village,a=local(batch,x,y,z,s,turn),b=(...args)=>a('box',...args);
    b(p.foundation,0,.11,0,1.75,.22,1.35);
    b(p.church,0,.77,0,1.55,1.30,1.1);
    a('round',p.church,0,.77,-.54,1.15,1.30,.92);
    for(const side of [-1,1]){
        b(p.foundation,side*.73,.74,.57,.14,1.37,.13);
        b(p.timber,side*.46,.83,.59,.13,.37,.04);
        b(p.roofEdge,side*.43,1.47,0,.98,.12,1.38,0,0,-side*.37);
    }
    b(p.timber,0,.47,.60,.29,.70,.075);
    b(p.foundation,0,1.35,0,1.65,.09,1.24);
    a('round',p.church,0,1.81,0,.79,.66,.79);
    for(let i=0;i<8;i++){
        const t=i*Math.PI/4;
        b(p.timber,Math.sin(t)*.39,1.86,Math.cos(t)*.39,.095,.28,.04,0,t,0);
    }
    a('taper',p.roofEdge,0,2.22,0,1.00,.25,1.00);
    a('cone',p.roofs[0],0,2.55,0,.84,.53,.84);
    b(p.gold,0,2.89,0,.045,.38,.045);
    b(p.gold,0,2.97,0,.29,.045,.045);
}

export function pine(batch,x,y,z,s,variant=0)
{
    const p=style.landscape;
    batch.add('round',p.bark,x,y+s*.42,z,s*.12,s*.84,s*.12);
    for(let j=0;j<3;j++)batch.add('cone',p.pines[(variant+j)%p.pines.length],x,y+s*(.57+j*.27),z,s*(.78-j*.18),s*.77,s*(.8-j*.18));
}

export function fence(batch,x,y,z,length,turn=0)
{
    const p=style.village,a=local(batch,x,y,z,1,turn);
    for(let t=-length/2;t<=length/2+.01;t+=.35) a('box',p.timber,t,.33,0,.07,.66,.075);
    for(const h of [.20,.48])a('box',p.roofEdge,0,h,0,length,.055,.065);
}


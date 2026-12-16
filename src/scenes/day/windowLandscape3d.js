import * as THREE from 'three';
import {masonry,pine} from '../../three/architecture.js';
import style from '../../data/architecture.json';
import juice from '../../data/juice.json';
import {hardPixels} from '../../three/textures.js';
const W=juice.window;

// The small window scene is deliberately unlit: the distant landscape must not
// be warmed by the palace candle lights. All buildings and ridgelines are solid.
export function windowGroundZ(view,y){
    return view.z-2.2+(4.8-y)/1.32;
}

export function buildWindowLandscape(scene,view,stage)
{
    const resources=[],own=r=>{resources.push(r);return r;};
    const root=new THREE.Group();scene.add(root);
    root.userData.disposeArchitecture=()=>{resources.forEach(r=>r.dispose());resources.length=0;};
    const canvas=document.createElement('canvas');canvas.width=128;canvas.height=256;
    const ctx=canvas.getContext('2d'),gradient=ctx.createLinearGradient(0,0,0,256);
    gradient.addColorStop(0,'#181d38');gradient.addColorStop(.39,'#34466b');
    gradient.addColorStop(.54,'#756579');gradient.addColorStop(1,'#272e45');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,128,256);
    for(let i=0;i<18;i++){
        ctx.fillStyle=i%3===0?'#393e59':'#41455d';
        ctx.fillRect((i*43)%128,31+(i*17)%99,13+(i%5)*9,2+(i%3)*2);
    }
    const skyMap=own(hardPixels(new THREE.CanvasTexture(canvas)));
    view.boardMaterial=own(new THREE.MeshBasicMaterial({map:skyMap,color:0xffffff}));
    const board=new THREE.Mesh(own(new THREE.PlaneGeometry(W.size[0]*1.35,W.size[1])),view.boardMaterial);
    board.position.set(0,W.y,view.z-3.6);root.add(board);view.board=board;
    const moon=new THREE.Mesh(own(new THREE.SphereGeometry(.51,18,12)),own(new THREE.MeshBasicMaterial({color:0xc1453e})));
    moon.position.set(1.48,5.26,view.z-3.40);root.add(moon);moon.visible=stage>=5;view.bloodMoon=moon;
    // A sloping triangulated hill with colored rocky patches. The soldiers and
    // village are positioned on the same equation, and cast silhouettes in depth.
    const slope=own(new THREE.PlaneGeometry(11,3.7,33,15));slope.rotateX(-Math.PI/2);
    const positions=slope.attributes.position, colors=[];
    for(let i=0;i<positions.count;i++){
        const x=positions.getX(i),z=view.z-.43+positions.getZ(i);
        const y=4.8-(z-(view.z-2.2))*1.32-.075;
        positions.setXYZ(i,x,y+.06*Math.sin(x*3.1)*Math.cos(z*3.9),z);
        const c=new THREE.Color(['#42474c','#4b4a4b','#4d4c52','#565157'][(i*7+Math.floor(i/34))%4]);
        colors.push(c.r,c.g,c.b);
    }
    slope.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));slope.computeVertexNormals();
    const hill=new THREE.Mesh(slope,own(new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})));
    root.add(hill);
    const batch=masonry(root,{unlit:true});
    for(let i=0;i<8;i++){
        const x=(i-3.5)*1.40;
        batch.add('rock',i%2?'#44495e':'#3c4358',x,W.y+3.10+Math.sin(i*1.8)*.30,view.z-2.65,2.8,2.1+(i%3)*.40,.68,0,i*.71,.2);
    }
    for(let i=0;i<16;i++){
        const side=i%2===0?-1:1,x=side*(2.03+Math.sin(i*3.1)*.65);
        const y=W.y+.45+(i%5)*.29;
        pine(batch,x,y,windowGroundZ(view,y),.35+(i%4)*.11,i);
    }
    batch.finish();
}

// Miniature articulated figures replace the marching sprite sheets. They share
// six instanced meshes, so a sixteen-man army stays cheap on mobile.
export function miniatureArmy(scene, count)
{
    const group=new THREE.Group();scene.add(group);
    const owned=[],batches={};
    const make=(key,geometry,color)=>{
        const mat=new THREE.MeshBasicMaterial({color});
        const mesh=new THREE.InstancedMesh(geometry,mat,count*(key==='leg'||key==='arm'?2:1));
        mesh.frustumCulled=false;group.add(mesh);owned.push(geometry,mat,mesh);batches[key]=mesh;
    };
    make('body',new THREE.CylinderGeometry(.30,.37,.49,6),'#57424b');
    make('head',new THREE.SphereGeometry(.14,6,4),'#b49a7b');
    make('hat',new THREE.CylinderGeometry(.17,.20,.15,6),'#d2bd9d');
    make('leg',new THREE.CylinderGeometry(.07,.09,.40,5),'#302a32');
    make('arm',new THREE.CylinderGeometry(.065,.085,.35,5),'#9e8a78');
    make('spear',new THREE.CylinderGeometry(.018,.018,1.25,5),'#ae9372');
    make('shield',new THREE.SphereGeometry(.20,8,5),'#664040');
    group.userData.disposeArchitecture=()=>{owned.forEach(r=>r.dispose());owned.length=0;};
    const dummy=new THREE.Object3D();
    const put=(key,i,x,y,z,w,h,d,angle=0)=>{
        dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(angle,0,0);
        dummy.updateMatrix();batches[key].setMatrixAt(i,dummy.matrix);
    };
    return {group,pose(i,x,y,z,s,phase,kind){
        const swing=Math.sin(phase)*.7;
        const bounce=Math.abs(Math.cos(phase))*.035*s;
        const h=y+bounce;
        put('body',i,x,h+.56*s,z,s*.67,s,s*.64);
        put('head',i,x,h+.92*s,z,s,s,s);
        put('hat',i,x,h+1.02*s,z,s,s,s);
        put('spear',i,x+.30*s,h+.73*s,z,s,s,s,.17);
        put('shield',i,x-.20*s,h+.57*s,z+.11*s,s*.82,s,s*.22);
        for(const side of [-1,1]){
            const j=i*2+(side===1?1:0);
            put('leg',j,x+side*.11*s,h+.20*s,z+side*Math.sin(phase)*.09*s,s,s,s,side*swing);
            put('arm',j,x+side*.22*s,h+.57*s,z,s,s,s,-side*swing);
        }
    },flush(){Object.values(batches).forEach(m=>m.instanceMatrix.needsUpdate=true);}};
}

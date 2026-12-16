import * as THREE from 'three';
import {masonry,pine} from '../../three/architecture.js';
import style from '../../data/architecture.json';
import juice from '../../data/juice.json';
const W=juice.window;

// The small window scene is deliberately unlit: the distant landscape must not
// be warmed by the palace candle lights. All buildings and ridgelines are solid.
export function buildWindowLandscape(scene,view)
{
    const batch=masonry(scene,{unlit:true}), p=style.landscape;
    const z=view.z-.38;
    for(let i=0;i<8;i++){
        const x=(i-3.5)*1.38;
        batch.add('rock',i%2?'#514a59':'#414655',x,W.y+2.0+Math.sin(i*1.8)*.30,z-.15,2.7,2.2+(i%3)*.45,1.05,0,i*.71,.2);
    }
    for(let i=0;i<9;i++){
        const x=(i-4)*1.35;
        batch.add('rock',i%2?'#4c4c49':'#5c514a',x,W.y+.6,z+.17,2.40,1.45+(i%4)*.25,1.14,0,i*.38,.1);
    }
    for(let i=0;i<16;i++){
        const side=i%2===0?-1:1,x=side*(2.03+Math.sin(i*3.1)*.65);
        const y=W.y+.45+(i%5)*.29;
        pine(batch,x,y,z+.65,.35+(i%4)*.11,i);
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

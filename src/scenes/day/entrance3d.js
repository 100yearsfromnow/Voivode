import * as THREE from 'three';
import juice from '../../data/juice.json';
import {makeLodCharacter} from '../../three/models.js';
import {world} from '../../three/world.js';
import {color,stoneMaterial} from '../../three/textures.js';
import {entrancePose,departurePose} from '../../game/entrancePath.js';
export {entrancePose};
const E=juice.prisoner.entrance;
// A single escort uses an already-loaded armoured character and leaves before judgement.
export function makeEscort(prisoner)
{
    if(prisoner.kind==='civilian'||prisoner.kind==='messenger')return null;
    const c=makeLodCharacter('char_e',E.guardHeight);
    if(!c.body)return null;
    const clip=c.clips.walk??c.clips.flee;
    if(clip){const action=c.mixer.clipAction(clip);action.play();action.time=clip.duration*.23;action.setEffectiveTimeScale(E.walkSpeed);}
    const materials=[];
    c.body.traverse(mesh=>{if(!mesh.isMesh)return;const tint=m=>{const copy=m.clone();copy.color?.multiply(color(E.guardCloth));materials.push(copy);return copy;};mesh.material=Array.isArray(mesh.material)?mesh.material.map(tint):tint(mesh.material);mesh.castShadow=false;});
    c.root.visible=false;world.scene.add(c.root);
    return {...c,materials,retreat:0,exit:null};
}
export function updateEscort(view,dt)
{
    const g=view.escort;if(!g)return;
    if(view.prisoner.state==='arriving'){
        g.root.visible=true;
        g.root.position.copy(view.root.position);
        g.root.position.x+=view.prisoner.fromSide*E.guardOffset;
        g.root.position.z-=E.guardBack;
        g.root.rotation.y=view.root.rotation.y;
    }else{
        if(!g.exit)g.exit={x:g.root.position.x,z:g.root.position.z,turn:g.root.rotation.y};
        g.retreat+=dt;
        const u=Math.min(1,g.retreat/(E.exitSeconds??2.4)),at=departurePose(g.exit,view.prisoner.fromSide,u,juice.prisoner);
        g.root.position.set(at.x,0,at.z);g.root.rotation.y=at.turn;
        if(at.opacity<1)g.materials.forEach(m=>{m.transparent=true;m.depthWrite=false;m.opacity=at.opacity;});
        if(u>=1){removeEscort(view);return;}
    }
    g.mixer.update(dt);
}
export function removeEscort(view)
{
    const g=view.escort;if(!g)return;
    g.root.removeFromParent();g.mixer.stopAllAction();g.mixer.uncacheRoot(g.body);
    g.root.traverse(m=>{if(m.isSkinnedMesh)m.skeleton.dispose();});
    g.materials.forEach(m=>m.dispose());view.escort=null;
}
// A dark recessed side portal behind the far pillars. Its face does not obscure the throne.
export function buildEntranceDoors(parent)
{
    const owned=[],root=new THREE.Group();parent.add(root);
    const stone=stoneMaterial(juice.hall.stone,1,3,21),dark=new THREE.MeshStandardMaterial({color:color(E.doorDark),roughness:1});
    const arch=new THREE.MeshStandardMaterial({color:color(E.doorStone),roughness:.9});
    const box=new THREE.BoxGeometry(1,1,1);owned.push(stone,stone.map,dark,arch,box);
    for(const side of [-1,1]){
        const group=new THREE.Group();group.position.set(side*E.doorX,0,E.doorZ-.15);root.add(group);
        const shape=new THREE.Shape(),w=E.doorWidth,h=E.doorHeight;
        shape.moveTo(-w/2,0);shape.lineTo(w/2,0);shape.lineTo(w/2,h-w/2);shape.absarc(0,h-w/2,w/2,0,Math.PI,false);shape.closePath();
        const geo=new THREE.ShapeGeometry(shape);owned.push(geo);group.add(new THREE.Mesh(geo,dark));
        for(const s of [-1,1]){const pillar=new THREE.Mesh(box,stone);pillar.position.set(s*(w/2+.09),(h-w/2)/2,.03);pillar.scale.set(.18,h-w/2,.15);group.add(pillar);}
        for(let i=0;i<9;i++){const a=(i+.5)*Math.PI/9,m=new THREE.Mesh(box,arch);m.position.set(Math.cos(a)*(w/2+.09),h-w/2+Math.sin(a)*(w/2+.09),.03);m.rotation.z=a-Math.PI/2;m.scale.set(.22,.20,.16);group.add(m);}
    }
    return ()=>{root.removeFromParent();owned.forEach(r=>r.dispose());};
}

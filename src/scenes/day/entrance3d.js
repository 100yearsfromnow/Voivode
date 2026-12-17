import juice from '../../data/juice.json';
import {makeLodCharacter} from '../../three/models.js';
import {world} from '../../three/world.js';
import {color} from '../../three/textures.js';
export {buildEntranceDoors} from './palacePortal3d.js';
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

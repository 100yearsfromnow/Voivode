// Bounded ambient life: cloned skeletons, shared model geometry and textures.
// No rule or collision depends on an optional decorative animal.
import * as THREE from 'three';
import {makeCharacter,makeFittedProp} from './models.js';
const axis=new THREE.Vector3(0,0,1);
export function makeFlyer(name,size){
    const root=makeFittedProp(name,size);
    if(!root.children.length)return null;
    root.updateMatrixWorld(true);
    const wings=[];
    root.traverse(b=>{
        if(b.isMesh){b.castShadow=false;b.receiveShadow=false;b.frustumCulled=false;}
        if(!b.isBone||!(/0_(Left|Right)_Limb_0$/.test(b.name)))return;
        const local=axis.clone().applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()).invert());
        wings.push({b,rest:b.quaternion.clone(),local,side:b.name.includes('Left')?1:-1});
    });
    return {root,wings,frequency:name==='bat'?5.2:3.4};
}
export function flap(f,t,phase=0){
    for(const w of f.wings){
        const angle=Math.sin(t*f.frequency*Math.PI*2+phase)*.38*w.side;
        w.b.quaternion.copy(w.rest).multiply(new THREE.Quaternion().setFromAxisAngle(w.local,angle));
    }
}
export function makeWalker(name,height){
    const c=makeCharacter(name,height);
    if(!c.body)return null;
    const clip=c.clips.walk;
    if(!clip){disposeAmbient(c);return null;}
    const tracks=clip.tracks.map(track=>{
        const t=track.clone();
        if(/(?:^|[./])(?:tripo[:_]*)?(?:Root|Hips|Pelvis|Hip)\.position$/i.test(t.name))
            for(let k=0;k<t.values.length;k+=3){t.values[k]=t.values[0];t.values[k+2]=t.values[2];}
        return t;
    });
    c.mixer.clipAction(new THREE.AnimationClip(name+'-ambient-walk',clip.duration,tracks)).play();
    c.mixer.update(.001);
    c.root.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(c.root,true);
    return {...c,footOffset:Number.isFinite(bounds.min.y)?-bounds.min.y:0};
}
export function disposeAmbient(c){
    if(!c)return;
    c.mixer?.stopAllAction();if(c.body)c.mixer?.uncacheRoot(c.body);
    const skeletons=new Set();c.root.traverse(p=>{if(p.isSkinnedMesh)skeletons.add(p.skeleton);});
    skeletons.forEach(s=>s.dispose());c.root.removeFromParent();
}

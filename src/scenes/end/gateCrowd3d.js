// Real skinned soldiers, each with independent clip phase and movement.
import * as THREE from 'three';
import juice from '../../data/juice.json';
import {makeLodCharacter} from '../../three/models.js';
import {color} from '../../three/textures.js';
import {torchGlow,shieldFace} from './gateVisuals.js';
import {gateCrowdBudget} from '../../game/gateBudget.js';
const G=juice.gate,S=G.siege;

function stationaryClip(clip)
{
    if(!clip)return null;
    const tracks=clip.tracks.map(track=>{
        const copy=track.clone();
        // Keep vertical body motion but remove baked planar root displacement.
        if(/(?:^|[./])(?:Root|Hips|Pelvis|Hip|Armature)\.position$/i.test(copy.name))
            for(let i=0;i<copy.values.length;i+=3){copy.values[i]=copy.values[0];copy.values[i+2]=copy.values[2];}
        return copy;
    });
    return new THREE.AnimationClip(clip.name+'-siege',clip.duration,tracks);
}
export function buildCrowd(parent,owned)
{
    const soldiers=[],clips=new Map(),materials=new Map();
    const geometry=new THREE.CylinderGeometry(.035,.04,1,7);
    const shieldGeo=new THREE.CylinderGeometry(.27,.27,.045,24);shieldGeo.rotateX(Math.PI/2);
    const flagGeo=new THREE.PlaneGeometry(.65,.78,4,4);
    const glow=torchGlow(owned),face=shieldFace(owned);
    const turbanGeo=new THREE.TorusGeometry(.115,.055,6,12);turbanGeo.rotateX(Math.PI/2);
    const capGeo=new THREE.SphereGeometry(.117,10,6);
    owned.push(turbanGeo,capGeo);
    const spearGeo=new THREE.ConeGeometry(.07,.28,5);
    owned.push(geometry,shieldGeo,flagGeo,spearGeo);
    const material=(hex,options={})=>{const m=new THREE.MeshStandardMaterial({color:color(hex),roughness:.85,...options});owned.push(m);return m;};
    const iron=material(S.spearMetal,{metalness:.6,roughness:.38}),wood=material(S.wood),red=material(S.banner,{side:THREE.DoubleSide}),gold=material(S.gold),fire=material(S.torch,{emissive:color(S.torch),emissiveIntensity:1.8});
    const turban=material(S.turban),band=material(S.turbanBand);
    function part(root,geo,mat,x,y,z)
    {
        const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);root.add(m);return m;
    }
    for(let i=0;i<S.soldiers;i++)
    {
        let model='janissary';
        const height=G.soldierSize*(.92+(i%5)*.035);
        let c=makeLodCharacter(model,height);
        if(!c.body){model=i%5===0?'char_i':'char_e';c=makeLodCharacter(model,height);}
        if(!c.body)c=makeLodCharacter('nobleman',G.soldierSize);
        if(!c.body)continue;
        if(!clips.has(model))clips.set(model,{walk:stationaryClip(c.clips.walk??c.clips.flee),slash:stationaryClip(c.clips.slash)});
        const clip=clips.get(model);
        const tint=S.cloth[i%S.cloth.length];
        c.body.traverse(p=>{
            if(!p.isMesh)return;
            const shade=m=>{
                let cache=materials.get(m);if(!cache){cache=new Map();materials.set(m,cache);}
                if(!cache.has(tint)){const copy=m.clone();copy.color?.multiply(color(tint));cache.set(tint,copy);owned.push(copy);}
                return cache.get(tint);
            };
            p.material=Array.isArray(p.material)?p.material.map(shade):shade(p.material);
            p.castShadow=false;
        });
        const row=Math.floor(i/S.columns),column=i%S.columns;
        const x=(column-(S.columns-1)/2)*G.spread*2/S.columns+Math.sin(i*4.4)*.19;
        const z=G.startZ+row*G.rowGap+Math.cos(i*2.8)*.19;
        c.root.position.set(x,0,z);c.root.rotation.y=Math.PI;
        const action=clip.walk?c.mixer.clipAction(clip.walk):null;
        if(action){action.play();action.time=clip.walk.duration*((i*.381966)%1);action.setEffectiveTimeScale(.9+(i%7)*.048);}
        const slash=clip.slash?c.mixer.clipAction(clip.slash):null;
        if(model!=='janissary'){
            const hat=new THREE.Group();
            part(hat,capGeo,turban,0,.03,0).scale.y=.76;
            for(let k=0;k<3;k++)part(hat,turbanGeo,k===1?band:turban,0,k*.038,0).rotation.z=(k-1)*.12;
            c.root.add(hat);hat.position.set(0,height*.96,0);
            const head=c.body.getObjectByName('Head');
            if(head){c.root.updateMatrixWorld(true);head.attach(hat);}
        }
        const flames=[];
        const shield=part(c.root,shieldGeo,[iron,face,face],-.27,.77,.25);
        shield.rotation.y=-.28;
        if(i%6===5)
        {
            const pole=part(c.root,geometry,wood,.35,1.18,0);pole.scale.y=2.4;
            const flag=part(c.root,flagGeo,red,.67,2.10,.02);flag.rotation.y=Math.PI/2;
            part(c.root,spearGeo,gold,.35,2.45,0);
        }
        else if(i%6===4)
        {
            const pole=part(c.root,geometry,wood,.40,1.24,0);pole.scale.y=1.6;
            for(let n=0;n<Math.min(8,S.torchParticles);n++){const flame=new THREE.Sprite(glow);flame.position.set(.4,2.13,0);flame.scale.set(.14,.24,1);c.root.add(flame);flames.push(flame);}
        }
        else if(i>=4)
        {
            const pole=part(c.root,geometry,wood,.36,1.1,0);pole.scale.y=2.1;
            part(c.root,spearGeo,iron,.36,2.23,0);
        }
        parent.add(c.root);
        soldiers.push({...c,action,slash,home:c.root.position.clone(),from:c.root.position.clone(),to:c.root.position.clone(),t:1,duration:1,delay:0,index:i,attacking:false,flames});
    }
    return {soldiers,active:soldiers.length,samples:[],lastFrame:performance.now(),age:0};
}
export function sendCrowd(crowd,kind,doorZ,ms)
{
    crowd.soldiers.forEach((s,i)=>{
        s.from.copy(s.root.position);
        s.t=0;s.delay=(i%5)*.012;
        s.duration=Math.max(.12,ms/1000*(.87+(i%6)*.045)-s.delay);
        if(kind==='charge')
        {
            const row=Math.floor(i/S.columns);
            s.to.set((i%S.columns-(S.columns-1)/2)*.59+Math.sin(i)*.12,0,doorZ+1.5+row*.66);
        }
        else if(kind==='recoil')
            s.to.copy(s.from).add(new THREE.Vector3(Math.sin(i)*.16,0,.92+(i%3)*.12));
        else
        {
            s.delay=Math.floor(i/6)*.045;
            s.duration=Math.max(.15,ms/1000-s.delay);
            s.to.set(i===0?0:(i%3-1)*.57+Math.sin(i)*.07,0,i===0?S.leadZ:S.breachZ+1.0+Math.floor(i/3)*.64);
            s.attacking=i===0;
        }
    });
}
export function sampleCrowd(crowd,elapsed)
{
    if(crowd.age<S.qualityWarmup||elapsed<=0||elapsed>=500)return;
    crowd.samples.push(elapsed);
    if(crowd.samples.length>=S.qualitySamples){
        crowd.active=gateCrowdBudget(crowd.active,crowd.samples,S);
        crowd.samples.length=0;
    }
}
export function stepCrowd(crowd,dt,ram)
{
    crowd.age+=dt;
    crowd.soldiers.forEach((s,i)=>{
        s.root.visible=i<crowd.active;
        if(!s.root.visible)return;
        s.t+=dt;
        const u=Math.max(0,Math.min(1,(s.t-s.delay)/s.duration));
        const ease=u*u*(3-2*u);
        s.root.position.lerpVectors(s.from,s.to,ease);
        if(i<4&&ram.carrying)
        {
            s.root.position.x=(i%2===0?-1:1)*.56;
            s.root.position.z=ram.root.position.z+(i<2?-.57:.62);
        }
        if(s.attacking&&u>.58&&s.slash&&!s.slashing)
        {
            s.slashing=true;
            s.action?.fadeOut(.10);s.slash.reset().setLoop(THREE.LoopOnce,1).play();
            s.slash.clampWhenFinished=true;
        }
        s.mixer.update(dt);
        for(const [n,flame] of s.flames.entries()){const u=(crowd.age*2.8+n/S.torchParticles)%1;flame.position.set(.4+Math.sin(n*3+crowd.age*15)*.06*(1-u),2.10+u*.35,Math.cos(n*7)*.045);flame.scale.set(.22*(1-u)+.035,.36*(1-u)+.06,1);}
    });
}
export function disposeCrowd(crowd)
{
    for(const s of crowd.soldiers)
    {
        s.mixer.stopAllAction();s.mixer.uncacheRoot(s.body);
        s.root.traverse(p=>{if(p.isSkinnedMesh)p.skeleton.dispose();});
        s.root.removeFromParent();
    }
}

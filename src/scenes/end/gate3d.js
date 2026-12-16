// A short, fully 3D siege: real animated soldiers, a carried ram, a destructible
// gatehouse, and a final camera cut to the soldiers pouring through the opening.
import Phaser from 'phaser';
import * as THREE from 'three';
import {showWorld,aimCamera} from '../../three/world.js';
import {color,stoneMaterial} from '../../three/textures.js';
import {fire} from '../../game/gameEvents.js';
import {royalText,ink} from '../../ui/royalUI.js';
import {buildGatehouse,moveRam,stepRam} from './gateArchitecture3d.js';
import {buildCrowd,sendCrowd,stepCrowd,disposeCrowd} from './gateCrowd3d.js';
import {buildDebris,burstDebris,breakDoor,stepDebris,buildRain,stepRain} from './gateEffects3d.js';
import ending from '../../data/ending.json';
import juice from '../../data/juice.json';
const G=juice.gate,T=ending.gate,S=G.siege;

export function gateFalls(scene,run,then)
{
    let gate;
    const owned=[],timers=new Set();
    let finished=false;
    const schedule=(ms,fn)=>{
        const timer=scene.time.delayedCall(ms,()=>{timers.delete(timer);if(!finished)fn();});
        timers.add(timer);
    };
    const cleanup=()=>{
        if(finished)return false;
        finished=true;
        for(const timer of timers)timer.remove(false);
        timers.clear();
        scene.input.off(Phaser.Input.Events.POINTER_DOWN,finish);
        scene.events.off(Phaser.Scenes.Events.SHUTDOWN,cleanup);
        if(gate){
            gate.world.onFrame=null;
            disposeCrowd(gate.crowd);
            owned.forEach(resource=>resource.dispose());
        }
        return true;
    };
    const finish=()=>{if(cleanup())then();};
    showWorld(w=>{
        const parent=w.scene;
        parent.background=color(S.sky);
        parent.fog=new THREE.FogExp2(color(S.fog),.032);
        aimCamera(G.camera,G.lookAt,G.fov);
        const geo=new THREE.PlaneGeometry(32,36);
        const mat=stoneMaterial(juice.hall.floorStone,32,36,2);
        owned.push(geo,mat,mat.map);
        const floor=new THREE.Mesh(geo,mat);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;parent.add(floor);
        parent.add(new THREE.HemisphereLight(color(juice.lights.rim.color),color(S.mortar),2.1));
        const moon=new THREE.DirectionalLight(color(juice.lights.rim.color),1.9);
        moon.position.set(-3,7,4);parent.add(moon);
        const torch=new THREE.PointLight(color(S.torch),S.torchIntensity,0,1.6);parent.add(torch);
        // Warm wall bounce makes the gate readable without flattening the night sky.
        const wallLight=new THREE.PointLight(0xe8bd86,15,0,1.4);
        wallLight.position.set(0,2.8,G.at[2]+G.door.z+2.1);parent.add(wallLight);
        const architecture=buildGatehouse(parent,owned);
        gate={...architecture,world:w,moon,torch,crowd:buildCrowd(parent,owned),debris:buildDebris(parent,owned),rain:buildRain(parent,owned),time:0,lightningIn:.25,lean:0,breached:false};
        scene.gate3d=gate;
        w.onFrame=dt=>stepGate(scene,gate,dt);
    });
    royalText(scene,180,612,'TAP TO SKIP',{size:12,color:ink.muted}).setDepth(10);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN,cleanup);
    scene.input.once(Phaser.Input.Events.POINTER_DOWN,finish);
    fire(scene,'hornsSound');
    scene.cameras.main.shake(T.hornsMs,.004);
    schedule(T.hornsMs,()=>charge(1));

    function charge(hit)
    {
        moveRam(gate.ram,gate.doorZ+S.ramLength/2+.13,T.chargeMs);
        sendCrowd(gate.crowd,'charge',gate.doorZ,T.chargeMs);
        schedule(T.chargeMs,()=>{
            const smashed=hit>=T.pictures.length-1;
            burstDebris(gate.debris,gate.doorZ,smashed);
            gate.world.fx.lightning=.72;
            if(smashed)
            {
                fire(scene,'gateBreaks');
                scene.cameras.main.shake(T.shakeMs*2,T.smashShake);
                breakDoor(gate.debris,gate);
                gate.breached=true;
                gate.ram.carrying=false;
                gate.ram.root.position.x=1.35;gate.ram.root.rotation.z=.58;
                sendCrowd(gate.crowd,'breach',gate.doorZ,T.afterMs);
                // See the open gateway from inside, as the first rank reaches Vlad.
                gate.world.fx.flash=S.breachFlash;
                aimCamera(S.interiorCamera,S.interiorLook,S.interiorFov);
                schedule(T.afterMs,finish);
                return;
            }
            fire(scene,'gateCracks');
            scene.cameras.main.shake(T.shakeMs,T.shake);
            gate.lean=-G.rock*hit;
            moveRam(gate.ram,gate.ram.root.position.z+S.ramRecoil,T.recoilMs);
            sendCrowd(gate.crowd,'recoil',gate.doorZ,T.recoilMs);
            schedule(T.recoilMs,()=>charge(hit+1));
        });
    }
}

function stepGate(scene,gate,dt)
{
    gate.time+=dt;
    stepRam(gate.ram,dt);
    stepCrowd(gate.crowd,dt,gate.ram);
    stepDebris(gate.debris,dt);
    stepRain(gate.rain,dt);
    if(!gate.breached)gate.hinge.rotation.x=THREE.MathUtils.lerp(gate.hinge.rotation.x,gate.lean,Math.min(1,dt*18));
    gate.torch.position.set(gate.ram.root.position.x,2.15,gate.ram.root.position.z);
    gate.torch.intensity=S.torchIntensity*(.87+.15*Math.sin(gate.time*22));
    gate.lightningIn-=dt;
    if(gate.lightningIn<=0)
    {
        gate.lightningIn=S.lightningEvery*(.8+Math.random()*.5);
        gate.world.fx.lightning=.75;
        fire(scene,'thunder');
    }
    gate.moon.intensity=1.9+gate.world.fx.lightning*2.1;
}

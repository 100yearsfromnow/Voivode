// A short, fully 3D siege: real animated soldiers, a carried ram, a destructible
// gatehouse, and a final camera cut to the soldiers pouring through the opening.
import Phaser from 'phaser';
import * as THREE from 'three';
import {createGateClock,advanceGateClock,ramPosition} from '../../game/gateClock.js';
import {showWorld,aimCamera} from '../../three/world.js';
import {color,stoneMaterial} from '../../three/textures.js';
import {fire} from '../../game/gameEvents.js';
import {royalText,ink} from '../../ui/royalUI.js';
import {buildGatehouse,moveRam,stepRam} from './gateArchitecture3d.js';
import {buildCrowd,sendCrowd,stepCrowd,sampleCrowd,disposeCrowd} from './gateCrowd3d.js';
import {buildDebris,burstDebris,breakDoor,stepDebris,buildRain,stepRain} from './gateEffects3d.js';
import ending from '../../data/ending.json';
import juice from '../../data/juice.json';
import {makeFittedProp} from '../../three/models.js';
import {masonry,pine} from '../../three/architecture.js';
import style from '../../data/architecture.json';
const G=juice.gate,T=ending.gate,S=G.siege;

export function gateFalls(scene,run,then)
{
    let gate;
    const owned=[];
    const clock=createGateClock(T);
    let finished=false;
    const cleanup=()=>{
        if(finished)return false;
        finished=true;
        scene.input.off(Phaser.Input.Events.POINTER_DOWN,skip);
        scene.events.off(Phaser.Scenes.Events.SHUTDOWN,cleanup);
        if(gate){
            gate.world.onFrame=null;
            disposeCrowd(gate.crowd);
            owned.forEach(resource=>resource.dispose());
        }
        return true;
    };
    const finish=()=>{if(cleanup())then();};
    const skip=()=>{if(clock.total>=T.skipAfterMs)finish();};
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
        const wallLight=new THREE.PointLight(color(S.wallWarm),S.gateLightIntensity,0,1.4);wallLight.position.set(0,2.5,G.at[2]+G.door.z+1.7);parent.add(wallLight);
        const architecture=buildGatehouse(parent,owned);
        const detail=masonry(parent);
        for(let i=0;i<18;i++){
            const side=i%2?1:-1,x=side*(2.8+(i%5)*.43),z=1.4+Math.floor(i/2)*.57;
            detail.add('rock',style.landscape.rocks[i%3],x,.07,z,.25+(i%3)*.19,.19,.34,0,i*.4,0);
        }
        for(let i=0;i<6;i++)pine(detail,(i%2?1:-1)*(5.4+i%3),0,-5+i*.82,2.2+i*.16,i);
        detail.finish();
        // Real siege ladders against the flanking walls; no extra animated rigs.
        for(const side of [-1,1]){
            const ladder=makeFittedProp('ladder',S.wallHeight*.83,'y');
            if(!ladder.children.length)continue;
            ladder.position.set(side*2.45,0,architecture.doorZ+1.15);
            ladder.rotation.x=-.20;ladder.rotation.z=side*.05;parent.add(ladder);
        }
        gate={...architecture,world:w,moon,torch,crowd:buildCrowd(parent,owned),debris:buildDebris(parent,owned),rain:buildRain(parent,owned),time:0,lightningIn:.25,lean:0,breached:false};
        scene.gate3d=gate;
        let previousFrame=performance.now();
        w.onFrame=()=>{
            const now=performance.now(),frameMs=Math.min(250,Math.max(0,now-previousFrame));
            previousFrame=now;
            sampleCrowd(gate.crowd,frameMs);
            advanceGateClock(clock,frameMs,(dt,phase,u)=>{
            if(phase.kind==='charge'||phase.kind==='recoil') gate.ram.root.position.z=ramPosition(gate.ram.from.z,gate.ram.to.z,u);
            stepGate(scene,gate,dt);
            if(phase.kind==='charge'){
                const push=S.cameraPush*(phase.hit-1+u);
                aimCamera([G.camera[0],G.camera[1]-.16*push,G.camera[2]-push],G.lookAt,G.fov);
            }
            },boundary);
        };
    });
    royalText(scene,180,612,'TAP TO SKIP',{size:12,color:ink.muted}).setDepth(10);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN,cleanup);
    scene.input.on(Phaser.Input.Events.POINTER_DOWN,skip);
    fire(scene,'hornsSound');
    scene.cameras.main.shake(T.hornsMs,.004);
    function boundary(phase,next)
    {
        if(phase.kind==='charge'){
            const smashed=phase.hit===T.hits;
            burstDebris(gate.debris,gate.doorZ,smashed);
            gate.world.fx.lightning=.72;
            if(smashed){
                fire(scene,'gateBreaks');
                scene.cameras.main.shake(T.shakeMs*2,T.smashShake);
                breakDoor(gate.debris,gate);gate.breached=true;
                gate.ram.carrying=false;
                // Keep the final exterior camera on the splitting planks.
                gate.breakView=true;gate.world.fx.flash=S.breachFlash;
            }else{
                fire(scene,'gateCracks');scene.cameras.main.shake(T.shakeMs,T.shake);
                gate.lean=-G.rock*phase.hit;
                // Each strike opens more cracks and dislodges the boards around impact.
                gate.cracks.forEach(({mesh,hit})=>{mesh.visible=hit<=phase.hit;});
                gate.pieces.slice(0,S.planks*2).forEach((piece,i)=>{
                    piece.position.z=-.027*phase.hit*(1+Math.sin(i*2.8)*.8);
                    piece.rotation.x=-.018*phase.hit*Math.cos(i*3.2);
                });
            }
        }
        if(!next){finish();return;}
        if(next.kind==='breach'){
            gate.breakView=false;
            gate.ram.root.position.x=1.35;gate.ram.root.rotation.z=.58;
            sendCrowd(gate.crowd,'breach',gate.doorZ,next.ms);
            aimCamera(S.interiorCamera,S.interiorLook,S.interiorFov);
        }else if(next.kind==='charge'){
            moveRam(gate.ram,gate.doorZ+S.ramLength/2+S.ramContact,next.ms);
            sendCrowd(gate.crowd,'charge',gate.doorZ,next.ms);
        }else if(next.kind==='recoil'){
            moveRam(gate.ram,gate.ram.root.position.z+S.ramRecoil,next.ms);
            sendCrowd(gate.crowd,'recoil',gate.doorZ,next.ms);
        }
    }
}

function stepGate(scene,gate,dt)
{
    gate.time+=dt;
    if(gate.ram.carrying)gate.ram.root.rotation.x=Math.sin(gate.time*5)*.035;
    stepCrowd(gate.crowd,dt,gate.ram);
    stepDebris(gate.debris,dt,gate.world.camera);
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


// The impaling in 3D, as in 3d/prototype_3d.html (every number in juice.json "impale"):
//   1 BURST   a stake aimed from under his hips to the front of his chest shoots up through
//             him in 0.11 s, its point visible at the front of his chest
//   2 IMPACT  a hit-stop, a white flash, a shake, a punch-in, red edges, a spray of blood from
//             the wound that leaves pools on the floor and the desk, crows burst off
//   3 HANG    he plays the first half of impaled_spasm while he is jerked up the stake, blood
//             gushes and runs down the shaft, then he goes limp
//   4 HAUL    the stake tips back and is hauled off into the dark, leaving a trail, while
//             the next prisoner is dragged in; his stake pops up on the hill in the window
// The stake goes THROUGH him: it is aimed at his own body (his place and his height, never his
// bones: Tripo's bones sit away from the drawn mesh) from below the floor under his hips to his
// shoulder, so the shaft runs inside him from his seat to his shoulder.
// A frenzy's impalings go off one after another (a fast chain), not all at once.
import * as THREE from 'three';
import { world, toScreen, punchAt } from '../../three/world.js';
import { color } from '../../three/textures.js';
import { spray, exitBurst, drip, addPool, growPool } from '../../three/blood.js';
import { crowBurst } from '../../effects/crows.js';
import { batBurst } from '../../effects/bats.js';
import { showBlood } from '../../settings.js';
import juice from '../../data/juice.json';
import { DEPTH } from './layout.js';
import { play } from './prisoners3d.js';
import { posedHeight, modelForType, makeFittedProp } from '../../three/models.js';
import { characterHeight } from '../../game/characterLooks.js';
import { heapLanding, landVictim } from './deadPile3d.js';
import { impaleAim } from '../../game/impaleAim.js';
import { stumbleArmy, addWindowStake } from './window3d.js';

const I = juice.impale;
const UP = new THREE.Vector3(0, 1, 0);
const TIP = new THREE.Vector3();

// Starts an impaling of `view` (the 'impale' event). `chain` is his place in a chain of
// impalings in the same moment (0 = first): each waits frenzyChainMs more than the one before.
export function playImpale (scene, view, event, chain = 0)
{
    view.dying = true;
    view.shout?.destroy();
    const start = () => startImpale(scene, view, event);

    if (chain === 0) start();
    else scene.realLater(chain * I.frenzyChainMs, start);
}

function startImpale (scene, view, event)
{
    const root = view.root;
    // How tall he really is in his spasm at the moment the point comes out (measured once
    // per model from the drawn mesh), so the point always bursts out at his shoulder.
    const H = impaledHeight(view);

    const aim = impaleAim(root.position, H, I, Math.random() < .5 ? -1 : 1);
    const pivot = new THREE.Group();
    pivot.position.copy(aim.entry);
    pivot.quaternion.setFromUnitVectors(UP, aim.direction);
    const stake = makeStake();
    stake.position.y = -I.startBelow;
    pivot.add(stake);
    world.scene.add(pivot);

    // Face the camera square on, and start the spasm (its first half, sped up).
    root.rotation.set(0, 0, 0);
    view.playing = null;
    const spasm = play(view, 'impaled_spasm', 1, true);
    if (spasm) spasm.setEffectiveTimeScale((spasm.getClip().duration / 2) / I.spasmSeconds);

    view.impale = {
        state: 'rise',
        t: 0,
        pivot,
        stake,
        spasm,
        stakeEnd: aim.stakeEnd,
        entry: aim.entry.clone(),
        exit: aim.exit.clone(),
        orientation: pivot.quaternion.clone(),
        streamIn: 0,
        pool: null,
        startY: root.position.y,
        startZ: root.position.z,
        noble: Boolean(event.prisoner?.noble),
        frenzy: Boolean(event.frenzy),
        limp: 0,
        bones: findBones(view.body)
    };
}

// His height in the spasm, at the moment of impact.
export function impaledHeight (view)
{
    const clip = view.clips.impaled_spasm;
    const at = clip ? (clip.duration / 2) * (I.riseSeconds / I.spasmSeconds) : 0;
    return posedHeight(modelForType(view.prisoner.typeId), 'impaled_spasm', at, characterHeight(view.prisoner.typeId));
}

// The stake: a rough wooden shaft, a blood-red point, and a sleeve of gore that grows down
// the shaft from the point while he hangs.
function makeStake (clean = !showBlood())
{
    const group = new THREE.Group();
    const shaftLength = I.stakeLength - I.tipLength;
    const sculpt=clean?makeFittedProp('stake_clean',I.stakeLength,'longY'):new THREE.Group();
    if(clean&&sculpt.children.length){
        sculpt.traverse(part=>{if(part.isMesh)part.userData.sharedTripo=true;});
        group.add(sculpt);
        group.userData={gore:null,shaftLength};
        return group;
    }
    const wood = new THREE.MeshStandardMaterial({ color: color(I.wood), roughness: .74, flatShading: true, emissive:0x9c5b2e, emissiveIntensity:.22 });
    // Uneven radial edges and subtle longitudinal splinters, not a smooth red cone.
    const shaftGeo = new THREE.CylinderGeometry(I.radius[0], I.radius[1], shaftLength, 11, 5);
    const points = shaftGeo.attributes.position;
    for (let i=0;i<points.count;i++) {
        const x=points.getX(i), z=points.getZ(i), y=points.getY(i);
        const variation=1+.13*Math.sin(Math.atan2(z,x)*5+y*3);
        points.setXYZ(i,x*variation,y,z*variation);
    }
    shaftGeo.computeVertexNormals();
    const shaft = new THREE.Mesh(shaftGeo, wood);
    shaft.position.y = shaftLength / 2;
    shaft.castShadow = true;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(I.radius[0], I.tipLength, 11), wood);
    tip.position.y = shaftLength + I.tipLength / 2;
    const goreMat = new THREE.MeshPhysicalMaterial({color:0x9d1510,roughness:.19,metalness:.04,clearcoat:1,clearcoatRoughness:.12,emissive:0x8f0e09,emissiveIntensity:.18,flatShading:true});
    const gore = new THREE.Mesh(new THREE.CylinderGeometry(I.radius[0]*1.025,I.radius[0]*1.16,1,11),goreMat);
    gore.scale.y = I.stakeLength/3-I.tipLength;
    gore.position.y = shaftLength-gore.scale.y/2;
    gore.visible = !clean;
    const pointMat=new THREE.MeshStandardMaterial({color:0xeac18c,roughness:.55,flatShading:true,emissive:0xa65f30,emissiveIntensity:.26});
    tip.material=pointMat;
    group.add(shaft, tip, gore);
    // Thin warm highlight along the camera-facing edge and irregular wet streaks.
    const rimMat=new THREE.MeshBasicMaterial({color:0xb77a46});
    const rim=new THREE.Mesh(new THREE.CylinderGeometry(.004,.007,shaftLength*.65,4),rimMat);
    rim.position.set(-I.radius[0]*.68,shaftLength*.48,I.radius[0]*.78);
    rim.rotation.z=-.005;group.add(rim);
    if(!clean){
        const shine=new THREE.MeshBasicMaterial({color:0xff5c43});
        for(let i=0;i<3;i++){
            const a=.25+i*.72,len=.08+i*.04;
            const streak=new THREE.Mesh(new THREE.CylinderGeometry(.004,.009,len,4),goreMat);
            streak.position.set(Math.sin(a)*I.radius[0]*.68,shaftLength+.035-i*.025,Math.cos(a)*I.radius[0]*.68);
            group.add(streak);
            const highlight=new THREE.Mesh(new THREE.CylinderGeometry(.003,.005,len*1.7,4),shine);
            highlight.position.set(Math.sin(a)*I.radius[0]*1.06,shaftLength-.10-i*.13,Math.cos(a)*I.radius[0]*1.06);
            group.add(highlight);
        }
    }
    group.userData = { gore, shaftLength, flashMaterial:clean?null:goreMat };
    return group;
}

// Where the stake's point is in the world now.
function tipOf (impale)
{
    return impale.stake.localToWorld(TIP.set(0, I.stakeLength, 0));
}

// The bones the limp pose bends, with their rest pose (so each frame starts from it).
function findBones (body)
{
    const bone = (name) => body?.getObjectByName(name);
    const bones = { spine: [ bone('Spine01'), bone('Spine02') ], neck: [ bone('NeckTwist01') ], head: [ bone('Head') ] };
    const rest = Object.values(bones).flat().filter(Boolean).map((b) => [ b, b.quaternion.clone() ]);
    return { ...bones, rest };
}

// ---------------------------------------------------------------- Every frame

// Moves every impaling on. `dt` is game time (0 while frozen).
export function updateImpales (scene, dt)
{
    scene.views.forEach((view) =>
    {
        if (!view.impale) return;

        const im = view.impale;
        im.t += dt;

        // The bones start from their rest pose, the animation poses them, then the limp
        // bends them further: nothing piles up from frame to frame.
        im.bones.rest.forEach(([ bone, q ]) => bone.quaternion.copy(q));
        if (im.spasm && im.spasm.time >= im.spasm.getClip().duration / 2) im.spasm.paused = true;
        view.mixer?.update(dt);

        if (im.state === 'rise') rise(scene, view, im);
        else if (im.state === 'hang') hang(scene, view, im, dt);
        else if (im.state === 'haul') { limpPose(im); haul(scene, view, im); return; }

        limpPose(im);
    });
}

function rise (scene, view, im)
{
    const k = Math.min(1, im.t / I.riseSeconds);
    im.stake.position.y = -I.startBelow + k * k * (im.stakeEnd + I.startBelow);

    if (k >= 1)
    {
        impact(scene, view, im);
        im.state = 'hang';
        im.t = 0;
    }
}

// The moment the point bursts out of him.
function impact (scene, view, im)
{
    scene.freeze(im.frenzy ? I.frenzyHitStopMs : I.hitStopMs);
    world.fx.flash = I.flash;
    world.fx.red = I.red;
    punchAt(im.exit, I.punchIn, I.punchOut, I.punchDistance, I.punchAim);
    const [ ms, strength ] = im.frenzy ? I.frenzyShake : I.shake;
    scene.cameras.main.shake(ms, strength);

    const times = (im.noble ? I.nobleTimes : 1) * (im.frenzy ? I.frenzyTimes : 1);
    spray(scene.blood, im.exit, Math.round(I.spray * times * (showBlood() ? 1 : .28)), I.sprayPower * (showBlood() ? 1 : .65), view);
    if(showBlood()) {
        exitBurst(scene.blood,im.exit,Math.round(I.exitSpray*1.65),I.exitPower*1.18);
        if(im.stake.userData.flashMaterial)im.stake.userData.flashMaterial.emissiveIntensity=2.2;
    }
    im.pool = addPool(scene.blood, im.entry.x, 0, im.entry.z, I.basePool[0]);

    // Crows burst off (and bats from stage 4), from where he is on the screen.
    const at = toScreen(tipOf(im));
    for (let i = 0; i < I.crows; i++) crowBurst(scene, at.x, Math.min(at.y, 260), DEPTH.flyers);
    if (scene.run.stage >= 4) batBurst(scene, at.x, Math.min(at.y, 260), DEPTH.flyers);

    if (scene.view3d) stumbleArmy(scene.view3d, im.noble ? 2 : 1);
    if (navigator.vibrate) try { navigator.vibrate([ 30, 20, 60 ]); } catch (error) { /* no vibration here */ }
}

// He is jerked up the stake, twitches, gushes, then goes limp.
function hang (scene, view, im, dt)
{
    const u = Math.min(1, im.t / I.liftSeconds);
    const lift = I.lift * (1 - (1 - u) ** 3);
    view.root.position.y = im.startY + lift + Math.sin(im.t * 38) * I.twitch * (1 - u);
    im.pivot.position.y = im.entry.y + lift;

    if (showBlood() && dt > 0)
    {
        im.streamIn -= dt;
        if (im.streamIn <= 0)
        {
            im.streamIn = I.streamEvery;
            const along = I.stakeLength - I.tipLength - Math.random() * I.goreGrow;
            const wet = im.stake.localToWorld(new THREE.Vector3(I.radius[0]*.5,along,I.radius[0]*.65));
            drip(scene.blood, wet, I.streamDrops, I.gushPower);
        }
        growPool(scene.blood, im.pool, I.basePool[0] + (I.basePool[1]-I.basePool[0])*Math.min(1,im.t/I.hangSeconds));
    }

    const flashMaterial=im.stake.userData.flashMaterial;
    if(flashMaterial)flashMaterial.emissiveIntensity=.18+2.02*Math.max(0,1-im.t/.16);
    const gore = im.stake.userData.gore;
    if(gore){
        gore.scale.y = Math.max(I.goreGrow*.75, Math.min(I.goreGrow, I.goreGrow*.75 + u * I.goreGrow*.25));
        gore.position.y = im.stake.userData.shaftLength - gore.scale.y / 2;
    }

    im.limp = Math.min(1, Math.max(0, (im.t - I.spasmSeconds) / I.limpSeconds));

    if (im.t >= I.hangSeconds)
    {
        im.state = 'haul';
        im.t = 0;
        im.haulStart = view.root.position.clone();
        im.haulRotation = view.root.quaternion.clone();
    }
}

// The stake tips back and is hauled off into the dark with him on it.
function haul (scene, view, im)
{
    const heap=scene.deadHeap, record=view.prisoner.pileRecord;
    const u=Math.min(1,im.t/I.haulSeconds);
    const share=juice.pile.haulShare;
    if(heap&&record)
    {
        const approach=new THREE.Vector3(heap.root.position.x*.82,im.haulStart.y,heap.root.position.z+.75);
        const k=Math.min(1,u/share),ease=k*k*(3-2*k);
        view.root.position.lerpVectors(im.haulStart,approach,ease);
        im.pivot.position.copy(im.entry).add(view.root.position.clone().sub(im.haulStart));
        im.pivot.position.y+=view.root.position.y-im.startY;
        im.pivot.quaternion.copy(im.orientation).premultiply(new THREE.Quaternion().setFromAxisAngle(AXIS,I.haulTip*ease));
        view.root.quaternion.copy(im.haulRotation).premultiply(new THREE.Quaternion().setFromAxisAngle(AXIS,I.haulTip*ease));
        if(u>=share)
        {
            if(!im.landing)
            {
                im.landing=heapLanding(heap,view.root,record);
                im.throwStart=view.root.position.clone();
                im.throwRotation=view.root.quaternion.clone();
                im.pivot.removeFromParent();
            }
            const t=Math.min(1,(u-share)/(1-share));
            view.root.position.lerpVectors(im.throwStart,im.landing.position,t);
            view.root.position.y+=Math.sin(t*Math.PI)*juice.pile.throwHeight;
            view.root.quaternion.slerpQuaternions(im.throwRotation,im.landing.quaternion,t);
            view.root.scale.setScalar(1+(juice.pile.bodyScale-1)*t);
        }
    }
    else
    {
        view.root.position.z=im.startZ-u*I.haulDistance;
    }
    if(showBlood()&&u<share&&Math.random()<I.trailChance)
        addPool(scene.blood,view.root.position.x,0,view.root.position.z+.2,.06);
    if(im.t>=I.haulSeconds+.2)
    {
        im.pivot.removeFromParent();
        // The stake is unique to this execution. Its shared wood material is disposed once.
        const materials=new Set();
        im.stake.traverse(part=>{if(part.isMesh&&!part.userData.sharedTripo){part.geometry.dispose();for(const m of [].concat(part.material))materials.add(m);}});
        for(const material of materials)material.dispose();
        if(heap&&record&&im.landing)landVictim(scene,view,record,im.landing);
        else view.root.removeFromParent();
        if(scene.views.get(view.prisoner.id)===view)scene.views.delete(view.prisoner.id);
        if(scene.view3d)addWindowStake(scene.view3d);
    }
}

// Limp: the spine sags forward, the head drops (bent on top of the animation's pose).
const BEND = new THREE.Quaternion();
const AXIS = new THREE.Vector3(1, 0, 0);
function limpPose (im)
{
    const k = im.limp;
    if (!k) return;

    const e = k * k * (3 - 2 * k);
    const bend = (bones, angle) => bones.forEach((bone) =>
    {
        if (!bone) return;
        BEND.setFromAxisAngle(AXIS, angle * e);
        bone.quaternion.multiply(BEND);
    });

    bend(im.bones.spine, I.limp.spine);
    bend(im.bones.neck, I.limp.neck);
    bend(im.bones.head, I.limp.head);
}

// ---------------------------------------------------------------- The armoured soldier

// His first hit glances off: the stake comes up short, sparks fly, and it drops back down.
export function playClang (scene, view)
{
    const root = view.root;
    const c = I.clang;
    const pivot = new THREE.Group();
    pivot.position.set(root.position.x, 0, root.position.z + I.exitForward * 2);
    const stake = makeStake(true);
    stake.position.y = -I.startBelow;
    pivot.add(stake);
    world.scene.add(pivot);

    const top = -I.startBelow + (juice.prisoner.height * I.exitHeight + I.tipOut - I.stakeLength + I.startBelow) * c.rise;
    scene.clangs = scene.clangs ?? [];
    scene.clangs.push({ pivot, stake, top, t: 0, sparked: false });
}

// Every frame: the short stakes of glancing hits rise, spark and drop away.
export function updateClangs (scene, dt)
{
    if (!scene.clangs) return;

    const c = I.clang;
    scene.clangs = scene.clangs.filter((clang) =>
    {
        clang.t += dt;
        const up = Math.min(1, clang.t / I.riseSeconds);
        const down = Math.max(0, (clang.t - I.riseSeconds) / c.dropSeconds);
        clang.stake.position.y = -I.startBelow + (clang.top + I.startBelow) * (up * up) * (1 - down);
        clang.pivot.rotation.z = down * 0.4;

        if (up >= 1 && !clang.sparked)
        {
            clang.sparked = true;
            spray(scene.sparks, tipOf({ stake: clang.stake }), c.sparks, 2.2);
            scene.cameras.main.shake(80, 0.006);
            world.fx.flash = 0.25;
        }

        if (down >= 1)
        {
            clang.pivot.removeFromParent();
            return false;
        }
        return true;
    });
}

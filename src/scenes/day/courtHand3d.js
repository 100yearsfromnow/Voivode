// First-person arms extracted from the dedicated Vlad model; nobleman is the fallback. The source
// retains the real shoulder, elbow, wrist and three joints of each finger. No rigid
// detached hand sprites: the visible mesh follows the skeleton, from below the frame.
import * as THREE from 'three';
import { makeCharacter, hasModel, loadRegisteredModels } from '../../three/models.js';
import { world } from '../../three/world.js';
import { courtGesture, gesturePose } from '../../game/courtGestures.js';
import {createVampireHands,poseVampireHand} from './vampireHands3d.js';

const fingers = ['Index', 'Mid', 'Ring', 'Pinky', 'Thumb'];
const ringOrder = ['Ring', 'Mid', 'Index', 'Pinky', 'Thumb'];
const jewelColors = { ruby: 0x9b1a2a, onyx: 0x25222d, dragon: 0x927346, skull: 0xe5d5b1, blood: 0xb82b29, iron: 0x6e777d, wolf: 0xb9bbc4, crown: 0xf1d68a, serpent: 0x4b9260 };
const geometries = new WeakMap();
const X = new THREE.Vector3(1, 0, 0);
const V = new THREE.Vector3();
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();
const Q = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const Q3 = new THREE.Quaternion();
const armName = (name, side) => name.startsWith(side + '_') && /Upperarm|Forearm|Elbow|Hand|Index|Mid|Ring|Pinky|Thumb/.test(name);

// Share the original vertex buffers and skinning attributes. Only the index buffer is
// rebuilt, once for each side, keeping every triangle predominantly weighted to that arm.
function armGeometry (mesh, side)
{
    const g = mesh.geometry;
    let sides = geometries.get(g);
    if (!sides) { sides = {}; geometries.set(g, sides); }
    if (sides[side]) return sides[side];
    const indices = g.attributes.skinIndex;
    const weights = g.attributes.skinWeight;
    const position = g.attributes.position;
    if (!indices || !weights || !g.index) return null;
    const selected = mesh.skeleton.bones.map((bone) => armName(bone.name, side));
    const mask = new Uint8Array(position.count);
    const keys = ['getX', 'getY', 'getZ', 'getW'];
    for (let i = 0; i < mask.length; i++)
    {
        let weight = 0;
        for (const key of keys) if (selected[indices[key](i)]) weight += weights[key](i);
        mask[i] = weight >= 0.5 ? 1 : 0;
    }
    const kept = [];
    for (let i = 0; i < g.index.count; i += 3)
    {
        const a = g.index.getX(i), b = g.index.getX(i + 1), c = g.index.getX(i + 2);
        if (mask[a] && mask[b] && mask[c]) kept.push(a, b, c);
    }
    if (kept.length < 300) return null;
    // Compact the arm vertex buffers as well as the index buffer. Otherwise each
    // arm uploads the full character's vertices, including the invisible torso.
    const remap = new Map();
    const vertices = [];
    const compact = kept.map(index =>
    {
        if (!remap.has(index)) { remap.set(index, vertices.length); vertices.push(index); }
        return remap.get(index);
    });
    const result = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(g.attributes))
    {
        const source = attribute.isInterleavedBufferAttribute ? attribute.data.array : attribute.array;
        const stride = attribute.isInterleavedBufferAttribute ? attribute.data.stride : attribute.itemSize;
        const offset = attribute.isInterleavedBufferAttribute ? attribute.offset : 0;
        const array = new source.constructor(vertices.length * attribute.itemSize);
        vertices.forEach((index, i) =>
        {
            for (let j = 0; j < attribute.itemSize; j++) array[i * attribute.itemSize + j] = source[index * stride + offset + j];
        });
        const copy = new THREE.BufferAttribute(array, attribute.itemSize, attribute.normalized);
        if (attribute.gpuType !== undefined) copy.gpuType = attribute.gpuType;
        result.setAttribute(name, copy);
    }
    result.setIndex(new THREE.BufferAttribute(vertices.length <= 65536 ? new Uint16Array(compact) : new Uint32Array(compact), 1));
    sides[side] = result;
    return result;
}

function arm (side, run, owned, model)
{
    const character = makeCharacter(model, 1);
    if (!character.body) return null;
    const root = character.root;
    const bone = (name) => character.body.getObjectByName(side + '_' + name);
    const shoulder = bone('Upperarm'), elbow = bone('Forearm'), wrist = bone('Hand');
    if (!shoulder || !elbow || !wrist) return null;
    let visible = 0;
    root.traverse((part) =>
    {
        if (!part.isMesh) return;
        if (!part.isSkinnedMesh) { part.visible = false; return; }
        const cut = armGeometry(part, side);
        if (!cut) { part.visible = false; return; }
        part.geometry = cut;
        part.frustumCulled = false;
        part.castShadow = false;
        part.receiveShadow = false;
        const clone = material => {
            const copy = material.clone();
            if (model !== 'vlad_vampire_upperbody' && run.stage >= 2 && copy.color) copy.color.set(run.stage >= 3 ? 0xb4bfce : 0xd6d3cd);
            owned.push(copy);
            return copy;
        };
        part.material = Array.isArray(part.material) ? part.material.map(clone) : clone(part.material);
        visible++;
    });
    if (!visible) return null;
    const digits = fingers.map((name) => [1, 2, 3].map((i) => bone(name + i)).filter(Boolean));
    if (digits.some((chain) => chain.length !== 3)) return null;

    // Claws are attached to the actual distal finger bones and inherit each joint's motion.
    if (run.stage >= 3 && model !== 'vlad_vampire_upperbody')
    {
        const black = new THREE.MeshStandardMaterial({ color: 0x201a21, roughness: 0.32, metalness: 0.12 });
        const clawGeometry = new THREE.ConeGeometry(0.004, 0.017, 7);
        owned.push(black, clawGeometry);
        digits.forEach((chain) =>
        {
            const tip = chain[2];
            const claw = new THREE.Mesh(clawGeometry, black);
            claw.position.y = Math.max(0.01, tip.position.length()) + 0.005;
            claw.position.z = 0.001;
            tip.add(claw);
        });
    }

    const first = side === 'L' ? 0 : 5;
    const count = side === 'L' ? 5 : 4;
    run.rings.slice(first, first + count).forEach((id, i) =>
    {
        const joint = bone(ringOrder[i] + '1');
        if (!joint) return;
        const gold = new THREE.MeshStandardMaterial({ color: 0xcaa35d, metalness: 0.65, roughness: 0.32 });
        const gem = new THREE.MeshStandardMaterial({ color: jewelColors[id] ?? 0xd8c38a, roughness: 0.25 });
        const bandGeometry = new THREE.TorusGeometry(0.0063, 0.0018, 6, 12);
        const gemGeometry = new THREE.OctahedronGeometry(0.004);
        owned.push(gold, gem, bandGeometry, gemGeometry);
        const band = new THREE.Mesh(bandGeometry, gold);
        band.rotation.x = Math.PI / 2;
        band.position.y = 0.006;
        joint.add(band);
        const stone = new THREE.Mesh(gemGeometry, gem);
        stone.position.set(0, 0.006, 0.0065);
        joint.add(stone);
    });

    // Capture rest transforms once; pose from them each frame to avoid accumulated rotation.
    const rest = [shoulder, elbow, wrist, ...digits.flat()].map((b) => [b, b.quaternion.clone()]);
    // Normalize arm length rather than body height: the transformed model is an upper body.
    root.updateMatrixWorld(true);
    const upper = shoulder.getWorldPosition(new THREE.Vector3()).distanceTo(elbow.getWorldPosition(new THREE.Vector3()));
    const lower = elbow.getWorldPosition(new THREE.Vector3()).distanceTo(wrist.getWorldPosition(new THREE.Vector3()));
    const length = upper + lower;
    root.scale.setScalar(length > 0.001 ? THREE.MathUtils.clamp(207 / length, 300, 1000) : 670);
    root.updateMatrixWorld(true);
    shoulder.getWorldPosition(V);
    const left = side === 'L';
    root.position.add(new THREE.Vector3(left ? 29 : 331, -53, 10).sub(V));
    root.updateMatrixWorld(true);
    return { root, shoulder, elbow, wrist, digits, rest, left };
}

// Rotate a joint so its child points at a world-space target, preserving the rig's
// original bind rotations rather than assuming that every joint starts at zero.
function aim (joint, child, target)
{
    joint.getWorldPosition(A);
    child.getWorldPosition(B);
    B.sub(A).normalize();
    C.copy(target).sub(A).normalize();
    Q.setFromUnitVectors(B, C);
    joint.getWorldQuaternion(Q2);
    Q.multiply(Q2);
    joint.parent.getWorldQuaternion(Q3).invert();
    joint.quaternion.copy(Q3.multiply(Q));
    joint.updateWorldMatrix(false, true);
}

function orientPalm (arm, reach, roll = 0)
{
    const mid = arm.digits[1][0];
    arm.wrist.getWorldPosition(V);
    aim(arm.wrist, mid, new THREE.Vector3(V.x + (arm.left ? 1 : -1) * (15 + 10 * reach), V.y + 80, V.z - 6));
    // Roll the palm so the index finger is on the inner side of each hand.
    arm.wrist.getWorldPosition(A);
    mid.getWorldPosition(B).sub(A).normalize();
    arm.digits[0][0].getWorldPosition(A);
    arm.digits[3][0].getWorldPosition(C);
    A.sub(C).addScaledVector(B, -A.dot(B)).normalize();
    C.set(arm.left ? 1 : -1, 0, 0).addScaledVector(B, -(arm.left ? 1 : -1) * B.x).normalize();
    V.crossVectors(A, C);
    const angle = Math.atan2(B.dot(V), A.dot(C)) + roll * (arm.left ? 1 : -1);
    Q.setFromAxisAngle(B, angle);
    arm.wrist.getWorldQuaternion(Q2);
    Q.multiply(Q2);
    arm.wrist.parent.getWorldQuaternion(Q3).invert();
    arm.wrist.quaternion.copy(Q3.multiply(Q));
    arm.wrist.updateWorldMatrix(false, true);
}

function pose (arm, reach, time, stage, gesture = null)
{
    for (const [bone, rest] of arm.rest) bone.quaternion.copy(rest);
    arm.root.updateMatrixWorld(true);
    const side = arm.left ? 1 : -1;
    const idle = Math.sin(time * 2.0 + (arm.left ? 0 : 1.1)) * 1.2;
    const action = gesturePose(gesture, arm.left);
    const r = Math.max(arm.left ? reach * 0.2 : reach, action.reach);
    const x = arm.left ? 29 : 331;
    aim(arm.shoulder, arm.elbow, new THREE.Vector3(x - side * 8, 25, 16));
    aim(arm.elbow, arm.wrist, new THREE.Vector3(x + side * (32 + 28 * r + action.inward), 109 + 29 * r + idle + action.lift, 20 - 12 * r));
    orientPalm(arm, r, action.roll);
    // Flex the finger joints in sequence. Palm width supplies a consistent global bend
    // axis even when the original Tripo finger bind rotations differ left and right.
    arm.digits.forEach((chain, i) =>
    {
        const curl = (stage >= 3 ? 0.26 : 0.14) + (1 - r) * 0.13 + Math.sin(time * 2.1 + i * 0.55) * 0.025 + action.curl;
        chain.forEach((bone, j) =>
        {
            bone.getWorldQuaternion(Q2).invert();
            A.copy(X).applyQuaternion(Q2);
            Q.setFromAxisAngle(A, -curl * (j === 0 ? 0.65 : 0.85) * (i === 4 ? 0.55 : 1));
            bone.quaternion.multiply(Q);
            bone.updateWorldMatrix(false, true);
        });
    });
}

export function removeCourtHand (scene)
{
    const old = scene.courtHand;
    if (old)
    {
        old.root.removeFromParent();
        old.owned.forEach((item) => item.dispose());
        old.skins?.forEach(s=>s.dispose());
        scene.courtHand = null;
    }
    if (scene.leftHand?.active) scene.leftHand.setVisible(true);
    if (scene.rightHand?.active) scene.rightHand.setVisible(true);
    if (scene.handRings?.active) scene.handRings.setVisible(true);
}

export function refreshCourtHand (scene)
{
    removeCourtHand(scene);
    if (scene.dying) return;
    // A transformed player must never be permanently stuck with the human fallback
    // after an interrupted download. Recover asynchronously without blocking input.
    if(scene.run.stage>=2&&!hasModel('vampire_hands')&&!scene.vampireHandLoad){
        const generation=scene.run;
        const load=loadRegisteredModels(['vampire_hands']);
        scene.vampireHandLoad=load;
        load.then(()=>{
            if(scene.vampireHandLoad!==load)return;
            scene.vampireHandLoad=null;
            if(scene.sys.isActive()&&scene.run===generation&&!scene.dying&&scene.run.stage>=2&&hasModel('vampire_hands')&&scene.courtHand?.model!=='vampire_hands'){
                const visible=scene.courtHand?.root.visible??scene.leftHand?.visible??true;
                refreshCourtHand(scene);
                if(scene.courtHand)scene.courtHand.root.visible=visible;
            }
        });
    }
    const owned = [],skins=[];
    try
    {
        // Use both arms from the same hero mesh and rig; never mix costumes.
        let left, right, model, mode;
        if(scene.run.stage>=2){
            try{const vampire=createVampireHands(scene.run,owned,skins);if(vampire)({left,right,model,mode}=vampire);}
            catch(error){console.warn('Dedicated vampire hand rig unavailable',error);}
            if(!model){owned.splice(0).forEach(o=>o.dispose());skins.splice(0).forEach(s=>s.dispose());}
        }
        const candidates = scene.run.stage >= 2 ? ['vlad_vampire_upperbody', 'vlad_dracula_fullbody', 'nobleman'] : ['vlad_dracula_fullbody', 'nobleman'];
        for (const name of model?[]:candidates)
        {
            try
            {
                left = arm('L', scene.run, owned, name);
                right = arm('R', scene.run, owned, name);
                if (left && right) { model = name; break; }
            }
            catch (error)
            {
                console.warn(`Court arm rig ${name} failed; trying fallback.`, error);
            }
            owned.splice(0).forEach(item => item.dispose());
            left = right = null;
        }
        if (!model) return;
        const root = new THREE.Group();
        const warm = new THREE.DirectionalLight(0xffdab5, 2.3);
        warm.position.set(-100, 150, 220);
        const rim = new THREE.DirectionalLight(0xb7c9ff, 1.1);
        rim.position.set(100, 60, -120);
        root.add(left.root, right.root, new THREE.AmbientLight(0xe2d4c9, 1.4), warm, rim);
        if(mode==='vampire'){poseVampireHand(left,0,0);poseVampireHand(right,0,0);}
        else{pose(left, 0, 0, scene.run.stage);pose(right, 0, 0, scene.run.stage);}
        world.foreground.add(root);
        scene.courtHand = { root, owned, skins, left, right, model, mode, reach: 0, time: 0, stage:scene.run.stage };
        scene.leftHand?.setVisible(false);
        scene.rightHand?.setVisible(false);
        scene.handRings?.setVisible(false);
    }
    catch (error)
    {
        owned.forEach((item) => item.dispose());skins.forEach(s=>s.dispose());
        console.warn('Articulated court arms unavailable; using the illustrated fallback.', error);
    }
}

export function playCourtGesture (scene, kind, x)
{
    if (scene.courtHand) scene.courtHand.gesture = courtGesture(kind, x);
}

export function updateCourtHand (scene, dt)
{
    // Reconcile real run state, including ring screens and scene re-entry.
    if(scene.run?.stage>=2&&scene.courtHand?.mode!=='vampire'&&hasModel('vampire_hands')&&!scene.vampireRigAttempted&&world.visible&&!scene.dying){
        scene.vampireRigAttempted=true;
        const visible=scene.courtHand?.root.visible??scene.leftHand?.visible??true;
        refreshCourtHand(scene);if(scene.courtHand)scene.courtHand.root.visible=visible;
    }
    const view = scene.courtHand;
    if (!view) return;
    if (scene.dying) { removeCourtHand(scene); return; }
    view.time += dt;
    const target = scene.handReaching ? 1 : 0;
    view.reach += (target - view.reach) * (1 - Math.exp(-dt * 16));
    if (view.gesture)
    {
        view.gesture.time += dt;
        if (view.gesture.time >= view.gesture.duration) view.gesture = null;
    }
    if(view.mode==='vampire'){
        poseVampireHand(view.left,view.reach,view.time,view.gesture);
        poseVampireHand(view.right,view.reach,view.time,view.gesture);
    }else{
        pose(view.left, view.reach, view.time, scene.run.stage, view.gesture);
        pose(view.right, view.reach, view.time, scene.run.stage, view.gesture);
    }
}

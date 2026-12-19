// First-person arms extracted from the dedicated Vlad model; nobleman is the fallback. The source
// retains the real shoulder, elbow, wrist and three joints of each finger. No rigid
// detached hand sprites: the visible mesh follows the skeleton, from below the frame.
import * as THREE from 'three';
import { makeCharacter, hasModel, loadRegisteredModels } from '../../three/models.js';
import { world } from '../../three/world.js';
import { courtGesture, gesturePose } from '../../game/courtGestures.js';
import { createVampireHands, poseVampireHand, vampirePoints, vampireBones } from './vampireHands3d.js';
import { deskFor, newRest, stepRest, restPlace, keepClear, makeShadow, placeShadow } from './handRest.js';
import { pose, armBones } from './ownArmPose.js';
import juice from '../../data/juice.json';

const H = juice.hands;
const fingers = ['Index', 'Mid', 'Ring', 'Pinky', 'Thumb'];
const ringOrder = ['Ring', 'Mid', 'Index', 'Pinky', 'Thumb'];
const jewelColors = { ruby: 0x9b1a2a, onyx: 0x25222d, dragon: 0x927346, skull: 0xe5d5b1, blood: 0xb82b29, iron: 0x6e777d, wolf: 0xb9bbc4, crown: 0xf1d68a, serpent: 0x4b9260 };
const geometries = new WeakMap();
const V = new THREE.Vector3();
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
        // Sizes in the model's own units (juice.json "hands" "own" "ring").
        const R = H.own.ring;
        const bandGeometry = new THREE.TorusGeometry(R.band, R.thick, 6, 12);
        const gemGeometry = new THREE.OctahedronGeometry(R.gem);
        owned.push(gold, gem, bandGeometry, gemGeometry);
        const band = new THREE.Mesh(bandGeometry, gold);
        band.rotation.x = Math.PI / 2;
        band.position.y = R.along;
        joint.add(band);
        const stone = new THREE.Mesh(gemGeometry, gem);
        stone.position.set(0, R.along, R.gemOut);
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
    // The shoulder sits below the bottom corner of the screen (juice.json "hands" "own").
    const at = H.own.shoulder;
    root.position.add(new THREE.Vector3(left ? at[0] : 360 - at[0], at[1], at[2]).sub(V));
    root.updateMatrixWorld(true);
    // The bone lengths again, now in game pixels, for the two-bone reach.
    const at1 = shoulder.getWorldPosition(new THREE.Vector3()), at2 = elbow.getWorldPosition(new THREE.Vector3()), at3 = wrist.getWorldPosition(new THREE.Vector3());
    return { root, home: root.position.clone(), shoulder, elbow, wrist, digits, rest, left, upper: at1.distanceTo(at2), lower: at2.distanceTo(at3) };
}

// Lays one hand of either set on the desk this frame, then nudges it clear of the
// prisoners and the desk things. Returns where its wrist is (for its shadow).
function layHand (view, hand, rest, dt)
{
    const vampire = view.mode === 'vampire';
    const set = vampire ? H.claws : H.own;
    const action = gesturePose(view.gesture, hand.left);
    const reach = hand.left ? 0 : view.reach;
    // A hand coming back down onto the wood presses: fingers flatten, the desk jolts.
    if (stepRest(rest, dt, action.lift) && view.scene) pressDesk(view.scene);
    const place = restPlace(view.desk, rest, set, action, reach, view.time);
    const put = () => vampire ? poseVampireHand(hand, place) : pose(hand, place);
    put();
    const shift = keepClear(view.desk, hand.left, vampire ? vampirePoints(hand) : armBones(hand).flat());
    if (shift.x || shift.y)
    {
        place.wrist.x += shift.x;
        place.wrist.y += shift.y;
        put();
    }
    return place;
}

// The 1-pixel jolt of the desk under a hand landing on it (only the 3D hall moves: the
// hands stay where they are, so they seem to press it). Never cuts short a bigger shake.
function pressDesk (scene)
{
    const P = H.press;
    scene.cameras?.main?.shake(P.shakeMs, { x: 0, y: P.shakePx / 640 });
}

// Each hand's contact shadow, from the rest pose it was just put in (Day only: the ring
// and end screens have no desk under the hands).
function addShadows (view, owned)
{
    if (!view.scene.hall) return;
    view.shadows = [ view.left, view.right ].map((hand, i) =>
    {
        const place = layHand(view, hand, view.rests[i], 0);
        const bones = view.mode === 'vampire' ? vampireBones(hand) : armBones(hand);
        const shadow = makeShadow(place.wrist, bones, owned);
        view.root.add(shadow);
        return shadow;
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
        const view = { scene, root, owned, skins, left, right, model, mode, reach: 0, time: 0, stage: scene.run.stage,
            desk: deskFor(scene), rests: [ newRest(true), newRest(false) ], shadows: [] };
        // The shadows are measured from the hands at rest, then the hands start their intro.
        view.time = 99;
        addShadows(view, owned);
        view.time = 0;
        view.rests = [ newRest(true), newRest(false) ];
        updateCourtHand(scene, 0, view);
        world.foreground.add(root);
        scene.courtHand = view;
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

// Every frame: the gesture and the held finger move on, then both hands are laid on the
// desk (or lifted off it) and their shadows put under them. `view` is for the first pose.
export function updateCourtHand (scene, dt, view = scene.courtHand)
{
    // Reconcile real run state, including ring screens and scene re-entry.
    if(view===scene.courtHand&&scene.run?.stage>=2&&scene.courtHand?.mode!=='vampire'&&hasModel('vampire_hands')&&!scene.vampireRigAttempted&&world.visible&&!scene.dying){
        scene.vampireRigAttempted=true;
        const visible=scene.courtHand?.root.visible??scene.leftHand?.visible??true;
        refreshCourtHand(scene);if(scene.courtHand)scene.courtHand.root.visible=visible;
        view=scene.courtHand;
    }
    if (!view) return;
    if (scene.dying) { removeCourtHand(scene); return; }
    view.time += dt;
    const target = scene.handReaching ? 1 : 0;
    view.reach += (target - view.reach) * (1 - Math.exp(-dt * H.reach.speed));
    if (view.gesture)
    {
        view.gesture.time += dt;
        if (view.gesture.time >= view.gesture.duration) view.gesture = null;
    }
    [ view.left, view.right ].forEach((hand, i) =>
    {
        const place = layHand(view, hand, view.rests[i], dt);
        // The shadow stays on the wood under the hand: where the wrist would be unlifted.
        const onDesk = place.wrist.clone().addScaledVector(place.N, -place.lift);
        placeShadow(view.shadows[i], onDesk, place.lift);
    });
}

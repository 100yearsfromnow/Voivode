// The 3D models: loading every GLB in public/models once, and making copies of them.
//
// Which files to load is a list of file names in src/data/cast.json "models":
// "characters" (skinned, with the animations kneel_beg, impaled_spasm, flee, slash) and
// "props" (still objects). A new model only needs its file in public/models and its name in
// that list. Each prisoner type in cast.json "types" says which character it uses ("model");
// a name that isn't loaded falls back to "fallback" (so a type can name a model that will
// arrive later).
//
// The files are meshopt-compressed with WebP textures, so the loader gets the meshopt decoder.
import * as THREE from 'three';
import {fitLongY} from './stakeAxis.js';
import {inPlaceClip} from './inPlaceClip.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import cast from '../data/cast.json';
import juice from '../data/juice.json';
import {isPlayerOnlyModel,npcCharacterNames,selectPrisonerModel} from '../game/castModels.js';

const loaded = new Map();     // file name -> { scene, clips }
const pending = new Map();
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const { folder, characters, props, heroes = [] } = cast.models;
const registered=new Set([...characters,...props,...heroes]);
const npcCharacters=npcCharacterNames(cast);
const armFallback='nobleman';
export function hasModel(name){return loaded.has(name);}
// Preserve the native axes and bind pose for bespoke first-person rigs.
export function makeModelInstance(name){const model=loaded.get(name);return model?SkeletonUtils.clone(model.scene):null;}
export function loadRegisteredModels(names){return loadModels(names.filter(name=>registered.has(name)));}

// Cache in-flight promises, so parallel scene requests never fetch a model twice.
function loadModel(name)
{
    if (loaded.has(name)) return Promise.resolve();
    if (pending.has(name)) return pending.get(name);
    const job=loader.loadAsync(`${import.meta.env.BASE_URL}${folder}/${name}.glb`).then(gltf=>{
        makeRetro(gltf.scene);
        const clips=Object.fromEntries(gltf.animations.map(clip=>[clip.name,clip]));
        const base=name.replace(/^lod\//,'');
        const legacy=cast.models.legacy?.[base];
        if(legacy) Object.entries(legacy.clips).forEach(([alias,original])=>{if(clips[original])clips[alias]=clips[original];});
        // Apply only to court locomotion/idle; attack and impale clips stay intact.
        for(const key of ['walk','flee','kneel_beg'])if(clips[key])clips[key]=inPlaceClip(gltf.scene,clips[key]);
        const height=legacy?.normalize||heroes.includes(base)||cast.models.normalize?.includes(base)?Math.max(.001,new THREE.Box3().setFromObject(gltf.scene,true).getSize(new THREE.Vector3()).y):1;
        loaded.set(name,{scene:gltf.scene,clips,height});
    }).catch(error=>console.warn('Model '+name+' did not load',error)).finally(()=>pending.delete(name));
    pending.set(name,job);
    return job;
}
// Bound fetch and decode concurrency globally, including overlapping scene requests.
let activeLoads=0;const queue=[];
function scheduledLoad(name){
    if(loaded.has(name))return Promise.resolve();
    return new Promise(resolve=>{queue.push({name,resolve});pump();});
}
function pump(){
    while(activeLoads<3&&queue.length){
        const {name,resolve}=queue.shift();activeLoads++;
        loadModel(name).finally(()=>{activeLoads--;resolve();pump();});
    }
}
export function loadModels(names=[]) { return Promise.all([...new Set(names)].map(scheduledLoad)); }
export function modelsReady() { return npcCharacters.some(name=>loaded.has(name)); }
export function whenModelsReady(fn) { loadModels([...characters,...props,...heroes]).then(fn); }

const distantProps=["window","throne","pillar","banner","candelabra","brazier","cage","sconce","chains"];
const lodNames=[...npcCharacters,'janissary',...distantProps].map(n=>'lod/'+n);
export function loadCrowdLods(){return loadModels(lodNames);}
export function makeLodCharacter(name,height){
    const fallback='lod/'+cast.models.fallback.male;
    const wanted=isPlayerOnlyModel(cast,name)?fallback:'lod/'+name;
    return makeCharacter(loaded.has(wanted)?wanted:loaded.has(fallback)?fallback:selectPrisonerModel(cast,null,n=>loaded.has(n)),height);
}
const hallProps=['window','throne','pillar','banner','candelabra','brazier','cage','coins','quill_scroll'];
export async function loadCourtModels(run)
{
    // Story encounters are known before dawn. Always load two fallback rigs too.
    const {caseFor}=await import('../game/campaign.js');
    const first=Array.from({length:3},(_,i)=>caseFor(run,i)?.type).map(type=>selectPrisonerModel(cast,type,()=>false)).filter(Boolean);
    // Use the already-generated lightweight hall meshes first; full background
    // meshes are unnecessary when their LOD is present.
    const requiredLods=[...distantProps,'char_e',...first,cast.models.fallback.male,cast.models.fallback.female,...(run.deadPile?.recent??[]).map(p=>selectPrisonerModel(cast,p.typeId,()=>false)).filter(Boolean)].map(n=>'lod/'+n);
    await Promise.all([loadModels([...heroes,armFallback,...hallProps.filter(n=>!distantProps.includes(n)),...first,cast.models.fallback.male,cast.models.fallback.female,...requiredLods]),loadRegisteredModels(['stake_bloody','stake_clean','skull_pile','desk','chalice','hourglass','vampire_hands'])]);
    if(!modelsReady()) throw new Error('No court character could be loaded');
}
// Two downloads at a time, after the first court is visible. End-only props are deferred.
let stream=null;
export function streamCourtModels()
{
    if(!stream) stream=(async()=>{for(let i=0;i<npcCharacters.length;i+=2){const names=npcCharacters.slice(i,i+2);await loadModels([...names,...names.map(n=>'lod/'+n)]);}})().finally(()=>{stream=null;});
    return stream;
}
export function loadSunsetModels(){return Promise.all([loadCrowdLods(),loadModels([...heroes,armFallback,cast.models.fallback.male,'char_e','char_h','char_i','char_d',cast.types.thief.model,cast.types.boyar.model]),loadRegisteredModels(['skull_pile','crow','bat','horse','wolf','tent','ladder','skull_stake','vampire_hands'])]);}
export function loadEndingModels(){return Promise.all([loadSunsetModels(),loadModels(['gate','severed_head','block_axe']),loadRegisteredModels(['janissary'])]);}

// While a day is played, fetch what the sunset and the ending will need, after the court's
// own prisoners, so the screen never waits on a download when the day ends (on a phone's
// mobile data that wait looked like a frozen game). Safe to call every day: loaded models
// are skipped.
export function prefetchLaterModels(){return streamCourtModels().then(loadSunsetModels).then(loadEndingModels).catch(console.warn);}

// Waits for `job` (models loading), but never longer than `ms`: the scene then goes on with
// whatever has arrived. A model that isn't there yet simply isn't drawn (makeCharacter gives
// an empty figure), which is far better than a screen that seems frozen.
export function atMost(job,ms){return Promise.race([job,new Promise(resolve=>setTimeout(resolve,ms))]);}

// Textures with hard pixels (no smoothing) and matte surfaces: the retro look.
function makeRetro (root)
{
    root.traverse((part) =>
    {
        if (!part.isMesh) return;

        part.castShadow = true;
        part.receiveShadow = true;
        const material = part.material;
        if (material.map)
        {
            material.map.magFilter = THREE.LinearFilter;
            material.map.minFilter = THREE.LinearMipmapLinearFilter;
        }
        material.roughness = 0.85;
        material.metalness = 0;
    });
}

// Recolour only saturated crimson textile pixels, preserving skin, gold embroidery,
// leather, shadows and all the sculpted detail. Cache each look across the whole game.
const clothMaterials = new WeakMap();
function clothMaterial (material, tint)
{
    if (!material?.map?.image || !tint) return material;
    let cache = clothMaterials.get(material);
    if (!cache) { cache = new Map(); clothMaterials.set(material, cache); }
    if (cache.has(tint)) return cache.get(tint);

    try
    {
        const base = material.map;
        const image = base.image;
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(image, 0, 0);
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = pixels.data;
        const target = [1, 3, 5].map((i) => parseInt(tint.slice(i, i + 2), 16));
        const peak = Math.max(...target, 1);
        for (let i = 0; i < data.length; i += 4)
        {
            const r = data[i], g = data[i + 1], b = data[i + 2];
            if (r < 32 || g > r * 0.48 || b > r * 0.67) continue;
            const blend = Math.min(1, (r - g * 2) / 24, (r - b * 1.4) / 24);
            const light = r / peak;
            for (let channel = 0; channel < 3; channel++)
                data[i + channel] = Math.round(data[i + channel] * (1 - blend) + Math.min(255, target[channel] * light) * blend);
        }
        ctx.putImageData(pixels, 0, 0);
        const map = new THREE.CanvasTexture(canvas);
        map.colorSpace = base.colorSpace;
        map.flipY = base.flipY;
        map.magFilter = base.magFilter;
        map.minFilter = base.minFilter;
        map.wrapS = base.wrapS;
        map.wrapT = base.wrapT;
        map.channel = base.channel;
        map.offset.copy(base.offset);
        map.repeat.copy(base.repeat);
        map.center.copy(base.center);
        map.rotation = base.rotation;
        map.needsUpdate = true;
        const result = material.clone();
        result.map = map;
        cache.set(tint, result);
        return result;
    }
    catch (error)
    {
        console.warn('Could not recolour character cloth', error);
        cache.set(tint, material);
        return material;
    }
}

export function applyCharacterCloth (body, typeId, seed)
{
    const choices = cast.types[typeId]?.clothTints;
    if (!body || !choices?.length) return;
    const tint = choices[seed % choices.length];
    body.traverse((part) =>
    {
        if (!part.isMesh) return;
        part.material = Array.isArray(part.material)
            ? part.material.map((m) => clothMaterial(m, tint))
            : clothMaterial(part.material, tint);
    });
}

// The character model for a prisoner type (cast.json types.<id>.model, or the fallback).
export function modelForType (typeId)
{
    return selectPrisonerModel(cast,typeId,name=>loaded.has(name));
}

// The animations of the character a prisoner type uses.
export function clipsOf (typeId)
{
    return loaded.get(modelForType(typeId))?.clips ?? {};
}

// A new copy of a character, standing `height` metres tall, facing the camera (+z).
// Returns { root, body, mixer, clips }: move `root`; `body` is the model inside it (the
// models face +x, so it is turned a quarter round); `mixer` plays its animations.
// Each copy has its own skeleton (SkeletonUtils.clone) but shares the mesh and textures.
export function makeCharacter (name, height)
{
    // Hero meshes can only be instantiated via makeModelInstance, not the NPC path.
    if(isPlayerOnlyModel(cast,name))name=selectPrisonerModel(cast,null,n=>loaded.has(n));
    const model = loaded.get(name);
    const root = new THREE.Group();

    if (!model)
    {
        return { root, body: null, mixer: null, clips: {} };
    }

    const body = SkeletonUtils.clone(model.scene);
    // Skinned: its box moves with the pose, so never cull it. No shadow: the shadows are drawn
    // once per shot (src/three/world.js), and skinning each prisoner twice would cost too much.
    body.traverse((part) => { if (part.isMesh) { part.frustumCulled = false; part.castShadow = false; } });
    body.scale.setScalar(height / model.height); // legacy models are measured on load
    body.rotation.y = -Math.PI / 2;     // the models face +x; turn them to face the camera
    root.add(body);

    return { root, body, mixer: new THREE.AnimationMixer(body), clips: model.clips };
}

// A new copy of a prop, scaled so its tallest side is `size` metres, standing on its base,
// turned to face the camera (the models face +x). Shares the mesh and textures.
export function makeProp (name, size = 1)
{
    const model = (distantProps.includes(name)?loaded.get('lod/'+name):null)??loaded.get(name);
    const root = new THREE.Group();

    if (!model)
    {
        return root;
    }

    const copy = SkeletonUtils.clone(model.scene);
    copy.scale.setScalar(size);
    copy.rotation.y = -Math.PI / 2;
    root.add(copy);
    return root;
}

// New Tripo props do not necessarily share the old assets' unit scale. Fit their
// actual bounds without altering the shared cached scene, and keep the base at y=0.
// Axis 'y' is for tall props; 'x' is for the title logo; 'longY' aligns a stake.
export function makeFittedProp(name,size=1,axis='max')
{
    const root=makeProp(name,1);
    if(!root.children.length)return root;
    const body=root.children[0];
    if(axis==='longY')return fitLongY(root,size);
    const box=new THREE.Box3().setFromObject(root,true);
    const s=box.getSize(new THREE.Vector3()),c=box.getCenter(new THREE.Vector3());
    const length=axis==='x'?s.x:axis==='y'||axis==='longY'?s.y:Math.max(s.x,s.y,s.z);
    if(!Number.isFinite(length)||length<.00001){root.clear();return root;}
    body.position.sub(new THREE.Vector3(c.x,box.min.y,c.z));
    root.scale.setScalar(size/length);
    return root;
}

// How tall a character really stands in one frame of an animation (`time` seconds into
// `clipName`), measured from the drawn mesh, when made `height` metres tall. Poses differ
// (one kneels in her spasm, another stands), and Tripo's bones sit away from the drawn mesh,
// so the stake is aimed from this, never from bones. Worked out once per model and kept.
const posed = new Map();
export function posedHeight (name, clipName, time, height)
{
    const key = `${name}:${clipName}:${time.toFixed(2)}:${height}`;
    if (posed.has(key)) return posed.get(key);

    const character = makeCharacter(name, height);
    let tall = height;

    if (character.mixer && character.clips[clipName])
    {
        character.mixer.clipAction(character.clips[clipName]).play();
        character.mixer.update(time);
        character.root.updateMatrixWorld(true);
        tall = new THREE.Box3().setFromObject(character.root, true).max.y;
    }

    posed.set(key, tall);
    return tall;
}

// Where his pelvis and his mouth are in one frame of an animation, measured from the drawn
// mesh like posedHeight (never from bones), relative to his feet (his root at 0, 0, 0, facing
// the camera on +z). The stake is aimed from under his pelvis, up through him, out of his mouth.
// `height` is how tall he stands. Worked out once per model and pose and kept.
const shapes = new Map();
export function posedShape (name, clipName, time, height)
{
    const key = `${name}:${clipName}:${time.toFixed(2)}:${height}`;
    if (shapes.has(key)) return shapes.get(key);

    const character = makeCharacter(name, height);
    if (character.mixer && character.clips[clipName])
    {
        character.mixer.clipAction(character.clips[clipName]).play();
        character.mixer.update(time);
    }
    character.root.updateMatrixWorld(true);

    // A sample of the posed (skinned) points of the mesh: a few thousand are plenty.
    const points = [];
    const v = new THREE.Vector3();
    character.root.traverse((part) =>
    {
        if (!part.isMesh) return;
        const count = part.geometry.attributes.position.count;
        const step = Math.max(1, Math.floor(count / 8000));
        for (let i = 0; i < count; i += step)
        {
            part.getVertexPosition(i, v);
            v.applyMatrix4(part.matrixWorld);
            points.push(v.clone());
        }
    });

    // Only a real measurement is kept: a model still loading is measured again next time.
    if (!points.length) return fallbackShape(height);
    const shape = measureShape(points, height, name);
    shapes.set(key, shape);
    return shape;
}

// The numbers posedShape returns, from the posed points (see juice.json "impale" "body").
function measureShape (points, height, name)
{
    const B = juice.impale.body;
    const tall = Math.max(...points.map((p) => p.y));
    const mean = (list, axis) => list.reduce((sum, p) => sum + p[axis], 0) / Math.max(1, list.length);

    // The head: everything near the top. Its middle (x) is where the stake comes out.
    const head = points.filter((p) => p.y > tall - B.headBand * height);
    const headX = mean(head, 'x');
    // How high his mouth is, as a part of his posed height, read off each model once (a hat, a
    // turban or a hood would fool any rule based on the top of his head); its front (the lips,
    // or his beard) is the furthest-forward point of the mesh at that height.
    const mouthY = tall * (B.mouth[name] ?? B.mouth.default);
    const face = points.filter((p) => Math.abs(p.y - mouthY) < B.mouthBand * height && Math.abs(p.x - headX) < B.faceWidth * height);
    const mouthZ = face.length ? Math.max(...face.map((p) => p.z)) : mean(head, 'z') + B.faceWidth * height;

    // The neck: the middle of the body a little under the mouth. The stake runs up the middle of
    // him to here, and his head is thrown back onto it (src/scenes/day/impale3d.js).
    const neckY = mouthY - B.neckBelowMouth * height;
    const neck = points.filter((p) => Math.abs(p.y - neckY) < B.mouthBand * height && Math.abs(p.x - headX) < 2 * B.faceWidth * height);

    // The pelvis: the middle of the body at seat height.
    const seatY = tall * B.seat;
    const seat = points.filter((p) => Math.abs(p.y - seatY) < B.seatBand * height && Math.abs(p.x - headX) < B.hipsWidth * height);

    return {
        tall,
        mouth: { x: headX, y: mouthY, z: mouthZ },
        neck: { x: headX, y: neckY, z: neck.length ? mean(neck, 'z') : mouthZ - B.faceWidth * height },
        pelvis: { x: seat.length ? mean(seat, 'x') : headX, y: seatY, z: seat.length ? mean(seat, 'z') : 0 }
    };
}

// When a model has not loaded: a body of the usual proportions.
function fallbackShape (height)
{
    const B = juice.impale.body;
    return {
        tall: height,
        mouth: { x: 0, y: height * B.mouth.default, z: B.faceWidth * height },
        neck: { x: 0, y: height * (B.mouth.default - B.neckBelowMouth), z: 0 },
        pelvis: { x: 0, y: height * B.seat, z: 0 }
    };
}

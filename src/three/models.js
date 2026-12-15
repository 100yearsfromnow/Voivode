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
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import cast from '../data/cast.json';

const loaded = new Map();     // file name -> { scene, clips }
let ready = null;             // a promise: every model loaded

// Starts loading every model (once). Returns a promise that ends when all are in.
// A file that fails to load is skipped (a warning in the console), never a crash.
export function loadModels ()
{
    if (ready) return ready;

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    const { folder, characters, props } = cast.models;
    const names = [ ...characters, ...props ];

    ready = Promise.all(names.map((name) =>
        loader.loadAsync(`${folder}/${name}.glb`)
            .then((gltf) =>
            {
                makeRetro(gltf.scene);
                const clips = {};
                gltf.animations.forEach((clip) => { clips[clip.name] = clip; });
                const legacy = cast.models.legacy?.[name];
                if (legacy)
                {
                    Object.entries(legacy.clips).forEach(([current, original]) =>
                    {
                        if (clips[original]) clips[current] = clips[original];
                    });
                }
                let height = 1;
                if (legacy?.normalize)
                {
                    const box = new THREE.Box3().setFromObject(gltf.scene, true);
                    height = Math.max(0.001, box.max.y - box.min.y);
                }
                loaded.set(name, { scene: gltf.scene, clips, height });
            })
            .catch((error) => console.warn(`Model ${name} did not load`, error))
    ));

    return ready;
}

// True once every model has loaded (or failed).
export function modelsReady ()
{
    return Boolean(ready) && loaded.size > 0;
}

// Calls `fn` once the models are in (at once if they already are).
export function whenModelsReady (fn)
{
    loadModels().then(fn);
}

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
            material.map.magFilter = THREE.NearestFilter;
            material.map.minFilter = THREE.NearestMipmapNearestFilter;
        }
        material.roughness = 0.85;
        material.metalness = 0;
    });
}

// The character model for a prisoner type (cast.json types.<id>.model, or the fallback).
export function modelForType (typeId)
{
    const wanted = cast.types[typeId]?.model;
    if (wanted && loaded.has(wanted)) return wanted;

    const fallback = cast.models.fallback;
    return cast.types[typeId]?.female ? fallback.female : fallback.male;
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
    const model = loaded.get(name);
    const root = new THREE.Group();

    if (!model)
    {
        return root;
    }

    const copy = model.scene.clone();
    copy.scale.setScalar(size);
    copy.rotation.y = -Math.PI / 2;
    root.add(copy);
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

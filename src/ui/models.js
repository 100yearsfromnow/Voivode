// The 3D character models: loading them, and reading what is inside.
// The models live in public/models as GLB files (one file per character or prop).
// Which characters to load is a list of file names in src/data/cast.json "models",
// so a new character only needs its file in public/models and its name in that list.
//
// Phaser does not draw 3D models by itself, so for now each file is loaded as raw bytes
// (a "binary" file) and kept in Phaser's cache. Whatever draws them later reads them from there.
import cast from '../data/cast.json';

// The cache key of a model, for example 'model_nobleman'.
export function modelKey (name)
{
    return `model_${name}`;
}

// Asks Phaser to load every character model. Call it from a scene's preload().
export function loadModels (scene)
{
    const { folder, characters } = cast.models;

    characters.forEach((name) =>
    {
        scene.load.binary(modelKey(name), `${folder}/${name}.glb`);
    });
}

// The raw bytes of a loaded model (an ArrayBuffer), or undefined if it did not load.
export function modelBytes (scene, name)
{
    return scene.cache.binary.get(modelKey(name));
}

// Reads the description inside a GLB file: its first part is plain JSON (the glTF),
// which names the meshes, the skeleton and the animations.
// A GLB starts with 12 bytes (the word 'glTF', a version, a length), then the JSON part:
// 4 bytes for its length, 4 for its kind, then the JSON text itself.
export function readModelJson (bytes)
{
    const view = new DataView(bytes);
    const jsonLength = view.getUint32(12, true);
    const text = new TextDecoder().decode(new Uint8Array(bytes, 20, jsonLength));
    return JSON.parse(text);
}

// The names of a loaded model's animations, for example ['kneel_beg', 'impaled_spasm', 'flee', 'slash'].
export function modelAnimations (scene, name)
{
    const bytes = modelBytes(scene, name);
    if (!bytes) return [];
    return (readModelJson(bytes).animations ?? []).map((animation) => animation.name);
}

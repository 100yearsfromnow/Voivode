// The prisoners in 3D: one animated model per prisoner, put where the rules say he is.
//   dragged in, waiting: kneel_beg            a runner bolting, anyone walking off: flee
//   an assassin drawing and lunging: slash    impaled: impale3d.js takes him over
// The rules (src/game/prisoner.js) keep his place as x on the 360-wide screen; here that is
// turned into metres at the kneeling line, so he shows where the rules (and the swipes) say.
// Numbers in juice.json "prisoner"; which model each type uses in cast.json "types".
import * as THREE from 'three';
import Phaser from 'phaser';
import { makeCharacter, modelForType, applyCharacterCloth } from '../../three/models.js';
import { characterHeight, characterLook } from '../../game/characterLooks.js';
import { entrancePose, makeEscort, updateEscort, removeEscort } from './entrance3d.js';
import { roleEquipment } from './characterEquipment.js';
import { addRoleWardrobe } from './roleWardrobe.js';
import { color } from '../../three/textures.js';
import { world } from '../../three/world.js';
import { royalText, royalParagraph, ink } from '../../ui/royalUI.js';
import { toNumber } from '../../ui/colors.js';
import { pickOne } from '../../game/random.js';
import { fire } from '../../game/gameEvents.js';
import cast from '../../data/cast.json';
import juice from '../../data/juice.json';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';

const P = juice.prisoner;

// How many metres one screen pixel is at the kneeling line (worked out from the camera).
export function measureKneelLine (scene)
{
    const camera = world.camera;
    camera.position.fromArray(juice.camera.position);
    camera.lookAt(new THREE.Vector3().fromArray(juice.camera.lookAt));
    camera.updateMatrixWorld();

    // A ray through the screen's right edge, at the height of a kneeling man's chest.
    const chest = new THREE.Vector3(0, P.height * 0.45, P.kneelZ).project(camera);
    const ray = new THREE.Vector3(1, chest.y, 0.5).unproject(camera).sub(camera.position).normalize();
    const along = (P.kneelZ - camera.position.z) / ray.z;
    const edgeX = camera.position.x + ray.x * along;

    scene.metresPerPixel = edgeX / 180;
}

// The x in metres for a screen x (0..360).
export function worldX (scene, x)
{
    return (x - 180) * scene.metresPerPixel;
}

// ---------------------------------------------------------------- Making one

// A new prisoner's model (on 'arrive').
export function addView (scene, prisoner)
{
    const look = characterLook(prisoner.typeId);
    const model = modelForType(prisoner.typeId);
    const character = makeCharacter(model, characterHeight(prisoner.typeId));
    if (character.body) { character.body.scale.z *= look.build; character.body.scale.x *= Math.sqrt(look.build); }
    applyCharacterCloth(character.body, prisoner.typeId, prisoner.id);
    const view = {
        prisoner,
        ...character,
        model,
        look,
        actions: {},
        playing: null,
        dying: false,
        walkX: null
    };

    const at=entrancePose(prisoner.homeX,prisoner.fromSide,0,scene.metresPerPixel,P);
    view.root.position.set(at.x,0,at.z);
    view.root.rotation.y=at.turn;
    view.escort=makeEscort(prisoner);
    world.scene.add(view.root);
    // Only add procedural hats to the fallback model. Unique Tripo sculpts already
    // have their own fitted clothing, headwear and texture details.
    if (model === 'nobleman') addRoleWardrobe(view);

    if (prisoner.kind === 'briber') addPurse(view);
    if (prisoner.kind === 'armoured') view.root.add(roleEquipment('shield'));
    if (prisoner.kind === 'messenger') view.root.add(roleEquipment('pennant'));

    play(view, view.clips.walk?'walk':'flee', P.entrance.walkSpeed);
    scene.views.set(prisoner.id, view);
    return view;
}

// Plays animation `name` (looping), blending from the one before.
export function play (view, name, speed = 1, once = false)
{
    if (!view.mixer) return null;
    if (view.playing === name)
    {
        view.actions[name]?.setEffectiveTimeScale(speed);
        return null;
    }

    const clip = view.clips[name];
    if (!clip) return null;

    const action = view.actions[name] ?? view.mixer.clipAction(clip);
    view.actions[name] = action;
    action.reset();
    action.setEffectiveTimeScale(speed);
    if (name === 'kneel_beg') action.time = clip.duration * (view.prisoner.id % 5) * 0.025;
    action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = once;
    action.play();

    const before = view.playing ? view.actions[view.playing] : null;
    if (before) before.crossFadeTo(action, P.fadeMs / 1000, false);

    view.playing = name;
    return action;
}

// A bag of gold held up in front of him (a briber).
function addPurse (view)
{
    const p = P.purse;
    view.purse = roleEquipment('purse');
    view.purse.position.fromArray(p.at);
    view.purse.castShadow = true;
    view.root.add(view.purse);
}

// His dagger (an assassin drawing, a disguised briber's glint): a thin blade in his hand.
export function addDagger (view)
{
    if (view.dagger) return;

    const d = P.dagger;
    view.dagger = new THREE.Mesh(new THREE.BoxGeometry(0.03, d.length, 0.012), new THREE.MeshStandardMaterial({ color: color(d.color), metalness: 0.9, roughness: 0.2, emissive: color(d.glint), emissiveIntensity: 0 }));
    view.dagger.position.fromArray(d.at);
    view.dagger.rotation.z = -0.5;
    view.root.add(view.dagger);
    view.purse?.removeFromParent();
}

// The dagger flashes white for a moment.
export function glintDagger (view)
{
    addDagger(view);
    view.glint = 0.35;
}

// ---------------------------------------------------------------- Every frame

// Moves every living prisoner's model to where the rules have him, and plays his animation.
// `dt` is game time (0 in a hit-stop, slower in slow motion).
export function syncViews (scene, dt)
{
    scene.views.forEach((view) =>
    {
        if (view.dying) { removeEscort(view);return; }

        if (view.prisoner.state === 'gone')
        {
            removeView(scene, view);
            return;
        }

        syncView(scene, view, dt);
        view.mixer?.update(dt);
        updateEscort(view,dt);
    });
}

function syncView (scene, view, dt)
{
    const p = view.prisoner;
    const root = view.root;
    let x = worldX(scene, p.x);
    let z = P.kneelZ;
    let y = 0;
    let turn = 0;
    let tilt = 0;

    switch (p.state)
    {
        case 'arriving':
        {
            const u=Math.min(1,p.t/p.wait);
            const at=entrancePose(p.homeX,p.fromSide,u,scene.metresPerPixel,P);
            x=at.x;z=at.z;turn=at.turn/(Math.PI/2);
            play(view,view.clips.walk?'walk':'flee',P.entrance.walkSpeed);
            break;
        }

        case 'kneeling':
            play(view, 'kneel_beg', P.kneelSpeed * view.look.idle);
            break;

        case 'bolting':
            play(view, 'flee', P.fleeSpeed);
            turn = p.runDir;
            break;

        case 'drawing':
        case 'glint':
            play(view, 'slash', P.slashSpeed);
            x += (Math.random() - 0.5) * P.shake;
            break;

        case 'lunging':
            play(view, 'slash', P.slashSpeed * 1.4);
            z = P.kneelZ + (P.lungeZ - P.kneelZ) * p.lunge * p.lunge;
            y = P.lungeRise * p.lunge;
            break;

        case 'leaving':
        {
            // Off he goes, to the side he is nearer (the rules don't move him: we do).
            const dir = p.runDir || (p.x < 180 ? -1 : 1);
            const u = Math.min(1, p.t / p.wait);
            const eased = u * u * (3 - 2 * u);
            x = worldX(scene, p.x + dir * 320 * eased);
            z = P.kneelZ - 1.5 * eased;
            play(view, 'flee', 0.9);
            turn = dir * Math.min(1, u * 4);
            break;
        }

        default:
            break;
    }

    root.position.set(x, y, z);
    root.rotation.set(tilt, turn * Math.PI / 2, 0);

    if (view.dagger && view.glint > 0)
    {
        view.glint = Math.max(0, view.glint - dt);
        view.dagger.material.emissiveIntensity = view.glint > 0 ? 3 : 0;
    }
}

// Takes his model away.
export function removeView (scene, view)
{
    removeEscort(view);
    view.root.removeFromParent();
    view.shout?.destroy();
    scene.views.delete(view.prisoner.id);
}

// He drops to his knees (the guards' shove): a sound, and the kneel starts afresh.
export function kneelDown (scene, view)
{
    fire(scene, 'shove');
    play(view, 'kneel_beg', P.kneelSpeed * view.look.idle);
}

// ---------------------------------------------------------------- Shouts

// He shouts a line (cast.json "shouts"): pixel words above the desk, over his place.
export function shout (scene, view, kind, initial = false)
{
    const lines = cast.shouts[kind];

    if (!lines)
    {
        return;
    }

    view.shout?.destroy();

    const message = initial && view.prisoner.testimony ? view.prisoner.testimony : pickOne(lines);
    const named = initial && view.prisoner.name;
    const words = royalParagraph(scene, 0, 0, message, { size: 15, maxWidth: 184, color: kind === 'civilian' ? ink.gold : ink.ivory, lineSpacing: 2 });
    words.setOrigin(0.5, 0.5);
    const label = named ? royalText(scene, 0, -words.displayHeight / 2 - 9, view.prisoner.name, { size: 12, maxWidth: 184, color: ink.gold }) : null;
    const x = Phaser.Math.Clamp(Math.round(view.prisoner.homeX), Math.max(words.displayWidth, label?.displayWidth ?? 0) / 2 + 12, 348 - Math.max(words.displayWidth, label?.displayWidth ?? 0) / 2);
    const backing = scene.add.rectangle(0, 0, Math.max(words.displayWidth, label?.displayWidth ?? 0) + 16, words.displayHeight + (named ? 29 : 10), toNumber(ink.dark), 0.94).setStrokeStyle(1, toNumber(ink.dim));
    // Each place has its own height, so shouts side by side don't cover each other.
    const home = view.prisoner.homeX;
    const y = LAYOUT.shoutY - (home < 140 ? 0 : home < 220 ? 18 : 36);
    if (named) backing.y = -9;
    const bubble = scene.add.container(x, y, label ? [backing, label, words] : [backing, words]).setDepth(DEPTH.shout);

    view.shout = bubble;
    // Keep the protected subject's golden plea readable until a verdict or departure.
    if (kind !== 'civilian' && !initial)
    {
        scene.tweens.add({ targets: bubble, alpha: 0, delay: cast.shoutSeconds * 1000, duration: 200, onComplete: () => bubble.destroy() });
    }
}

// What shows through the hall's Gothic window (juice.json "window"): the painted hill on a
// big board behind the wall, the army marching down it towards the castle, the stakes of
// Vlad's forest (one per impaling this run), rain, and lightning. And the signs: the glass
// pulses red when the army is near, two red eyes at stage 4, the blood moon at stage 5.
import * as THREE from 'three';
import { buildVillage, updateVillage } from './village3d.js';
import { picture, color } from '../../three/textures.js';
import { soldiersFor } from '../../game/army.js';
import { fire } from '../../game/gameEvents.js';
import { inRange } from '../../game/random.js';
import effects from '../../data/effects.json';
import juice from '../../data/juice.json';

const W = juice.window;
const HALL = juice.hall;

// Builds the view through the window. Returns its parts (kept on the scene as scene.view3d).
export function buildWindow (world, run)
{
    const scene = world.scene;
    const z = HALL.back - W.distance;
    const view = { z, stakes: 0 };

    // The painted hill: lit by nothing (it is far away), a little dimmed.
    view.boardMaterial = new THREE.MeshBasicMaterial({ map: picture(run.stage >= 5 ? W.backdrop.moon : W.backdrop.storm) });
    view.boardMaterial.color.setScalar(W.brightness);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(W.size[0], W.size[1]), view.boardMaterial);
    board.position.set(0, W.y, z);
    scene.add(board);
    view.board = board;

    buildVillage(scene, view, run);
    addArmy(scene, view, run);
    addForest(scene, view, run.forest);
    addRain(scene, view);
    addGlass(scene, view);
    if (run.stage >= 4) addEyes(scene, view);

    view.nextLightning = inRange(effects.storm.firstAfter);
    view.flicker = [];
    return view;
}

// A point on the board ([x, y] metres from its middle) in the world, a hair in front of it.
function onBoard (view, x, y, out = new THREE.Vector3())
{
    return out.set(x, W.y + y, view.z + 0.05);
}

// ---------------------------------------------------------------- The army

// The soldiers: flat pictures (far_... / march_...) standing on the board.
function addArmy (scene, view, run)
{
    const today = soldiersFor(run.day);
    view.soldiers = [];

    for (let i = 0; i < today.count; i++)
    {
        const kind = today.kinds[i % today.kinds.length];
        const material = new THREE.SpriteMaterial({ map: picture(`far_${kind}_a`), transparent: true, alphaTest: 0.5 });
        const sprite = new THREE.Sprite(material);
        sprite.center.set(0.5, 0);
        sprite.userData = { kind, dx: i / today.count - 0.5, row: i % 3 };
        scene.add(sprite);
        view.soldiers.push(sprite);
    }

    view.step = 'a';
    view.stepTime = 0;
    view.stumble = 0;
}

// Puts the army where the rules say it is (0 far over the hill, 1 at the gate).
export function moveArmy (view, place, stage, dt)
{
    const a = W.army;
    const share = Math.min(1, Math.max(0, place));
    updateVillage(view, share, dt);
    const x = a.far[0] + (a.near[0] - a.far[0]) * share;
    const y = a.far[1] + (a.near[1] - a.far[1]) * share + view.stumble;
    const size = a.sizeFar + (a.sizeNear - a.sizeFar) * share * share;
    const big = share >= a.bigFrom;

    view.stumble = Math.max(0, view.stumble - dt * a.stumble * 4);
    view.stepTime += dt * 1000;
    if (view.stepTime > a.stepMs) { view.stepTime = 0; view.step = view.step === 'a' ? 'b' : 'a'; }

    view.soldiers.forEach((sprite) =>
    {
        const u = sprite.userData;
        const tremble = stage >= 5 ? (Math.random() - 0.5) * 0.02 : 0;
        sprite.material.map = picture(`${big ? 'march' : 'far'}_${u.kind}_${view.step}`);
        const picked = sprite.material.map.image;
        const aspect = picked && picked.width ? picked.width / picked.height : 0.6;
        sprite.scale.set(size * aspect, size, 1);
        onBoard(view, x + u.dx * a.spread * (0.5 + share) + tremble, y - u.row * a.rowGap * (1 + share), sprite.position);
        sprite.position.z += 0.02 * u.row;
    });

    // The glass pulses red when the army is close.
    const d = W.danger;
    const on = share >= d.from && Math.floor(performance.now() / d.pulseMs) % 2 === 0;
    view.glass.material.opacity = on ? d.opacity * 0.42 : 0;
}

// An impaling knocks the army back: it hops up the hill a little.
export function stumbleArmy (view, times = 1)
{
    view.stumble = W.army.stumble * times * 0.3;
}

// ---------------------------------------------------------------- Vlad's forest

// Every stake in the forest as one instanced mesh (one draw): a pale pole and a dark body.
function addForest (scene, view, count)
{
    const f = W.forest;
    const pole = new THREE.InstancedMesh(new THREE.BoxGeometry(f.width, f.height, 0.01), new THREE.MeshBasicMaterial({ color: color(f.wood) }), f.most);
    const body = new THREE.InstancedMesh(new THREE.BoxGeometry(f.body, f.body * 1.3, 0.01), new THREE.MeshBasicMaterial({ color: color(f.blood) }), f.most);
    pole.count = 0;
    body.count = 0;
    scene.add(pole, body);
    view.forest = { pole, body };

    for (let i = 0; i < Math.min(count, f.most); i++) addWindowStake(view, false);
}

// One more stake on the hill (after an impaling). It pops up when `fresh`.
export function addWindowStake (view, fresh = true)
{
    const f = W.forest;
    const { pole, body } = view.forest;
    const i = pole.count;
    if (i >= f.most) return;

    // Rows from the bottom of the box up the hill, every other row shifted, a fixed wobble.
    const perRow = 12;
    const [ left, bottom, right, top ] = f.box;
    const row = Math.floor(i / perRow);
    const column = i % perRow;
    const gap = (right - left) / perRow;
    const x = left + gap * (column + 0.5 + (row % 2) * 0.5) + [ 0, 0.03, -0.02, 0.02, -0.03 ][i % 5];
    const y = bottom + Math.min(top - bottom, row * 0.22);
    const shrink = 1 - row * 0.08;

    const spot = new THREE.Object3D();
    onBoard(view, x, y + f.height * shrink / 2, spot.position);
    spot.scale.setScalar(shrink);
    spot.updateMatrix();
    pole.setMatrixAt(i, spot.matrix);
    spot.position.y += f.height * shrink * 0.32;
    spot.position.z += 0.01;
    spot.updateMatrix();
    body.setMatrixAt(i, spot.matrix);

    pole.count = i + 1;
    body.count = i + 1;
    pole.instanceMatrix.needsUpdate = true;
    body.instanceMatrix.needsUpdate = true;
}

// ---------------------------------------------------------------- Rain, glass, eyes

// Thin streaks of rain falling between the window and the hill: one set of line segments.
function addRain(scene, view)
{
    const r = W.rain;
    const [ left, bottom, right, top ] = HALL.window.hole;
    const positions = new Float32Array(r.drops * 6);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: color(r.color), transparent: true, opacity: r.opacity }));
    scene.add(lines);

    view.rain = { lines, positions, drops: [] };
    for (let i = 0; i < r.drops; i++)
    {
        view.rain.drops.push({
            x: left + Math.random() * (right - left),
            y: bottom + Math.random() * (top - bottom + 2),
            z: HALL.back - 0.3 - Math.random() * (W.distance - 0.6)
        });
    }
    view.rain.box = { left, bottom, right, top };
}

function moveRain (view, dt)
{
    const r = W.rain;
    const { drops, positions, box } = view.rain;

    drops.forEach((drop, i) =>
    {
        drop.y -= r.speed * dt;
        drop.x += r.drift * dt;
        if (drop.y < box.bottom - 1) { drop.y = box.top + 1; drop.x = box.left + Math.random() * (box.right - box.left + 1); }

        const at = i * 6;
        positions[at] = drop.x;
        positions[at + 1] = drop.y;
        positions[at + 2] = drop.z;
        positions[at + 3] = drop.x - r.drift * r.length / r.speed;
        positions[at + 4] = drop.y + r.length;
        positions[at + 5] = drop.z;
    });

    view.rain.lines.geometry.attributes.position.needsUpdate = true;
}

// A red pane in the window, shown when the army is near (moveArmy).
function addGlass (scene, view)
{
    const [ left, bottom, right, top ] = HALL.window.hole;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(right - left, top - bottom),
        new THREE.MeshBasicMaterial({ color: color(W.danger.color), transparent: true, opacity: 0, depthWrite: false }));
    glass.position.set((left + right) / 2, (top + bottom) / 2, HALL.back - 0.1);
    scene.add(glass);
    view.glass = glass;
}

// Two faint red eyes in the glass (stage 4): Vlad's own reflection. They breathe.
export function addEyes (scene, view)
{
    if (view.eyes) return;

    const e = W.eyes;
    view.eyes = [ -1, 1 ].map((side) =>
    {
        const eye = new THREE.Mesh(new THREE.PlaneGeometry(e.size * 2, e.size),
            new THREE.MeshBasicMaterial({ color: color(e.color), transparent: true, opacity: e.opacity }));
        eye.position.set(e.at[0] + side * e.gap / 2, e.at[1], HALL.back - 0.12);
        scene.add(eye);
        return eye;
    });
}

// Stage 5: the blood moon hill.
export function showBloodMoon (view)
{
    view.boardMaterial.map = picture(W.backdrop.moon);
    view.boardMaterial.needsUpdate = true;
}

// ---------------------------------------------------------------- Every frame

// Rain, the eyes' breathing, and now and then lightning (a flicker of pale light over the
// hill and the hall, the candles dimmed for a moment, then its thunder). Returns how dim
// the candles are now (0..1).
export function updateWindow (scene, view, world, hall, dt)
{
    moveRain(view, dt);

    if (view.eyes)
    {
        const breath = (1 - Math.cos(performance.now() / W.eyes.breathMs * Math.PI)) / 2;
        view.eyes.forEach((eye) => { eye.material.opacity = W.eyes.opacity * (0.4 + 0.6 * breath); });
    }

    view.nextLightning -= dt;
    if (view.nextLightning <= 0)
    {
        view.nextLightning = inRange(effects.storm.every);
        strike(scene, view);
    }

    // The flicker: a list of [ms, on] steps from effects.json "storm".
    let light = 0;
    if (view.flicker.length)
    {
        const step = view.flicker[0];
        step.left -= dt * 1000;
        light = step.on ? 1 : 0;
        if (step.left <= 0) view.flicker.shift();
    }

    world.fx.lightning = Math.max(world.fx.lightning, light);
    view.boardMaterial.color.setScalar(W.brightness + light * W.lightning.backdrop);
    hall.rim.intensity = juice.lights.rim.intensity + light * W.lightning.rim;
    view.dim = Math.max(light, (view.dim ?? 0) - dt / (effects.storm.dimMs / 1000));
    return view.dim;
}

// Lightning: flashes on and off, then thunder a moment later (sound).
function strike (scene, view)
{
    view.flicker = effects.storm.flicker.map((ms, i) => ({ left: ms, on: i % 2 === 0 }));
    fire(scene, 'lightning');
    scene.time.delayedCall(inRange(effects.storm.thunderAfterMs), () => fire(scene, 'thunder'));
}

// The fall of the gate in 3D, when the army reaches the castle: the castle gate model in the
// storm, and the army (big charge_ soldiers standing up as flat pictures) charging its door.
// Each charge rocks the gate and throws stones; the last smashes the door in, and the army
// pours through. Times come from ending.json "gate" (the same as before), places and sizes
// from juice.json "gate".
import * as THREE from 'three';
import { showWorld, aimCamera } from '../../three/world.js';
import { makeProp } from '../../three/models.js';
import { picture, color, stoneMaterial } from '../../three/textures.js';
import { createBlood, updateBlood, spray } from '../../three/blood.js';
import { soldiersFor } from '../../game/army.js';
import { fire } from '../../game/gameEvents.js';
import ending from '../../data/ending.json';
import juice from '../../data/juice.json';

const G = juice.gate;
const T = ending.gate;

// Plays the whole fall, then calls `then` (the black and the blade).
export function gateFalls (scene, run, then)
{
    showWorld((world) => buildGate(scene, world, run));

    fire(scene, 'hornsSound');
    scene.cameras.main.shake(T.hornsMs, 0.004);
    scene.time.delayedCall(T.hornsMs, () => charge(scene, 1, then));
}

function buildGate (scene, world, run)
{
    const s = world.scene;
    s.background = color(juice.render.background);
    aimCamera(G.camera, G.lookAt, G.fov);

    // The storm hill far behind, the ground in front of the castle.
    const board = new THREE.Mesh(new THREE.PlaneGeometry(40, 71), new THREE.MeshBasicMaterial({ map: picture(juice.window.backdrop.storm) }));
    board.material.color.setScalar(0.55);
    board.position.set(0, 14, -22);
    s.add(board);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), stoneMaterial({ ...juice.hall.floorStone, block: [1.4, 1.4] }, 40, 30, 2));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    s.add(ground);

    s.add(new THREE.AmbientLight(color(juice.lights.ambient.color), 2.4));
    const moon = new THREE.DirectionalLight(color(juice.lights.rim.color), 1.6);
    moon.position.set(-4, 10, 8);
    moon.castShadow = true;
    moon.shadow.mapSize.set(juice.render.shadowMapSize, juice.render.shadowMapSize);
    Object.assign(moon.shadow.camera, { left: -8, right: 8, top: 10, bottom: -2, far: 40 });
    s.add(moon);
    const torches = new THREE.PointLight(color(juice.lights.brazier.color), 30, 0, 1.6);
    torches.position.set(0, 3, -1.5);
    s.add(torches);

    // The castle gate, with a door slab over its painted door that can crack and fall.
    const castle = makeProp('gate', G.size);
    castle.position.fromArray(G.at);
    s.add(castle);

    const d = G.door;
    const hinge = new THREE.Group();
    hinge.position.set(G.at[0], 0, G.at[2] + d.z);
    const door = new THREE.Mesh(new THREE.BoxGeometry(d.width, d.height, 0.15), new THREE.MeshStandardMaterial({ color: color(d.color), roughness: 0.9 }));
    door.position.y = d.height / 2;
    door.castShadow = true;
    hinge.add(door);
    const opening = new THREE.Mesh(new THREE.PlaneGeometry(d.width, d.height), new THREE.MeshBasicMaterial({ color: color(juice.render.background) }));
    opening.position.set(G.at[0], d.height / 2, G.at[2] + d.z - 0.1);
    s.add(opening, hinge);

    scene.gate3d = { world, hinge, door, soldiers: lineUp(s, run), stones: createBlood(s, [], { drop: G.stone, poolChance: 0 }) };

    world.onFrame = (dt) =>
    {
        updateBlood(scene.gate3d.stones, dt);
        stepSoldiers(scene.gate3d, dt);
    };
}

// The army in rows in front of the gate: flat pictures that always face the camera.
function lineUp (s, run)
{
    const kinds = soldiersFor(run.day).kinds;
    const soldiers = [];

    for (let row = 0; row < T.rows; row++)
    {
        for (let i = 0; i < T.perRow; i++)
        {
            const kind = kinds[(i + row) % kinds.length];
            const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: picture(`${T.soldier}${kind}_a`), alphaTest: 0.5 }));
            sprite.center.set(0.5, 0);
            const x = (i - (T.perRow - 1) / 2) * (G.spread * 2 / T.perRow) + (row % 2) * 0.3;
            const z = G.startZ + row * G.rowGap;
            sprite.userData = { kind, home: new THREE.Vector3(x, 0, z), from: new THREE.Vector3(x, 0, z), to: new THREE.Vector3(x, 0, z), t: 1, ms: 1, step: 0 };
            sprite.position.set(x, 0, z);
            s.add(sprite);
            soldiers.push(sprite);
        }
    }

    return soldiers;
}

// Every frame: each soldier runs towards where he is going, stepping as he runs.
function stepSoldiers (gate, dt)
{
    gate.soldiers.forEach((sprite) =>
    {
        const u = sprite.userData;
        u.t = Math.min(1, u.t + dt * 1000 / u.ms);
        const ease = u.t * u.t;
        sprite.position.lerpVectors(u.from, u.to, ease);

        u.step += dt;
        const frame = Math.floor(u.step / 0.12) % 2 ? 'b' : 'a';
        sprite.material.map = picture(`${T.soldier}${u.kind}_${frame}`);
        const image = sprite.material.map.image;
        const aspect = image && image.width ? image.width / image.height : 0.7;
        sprite.scale.set(G.soldierSize * aspect, G.soldierSize, 1);
    });
}

// Sends a soldier from where he is to `to` in `ms`.
function runTo (sprite, to, ms)
{
    const u = sprite.userData;
    u.from.copy(sprite.position);
    u.to.copy(to);
    u.t = 0;
    u.ms = ms;
}

// Charge number `hit`: every soldier runs at the door; when they strike, the gate rocks,
// stones fly, and they fall back to charge again, until the door is smashed in.
function charge (scene, hit, then)
{
    const gate = scene.gate3d;
    const doorZ = G.at[2] + G.door.z + 0.6;

    gate.soldiers.forEach((sprite) =>
    {
        const spot = new THREE.Vector3((Math.random() - 0.5) * G.door.width * 2.2, 0, doorZ + (sprite.userData.home.z - G.startZ) * 0.4);
        runTo(sprite, spot, T.chargeMs);
    });

    scene.time.delayedCall(T.chargeMs, () =>
    {
        const smashed = hit >= T.pictures.length - 1;
        spray(gate.stones, new THREE.Vector3(0, G.door.height * 0.6, doorZ), G.stones, 4);

        if (smashed)
        {
            // The door falls in and the army pours through.
            fire(scene, 'gateBreaks');
            scene.cameras.main.shake(T.shakeMs * 2, T.smashShake);
            gate.hinge.rotation.x = -G.fall;
            gate.soldiers.forEach((sprite) => runTo(sprite, new THREE.Vector3(sprite.position.x * 0.3, 0, G.at[2] - 3), T.afterMs));
            scene.time.delayedCall(T.afterMs, then);
            return;
        }

        // The door cracks and leans in; the soldiers stagger back for the next charge.
        fire(scene, 'gateCracks');
        scene.cameras.main.shake(T.shakeMs, T.shake);
        gate.hinge.rotation.x = -G.rock * hit;
        gate.soldiers.forEach((sprite) =>
        {
            const back = sprite.position.clone();
            back.z += T.recoil / 40;
            back.x += (Math.random() - 0.5) * 0.4;
            runTo(sprite, back, T.recoilMs);
        });
        scene.time.delayedCall(T.recoilMs, () => charge(scene, hit + 1, then));
    });
}

// Vlad's head on a stake under the blood moon, in 3D: the severed_head model on a bloody stake
// on the hill, the block and axe that took it beside it, the camera creeping slowly in. His
// eyes are shut; if he had become DRACULA, bats circle the stake (2D, over the 3D) and the
// eyes open red. With GORE: REDUCED the head is a dark silhouette on a clean stake.
// Places and sizes in juice.json "head"; times and words in ending.json.
import * as THREE from 'three';
import { showWorld, aimCamera, world } from '../../three/world.js';
import { makeProp } from '../../three/models.js';
import { picture, color } from '../../three/textures.js';
import { createBlood, updateBlood, spray, addPool } from '../../three/blood.js';
import { makeBat } from '../../effects/bats.js';
import { showBlood } from '../../settings.js';
import ending from '../../data/ending.json';
import juice from '../../data/juice.json';

const H = juice.head;

// Builds the scene. Returns where the head is (for the eyes).
export function drawHeadOnStake (scene)
{
    const spot = {};
    showWorld((w) => build(scene, w, spot));
    return spot;
}

function build (scene, w, spot)
{
    const s = w.scene;
    s.background = color(juice.render.background);
    aimCamera(H.camera, H.lookAt, H.fov);
    const gore = showBlood();

    // The blood moon hill behind.
    const board = new THREE.Mesh(new THREE.PlaneGeometry(H.board.size[0], H.board.size[1]), new THREE.MeshBasicMaterial({ map: picture(juice.window.backdrop.moon) }));
    board.position.set(0, H.board.y, H.board.z);
    s.add(board);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshLambertMaterial({ color: color(H.ground) }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    s.add(ground);

    // Moonlight from behind, and a red glow in front.
    s.add(new THREE.AmbientLight(color(juice.lights.ambient.color), 1.8));
    const moon = new THREE.DirectionalLight(color(H.light), 2.5);
    moon.position.set(2, 6, -6);
    moon.castShadow = true;
    moon.shadow.mapSize.set(juice.render.shadowMapSize, juice.render.shadowMapSize);
    Object.assign(moon.shadow.camera, { left: -4, right: 4, top: 5, bottom: -1, far: 20 });
    s.add(moon);
    const front = new THREE.PointLight(color(juice.lights.candle.color), 10, 0, 1.4);
    front.position.set(0.2, 1.6, 2.4);
    s.add(front);

    // The stake, bloody unless GORE is REDUCED.
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, H.stakeHeight, 7), new THREE.MeshStandardMaterial({ color: color(gore ? juice.impale.gore : juice.impale.wood), roughness: 0.6, flatShading: true }));
    stake.position.set(H.at[0], H.stakeHeight / 2, H.at[2]);
    stake.castShadow = true;
    s.add(stake);

    // The head on top: his own face, or a dark silhouette.
    const head = makeProp('severed_head', H.headSize);
    head.position.set(H.at[0], H.stakeHeight - H.headSize * 0.15, H.at[2]);
    if (!gore)
    {
        head.traverse((part) => { if (part.isMesh) part.material = new THREE.MeshBasicMaterial({ color: color(H.silhouette) }); });
    }
    s.add(head);

    const block = makeProp('block_axe', H.block.size);
    block.position.fromArray(H.block.at);
    block.rotation.y += THREE.MathUtils.degToRad(H.block.turn);
    s.add(block);

    spot.head = head;
    spot.headY = head.position.y + H.headSize * 0.5;

    // Blood drips from the neck down the stake, and a pool at its foot and by the block.
    const blood = createBlood(s);
    if (gore)
    {
        addPool(blood, H.at[0], 0, H.at[2], 0.35);
        addPool(blood, H.block.at[0], H.block.size * 0.62, H.block.at[2], 0.18);
    }

    let drip = 0;
    const startZ = H.camera[2];
    let t = 0;
    w.onFrame = (dt) =>
    {
        t += dt;
        drip -= dt;
        if (gore && drip <= 0)
        {
            drip = 0.45;
            spray(blood, new THREE.Vector3(H.at[0], H.stakeHeight - H.headSize * 0.1, H.at[2] + 0.05), H.drips, 0.25);
        }
        updateBlood(blood, dt);

        // The camera creeps in.
        w.base.position.z = startZ - H.creep * Math.min(1, t / 6);
    };
}

// The eyes open: two glowing red points on his face.
export function openEyes (scene, spot)
{
    if (!spot.head) return;

    const e = H.eyes;
    const material = new THREE.MeshBasicMaterial({ color: color(e.color) });
    [ -1, 1 ].forEach((side) =>
    {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(e.size * 1.6, e.size, e.size), material);
        eye.position.set(H.at[0] + side * e.gap / 2, spot.headY + e.y, H.at[2] + e.forward);
        world.scene.add(eye);
    });
    world.fx.red = 1;
}

// Bats circle the stake around the head (2D bats over the 3D scene).
export function circlingBats (scene, count)
{
    const head = ending.head;
    const [ rx, ry ] = head.batsRadius;

    for (let i = 0; i < count; i++)
    {
        const bat = makeBat(scene, head.x, head.batsY, 6, true);
        const angle = { value: (i / count) * Math.PI * 2 };
        scene.tweens.add({
            targets: angle,
            value: angle.value + Math.PI * 2,
            duration: 2200,
            repeat: -1,
            onUpdate: () => bat.setPosition(Math.round(head.x + Math.cos(angle.value) * rx), Math.round(head.batsY + Math.sin(angle.value) * ry))
        });
    }
}

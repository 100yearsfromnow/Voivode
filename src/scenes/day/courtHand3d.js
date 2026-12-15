// Real Tripo hand in a screen-space 3D foreground, sharing the hall's pixel shader.
// The GLB is static (no finger rig); the reach animates the complete hand/forearm.
// Keep the illustrated poses for other stages, the death scene and right-hand ring slots.
import * as THREE from 'three';
import { makeProp } from '../../three/models.js';
import { world } from '../../three/world.js';

export function removeCourtHand (scene)
{
    if (scene.courtHand)
    {
        scene.courtHand.root.removeFromParent();
        scene.courtHand = null;
    }
    if (scene.rightHand?.active) scene.rightHand.setVisible(true);
}

export function refreshCourtHand (scene)
{
    removeCourtHand(scene);
    // Until the 3D fingers are rigged and ring sockets measured, preserve the illustrated
    // right hand whenever it needs to display a ring. Left hand always remains illustrated.
    if (scene.run.stage < 3 || scene.run.rings.length > 5 || scene.dying) return;
    const model = makeProp('dracula_right_hand');
    if (!model.children.length) return;
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model, true);
    const size = box.getSize(new THREE.Vector3());
    if (box.isEmpty() || !Number.isFinite(size.y) || size.y < 0.001) return;
    model.position.sub(box.getCenter(new THREE.Vector3()));
    model.traverse((part) =>
    {
        if (part.isMesh) { part.castShadow = false; part.receiveShadow = false; }
    });
    const root = new THREE.Group();
    root.add(model);
    root.scale.setScalar(Math.min(132 / size.y, 126 / Math.max(0.001, size.x)));
    root.position.set(315, 54, 0);
    root.rotation.z = -0.1;
    const lights = new THREE.Group();
    const warm = new THREE.DirectionalLight(0xffd8ad, 3.1);
    warm.position.set(-90, 120, 220);
    const rim = new THREE.DirectionalLight(0x889aff, 1.1);
    rim.position.set(90, 60, -120);
    lights.add(new THREE.AmbientLight(0xb8a6a6, 1.6), warm, rim);
    const holder = new THREE.Group();
    holder.add(root, lights);
    world.foreground.add(holder);
    scene.courtHand = { root: holder, hand: root, reach: 0, time: 0 };
    scene.rightHand.setVisible(false);
}

export function updateCourtHand (scene, dt)
{
    const view = scene.courtHand;
    if (!view) return;
    if (scene.dying || scene.run.rings.length > 5)
    {
        removeCourtHand(scene);
        return;
    }
    view.time += dt;
    const target = scene.handReaching ? 1 : 0;
    view.reach += (target - view.reach) * (1 - Math.exp(-dt * 19));
    const v = view.reach;
    view.hand.position.set(315 - v * 26, 54 + v * 25 + Math.sin(view.time * 2.4) * 0.65, 0);
    view.hand.rotation.set(v * -0.16, v * -0.20, -0.1 + v * 0.22);
}

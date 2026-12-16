// Original, procedural 3D desk assets. Geometry, lighting and motion are self-contained:
// no paid model generation or texture download. Screen-space placement matches the
// existing interaction zones and the first-person arm layer.
import * as THREE from 'three';
import { makeFittedProp } from '../../three/models.js';
import { world } from '../../three/world.js';
import { LAYOUT } from './layout.js';

const gold = 0x9b835c;
const darkGold = 0x56483a;
function surface (color, options = {})
{
    return new THREE.MeshStandardMaterial({ color, roughness: 0.44, metalness: 0.35, ...options });
}

function build (scene)
{
    if (scene.courtProps) return scene.courtProps;
    const owned = [];
    const root = new THREE.Group();
    const materials = {
        gold: surface(gold), trim: surface(0xe8c985, { metalness: 0.55, roughness: 0.30 }),
        dark: surface(darkGold), red: surface(0x6a0d1a, { metalness: 0.05, roughness: 0.23 }),
        sand: surface(0xcda465, { metalness: 0, roughness: 0.94 }),
        glass: new THREE.MeshPhysicalMaterial({ color: 0xb5d8df, transparent: true, opacity: 0.22, depthWrite: false, roughness: 0.15, metalness: 0.05, side: THREE.DoubleSide }),
        glow: surface(0xd26b32, { emissive: 0xdc451d, emissiveIntensity: 0 })
    };
    owned.push(...Object.values(materials));
    function mesh (parent, geometry, material, x = 0, y = 0, z = 0)
    {
        owned.push(geometry);
        const object = new THREE.Mesh(geometry, material);
        object.position.set(x, y, z);
        parent.add(object);
        return object;
    }
    function lathe (parent, points, material)
    {
        return mesh(parent, new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 32), material);
    }
    function band (parent, radius, y, thickness, material)
    {
        const obj = mesh(parent, new THREE.TorusGeometry(radius, thickness, 6, 32), material, 0, y, 0);
        obj.rotation.x = Math.PI / 2;
        return obj;
    }
    const cup = new THREE.Group();
    cup.rotation.x = 0.20;
    root.add(cup);
    // A continuous hollow, turned bowl with foot, stem and rim.
    lathe(cup, [[0,0],[13,0],[18,2],[18,4],[14,6],[7,9],[4.5,12],[4.5,24],[7,27],[7,30],[5,32],[10,34],[14,39],[18,48],[20,58],[20,62],[18,63],[17,60],[16,51],[12,42],[7,37],[0,36]], materials.gold);
    band(cup, 17, 3, 1.1, materials.trim);
    band(cup, 5.1, 20, 1.4, materials.dark);
    band(cup, 18.5, 61.5, 1.05, materials.trim);
    band(cup, 18.4, 51, 0.65, materials.dark);
    band(cup, 13.8, 40, 0.7, materials.trim);
    for (let i = 0; i < 12; i++)
    {
        const angle = i * Math.PI / 6;
        const gem = mesh(cup, new THREE.OctahedronGeometry(2.0), i % 3 === 0 ? materials.red : materials.trim,
            18.5 * Math.cos(angle), 49.5, 18.5 * Math.sin(angle));
        gem.scale.set(1, 1.35, 1);
        gem.rotation.y = -angle;
    }
    const sculptedCup=makeFittedProp('chalice',63,'y');
    if(sculptedCup.children.length){cup.children.forEach(part=>part.visible=false);cup.add(sculptedCup);}
    const fluid = mesh(cup, new THREE.CircleGeometry(1, 32), materials.red);
    fluid.rotation.x = -Math.PI / 2;
    const liquidRim = band(cup, 18.5, 62.7, 0.65, materials.glow);
    liquidRim.visible = false;

    const timer = new THREE.Group();
    timer.rotation.x = 0.12;
    root.add(timer);
    for (const y of [2, 71])
    {
        mesh(timer, new THREE.CylinderGeometry(18, 18, 4, 24), materials.dark, 0, y, 0);
        mesh(timer, new THREE.CylinderGeometry(16, 16, 2, 24), materials.gold, 0, y + 2, 0);
        band(timer, 17.5, y + 1, 0.8, materials.trim);
    }
    for (let i = 0; i < 4; i++)
    {
        const angle = Math.PI / 4 + i * Math.PI / 2;
        const x = 15 * Math.cos(angle), z = 15 * Math.sin(angle);
        mesh(timer, new THREE.CylinderGeometry(1.65, 1.65, 64, 10), materials.gold, x, 36, z);
        for (const y of [8, 66]) mesh(timer, new THREE.SphereGeometry(2.6, 8, 6), materials.trim, x, y, z);
    }
    // Transparent hourglass walls; sand is opaque and rendered normally inside them.
    lathe(timer, [[0,7],[9.5,7],[10,12],[9.5,19],[6,26],[2,34],[1.7,36],[2,38],[6,46],[9.5,53],[10,60],[9.5,66],[0,66]], materials.glass);
    const upper = mesh(timer, new THREE.ConeGeometry(8.8, 27, 24), materials.sand, 0, 50, 0);
    upper.rotation.z = Math.PI;
    const lower = mesh(timer, new THREE.ConeGeometry(8.8, 24, 24), materials.sand, 0, 19, 0);
    const stream = mesh(timer, new THREE.CylinderGeometry(0.55, 0.35, 25, 6), materials.sand, 0, 24.5, 0);
    band(timer, 10, 7, 0.8, materials.trim);
    band(timer, 10, 66, 0.8, materials.trim);
    const sculptedTimer=makeFittedProp('hourglass',73,'y');
    if(sculptedTimer.children.length){timer.children.forEach(part=>{if(![upper,lower,stream].includes(part))part.visible=false;});timer.add(sculptedTimer);}
    const amber = mesh(timer, new THREE.SphereGeometry(3.2, 10, 6), materials.glow, 0, 75, 0);
    amber.visible = false;
    const key = new THREE.DirectionalLight(0xf4e3c8, 1.8);
    key.position.set(-70, 500, 250);
    const rim = new THREE.DirectionalLight(0xbed3ff, 1.25);
    rim.position.set(390, 340, 80);
    root.add(new THREE.HemisphereLight(0xe0e0df, 0x49454a, 1.2), key, rim);
    world.foreground.add(root);
    const props = { root, cup, fluid, liquidRim, timer, upper, lower, stream, amber, materials, owned };
    scene.courtProps = props;
    scene.events.once('shutdown', () =>
    {
        root.removeFromParent();
        for (const item of owned) item.dispose();
        if (scene.courtProps === props) scene.courtProps = null;
    });
    return props;
}

export function createDeskProps (scene)
{
    try
    {
        const p = build(scene);
        updateCup3d(scene, scene.run.chalice, false, 0);
        updateTimer3d(scene, 1, false);
        return p;
    }
    catch (error)
    {
        console.warn('Sculpted desk props unavailable; retaining illustrated props.', error);
        return null;
    }
}

export function updateCup3d (scene, level, full, lift)
{
    const p = scene.courtProps;
    if (!p) return;
    const c = LAYOUT.chalice;
    p.cup.position.set(c.x, 640 - c.bottom - lift, -30);
    p.cup.rotation.x = 0.20 + Math.max(0, -lift) * 0.015;
    p.cup.rotation.z = Math.max(0, -lift) * -0.012;
    const share = Math.max(0, Math.min(1, level));
    const radius = 7 + 10 * Math.sqrt(share);
    p.fluid.position.y = 37 + share * 23;
    p.fluid.scale.set(radius, radius, 1);
    p.fluid.visible = share > 0.01;
    p.liquidRim.visible = full;
    p.materials.red.emissive.setHex(0x76131c);
    p.materials.red.emissiveIntensity = full ? 0.55 + 0.22 * Math.sin(scene.time.now * 0.009) : 0.05;
    p.materials.glow.emissiveIntensity = full ? 0.75 : 0.05;
}

export function updateTimer3d (scene, share, glowing)
{
    const p = scene.courtProps;
    if (!p) return;
    const c = LAYOUT.hourglass;
    p.timer.position.set(c.x, 640 - c.bottom, -35);
    const left = Math.max(0, Math.min(1, share));
    const topHeight = Math.cbrt(left);
    const bottomHeight = Math.cbrt(1 - left);
    p.upper.scale.set(topHeight, topHeight, topHeight);
    p.upper.position.y = 37 + 13.5 * topHeight;
    p.upper.visible = left > 0.002;
    p.lower.scale.set(bottomHeight, bottomHeight, bottomHeight);
    p.lower.position.y = 7 + 12 * bottomHeight;
    p.lower.visible = left < 0.998;
    p.stream.visible = left > 0.002 && left < 0.998;
    const streamEnd = 7 + 24 * bottomHeight;
    p.stream.scale.y = Math.max(0.05, (36 - streamEnd) / 25);
    p.stream.position.y = (36 + streamEnd) / 2;
    p.amber.visible = glowing;
    if (glowing) p.materials.glow.emissiveIntensity = 0.65 + 0.3 * Math.sin(scene.time.now * 0.012);
}

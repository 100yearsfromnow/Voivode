// Blood in 3D (juice.json "blood"): flying drops and the pools they leave.
// All drops are ONE instanced mesh (one draw for hundreds of cubes) and all pools another,
// so a frenzy's worth of blood costs the phone almost nothing. Pools are capped: when there
// are too many, the oldest is reused. With GORE: REDUCED everything is grey-brown dust.
import * as THREE from 'three';
import { color } from './textures.js';
import { showBlood } from '../settings.js';
import juice from '../data/juice.json';
import {createDeskDecals,stampDesk,ageDesk,disposeDesk} from './deskDecals.js';

const B = juice.blood;
const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
const spot = new THREE.Object3D();
const UP = new THREE.Vector3(0, 1, 0);

// Makes the drops and pools in `scene`. `surfaces` says where a drop can land besides the
// floor: a list of { minX, maxX, minZ, maxZ, y } boxes (the desk top).
// `onFirstLand` is called when an impaling's first drop lands (for the splat sound).
// `look` can swap the colours and the pools: { drop: '#hex', poolChance: 0 } (the sparks).
export function createBlood (scene, surfaces = [], look = {})
{
    const reduced = !showBlood();

    // Real blood gets a shade per drop (fresh to dark); dust and sparks stay one colour.
    const shades = !reduced && !look.drop;
    const drops = new THREE.InstancedMesh(
        new THREE.BoxGeometry(B.size, B.size, B.size),
        new THREE.MeshBasicMaterial({ color: shades ? new THREE.Color(1, 1, 1) : color(look.drop ?? (reduced ? B.dustDrop : B.drop)) }),
        B.most);
    if (shades)
    {
        FRESH.set(color(B.drop)); DARK.set(color(B.dropDark));
        for (let i = 0; i < B.most; i++) drops.setColorAt(i, FRESH);
    }
    drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    drops.frustumCulled = false;

    const pools = new THREE.InstancedMesh(
        new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: color(reduced ? B.dustPool : B.pool), transparent: true, opacity: 0.92, depthWrite: false }),
        B.mostPools);
    pools.frustumCulled = false;

    for (let i = 0; i < B.most; i++) drops.setMatrixAt(i, hidden);
    for (let i = 0; i < B.mostPools; i++) pools.setMatrixAt(i, hidden);
    scene.add(drops, pools);

    const blood = {
        drops,
        pools,
        surfaces,
        decals:!reduced&&surfaces.length&&look.poolChance!==0?createDeskDecals(scene):null,
        particles: Array.from({ length: B.most }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), tag: null, size: 1 })),
        nextDrop: 0,
        nextPool: 0,
        poolCount: 0,
        poolTokens: new Uint32Array(B.mostPools),
        poolSerial: 0,
        onLand: null,
        poolChance: look.poolChance ?? B.poolChance,
        shades
    };
    return blood;
}

// The next free drop, made ready to fly from `at`: its life, a size (`bigger` times a random
// 'dropSize') and its own shade of red, from fresh bright to almost black (one draw for all).
const SHADE = new THREE.Color(), FRESH = new THREE.Color(), DARK = new THREE.Color();
function newDrop (blood, at, bigger = 1)
{
    const i = blood.nextDrop;
    const q = blood.particles[i];
    blood.nextDrop = (i + 1) % B.most;
    q.life = B.life;
    q.size = dropSize() * bigger;
    q.p.copy(at);
    q.tag = null;
    if (blood.shades)
    {
        blood.drops.setColorAt(i, SHADE.lerpColors(FRESH, DARK, Math.random() ** 1.5));
        blood.drops.instanceColor.needsUpdate = true;
    }
    return q;
}

// Throws `count` drops from `at`, `power` metres a second, mostly up and towards the camera.
// `tag` is passed to blood.onLand when the first of them lands.
export function spray (blood, at, count, power, tag = null)
{
    for (let i = 0; i < count; i++)
    {
        const q = newDrop(blood, at);
        q.v.set((Math.random() - 0.5) * power, Math.random() * power * 1.1 + 0.5, (Math.random() - 0.3) * power);
        q.tag = i === 0 ? tag : null;
    }
}

// Directional impact particles start at the exit point rather than above the tip.
export function exitBurst (blood, at, count, power)
{
    for (let i = 0; i < count; i++)
    {
        const q = newDrop(blood, at);
        q.v.set((Math.random() - .5) * power * .62, Math.random() * power * .65, power * (.48 + Math.random() * .52));
    }
}

// Small downward drops released along the blood-coated shaft, never sprayed upward.
export function drip (blood, at, count, power)
{
    for (let i = 0; i < count; i++)
    {
        const q = newDrop(blood, at, .8);
        q.v.set((Math.random() - .5) * power * .18, -power * (.7 + Math.random() * .3), (Math.random() - .5) * power * .18);
    }
}

// A spurt of blood: `count` drops thrown along `direction` (spreading by 'spread'), as from an
// artery or out of a mouth. Big, heavy drops: this is where the gore comes from.
const DIR = new THREE.Vector3();
export function gush (blood, at, direction, count, power, spread)
{
    for (let i = 0; i < count; i++)
    {
        const q = newDrop(blood, at, 1.2);
        DIR.set(direction.x + (Math.random() - .5) * spread, direction.y + (Math.random() - .5) * spread, direction.z + (Math.random() - .5) * spread).normalize();
        q.v.copy(DIR).multiplyScalar(power * (.6 + Math.random() * .6));
    }
}

// How big a new drop is: mostly small, now and then a big gobbet ('dropSize' [smallest, biggest]).
function dropSize ()
{
    const [ small, big ] = B.dropSize;
    return small + (big - small) * Math.random() ** 2.2;
}

// A pool of `size` metres at (x, y, z), on the floor or the desk.
export function addPool (blood, x, y, z, size)
{
    const surface=blood.surfaces.find(s=>Math.abs(y-s.y)<.001&&x>s.minX&&x<s.maxX&&z>s.minZ&&z<s.maxZ);
    if(surface&&blood.decals){stampDesk(blood.decals,x,y,z,size,surface);return null;}
    const i = blood.nextPool;
    const token = ++blood.poolSerial;
    blood.poolTokens[i] = token;
    blood.nextPool = (blood.nextPool + 1) % B.mostPools;
    blood.poolCount = Math.min(B.mostPools, blood.poolCount + 1);

    // Each new pool sits a hair above the older ones, so they never flicker into each other.
    spot.position.set(x, y + 0.004 + (blood.poolCount % 50) * 0.00004, z);
    spot.rotation.set(0, Math.random() * Math.PI, 0);
    spot.scale.set(size, 1, size * (0.7 + Math.random() * 0.6));
    spot.updateMatrix();
    blood.pools.setMatrixAt(i, spot.matrix);
    blood.pools.instanceMatrix.needsUpdate = true;
    return { i, token, x, y:spot.position.y, z, angle:spot.rotation.y };
}

// Resize the same pool rather than allocating a new pool each frame.
export function growPool(blood, pool, size)
{
    if (!pool || blood.poolTokens[pool.i] !== pool.token) return;
    spot.position.set(pool.x,pool.y,pool.z);
    spot.rotation.set(0,pool.angle,0);
    spot.scale.set(size,1,size*.83);
    spot.updateMatrix();
    blood.pools.setMatrixAt(pool.i,spot.matrix);
    blood.pools.instanceMatrix.needsUpdate = true;
}

// Every frame: drops fall; one that reaches the floor or the desk may leave a pool.
export function updateBlood (blood, dt)
{
    if (dt <= 0) return;
    if(blood.decals)ageDesk(blood.decals,dt);

    blood.particles.forEach((q, i) =>
    {
        if (q.life <= 0) return;

        q.v.y -= B.gravity * dt;
        q.p.addScaledVector(q.v, dt);
        q.life -= dt;

        const ground = groundUnder(blood, q.p);
        if (q.p.y <= ground && q.v.y < 0)
        {
            if (Math.random() < blood.poolChance) addPool(blood, q.p.x, ground, q.p.z, (B.poolSize[0] + Math.random() * (B.poolSize[1] - B.poolSize[0])) * Math.sqrt(q.size));
            if (q.tag && blood.onLand) blood.onLand(q.tag);
            q.life = 0;
        }

        if (q.life <= 0)
        {
            blood.drops.setMatrixAt(i, hidden);
            return;
        }

        // Stretched along its flight (a falling drop is a streak, not a cube).
        spot.position.copy(q.p);
        const speed = q.v.length();
        if (speed > 0.001) spot.quaternion.setFromUnitVectors(UP, DIR.copy(q.v).divideScalar(speed));
        else spot.quaternion.identity();
        spot.scale.set(q.size, q.size * (1 + Math.min(B.stretchMost, speed * B.stretch)), q.size);
        spot.updateMatrix();
        blood.drops.setMatrixAt(i, spot.matrix);
    });

    blood.drops.instanceMatrix.needsUpdate = true;
}

// How high the surface under a point is: the desk top if it is over the desk, else the floor.
function groundUnder (blood, p)
{
    for (const s of blood.surfaces)
    {
        if (p.x > s.minX && p.x < s.maxX && p.z > s.minZ && p.z < s.maxZ && p.y > s.y - 0.2) return s.y;
    }
    return 0;
}

export function disposeBlood(blood){if(!blood)return;disposeDesk(blood.decals);for(const m of [blood.drops,blood.pools]){m.removeFromParent();m.geometry.dispose();m.material.dispose();m.dispose();}}

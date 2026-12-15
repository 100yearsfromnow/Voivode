// Lightweight decorative geometry for the court. The hand-painted original artwork
// remains the source of the eagle and icons; no additional model downloads are needed.
import * as THREE from 'three';
import { color, hardPixels, picture } from '../../three/textures.js';
import juice from '../../data/juice.json';

const H = juice.hall;
const D = H.decor;
let wovenMap;

// A repeating pattern is painted at a deliberately low resolution, once per game.
function rugMap ()
{
    if (wovenMap) return wovenMap;
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 384;
    const g = canvas.getContext('2d');
    g.fillStyle = D.rug.red;
    g.fillRect(0, 0, 96, 384);
    let seed = 29;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 4500; i++)
    {
        g.fillStyle = random() < 0.5 ? D.rug.dark : D.rug.light;
        g.fillRect(Math.floor(random() * 96), Math.floor(random() * 384), 1, 1);
    }
    for (const x of [ 1, 4, 11, 84, 91, 94 ])
    {
        g.fillStyle = D.rug.gold;
        g.fillRect(x, 0, 1, 384);
    }
    for (let y = 8; y < 384; y += 12)
    {
        for (const x of [ 7, 88 ])
        {
            g.fillStyle = D.rug.gold;
            g.fillRect(x - 1, y - 2, 3, 5);
            g.fillRect(x - 2, y - 1, 5, 3);
            g.fillStyle = D.rug.dark;
            g.fillRect(x, y, 1, 1);
        }
    }
    for (const y of [ 1, 5, 378, 382 ])
    {
        g.fillStyle = D.rug.gold;
        g.fillRect(0, y, 96, 1);
    }
    wovenMap = hardPixels(new THREE.CanvasTexture(canvas));
    return wovenMap;
}

// Crop UVs rather than cloning and uploading another copy of the same image.
// Coordinates use the painted image's top-left origin.
export function croppedPlane (width, height, crop, imageSize)
{
    const geometry = new THREE.PlaneGeometry(width, height);
    const [ x, y, w, h ] = crop;
    const [ sw, sh ] = imageSize;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++)
        uv.setXY(i, (x + uv.getX(i) * w) / sw, 1 - (y + (1 - uv.getY(i)) * h) / sh);
    return geometry;
}

export function addRoyalRunner (scene)
{
    const c = H.carpet;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(c.width, c.to - c.from),
        new THREE.MeshStandardMaterial({ map: rugMap(), roughness: 1 }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, 0.009, (c.from + c.to) / 2);
    mesh.receiveShadow = true;
    scene.add(mesh);

    // The original painted eagle from the desk front, inlaid into the runner.
    const emblem = D.rug.emblem;
    const heraldry = new THREE.Mesh(croppedPlane(emblem.size[0], emblem.size[1], emblem.crop, emblem.sourceSize),
        new THREE.MeshStandardMaterial({ map: picture(emblem.picture), roughness: 1 }));
    heraldry.rotation.x = -Math.PI / 2;
    heraldry.position.set(0, 0.012, emblem.z);
    heraldry.receiveShadow = true;
    scene.add(heraldry);
}

// Real dimensional masonry and gilded trim around the existing window.
// All blocks use just two instanced meshes and no extra lights.
export function addWindowMasonry (scene)
{
    const [left, bottom, right, top] = H.window.hole;
    const z = H.back + 0.09;
    const stone = [];
    const brass = [];
    const block = (list, x, y, z, w, h, d, angle = 0) => list.push({ x, y, z, w, h, d, angle });
    for (const side of [-1, 1])
    {
        const x = side < 0 ? left - 0.18 : right + 0.18;
        for (let y = bottom + 0.22; y < top; y += 0.44)
            block(stone, x, y, z, 0.36, 0.4, 0.22);
        block(brass, x, bottom + 0.04, z + 0.12, 0.44, 0.08, 0.13);
        block(brass, x, top - 0.08, z + 0.12, 0.44, 0.1, 0.13);
    }
    block(stone, 0, bottom - 0.13, z, right - left + 0.72, 0.18, 0.35);
    block(brass, 0, bottom - 0.03, z + 0.12, right - left + 0.72, 0.045, 0.12);
    for (let i = 0; i < 11; i++)
        block(stone, left - 0.18 + (right - left + 0.36) * i / 10, top + 0.17, z, 0.37, 0.33, 0.22);
    block(brass, 0, top + 0.37, z, right - left + 0.72, 0.07, 0.26);

    const make = (items, tint, metalness) =>
    {
        const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
            new THREE.MeshStandardMaterial({ color: color(tint), roughness: 0.85, metalness }), items.length);
        const dummy = new THREE.Object3D();
        items.forEach((b, i) =>
        {
            dummy.position.set(b.x, b.y, b.z);
            dummy.scale.set(b.w, b.h, b.d);
            dummy.rotation.z = b.angle;
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
        mesh.receiveShadow = true;
        scene.add(mesh);
    };
    make(stone, D.masonry.stone, 0);
    make(brass, D.masonry.gold, 0.2);
}

// Small solid emissive flames on the real candelabra models. No additional point lights.
export function addCourtFlame (scene, hall, at, size, stage)
{
    const material = new THREE.MeshBasicMaterial({ color: stage >= 4 ? D.flame.blue : D.flame.gold });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1), material);
    core.position.fromArray(at);
    core.scale.set(size * 0.36, size, size * 0.36);
    scene.add(core);
    hall.flames.push({ core, size, phase: hall.flames.length * 1.7 });
}

export function animateCourtFlames (hall, now, keep)
{
    for (const { core, size, phase } of hall.flames)
    {
        const wave = 0.86 + Math.sin(now * 0.013 + phase) * 0.14;
        core.scale.y = size * wave * Math.max(0.55, keep);
        core.rotation.y = now * 0.001 + phase;
    }
}

export function turnCourtFlamesBlue (hall)
{
    hall.flames.forEach(({core}) => core.material.color.set(D.flame.blue));
}

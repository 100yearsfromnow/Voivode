// The opening shot: a real 3D castle and an extruded version of our original logo.
// Everything is rendered by the same hard-pixel 3D world as the throne room.
import * as THREE from 'three';
import { aimCamera, showWorld, hideWorld } from '../../three/world.js';
import { hardPixels } from '../../three/textures.js';
import { buildCastle } from './castle3d.js';

import title from '../../data/title.json';

const C = title.cinematic;

export function startCinematicTitle (scene)
{
    const geometries = new Set();
    const materials = new Set();
    const textures = new Set();
    const mesh = (parent, geometry, material, x = 0, y = 0, z = 0) =>
    {
        const object = new THREE.Mesh(geometry, material);
        object.position.set(x, y, z);
        parent.add(object);
        geometries.add(geometry);
        materials.add(material);
        return object;
    };
    const dispose = () =>
    {
        geometries.forEach((g) => g.dispose());
        materials.forEach((m) => m.dispose());
        textures.forEach((t) => t.dispose());
    };

    try
    {
        // Phaser has already loaded this PNG. The silhouette becomes actual metal edges.
        const source = scene.textures.get('title_logo').getSourceImage();
        const logo = new THREE.Group();
        logo.add(buildLogo(source,mesh,textures));
        const sky = makeSky(textures);
        let time = 0;
        scene.logoIntroProgress=0;
        showWorld((w) =>
        {
            w.scene.background = sky;
            w.scene.add(new THREE.AmbientLight(C.colors.ambient, C.ambient));
            const key = new THREE.DirectionalLight(C.colors.key, C.key);
            key.position.set(-5, 8, 7);
            const rim = new THREE.DirectionalLight(C.colors.rim, C.rim);
            rim.position.set(6, 4, -7);
            w.scene.add(key, rim);
            const warm=new THREE.DirectionalLight(0xffd28a,2.7);warm.position.set(-2,4,7);w.scene.add(warm);
            const cold=new THREE.DirectionalLight(0xaacbff,1.6);cold.position.set(4,2,-4);w.scene.add(cold);
            buildCastle(w.scene);
            w.scene.add(logo);
            const framing = new THREE.PerspectiveCamera(C.fov, w.camera.aspect, 0.05, 60);
            const forward = new THREE.Vector3();
            const up = new THREE.Vector3();
            const halfH = C.logoDistance * Math.tan(THREE.MathUtils.degToRad(C.fov / 2));
            logo.scale.setScalar(halfH * 2 * w.camera.aspect * C.logoWidth);
            const frame = (dt) =>
            {
                time += dt;
                scene.logoIntroProgress=Math.min(1,time/2);
                const position = [...C.camera];
                position[0] += Math.sin(time * C.orbitSpeed) * C.orbit;
                aimCamera(position, C.lookAt, C.fov);
                framing.position.fromArray(position);
                framing.lookAt(new THREE.Vector3().fromArray(C.lookAt));
                framing.getWorldDirection(forward);
                up.set(0, 1, 0).applyQuaternion(framing.quaternion);
                logo.position.copy(framing.position).addScaledVector(forward, C.logoDistance)
                    .addScaledVector(up, halfH * (1 - 2 * C.logoCenter / 640));
                logo.quaternion.copy(framing.quaternion);
                logo.rotateY((1-scene.logoIntroProgress)*.20+Math.sin(time*C.logoSpeed)*C.logoTurn);
                logo.rotateX(Math.sin(time*.62)*.035);
            };
            w.onFrame = frame;
            frame(0);
        });
        scene.events.once('shutdown', () =>
        {
            hideWorld();
            dispose();
        });
        return true;
    }
    catch (error)
    {
        // The original painted title remains available if the 3D version cannot start.
        hideWorld();
        dispose();
        console.warn('3D title unavailable, using the painted title.', error);
        return false;
    }
}

// A small hand-dithered sky texture: no new external image or model download required.
function makeSky (textures)
{
    const canvas = document.createElement('canvas');
    canvas.width = 432;
    canvas.height = 768;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    C.sky.forEach((color, i) => gradient.addColorStop(i / (C.sky.length - 1), color));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const glow = ctx.createRadialGradient(316, 124, 8, 316, 124, 82);
    glow.addColorStop(0, '#ddd0b2');
    glow.addColorStop(0.22, '#b7ad9d');
    glow.addColorStop(1, 'rgba(182,170,167,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(230, 38, 172, 172);
    let seed = 19;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 60; i++)
    {
        ctx.fillStyle = 'rgba(220,211,206,0.35)';
        ctx.fillRect(rand() * 432, rand() * 276, 1, 1);
    }
    for (let i = 0; i < 17; i++)
    {
        const x = rand() * 432;
        const y = 96 + rand() * 280;
        const cloud = ctx.createRadialGradient(x, y, 0, x, y, 105);
        cloud.addColorStop(0, 'rgba(40,39,54,0.29)');
        cloud.addColorStop(1, 'rgba(40,39,54,0)');
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, 0.16);
        ctx.translate(-x, -y);
        ctx.fillStyle = cloud;
        ctx.fillRect(x - 110, y - 110, 220, 220);
        ctx.restore();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearFilter;
    textures.add(texture);
    return texture;
}

// Preserve the eagle and lettering exactly. A textured front, plus solid gold edges
// traced from the alpha mask, makes this a three-dimensional object, not a billboard.
function buildLogo (source, mesh, textures)
{
    const logo = new THREE.Group();
    const image = document.createElement('canvas');
    image.width = source.width;
    image.height = source.height;
    const ctx = image.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0);
    const { width: w, height: h } = image;
    const pixels = ctx.getImageData(0, 0, w, h).data;
    const solid = (x, y) => x >= 0 && x < w && y >= 0 && y < h && pixels[(y * w + x) * 4 + 3] >= 128;
    const depth = C.logoDepth / 2;
    const verts = [];
    const edge = (x1, y1, x2, y2) =>
    {
        const a = [x1 / w - 0.5, (h / 2 - y1) / w, depth];
        const b = [x2 / w - 0.5, (h / 2 - y2) / w, depth];
        const c = [b[0], b[1], -depth];
        const d = [a[0], a[1], -depth];
        verts.push(...a, ...b, ...c, ...a, ...c, ...d);
    };
    for (let y = 0; y < h; y++)
    {
        for (let x = 0; x < w; x++)
        {
            if (!solid(x, y)) continue;
            if (!solid(x, y - 1)) edge(x, y, x + 1, y);
            if (!solid(x + 1, y)) edge(x + 1, y, x + 1, y + 1);
            if (!solid(x, y + 1)) edge(x + 1, y + 1, x, y + 1);
            if (!solid(x - 1, y)) edge(x, y + 1, x, y);
        }
    }
    const sides = new THREE.BufferGeometry();
    sides.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    sides.computeVertexNormals();
    mesh(logo, sides, new THREE.MeshStandardMaterial({ color: C.colors.logoEdge, metalness: 0.55, roughness: 0.42, side: THREE.DoubleSide }));
    const map = hardPixels(new THREE.CanvasTexture(image));
    textures.add(map);
    const positions=[],uvs=[];
    const quad=(x0,y0,x1,y1,z,back)=>{
        const points=[[x0,y0],[x0,y1],[x1,y1],[x0,y0],[x1,y1],[x1,y0]];
        if(back)points.reverse();
        for(const [x,y] of points){
            positions.push(x/w-.5,(h/2-y)/w,z);
            uvs.push(x/w,1-y/h);
        }
    };
    for(let y=0;y<h;y++){
        for(let x=0;x<w;){
            if(!solid(x,y)){x++;continue;}
            const start=x;
            while(x<w&&solid(x,y))x++;
            quad(start,y,x,y+1,depth,false);
            quad(start,y,x,y+1,-depth,true);
        }
    }
    const faceGeometry=new THREE.BufferGeometry();
    faceGeometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    faceGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    faceGeometry.computeVertexNormals();
    const face=new THREE.MeshStandardMaterial({map,roughness:.47,metalness:.30,
        emissiveMap:map,emissive:0xffffff,emissiveIntensity:.30,side:THREE.DoubleSide});
    mesh(logo,faceGeometry,face);
    return logo;
}

// The opening shot: a real 3D castle and an extruded version of our original logo.
// Everything is rendered by the same hard-pixel 3D world as the throne room.
import * as THREE from 'three';
import { aimCamera, showWorld, hideWorld, world } from '../../three/world.js';
import { hardPixels, stoneMaterial } from '../../three/textures.js';
import { loadRegisteredModels, makeFittedProp } from '../../three/models.js';
import {makeFlyer,flap,disposeAmbient} from '../../three/ambient3d.js';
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
        const flatLogo=buildLogo(source,mesh,textures);logo.add(flatLogo);
        let active=true,flyers=[],intro=null;
        scene.logoIntroProgress=-1;
        scene.events.once('shutdown',()=>{active=false;flyers.forEach(disposeAmbient);});
        // Keep the original title visible immediately. Upgrade only while this
        // title is still active; no first-render wait for the GLB downloads.
        loadRegisteredModels(['logo','crow','bat']).then(()=>{
            if(!active||!scene.sys.isActive())return;
            const sculpt=makeFittedProp('logo',1,'x');
            if(sculpt.children.length){
                const size=new THREE.Box3().setFromObject(sculpt,true).getSize(new THREE.Vector3());
                sculpt.position.y=-size.y/2;sculpt.visible=false;logo.add(sculpt);
                // Preserve the highly legible original title; the sculpt is a brief, polished intro.
                const gold=[];
                sculpt.traverse(o=>{if(!o.isMesh)return;const polish=source=>{const m=source.clone();m.color.set(0xf3c878);m.metalness=.48;m.roughness=.26;m.emissive.set(0x9c5a19);m.emissiveIntensity=.42;m.transparent=true;m.opacity=0;m.depthWrite=false;materials.add(m);gold.push(m);return m;};o.material=Array.isArray(o.material)?o.material.map(polish):polish(o.material);});
                const flat=[];flatLogo.traverse(o=>{if(!o.isMesh)return;for(const m of [].concat(o.material)){m.transparent=true;flat.push(m);}});
                const glint=new THREE.PointLight(0xffe4aa,0,1.5,1.1);logo.add(glint);
                intro={sculpt,gold,flat,glint,elapsed:0,baseY:sculpt.position.y,scale:sculpt.scale.clone()};
            }
            for(const [name,size] of [['crow',.24],['bat',.19]]){
                const f=makeFlyer(name,size);
                if(f){world.scene.add(f.root);flyers.push(f);}
            }
        });
        const sky = makeSky(textures);
        let time = 0;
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
            buildCastle(w.scene, mesh, textures);
            w.scene.add(logo);
            const framing = new THREE.PerspectiveCamera(C.fov, w.camera.aspect, 0.05, 60);
            const forward = new THREE.Vector3();
            const up = new THREE.Vector3();
            const halfH = C.logoDistance * Math.tan(THREE.MathUtils.degToRad(C.fov / 2));
            logo.scale.setScalar(halfH * 2 * w.camera.aspect * C.logoWidth);
            const frame = (dt) =>
            {
                time += dt;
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
                logo.rotateY(Math.sin(time * C.logoSpeed) * C.logoTurn*.4);
                if(intro){
                    intro.elapsed+=dt;const u=Math.min(1,intro.elapsed/2),smooth=x=>x*x*(3-2*x);
                    // Two exclusive silhouettes. A short warm white glint masks each hard switch.
                    const sculptOn=u>=.22&&u<.76;
                    const flash=Math.max(0,1-Math.abs(u-.22)/.075,1-Math.abs(u-.76)/.075);
                    const alpha=sculptOn?1:0;
                    w.fx.flash=Math.max(w.fx.flash,flash*.98);
                    flatLogo.visible=!sculptOn;
                    scene.logoIntroProgress=u;
                    intro.sculpt.visible=sculptOn;intro.sculpt.position.y=intro.baseY+(1-smooth(Math.min(1,u/.5)))*.30;
                    intro.sculpt.position.z=.04;
                    intro.sculpt.scale.copy(intro.scale).multiplyScalar(.82+.18*smooth(Math.min(1,u/.5)));
                    intro.gold.forEach(m=>m.opacity=alpha);
                    intro.flat.forEach(m=>{m.opacity=1;m.depthWrite=true;});
                    intro.glint.position.set(-.6+1.2*u,.08,.15);intro.glint.intensity=alpha*1.4;
                    if(u>=1){flatLogo.visible=true;intro.sculpt.removeFromParent();intro.glint.removeFromParent();intro.flat.forEach(m=>{m.opacity=1;m.depthWrite=true;});intro=null;}
                }
                flyers.forEach((f,i)=>{
                    const a=time*(.30+i*.08)+i*2.5;
                    f.root.position.set(Math.sin(a)*5,4.2+i*.6+Math.sin(a*3)*.15,-4+Math.cos(a)*1.5);
                    f.root.rotation.y=Math.atan2(5*Math.cos(a),-1.5*Math.sin(a));f.root.rotation.z=Math.sin(a*3)*.10;
                    flap(f,time,i);
                });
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

// A small fortress on a rocky ridge. Towers, crenellations, gate and roofs are solid meshes.
function buildCastle (scene, mesh, textures)
{
    const stone = stoneMaterial(C.stone, 2.0, 4.0, 17);
    textures.add(stone.map);
    const mat = (name, options = {}) => new THREE.MeshStandardMaterial({ color: C.colors[name], roughness: 0.88, ...options });
    const trim = mat('trim');
    const roof = mat('roof');
    const rock = mat('rock', { flatShading: true });
    const darkRock = mat('darkRock', { flatShading: true });
    const gate = mat('gate');
    const glow = new THREE.MeshBasicMaterial({ color: C.colors.window });
    const recess = new THREE.MeshStandardMaterial({ color: '#24222a', roughness: 1 });
    const iron = new THREE.MeshStandardMaterial({ color: '#31313a', roughness: 0.65, metalness: 0.35 });
    const hill = new THREE.Group();
    scene.add(hill);
    const box = (parent, m, x, y, z, w, h, d) => mesh(parent, new THREE.BoxGeometry(w, h, d), m, x, y, z);
    const ridge = mesh(hill, new THREE.IcosahedronGeometry(1, 1), rock, 0, -1.35, 0);
    ridge.scale.set(5.4, 2.5, 4.2);
    [-1, 1].forEach((side) =>
    {
        const peak = mesh(hill, new THREE.IcosahedronGeometry(1, 0), darkRock, side * 3.5, -2.0, 0.8);
        peak.scale.set(3.1, 2.2, 3.2);
        const distant = mesh(scene, new THREE.IcosahedronGeometry(1, 0), darkRock, side * 9, -1.2, -11);
        distant.scale.set(9, 3.8, 5);
    });
    const castle = new THREE.Group();
    castle.position.y = 0.55;
    scene.add(castle);
    const windows = (x, y, z, count, gap) =>
    {
        for (let i = 0; i < count; i++)
        {
            const wx = x + (i - (count - 1) / 2) * gap;
            box(castle, trim, wx, y, z, 0.31, 0.56, 0.08);
            box(castle, recess, wx, y, z + 0.045, 0.21, 0.42, 0.035);
            box(castle, glow, wx, y - 0.025, z + 0.067, 0.13, 0.29, 0.016);
            const arch = mesh(castle, new THREE.ConeGeometry(0.13, 0.22, 4), recess, wx, y + 0.26, z + 0.03);
            arch.scale.z = 0.28;
            arch.rotation.y = Math.PI / 4;
            box(castle, iron, wx, y - 0.02, z + 0.082, 0.018, 0.30, 0.018);
            box(castle, trim, wx, y - 0.29, z + 0.045, 0.40, 0.07, 0.12);
        }
    };
    const battlements = (x, y, z, width, depth) =>
    {
        box(castle, trim, x, y - 0.12, z, width + 0.18, 0.23, depth + 0.18);
        for (let i = -1; i <= 1; i++)
        {
            for (const side of [-1, 1])
            {
                box(castle, stone, x + i * width / 3, y + 0.16, z + side * depth / 2, 0.25, 0.34, 0.25);
                if (i !== 0) box(castle, stone, x + side * width / 2, y + 0.16, z + i * depth / 3, 0.25, 0.34, 0.25);
            }
        }
    };
    const tower = (x, z, width, height, peaked) =>
    {
        box(castle, stone, x, height / 2, z, width, height, width);
        box(castle, trim, x, height * 0.72, z, width + 0.08, 0.12, width + 0.08);
        for (const side of [-1, 1])
        {
            box(castle, trim, x + side * (width / 2 - 0.06), height * 0.45, z + width / 2 + 0.026, 0.12, height * 0.90, 0.12);
            box(castle, trim, x + side * (width / 2 - 0.06), height * 0.95, z + width / 2 + 0.026, 0.19, 0.18, 0.15);
        }
        box(castle, trim, x, 0.16, z, width + 0.16, 0.27, width + 0.16);
        windows(x, height * 0.53, z + width / 2 + 0.02, 1, 0.5);
        windows(x, height * 0.84, z + width / 2 + 0.02, 2, 0.42);
        battlements(x, height, z, width, width);
        if (peaked)
        {
            const cap = mesh(castle, new THREE.ConeGeometry(width * 0.82, width * 1.02, 4), roof, x, height + width * 0.56, z);
            cap.rotation.y = Math.PI / 4;
            box(castle, trim, x, height + width * 1.13, z, 0.065, 0.28, 0.065);
        }
    };
    // The keep sits behind the lower gatehouse, and the curtain walls join four towers.
    tower(0, -1.05, 2.05, 5.25, true);
    tower(-2.55, -0.9, 1.15, 3.65, true);
    tower(2.55, -0.9, 1.15, 4.05, true);
    for (const x of [-2.55, 2.55])
    {
        box(castle, stone, x, 1.15, 0.45, 0.55, 2.3, 2.7);
        tower(x, 1.7, 1.25, 3.1, true);
    }
    box(castle, stone, 0, 1.15, 1.7, 4.9, 2.3, 0.65);
    battlements(0, 2.3, 1.7, 4.9, 0.65);
    box(castle, trim, 0, 0.91, 2.07, 1.4, 1.82, 0.12);
    box(castle, gate, 0, 0.74, 2.15, 1.12, 1.48, 0.08);
    const arch = mesh(castle, new THREE.TorusGeometry(0.66, 0.105, 5, 16, Math.PI), trim, 0, 1.4, 2.18);
    box(castle, trim, -0.66, 0.75, 2.18, 0.19, 1.35, 0.14);
    box(castle, trim, 0.66, 0.75, 2.18, 0.19, 1.35, 0.14);
    box(castle, gate, 0, 0.05, 3.05, 1.25, 0.15, 1.9);
    for (let i = -2; i <= 2; i++)
        box(castle, trim, i * 0.21, 0.74, 2.20, 0.035, 1.45, 0.04);
    windows(-1.7, 1.63, 2.06, 2, 0.52);
    windows(1.7, 1.63, 2.06, 2, 0.52);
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
    const face = new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide });
    mesh(logo, new THREE.PlaneGeometry(1, h / w), face, 0, 0, depth + 0.0001);
    mesh(logo, new THREE.PlaneGeometry(1, h / w), face, 0, 0, -depth - 0.0001);
    return logo;
}

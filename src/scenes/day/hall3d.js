// The throne hall in 3D, built from the models (src/three/models.js) as seen from Vlad's desk:
// a stone floor with a red runner, stone walls, pillars down both sides with banners, the
// throne on its dais under the Gothic window at the back, candelabras and a brazier whose
// lights flicker, a cage hanging from the ceiling, and Vlad's desk in front with the coins
// and the quill and scroll on it. The window and what shows through it are in window3d.js.
// Every place and size is in juice.json "hall"; the lights are juice.json "lights".
import * as THREE from 'three';
import { makeProp, makeFittedProp } from '../../three/models.js';
import { color, stoneMaterial, woodTexture, picture } from '../../three/textures.js';
import { aimCamera } from '../../three/world.js';
import { addPalaceDetails } from './palaceDetails3d.js';
import juice from '../../data/juice.json';
import { addRoyalRunner, addWindowMasonry, croppedPlane, addCourtFlame, animateCourtFlames, turnCourtFlamesBlue } from './courtDecor.js';

const H = juice.hall;
const L = juice.lights;

// Builds the hall into `world.scene`. Returns what the day needs to move later:
// { candles: [lights], brazier: light, coins: model, rim, key }.
export function buildHall (world, stage)
{
    const scene = world.scene;
    world.deskGrade=true;
    scene.background = color(juice.render.background);
    aimCamera(juice.camera.position, juice.camera.lookAt);

    const hall = { candles: [], flames: [] };

    addRoom(scene);
    addPalaceDetails(scene);
    addLights(scene, hall, stage);
    addThrone(scene);
    addPillarsAndBanners(scene);
    addWallArt(scene);
    addCandelabras(scene, hall, stage);
    addBrazier(scene, hall);
    addCage(scene);
    for(const side of [-1,1]){
        const sconce=makeFittedProp('sconce',.65,'y');
        if(sconce.children.length){
            sconce.position.set(side*(H.width/2-.22),2.05,-2.25);
            sconce.rotation.y=-side*Math.PI/2;scene.add(sconce);
        }
    }
    addDesk(scene, hall);

    return hall;
}

// Puts a prop at [x, y, z], `size` metres, turned `turn` degrees.
function place (scene, name, at, size, turn = 0)
{
    const prop = makeProp(name, size);
    prop.position.fromArray(at);
    prop.rotation.y = THREE.MathUtils.degToRad(turn);
    scene.add(prop);
    return prop;
}

// ---------------------------------------------------------------- Floor, walls, carpet

function addRoom (scene)
{
    const depth = H.front - H.back;
    const middleZ = (H.front + H.back) / 2;

    // The floor: stone slabs that take the shadows and the blood.
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(H.width, depth), stoneMaterial(H.floorStone, H.width, depth, 3));
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = middleZ;
    floor.receiveShadow = true;
    scene.add(floor);

    addRoyalRunner(scene);

    // The side walls.
    [ -1, 1 ].forEach((side) =>
    {
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(depth, H.height), stoneMaterial(H.stone, depth, H.height, 5 + side));
        wall.rotation.y = -side * Math.PI / 2;
        wall.position.set(side * H.width / 2, H.height / 2, middleZ);
        wall.receiveShadow = true;
        scene.add(wall);
    });

    addBackWall(scene);

    // The ceiling: dark stone, mostly lost in the shadows.
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(H.width, depth), stoneMaterial(H.stone, H.width, depth, 9));
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, H.height, middleZ);
    scene.add(ceiling);
}

// The back wall, in four pieces round the window's hole, and the window model in the hole.
function addBackWall (scene)
{
    const [ left, bottom, right, top ] = H.window.hole;
    const half = H.width / 2;
    const z = H.back;
    const pieces = [
        [ -half, 0, left, H.height ],        // left of the window
        [ right, 0, half, H.height ],        // right of it
        [ left, 0, right, bottom ],          // under it
        [ left, top, right, H.height ]       // over it
    ];

    pieces.forEach(([ x0, y0, x1, y1 ], i) =>
    {
        const w = x1 - x0;
        const h = y1 - y0;
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), stoneMaterial(H.stone, w, h, 11 + i));
        wall.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
        wall.receiveShadow = true;
        scene.add(wall);
    });

    place(scene, 'window', H.window.at, H.window.size, H.window.turn);
    addWindowMasonry(scene);
}

// ---------------------------------------------------------------- Lights

function addLights (scene, hall, stage)
{
    scene.add(new THREE.AmbientLight(color(L.ambient.color), L.ambient.intensity));

    // The one light that casts shadows.
    const key = new THREE.DirectionalLight(color(L.key.color), L.key.intensity);
    key.position.fromArray(L.key.position);
    key.castShadow = true;
    key.shadow.mapSize.set(juice.render.shadowMapSize, juice.render.shadowMapSize);
    Object.assign(key.shadow.camera, L.key.shadow);
    key.shadow.bias = -0.002;
    key.shadow.normalBias = 0.02;
    key.target.position.set(0, 0, -1);
    scene.add(key, key.target);
    hall.key = key;
    const fill = new THREE.PointLight(color(L.wallFill.color), L.wallFill.intensity, 0, 1.1);
    fill.position.fromArray(L.wallFill.position);
    scene.add(fill);

    // The cold light from the window, behind the prisoners: it outlines them.
    const rim = new THREE.DirectionalLight(color(L.rim.color), L.rim.intensity);
    rim.position.fromArray(L.rim.position);
    scene.add(rim);
    hall.rim = rim;
    hall.stage = stage;
}

// ---------------------------------------------------------------- The props

function addThrone (scene)
{
    const d = H.dais;
    const dais = new THREE.Mesh(new THREE.BoxGeometry(d.width, d.height, d.depth), new THREE.MeshStandardMaterial({ color: color(d.color), roughness: 1 }));
    dais.position.set(0, d.height / 2, d.z);
    dais.receiveShadow = true;
    dais.castShadow = true;
    scene.add(dais);

    place(scene, 'throne', H.throne.at, H.throne.size, H.throne.turn);
}

function addPillarsAndBanners (scene)
{
    const p = H.pillars;
    p.z.forEach((z) => [ -1, 1 ].forEach((side) => place(scene, 'pillar', [ side * p.x, 0, z ], p.size)));

    // Banners on the side walls, turned to face across the hall.
    const b = H.banners;
    b.z.forEach((z) => [ -1, 1 ].forEach((side) =>
    {
        place(scene, 'banner', [ side * b.x, b.y - b.size / 2, z ], b.size, -side * b.turn);
    }));
}

// Reuse the existing hand-painted icons as texture panels within the 3D architecture.
// Frames are real geometry; the small source crops keep the look of the original art.
function addWallArt (scene)
{
    const a = H.wallArt;
    const [w, h] = a.size;
    const frame = new THREE.MeshStandardMaterial({ color: color(a.frameColor), roughness: 0.65, metalness: 0.25 });
    const back = new THREE.MeshStandardMaterial({ color: color(a.backColor), roughness: 0.9 });

    a.panels.forEach(({ at, crop, turn = 0 }) =>
    {
        const group = new THREE.Group();
        group.position.fromArray(at);
        group.rotation.y = THREE.MathUtils.degToRad(turn);
        const surround = new THREE.Mesh(new THREE.BoxGeometry(w + 2 * a.frame, h + 2 * a.frame, 0.06), frame);
        group.add(surround);

        const inset = new THREE.Mesh(new THREE.PlaneGeometry(w, h), back);
        inset.position.z = 0.031;
        group.add(inset);

        const painting = new THREE.Mesh(croppedPlane(w - a.frame, h - a.frame, crop, a.pictureSize),
            new THREE.MeshStandardMaterial({ map: picture(a.picture), roughness: 0.95 }));
        painting.position.z = 0.034;
        group.add(painting);
        scene.add(group);
    });
}

// Candelabras, each with a flickering point light over its candles (blue from stage 4).
function addCandelabras (scene, hall, stage)
{
    const c = H.candelabras;

    c.spots.forEach((spot, i) =>
    {
        place(scene, 'candelabra', spot, c.size);
        addCourtFlame(scene, hall, [spot[0], spot[1] + c.size * c.flameHeight + 0.03, spot[2]], H.decor.flame.size, stage);
        // Only the two near the prisoners get a real light (lights cost frame time).
        if (i >= 2) return;

        const light = new THREE.PointLight(color(stage >= 4 ? L.candle.blue : L.candle.color), L.candle.intensity, L.candle.distance, L.candle.decay);
        light.position.set(spot[0], spot[1] + c.size * c.flameHeight, spot[2]);
        light.userData.phase = i * 2.1;
        scene.add(light);
        hall.candles.push(light);
    });
}

function addBrazier (scene, hall)
{
    const b = H.brazier;
    place(scene, 'brazier', b.at, b.size);

    const light = new THREE.PointLight(color(L.brazier.color), L.brazier.intensity, L.brazier.distance, L.brazier.decay);
    light.position.set(b.at[0], b.at[1] + b.size * 0.9, b.at[2]);
    scene.add(light);
    hall.brazier = light;
}

// The cage hangs on a chain from the ceiling.
function addCage (scene)
{
    const c = H.cage;
    place(scene, 'cage', c.at, c.size);

    const top = c.at[1] + c.size;
    const chain=makeFittedProp('chains',H.height-top,'longY');
    if(chain.children.length){chain.position.set(c.at[0],top,c.at[2]);scene.add(chain);}
    else{
        const fallback=new THREE.Mesh(new THREE.BoxGeometry(.03,H.height-top,.03),new THREE.MeshStandardMaterial({color:color(c.chain)}));
        fallback.position.set(c.at[0],(top+H.height)/2,c.at[2]);scene.add(fallback);
    }
}

// Vlad's desk: a thick wooden top in front of the camera, with the coins and the quill and
// scroll on it. (The chalice and the hourglass are drawn by Phaser on top: deskThings.js.)
function addDesk (scene, hall)
{
    const d = H.desk;
    const depth = d.near - d.far;
    // The top: dark polished planks, lit by Vlad's own desk candle (below), so it never goes
    // muddy in the hall's shadows.
    const planks = woodTexture(d.wood);
    planks.repeat.set(...d.finish.grainScale);
    const wood = new THREE.MeshPhysicalMaterial({ map: planks, roughness: d.finish.roughness, metalness: 0, clearcoat:.38, clearcoatRoughness:.25, emissive:color(d.finish.emissive), emissiveIntensity:d.finish.emissiveIntensity });
    const edge = new THREE.MeshStandardMaterial({ color: color(d.edge), roughness: 0.8 });

    // A box: its sides are the dark edge, its top the wood.
    const top = new THREE.Mesh(new THREE.BoxGeometry(d.width, d.thickness, depth), [ edge, edge, wood, edge, edge, edge ]);
    top.position.set(0, d.top - d.thickness / 2, (d.far + d.near) / 2);
    top.receiveShadow = true;
    top.castShadow = true;
    scene.add(top);

    // A heraldic wooden inlay laid into the desk surface; it uses the original eagle art.
    const band = H.decor.deskBand;
    const inset = new THREE.Mesh(new THREE.PlaneGeometry(band.width, band.height),
        new THREE.MeshStandardMaterial({ map: picture(band.picture), color: color(d.wood.light), roughness: .7 }));
    inset.rotation.x = -Math.PI / 2;
    inset.position.set(0, d.top + 0.003, 2.98);
    inset.receiveShadow = true;
    scene.add(inset);

    // The desk's front panel, down to the floor, hides the prisoners' knees.
    const front = new THREE.Mesh(new THREE.BoxGeometry(d.width, d.top, 0.08), edge);
    front.position.set(0, d.top / 2, d.far + 0.04);
    scene.add(front);
    // Retain the calibrated top and interaction plane; dress the front with the
    // imported desk only if its bounds are usable.
    const carved=makeFittedProp('desk',d.width,'x');
    if(carved.children.length){
        const size=new THREE.Box3().setFromObject(carved,true).getSize(new THREE.Vector3());
        if(size.y>0&&size.z>0){
            carved.scale.y*=d.top/size.y;carved.scale.z*=depth/size.z;
            carved.position.set(0,0,(d.far+d.near)/2);
            // Darken the imported wood only on this instance; keep the cached model intact.
            carved.traverse(o=>{if(!o.isMesh)return;const shade=source=>{const m=source.clone();m.color.multiplyScalar(.56);m.roughness=.52;m.emissive?.setHex(0x000000);return m;};o.material=Array.isArray(o.material)?o.material.map(shade):shade(o.material);});
            scene.add(carved);front.visible=false;hall.desk=carved;
        }
    }

    // Vlad's candle by the hourglass: it lights the desk and the faces of the prisoners.
    const c = d.candle;
    const candle = new THREE.PointLight(color(c.color), c.intensity, c.distance, c.decay);
    candle.position.fromArray(c.at);
    candle.userData.phase = 4;
    candle.userData.base = c.intensity;
    candle.userData.desk = true;
    scene.add(candle);
    hall.candles.push(candle);

    const props = H.deskProps;
    hall.coins = place(scene, 'coins', props.coins.at, props.coins.size, props.coins.turn);
    place(scene, 'quill_scroll', props.quill_scroll.at, props.quill_scroll.size, props.quill_scroll.turn);
}

// The coin pile grows with the coins Vlad has taken (each one is a ring pick at sunset).
export function showCoins (hall, coins)
{
    const c = H.deskProps.coins;
    hall.coins.scale.setScalar(1 + Math.min(c.most, coins * c.growPerCoin));
}

// ---------------------------------------------------------------- Every frame

// The candles and the brazier flicker; lightning dims the candles (`dim` 0..1).
export function flickerHall (hall, dim = 0)
{
    const now = performance.now();
    const c = L.candle;
    const keep = Math.max(0, 1 - dim * juice.window.lightning.candleDim * 4);
    animateCourtFlames(hall, now, keep);

    hall.candles.forEach((light) =>
    {
        const wave = Math.sin(now * c.speed + light.userData.phase) * c.flicker * 0.5;
        light.intensity = Math.max(0, ((light.userData.base ?? c.intensity) + wave + Math.random() * c.flicker * 0.5) * keep);
    });

    const b = L.brazier;
    hall.brazier.intensity = (b.intensity + Math.sin(now * b.speed) * b.flicker * 0.5 + Math.random() * b.flicker * 0.5) * keep;
}

// From stage 4 the candle flames burn blue.
export function blueCandles (hall)
{
    hall.candles.forEach((light) => {if(!light.userData.desk)light.color.set(L.candle.blue);});
    turnCourtFlamesBlue(hall);
}


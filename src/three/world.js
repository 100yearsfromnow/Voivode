// The 3D world: one Three.js renderer for the whole game, drawn UNDER Phaser.
//
// How the two layers fit together:
//   - Three.js draws the 3D world (the hall, the prisoners, the stakes, the blood, the gate,
//     the head on the stake) into a small picture, juice.json "render" (216 x 384), then a
//     post shader posterizes its colours, darkens the corners (vignette), adds the red of
//     blood and frenzy, the grey of withering and the white of a flash. That small picture
//     is blown up to fill the game with hard square pixels (image-rendering: pixelated).
//   - Phaser draws on a see-through canvas on top: the hands, the chalice, the hourglass,
//     the banners, the shouts, the buttons. It also takes every touch and plays the sound.
//
// A scene says what the 3D world shows with showWorld(buildFn) and hides it with hideWorld().
// Every frame (main.js) renderWorld() copies the Phaser camera's shake, turn and drop onto the
// 3D camera, so every shake in the game moves both layers, then draws.
import * as THREE from 'three';
import juice from '../data/juice.json';

const R = juice.render;

// Everything about the 3D world lives on this one object.
export const world = {
    renderer: null,
    canvas: null,
    scene: new THREE.Scene(),
    foreground: new THREE.Scene(),
    foregroundCamera: new THREE.OrthographicCamera(0, 360, 640, 0, 0.1, 2000),
    camera: new THREE.PerspectiveCamera(juice.camera.fov, R.width / R.height, juice.camera.near, juice.camera.far),
    base: { position: new THREE.Vector3(), lookAt: new THREE.Vector3(), roll: 0 },
    // Screen effects, each from 0 (none) to 1, set by the scenes and faded here.
    fx: { flash: 0, redFlash: 0, red: 0, frenzy: 0, grey: 0, lightning: 0, punch: 0, black: 0 },
    onFrame: null,      // a function (realDt) the current shot runs every frame, or null
    deskGrade: false,
    visible: false
};

let impactPunch = null;
export function punchAt(point,attack,release,distance,aim){impactPunch={point:point.clone(),attack,release,distance,aim,t:0};}

let target = null;      // the small picture the world is drawn into
let post = null;        // the post shader's material
let postScene = null;
let postCamera = null;

// Makes the renderer and its canvas once, inside `parent` (the <div id="game">).
export function createWorld (parent)
{
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(1);
    renderer.setSize(R.width, R.height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.BasicShadowMap;   // hard shadow edges: the retro look, and cheap
    // The shadows are of things that stand still (pillars, throne, desk), so they are drawn
    // once when a shot is built (showWorld), not every frame: a big saving on a phone.
    renderer.shadowMap.autoUpdate = false;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const canvas = renderer.domElement;
    canvas.style.position = 'absolute';
    canvas.style.imageRendering = 'auto';
    canvas.style.display = 'none';
    parent.prepend(canvas);

    target = new THREE.WebGLRenderTarget(R.width, R.height, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter
    });
    target.texture.colorSpace = THREE.SRGBColorSpace;

    post = makePostShader();
    postScene = new THREE.Scene();
    postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));

    world.foregroundCamera.position.z = 1000;
    world.renderer = renderer;
    world.canvas = canvas;
    return world;
}

// Puts the 3D canvas exactly under Phaser's canvas (same place, same size on screen).
export function placeWorld (left, top, width, height)
{
    if (!world.canvas) return;

    Object.assign(world.canvas.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
}

// Throws away what the world showed, then lets `build(world)` make the new shot. It shows
// the 3D canvas. `build` may set world.onFrame for its own per-frame work.
export function showWorld (build)
{
    clearWorld();
    world.visible = true;
    world.canvas.style.display = 'block';
    build(world);
    world.renderer.shadowMap.needsUpdate = true;
}

// Hides the 3D world (a scene drawn only in 2D) and frees what it held.
export function hideWorld ()
{
    clearWorld();
    world.visible = false;
    if (world.canvas) world.canvas.style.display = 'none';
}

// Removes every object from the 3D scene. Shared things (the models' geometry and
// textures) stay loaded; only what was made for this shot is freed.
function clearWorld ()
{
    world.onFrame = null;
    world.deskGrade=false;
    impactPunch = null;
    world.scene.traverse(object => object.userData.disposeArchitecture?.());
    world.scene.clear();
    world.foreground.clear();
    world.scene.background = null;
    world.scene.fog = null;
    Object.keys(world.fx).forEach((key) => { world.fx[key] = 0; });
}

// Where the camera sits and looks (before shakes): the scenes call this.
export function aimCamera (position, lookAt, fov = juice.camera.fov)
{
    world.base.position.fromArray(position);
    world.base.lookAt.fromArray(lookAt);
    world.base.roll = 0;
    world.camera.fov = fov;
    world.camera.updateProjectionMatrix();
}

// Every frame: run the shot, follow the Phaser camera's shake, fade the effects, draw.
// `phaserCamera` is the main camera of the scene on top (or null).
// `deltaMs` is the time since the last frame (Phaser's game loop delta).
export function renderWorld (phaserCamera, deltaMs)
{
    const realDt = Math.min(0.05, deltaMs / 1000);

    if (!world.visible || !world.renderer) return;

    world.onFrame?.(realDt);
    if(impactPunch){impactPunch.t+=realDt;if(impactPunch.t>=impactPunch.attack+impactPunch.release)impactPunch=null;}
    followPhaserCamera(phaserCamera);
    fadeEffects(realDt);

    const u = post.uniforms;
    u.flash.value = world.fx.flash;
    u.redFlash.value = world.fx.redFlash;
    u.red.value = Math.max(world.fx.red, world.fx.frenzy);
    u.grey.value = world.fx.grey;
    u.lightning.value = world.fx.lightning;
    u.black.value = world.fx.black;
    u.desk.value = world.deskGrade?1:0;

    if (world.measurePerformance) { world.renderer.info.autoReset = false; world.renderer.info.reset(); }
    world.renderer.setRenderTarget(target);
    world.renderer.render(world.scene, world.camera);
    // First-person props use game-pixel coordinates; composite into the same low-res
    // render target and grade as the hall, before Phaser draws its HUD.
    if (world.foreground.children.length)
    {
        const autoClear = world.renderer.autoClear;
        try
        {
            world.renderer.autoClear = false;
            world.renderer.clearDepth();
            world.renderer.render(world.foreground, world.foregroundCamera);
        }
        finally { world.renderer.autoClear = autoClear; }
    }
    world.renderer.setRenderTarget(null);
    world.renderer.render(postScene, postCamera);
}

// The 3D camera copies the Phaser camera: its shake (in game pixels, turned into a small
// move), its turn (Vlad's view tipping over as he falls) and its drop (scrollY). The punch
// moves it a little forward (the impact's punch-in).
const FORWARD = new THREE.Vector3();
function followPhaserCamera (cam)
{
    const c = world.camera;
    const metres = juice.camera.metresPerPixel;
    let dx = 0;
    let dy = 0;
    let roll = world.base.roll;

    if (cam)
    {
        dx = (cam.shakeEffect?._offsetX ?? 0) * metres;
        dy = -((cam.shakeEffect?._offsetY ?? 0) + cam.scrollY) * metres;
        roll += cam.rotation;
    }

    c.position.copy(world.base.position);
    c.position.x += dx;
    c.position.y += dy;
    FORWARD.subVectors(world.base.lookAt, world.base.position).normalize();
    c.position.addScaledVector(FORWARD, world.fx.punch * juice.camera.punchMetres);
    const look=world.base.lookAt.clone();
    if(impactPunch){
        const p=impactPunch, u=p.t<p.attack?p.t/p.attack:1-(p.t-p.attack)/p.release;
        const k=Math.max(0,Math.min(1,u));const ease=k*k*(3-2*k);
        const towards=p.point.clone().sub(c.position).normalize();
        c.position.addScaledVector(towards,p.distance*ease);
        look.lerp(p.point,p.aim*ease);
    }
    c.lookAt(look.x+dx,look.y+dy,look.z);
    c.rotateZ(-roll);
}

// Flash, red and punch die away by themselves (real time, so even in a hit-stop).
function fadeEffects (realDt)
{
    const f = juice.render.fade;
    const per60 = realDt * 60;
    world.fx.flash *= f.flash ** per60;
    world.fx.redFlash *= f.redFlash ** per60;
    world.fx.red *= f.red ** per60;
    world.fx.punch *= f.punch ** per60;
    world.fx.lightning *= f.lightning ** per60;
}

// The post shader: grade, posterize, vignette, blood-red edges, grey, flash (white, or red).
function makePostShader ()
{
    const v = R.vignette;
    const e = R.bloodEdge;

    return new THREE.ShaderMaterial({
        uniforms: {
            t: { value: target.texture },
            red: { value: 0 },
            flash: { value: 0 },
            redFlash: { value: 0 },
            grey: { value: 0 },
            lightning: { value: 0 },
            black: { value: 0 },
            desk: { value: 0 }
        },
        vertexShader: 'varying vec2 v; void main () { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `
            uniform sampler2D t;
            uniform float red, flash, redFlash, grey, lightning, black, desk;
            varying vec2 v;
            void main () {
                vec3 c = texture2D(t, v).rgb;
                c = pow(c, vec3(${f(R.gamma)})) * vec3(${R.grade.map(f).join(', ')});    // warm grade
                c += vec3(${R.lightningColor.map(f).join(', ')}) * lightning;              // a lightning flash
                c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))), grey * ${f(R.greyMost)}); // withering
                // A fixed 2x2 Bayer pattern: hard pixels, no noise flicker or extra texture reads.
                vec2 pixel = mod(floor(gl_FragCoord.xy), 2.0);
                float threshold = mod(2.0 * pixel.x + 3.0 * pixel.y, 4.0);
                float dither = ((threshold + 0.5) / 4.0 - 0.5) * ${f(R.ditherStrength)};
                // Lower court foreground: keep the polished grain and soft stains.
                float smoothDesk=desk*(1.0-smoothstep(0.25,0.43,v.y));
                float levels=mix(${f(R.posterize)},255.0,smoothDesk);
                c = floor(clamp(c, 0.0, 1.0) * levels + 0.5 + dither*(1.0-smoothDesk)) / levels;
                float d = distance(v, vec2(${f(v.centre[0])}, ${f(v.centre[1])}));
                // GLSL smoothstep requires increasing bounds; invert its output for dark corners.
                c *= 1.0 - smoothstep(${f(v.inner)}, ${f(v.outer)}, d);
                c = mix(c, vec3(${e.color.map(f).join(', ')}), red * ${f(e.strength)} * smoothstep(${f(e.from)}, ${f(e.to)}, d)); // blood edge
                c = mix(c, vec3(${R.flashColor.map(f).join(', ')}), flash);                // white flash
                c = mix(c, vec3(${R.redFlashColor.map(f).join(', ')}), redFlash);          // red flash (a PERFECT KILL)
                c *= 1.0 - black;                                                          // fade to black
                gl_FragColor = vec4(c, 1.0);
            }`
    });
}

// A number written for GLSL (always with a decimal point).
function f (n)
{
    return Number.isInteger(n) ? `${n}.0` : String(n);
}

// Where a point in the 3D world lands on the 360 x 640 game screen: { x, y, behind }.
const SPOT = new THREE.Vector3();
export function toScreen (point)
{
    SPOT.copy(point).project(world.camera);
    return { x: (SPOT.x + 1) * 180, y: (1 - SPOT.y) * 320, behind: SPOT.z > 1 };
}


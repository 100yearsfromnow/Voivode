// Vlad's hands resting ON the desk (juice.json "hands"), shared by both hand sets:
// his own arms (courtHand3d.js) and Dracula's claws (vampireHands3d.js).
//
// The hands are drawn in world.foreground with an orthographic camera in game pixels
// (x right, y UP from the bottom of the screen, z towards the viewer), but the desk is in
// the perspective hall. So once, when the court is built, we project the desk through the
// hall camera (measureCourtDesk): where its front edge lands on screen (the "desk line")
// and how steeply Vlad looks down onto its top where his palms lie (the tilt). From those
// two numbers every frame builds a small "desk frame" for each hand:
//   F  forward along the desk top (away from Vlad: up the screen and into it)
//   N  straight up out of the desk top (the back of a resting hand faces this way)
//   I  across the desk, towards the middle (the thumb side of each hand)
// Each rig turns its hand to lie flat in that frame (palm down along -N, fingers along F).
import * as THREE from 'three';
import juice from '../../data/juice.json';
import { world } from '../../three/world.js';
import { LAYOUT } from './layout.js';

const H = juice.hands;
const DEG = Math.PI / 180;
let lastDesk = null;   // the last court's desk, for the ring screen and the end screen

// ------------------------------------------------------------------ The desk on screen

// Projects the desk through `camera`: { edgeY, tilt } in screen pixels (y down) and radians.
export function measureDesk (camera)
{
    const d = juice.hall.desk;
    camera.updateMatrixWorld();
    // The front edge (the side the prisoners kneel at) in the middle of the screen.
    const edge = new THREE.Vector3(0, d.top, d.far).project(camera);
    const edgeY = (1 - edge.y) * 320;
    // The tilt: the angle between Vlad's line of sight and the desk top, where the palms lie.
    const palmY = edgeY + H.rest.palmBelowEdge;
    const ray = new THREE.Vector3(0, 1 - palmY / 320, 0.5).unproject(camera).sub(camera.position).normalize();
    const tilt = Math.asin(THREE.MathUtils.clamp(-ray.y, 0.1, 1));
    lastDesk = { edgeY, tilt };
    return lastDesk;
}

// Called by the DayScene once the hall is built: measures through the hall camera at rest
// (no shake), so the line never moves while the camera shakes.
export function measureCourtDesk (scene)
{
    const camera = world.camera.clone();
    camera.position.copy(world.base.position);
    camera.lookAt(world.base.lookAt);
    scene.deskLine = measureDesk(camera);
}

// The desk for a scene: the court's own, else the last court's, else one measured from
// the court camera in juice.json (a ring screen before any day was played, in tests).
export function deskFor (scene)
{
    if (scene.deskLine) return scene.deskLine;
    if (lastDesk) return lastDesk;
    const c = juice.camera, r = juice.render;
    const camera = new THREE.PerspectiveCamera(c.fov, r.width / r.height, c.near, c.far);
    camera.position.fromArray(c.position);
    camera.lookAt(new THREE.Vector3().fromArray(c.lookAt));
    return measureDesk(camera);
}

// ------------------------------------------------------------------ The pose for one frame

// A fresh resting state for one hand (breathing phase, the next finger drum).
export function newRest (left)
{
    return { left, drumIn: between(H.drum.firstMin, H.drum.firstMax), drumT: -1, pressT: -1, lastLift: 0 };
}

// Moves a hand's timers on by `dt` seconds. `lift` is how high its gesture holds it now:
// when a lifted hand comes back down onto the wood, it presses (returns true once).
export function stepRest (rest, dt, lift)
{
    let landed = false;
    if (rest.lastLift > H.press.landLift && lift <= H.press.landLift) { rest.pressT = 0; landed = true; }
    rest.lastLift = lift;
    if (rest.pressT >= 0) { rest.pressT += dt; if (rest.pressT > H.press.seconds) rest.pressT = -1; }

    // Now and then, while resting, a slow drum of the fingers (or a claw tapping).
    if (lift > 0) rest.drumIn = Math.max(rest.drumIn, H.drum.firstMin);
    else if (rest.drumT >= 0) { rest.drumT += dt; if (rest.drumT > H.drum.seconds) { rest.drumT = -1; rest.drumIn = between(H.drum.everyMin, H.drum.everyMax); } }
    else if ((rest.drumIn -= dt) <= 0) rest.drumT = 0;
    return landed;
}

// Where and how one hand lies this frame. `gesture` is the gesturePose() of its gesture,
// `reach` 0..1 (a finger held on the screen), `time` seconds since the hands appeared,
// `set` the hand set's numbers (H.own or H.claws). Returns
//   { wrist, F, N, I, curl[], spread[], tipShare, lift }
// with the wrist in foreground units and a bend per finger in radians, in the order the
// set lists them in juice.json (his own: index, middle, ring, little, thumb).
export function restPlace (desk, rest, set, gesture, reach, time)
{
    const left = rest.left, side = left ? 1 : -1;
    const g = H.gesture;

    // The desk frame, turned so the fingers point a little inwards.
    const t = desk.tilt * H.rest.tiltShare;
    const F = new THREE.Vector3(0, Math.sin(t), -Math.cos(t));
    const N = new THREE.Vector3(0, Math.cos(t), Math.sin(t));
    F.applyAxisAngle(N, -side * H.rest.yawDeg * DEG);

    // A gesture lifts the hand off the wood (along N), tips it up (fingers rising more than
    // the wrist) and rolls it; a held finger slides it forward and barely lifts it.
    const lift = Math.max(0, gesture.lift * g.liftScale) + reach * H.reach.liftPx;
    const pitch = lift * g.pitchDegPerPx * DEG;
    const width = new THREE.Vector3().crossVectors(F, N);   // turning round F x N tips F towards N
    F.applyAxisAngle(width, pitch);
    N.applyAxisAngle(width, pitch);
    const roll = gesture.roll * g.rollScale;
    N.applyAxisAngle(F, -side * roll);
    const I = new THREE.Vector3().crossVectors(N, F).multiplyScalar(-side).normalize();

    // The wrist: on the desk, below the measured desk line (game y is up in the foreground).
    const wrist = new THREE.Vector3(left ? H.rest.wristX : 360 - H.rest.wristX, 640 - (desk.edgeY + H.rest.wristBelowEdge), H.rest.z);
    const along = new THREE.Vector3(0, Math.sin(t), -Math.cos(t));
    wrist.addScaledVector(along, gesture.reach * g.reachPx + reach * H.reach.slidePx);
    wrist.x += side * gesture.inward * g.inwardScale;
    // Breathing: at most one game pixel, up and down the desk.
    wrist.y += Math.sin(time * Math.PI * 2 / H.breath.seconds + (left ? 0 : 1.3)) * H.breath.px / 2;
    wrist.addScaledVector(N, lift);
    // The intro: new hands slide up onto the desk from below the screen.
    const intro = smooth(Math.min(1, time / set.introSeconds));
    wrist.y -= (1 - intro) * set.introDropPx;

    // The fingers: relaxed and a little spread, tips curling down to touch the wood.
    // A press (just landed) flattens them; a gesture can open or close them; a drum lifts one.
    const press = rest.pressT >= 0 ? 1 - rest.pressT / H.press.seconds : 0;
    const curl = [], spread = [];
    for (let i = 0; i < set.curlDeg.length; i++)
    {
        curl.push(set.curlDeg[i] * DEG + gesture.curl * set.gestureCurl - press * H.press.flattenDeg * DEG + drumLift(rest, i, set));
        spread.push((set.spreadDeg[i] + press * H.press.spreadDeg * Math.sign(set.spreadDeg[i])) * DEG);
    }
    return { wrist, F, N, I, curl, spread, tipShare: set.tipShare, lift };
}

// How far finger `i` is raised off the desk by the drum now (a negative bend, radians).
// His own hands roll the fingers one by one (set.drumOrder); the claws tap one claw a few times.
function drumLift (rest, i, set)
{
    if (rest.drumT < 0) return 0;
    const D = H.drum;
    if (set.tapFinger !== undefined)
    {
        if (i !== set.tapFinger) return 0;
        const beat = (rest.drumT / D.seconds) * D.clawTaps % 1;
        return -Math.sin(Math.PI * beat) * D.liftDeg * DEG;
    }
    const order = set.drumOrder[Math.floor(rest.drumT / D.step)];
    if (order !== i) return 0;
    return -Math.sin(Math.PI * ((rest.drumT % D.step) / D.step)) * D.liftDeg * DEG;
}

// ------------------------------------------------------------------ Staying out of the way

// After a rig is posed: `points` are where its fingertips and knuckles are now (foreground
// units). Returns how far to move the whole hand { x, y } so that none of it reaches above
// the desk line (the kneeling prisoners are above it) or over the chalice's tap area (left
// hand) or the hourglass's (right hand); the rings ride along on the fingers.
export function keepClear (desk, left, points)
{
    const pad = H.clear.tipPad;
    const top = 640 - (desk.edgeY + H.clear.edgeMargin);
    let dy = 0, dx = 0;
    for (const p of points) dy = Math.min(dy, top - (p.y + pad));

    // The tap area of the chalice (left) or the hourglass (right), as the swipe code has it.
    const thing = left ? LAYOUT.chalice : LAYOUT.hourglass;
    const tap = LAYOUT.chalice.tap;
    const m = H.clear.thingMargin;
    const bottom = 640 - (thing.bottom + m);
    for (const p of points)
    {
        if (p.y + dy + pad < bottom) continue;          // wholly below the thing: no overlap
        if (left) dx = Math.max(dx, thing.x + tap.width / 2 + m - (p.x - pad));
        else dx = Math.min(dx, thing.x - tap.width / 2 - m - (p.x + pad));
    }
    return { x: dx, y: dy };
}

// ------------------------------------------------------------------ The contact shadow

// The shadow's pixel: whole render-target pixels, so its dither stays crisp.
const TEXEL = H.shadow.texelRenderPixels * 360 / juice.render.width;

// Builds one hand's contact shadow from where its palm and fingers lie on the desk:
// `wrist` and `bones` (pairs [knuckle, tip]) in foreground units. A hard-stepped dark
// shape of whole pixels: solid in the middle, a checkerboard dither round the rim, no blur.
// It is drawn before the hands (renderOrder) and never hides them.
export function makeShadow (wrist, bones, owned)
{
    const S = H.shadow;
    const drop = S.dropPx;
    // Segments in screen-aligned units, relative to the wrist: palm wedges and fingers.
    const segs = [];
    for (const [ knuckle, tip ] of bones)
    {
        segs.push([ 0, 0, knuckle.x - wrist.x, knuckle.y - wrist.y, S.palmRadius ]);
        segs.push([ knuckle.x - wrist.x, knuckle.y - wrist.y, tip.x - wrist.x, tip.y - wrist.y, S.fingerRadius ]);
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [ ax, ay, bx, by, r ] of segs)
    {
        minX = Math.min(minX, ax - r, bx - r); maxX = Math.max(maxX, ax + r, bx + r);
        minY = Math.min(minY, ay - r, by - r); maxY = Math.max(maxY, ay + r, by + r);
    }
    const w = Math.ceil((maxX - minX) / TEXEL) + 2, h = Math.ceil((maxY - minY) / TEXEL) + 2;
    const textures = [ 'full', 'faint' ].map((kind) =>
    {
        const data = new Uint8Array(w * h * 4);
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++)
        {
            const x = minX + (i + 0.5) * TEXEL, y = minY + (j + 0.5) * TEXEL;
            const d = Math.min(...segs.map(([ ax, ay, bx, by, r ]) => segmentDistance(x, y, ax, ay, bx, by) - r));
            const checker = (i + j) % 2 === 0;
            const on = kind === 'full' ? d < -S.rimPx || (d < 0 && checker) : d < 0 && checker && (i % 2 === 0);
            data[(j * w + i) * 4 + 3] = on ? 255 : 0;
        }
        const texture = new THREE.DataTexture(data, w, h);
        texture.magFilter = texture.minFilter = THREE.NearestFilter;
        texture.needsUpdate = true;
        owned.push(texture);
        return texture;
    });
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(S.color), map: textures[0], alphaTest: 0.5, depthWrite: false, depthTest: false });
    const geometry = new THREE.PlaneGeometry(w * TEXEL, h * TEXEL);
    owned.push(material, geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = -10;
    // The plane's centre relative to the wrist (the shadow falls a little below the hand).
    mesh.userData = { textures, centre: new THREE.Vector2(minX - TEXEL + w * TEXEL / 2, minY - TEXEL + h * TEXEL / 2 - drop) };
    return mesh;
}

// Puts a shadow under its hand: at the wrist's place on the desk (not lifted), in whole
// pixels. Lifted a little it turns faint; lifted higher it is gone (hard steps, no fade).
export function placeShadow (shadow, wristOnDesk, lift)
{
    if (!shadow) return;
    const [ faint, gone ] = H.shadow.liftSteps;
    shadow.visible = lift < gone;
    shadow.material.map = shadow.userData.textures[lift < faint ? 0 : 1];
    const c = shadow.userData.centre;
    shadow.position.set(snap(wristOnDesk.x + c.x), snap(wristOnDesk.y + c.y), H.shadow.z);
}

// ------------------------------------------------------------------ Small helpers

function snap (v) { return Math.round(v / TEXEL) * TEXEL; }
function smooth (t) { return t * t * (3 - 2 * t); }
function between (a, b) { return a + Math.random() * (b - a); }

// The distance from (px, py) to the segment a-b.
function segmentDistance (px, py, ax, ay, bx, by)
{
    const vx = bx - ax, vy = by - ay;
    const len = vx * vx + vy * vy;
    const t = len > 0 ? THREE.MathUtils.clamp(((px - ax) * vx + (py - ay) * vy) / len, 0, 1) : 0;
    return Math.hypot(px - ax - vx * t, py - ay - vy * t);
}

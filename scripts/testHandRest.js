// Vlad's hands rest ON the desk (src/scenes/day/handRest.js, juice.json "hands"):
// the desk line is measured from the hall camera, the wrists lie below it, the only idle
// move is a breath of at most one pixel, a lifted hand presses when it lands, and the
// hands are pushed clear of the prisoners and the chalice / hourglass tap areas.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createServer } from 'vite';

// The game's modules import JSON the Vite way, so load them through Vite.
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try
{
const { default: juice } = await vite.ssrLoadModule('/src/data/juice.json');
const { LAYOUT } = await vite.ssrLoadModule('/src/scenes/day/layout.js');
const { courtGesture, gesturePose } = await vite.ssrLoadModule('/src/game/courtGestures.js');
const { deskFor, newRest, stepRest, restPlace, keepClear } = await vite.ssrLoadModule('/src/scenes/day/handRest.js');

const H = juice.hands;
const still = gesturePose(null, true);

// The desk line: the desk's front edge projected through the court camera.
const desk = deskFor({});
assert.ok(desk.edgeY > 300 && desk.edgeY < 460, 'desk line on screen: ' + desk.edgeY);
assert.ok(desk.tilt > 0.3 && desk.tilt < 1.2, 'desk tilt: ' + desk.tilt);

for (const [ name, set ] of [ [ 'own', H.own ], [ 'claws', H.claws ] ])
{
    for (const left of [ true, false ])
    {
        const rest = newRest(left);
        const place = restPlace(desk, rest, set, still, 0, 10);
        // Wrists down on the desk, below the desk line (foreground y counts up).
        assert.ok(640 - place.wrist.y > desk.edgeY + 40, `${name} wrist below the desk line`);
        // A flat hand: fingers along the desk, the back of the hand up and towards Vlad.
        assert.ok(Math.abs(place.F.dot(place.N)) < 1e-6);
        assert.ok(place.N.y > 0 && place.N.z > 0, 'back of the hand faces up');
        assert.ok(place.F.y > 0 && place.F.z < 0, 'fingers point along the desk, away from Vlad');
        assert.ok(left ? place.I.x > 0 : place.I.x < 0, 'thumb side is towards the middle');
        assert.equal(place.lift, 0);
        assert.equal(place.curl.length, set.curlDeg.length);

        // No floating: the breath moves the wrist at most one pixel over many seconds.
        let low = Infinity, high = -Infinity;
        for (let t = 0; t < 12; t += 0.05)
        {
            const y = restPlace(desk, newRest(left), set, still, 0, 10 + t).wrist.y;
            low = Math.min(low, y); high = Math.max(high, y);
        }
        assert.ok(high - low <= 1 + 1e-9, `${name} breath is at most 1 px (${high - low})`);
    }
}

// A swipe up lifts the hand on that side off the desk; the other one stays down.
const strike = courtGesture('condemn', 300);
strike.time = strike.duration * 0.3;
const lifted = restPlace(desk, newRest(false), H.own, gesturePose(strike, false), 0, 10);
const resting = restPlace(desk, newRest(false), H.own, still, 0, 10);
assert.ok(lifted.lift > 10 && lifted.wrist.y > resting.wrist.y, 'a gesture lifts the hand');
assert.equal(gesturePose(strike, true).lift, 0);

// Landing presses: once, when the lift falls back to the wood; then it wears off.
const rest = newRest(true);
assert.equal(stepRest(rest, 0.016, 30), false);
assert.equal(stepRest(rest, 0.016, 0), true);
assert.equal(stepRest(rest, 0.016, 0), false);
const pressed = restPlace(desk, rest, H.own, still, 0, 10);
assert.ok(pressed.curl[1] < resting.curl[1], 'the fingers flatten on landing');
stepRest(rest, H.press.seconds + 0.01, 0);
assert.equal(rest.pressT, -1);

// Now and then a finger drum starts, and ends.
const drummer = newRest(true);
let drummed = false;
for (let t = 0; t < H.drum.firstMax + H.drum.seconds + 1; t += 0.05) { stepRest(drummer, 0.05, 0); drummed ||= drummer.drumT >= 0; }
assert.ok(drummed && drummer.drumT === -1, 'a drum comes and goes');

// Staying clear: nothing above the desk line (the prisoners kneel there) ...
const top = new THREE.Vector3(120, 640 - desk.edgeY, 0);
const up = keepClear(desk, true, [ top ]);
assert.ok(640 - (top.y + up.y) >= desk.edgeY + H.clear.edgeMargin + H.clear.tipPad - 1e-6);
// ... and never over the chalice (left) or the hourglass (right).
const c = LAYOUT.chalice, g = LAYOUT.hourglass, tap = LAYOUT.chalice.tap;
const overCup = new THREE.Vector3(c.x, 640 - (c.bottom - 20), 0);
const push = keepClear(desk, true, [ overCup ]);
assert.ok(overCup.x + push.x - H.clear.tipPad >= c.x + tap.width / 2, 'left hand off the chalice');
const overGlass = new THREE.Vector3(g.x, 640 - (g.bottom - 20), 0);
const pull = keepClear(desk, false, [ overGlass ]);
assert.ok(overGlass.x + pull.x + H.clear.tipPad <= g.x - tap.width / 2, 'right hand off the hourglass');
// A hand resting below them is left alone.
assert.deepEqual(keepClear(desk, true, [ new THREE.Vector3(100, 640 - (desk.edgeY + 150), 0) ]), { x: 0, y: 0 });

console.log(`Hands rest on the desk: desk line at y ${desk.edgeY.toFixed(1)}, tilt ${(desk.tilt * 180 / Math.PI).toFixed(1)} degrees; breath, press, drum and clearance checks passed.`);
}
finally { await vite.close(); }

import assert from 'node:assert/strict';
import { courtGesture, gesturePose, gestureUses } from '../src/game/courtGestures.js';

const strike = courtGesture('condemn', 80);
strike.time = strike.duration / 2;
assert.ok(gesturePose(strike, true).lift > 0);
assert.equal(gesturePose(strike, false).lift, 0);
const mercy = courtGesture('spare', 80);
mercy.time = mercy.duration / 2;
assert.ok(gesturePose(mercy, true).inward < 0);
const cup = courtGesture('drink', 180);
cup.time = cup.duration / 2;
assert.ok(gesturePose(cup, true).curl > 0);
assert.ok(gesturePose(cup, false).curl > 0);
cup.time = cup.duration;
assert.equal(gesturePose(cup, true).reach, 0);
assert.equal(courtGesture('unknown'), null);
// Each gesture lifts the hand on its prisoner's side (the drink: both), and every gesture
// comes back down to the desk (no lift left) by its end, so the hand lands and presses.
assert.ok(gestureUses(courtGesture('spare', 300), false) && !gestureUses(courtGesture('spare', 300), true));
assert.ok(gestureUses(cup, true) && gestureUses(cup, false));
for (const kind of [ 'condemn', 'spare', 'tribute', 'drink', 'clang' ])
{
    const g = courtGesture(kind, 80);
    g.time = g.duration * 0.999;
    assert.ok(gesturePose(g, true).lift < 1, kind + ' ends back on the desk');
}
console.log('First-person court gesture checks passed.');

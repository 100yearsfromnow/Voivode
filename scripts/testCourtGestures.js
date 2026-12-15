import assert from 'node:assert/strict';
import { courtGesture, gesturePose } from '../src/game/courtGestures.js';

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
console.log('First-person court gesture checks passed.');

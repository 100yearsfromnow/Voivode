import assert from 'node:assert/strict';
import { BPM, BEAT, BARS, MELODY, MODE, arrangement, eventsForBar, frequency } from '../src/sound/composition.js';
assert.equal(BARS, 16);
assert.equal(MELODY.length, BARS);
assert.equal(MODE.length, BARS);
assert.equal(BEAT, 60 / BPM);
assert.equal(frequency(69), 440);
assert.equal(arrangement('Title', 1), 'royal');
assert.equal(arrangement('Day', 1), 'court');
assert.equal(arrangement('Day', 3), 'dragon');
assert.equal(arrangement('Sunset', 5), 'elegy');
for (const style of ['royal', 'court', 'dragon', 'elegy'])
{
    for (let i = 0; i < BARS; i++)
    {
        const notes = eventsForBar(i, style);
        assert.ok(notes.length > 0);
        assert.deepEqual(notes, eventsForBar(i + BARS, style));
        assert.ok(notes.every(e => Number.isFinite(e.note) && e.at >= 0 && e.at < 4 && e.duration > 0 && e.volume > 0 && e.volume <= 1));
        assert.ok(notes.every((e,j) => j === 0 || e.at >= notes[j-1].at));
    }
}
assert.ok(eventsForBar(0,'royal').some(e => e.voice === 'drum'));
assert.ok(!eventsForBar(0,'court').some(e => e.voice === 'drum'));
assert.ok(eventsForBar(0,'dragon').some(e => e.voice === 'organ'));
assert.ok(eventsForBar(0,'elegy').some(e => e.voice === 'strings'));
console.log('Original score checks passed.');

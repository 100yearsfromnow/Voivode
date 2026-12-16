// Gets the sound files ready once they are loaded (Web Audio only), so they mix well whatever
// state they arrive in. Numbers in src/data/sound.json "prepare".
//
//   1. Trim: the silence before each effect starts is cut off, so it is heard the moment its
//      event happens, and the silence after it ends, so it doesn't hold a place among the
//      4 effects that may play at once.
//   2. Level: every sound is turned up or down to the same loudness (its loudest tenth of a
//      second), so a 'volume' of 1 in sound.json means the same for every file. The files
//      arrive very uneven (the screams about 30 times louder than the ring).
//   3. Loops: the end of each loop is faded into its start, so it repeats with no click.
import sound from '../data/sound.json';

// Prepares every loaded sound. Call once, after the sounds have loaded.
const normalized = new WeakSet();
export function prepareSounds (game)
{
    const cache = game.cache.audio;
    const context = game.sound.context;

    if (!context) return;   // HTML5 audio or no audio: play the files as they are

    cache.getKeys().forEach((name) =>
    {
        const buffer = cache.get(name);
        if (!(buffer instanceof AudioBuffer) || normalized.has(buffer)) return;

        const isLoop = Boolean(sound.loops[name]) || name === sound.armyMarch.sound;
        const prepared = isLoop ? smoothLoop(context, buffer) : trim(context, buffer);

        level(prepared);
        normalized.add(prepared);
        cache.entries.set(name, prepared);
    });
}

// The loudness of the loudest 100 ms (root mean square, all channels), as a number
// (1 = full scale).
function loudest (buffer)
{
    const window = Math.floor(buffer.sampleRate * 0.1);
    let best = 0;

    for (let channel = 0; channel < buffer.numberOfChannels; channel++)
    {
        const data = buffer.getChannelData(channel);

        for (let start = 0; start < data.length; start += Math.floor(window / 2))
        {
            const end = Math.min(data.length, start + window);
            let sum = 0;
            for (let i = start; i < end; i++) sum += data[i] * data[i];
            best = Math.max(best, Math.sqrt(sum / Math.max(1, end - start)));
        }
    }

    return best;
}

// The biggest single sample (1 = full scale).
function peak (buffer)
{
    let best = 0;

    for (let channel = 0; channel < buffer.numberOfChannels; channel++)
    {
        const data = buffer.getChannelData(channel);
        for (let i = 0; i < data.length; i++) best = Math.max(best, Math.abs(data[i]));
    }

    return best;
}

// Turns the buffer up or down (in place) to the target loudness, but never so far that its
// biggest sample goes past 'maxPeakDb' (that would crackle).
function level (buffer)
{
    const prep = sound.prepare;
    const now = loudest(buffer);
    if (now <= 0) return;

    const target = Math.pow(10, prep.loudnessDb / 20);
    const ceiling = Math.pow(10, prep.maxPeakDb / 20) / Math.max(1e-6, peak(buffer));
    const gain = Math.min(target / now, ceiling);

    for (let channel = 0; channel < buffer.numberOfChannels; channel++)
    {
        const data = buffer.getChannelData(channel);
        for (let i = 0; i < data.length; i++) data[i] *= gain;
    }
}

// A copy of samples `from` to `to` of a buffer.
function copyPart (context, buffer, from, to)
{
    const part = context.createBuffer(buffer.numberOfChannels, Math.max(1, to - from), buffer.sampleRate);

    for (let channel = 0; channel < buffer.numberOfChannels; channel++)
    {
        part.getChannelData(channel).set(buffer.getChannelData(channel).subarray(from, to));
    }

    return part;
}

// Cuts the quiet before and after an effect (anything below 'silenceDb' of its peak), keeping a
// few milliseconds either side so nothing starts or stops with a click.
function trim (context, buffer)
{
    const prep = sound.prepare;
    const quiet = peak(buffer) * Math.pow(10, prep.silenceDb / 20);
    const keep = Math.floor(buffer.sampleRate * prep.keepMs / 1000);
    let first = buffer.length;
    let last = 0;

    for (let channel = 0; channel < buffer.numberOfChannels; channel++)
    {
        const data = buffer.getChannelData(channel);
        for (let i = 0; i < data.length; i++)
        {
            if (Math.abs(data[i]) > quiet) { first = Math.min(first, i); last = Math.max(last, i); }
        }
    }

    if (first >= last) return buffer;

    const part = copyPart(context, buffer, Math.max(0, first - keep), Math.min(buffer.length, last + keep));
    fadeEdges(part, keep);
    return part;
}

// Fades the first and last `samples` samples in and out.
function fadeEdges (buffer, samples)
{
    for (let channel = 0; channel < buffer.numberOfChannels; channel++)
    {
        const data = buffer.getChannelData(channel);
        const n = Math.min(samples, Math.floor(data.length / 2));

        for (let i = 0; i < n; i++)
        {
            data[i] *= i / n;
            data[data.length - 1 - i] *= i / n;
        }
    }
}

// Makes a loop join without a click: the last 'loopFadeMs' of the file is faded into its
// first, and that tail is then dropped, so the end flows straight back into the start.
function smoothLoop (context, buffer)
{
    const fade = Math.min(Math.floor(buffer.sampleRate * sound.prepare.loopFadeMs / 1000), Math.floor(buffer.length / 4));
    const length = buffer.length - fade;
    const loop = copyPart(context, buffer, 0, length);

    for (let channel = 0; channel < buffer.numberOfChannels; channel++)
    {
        const source = buffer.getChannelData(channel);
        const data = loop.getChannelData(channel);

        // An equal-power fade: the tail fades out while the start fades in.
        for (let i = 0; i < fade; i++)
        {
            const t = i / fade;
            data[i] = source[i] * Math.sin(t * Math.PI / 2) + source[length + i] * Math.cos(t * Math.PI / 2);
        }
    }

    return loop;
}

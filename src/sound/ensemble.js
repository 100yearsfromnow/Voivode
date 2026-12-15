// Small Web Audio ensemble, not a recording. The scheduler works in audio time,
// keeps only a short look-ahead, and reuses one noise buffer and reverb impulse.
import { BEAT, eventsForBar, arrangement, frequency } from './composition.js';

export function createEnsemble (context)
{
    if (!context) return null;
    const master = context.createGain();
    master.gain.value = 0;
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -15;
    compressor.ratio.value = 3;
    master.connect(compressor);
    compressor.connect(context.destination);
    const dry = context.createGain(), wet = context.createGain();
    dry.gain.value = 0.84;
    wet.gain.value = 0.20;
    dry.connect(master);
    const room = context.createConvolver();
    room.connect(wet); wet.connect(master);
    // Deterministic decaying stereo impulse: a small stone hall.
    let seed = 4711;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const sampleRate = context.sampleRate;
    const impulse = context.createBuffer(2, Math.floor(sampleRate * 1.5), sampleRate);
    for (let channel = 0; channel < 2; channel++)
    {
        const data = impulse.getChannelData(channel);
        for (let i = 0; i < data.length; i++)
            data[i] = (random() * 2 - 1) * Math.pow(1 - i / data.length, 3) * 0.22;
    }
    room.buffer = impulse;
    const noise = context.createBuffer(1, Math.floor(sampleRate * 0.45), sampleRate);
    const noiseData = noise.getChannelData(0);
    for (let i = 0; i < noiseData.length; i++) noiseData[i] = random() * 2 - 1;

    let style = 'royal', level = 0.30, timer = null, nextTime = 0, bar = 0;
    let events = [], cursor = 0;
    const active = new Set();
    const atLeast = (n) => Math.max(0.0001, n);

    function envelope (start, duration, volume, attack, release, percussive = false)
    {
        const g = context.createGain();
        g.gain.setValueAtTime(0.0001, start);
        const peak = start + Math.min(attack, duration * 0.35);
        const end = start + duration;
        g.gain.exponentialRampToValueAtTime(atLeast(volume), peak);
        g.gain.exponentialRampToValueAtTime(atLeast(volume * (percussive ? 0.07 : 0.72)), Math.max(peak + 0.001, end - Math.min(release, duration * 0.4)));
        g.gain.exponentialRampToValueAtTime(0.0001, end);
        g.connect(dry); g.connect(room);
        return g;
    }

    function oscillator (shape, f, start, end, destination, weight = 1, detune = 0)
    {
        const o = context.createOscillator();
        o.type = shape;
        o.frequency.setValueAtTime(f, start);
        o.detune.value = detune;
        const amp = context.createGain();
        amp.gain.value = weight;
        o.connect(amp); amp.connect(destination);
        active.add(o);
        o.onended = () => { active.delete(o); o.disconnect(); amp.disconnect(); };
        o.start(start); o.stop(end + 0.015);
        return o;
    }

    function texture (start, end, destination, type, freq, weight)
    {
        const n = context.createBufferSource();
        n.buffer = noise; n.loop = true;
        const f = context.createBiquadFilter();
        f.type = type; f.frequency.value = freq;
        const g = context.createGain(); g.gain.value = weight;
        n.connect(f); f.connect(g); g.connect(destination);
        active.add(n);
        n.onended = () => { active.delete(n); n.disconnect(); f.disconnect(); g.disconnect(); };
        n.start(start); n.stop(end);
    }

    function note (e, start)
    {
        const duration = Math.max(0.08, e.duration * BEAT);
        const end = start + duration;
        const f = frequency(e.note);
        const voice = e.voice;
        const attack = voice === 'strings' || voice === 'cello' || voice === 'organ' ? 0.18 : voice === 'flute' || voice === 'lowFlute' ? 0.075 : 0.009;
        const release = voice === 'lute' || voice === 'drum' ? 0.11 : 0.24;
        const g = envelope(start, duration, e.volume, attack, release, ['lute', 'drum', 'bell'].includes(voice));
        // Give each voice its own tone colour with additive harmonics.
        const main = (type, hz, weight, detune = 0) => oscillator(type, hz, start, end, g, weight, detune);
        if (voice === 'flute' || voice === 'lowFlute')
        {
            const base = main('sine', f, 0.85);
            main('sine', f * 2, 0.17);
            main('sine', f * 3, 0.055);
            texture(start, end, g, 'bandpass', 1600, 0.055);
            // Slow natural vibrato with delayed onset.
            const lfo = context.createOscillator(), depth = context.createGain();
            lfo.frequency.value = 5.1;
            depth.gain.setValueAtTime(0, start);
            depth.gain.linearRampToValueAtTime(12, start + Math.min(0.25, duration / 2));
            lfo.connect(depth); depth.connect(base.detune);
            active.add(lfo);
            lfo.onended = () => { active.delete(lfo); lfo.disconnect(); depth.disconnect(); };
            lfo.start(start); lfo.stop(end);
        }
        else if (voice === 'strings' || voice === 'cello')
        {
            main('triangle', f, 0.57, -5);
            main('triangle', f, 0.52, 5);
            main('sine', f * 2, 0.14);
            main('sine', f * 3, 0.07);
        }
        else if (voice === 'organ')
        {
            main('sine', f, 0.72);
            main('sine', f * 2, 0.25);
            main('sine', f * 3, 0.11);
            main('sine', f * 4, 0.04);
        }
        else if (voice === 'lute')
        {
            main('triangle', f, 0.68);
            main('sine', f * 2, 0.20);
            main('sine', f * 3, 0.10);
            main('sine', f * 5, 0.045);
        }
        else if (voice === 'bell')
        {
            main('sine', f, 0.52);
            main('sine', f * 2.01, 0.22);
            main('sine', f * 2.76, 0.10);
            main('sine', f * 4.14, 0.04);
        }
        else if (voice === 'drum')
        {
            const kick = main('sine', f * 1.8, 0.87);
            kick.frequency.exponentialRampToValueAtTime(f * 0.62, start + Math.min(0.20, duration * 0.5));
            texture(start, end, g, 'lowpass', 370, 0.23);
        }
        // Disconnect the completed per-note graph; browser GC handles transient nodes.
        // The oscillator source nodes each disconnect their own output onended.
        const sentinel = context.createBufferSource();
        sentinel.buffer = noise;
        sentinel.onended = () => { g.disconnect(); sentinel.disconnect(); };
        sentinel.start(end); sentinel.stop(end + 0.04);
    }

    function tick ()
    {
        if (context.state !== 'running' || timer === null) return;
        const now = context.currentTime;
        if (nextTime + 4 * BEAT < now - BEAT) { nextTime = now + 0.07; events = []; cursor = 0; }
        while (nextTime < now + 0.28)
        {
            if (!events.length) { events = eventsForBar(bar, style); cursor = 0; }
            while (cursor < events.length && nextTime + events[cursor].at * BEAT < now + 0.28)
            {
                const e = events[cursor++];
                note(e, Math.max(now + 0.008, nextTime + e.at * BEAT));
            }
            if (cursor < events.length) break;
            bar++;
            nextTime += 4 * BEAT;
            events = []; cursor = 0;
        }
    }
    return {
        set (scene, stage, volume)
        {
            style = arrangement(scene, stage); level = volume;
            master.gain.setTargetAtTime(timer === null ? 0 : level, context.currentTime, 0.22);
        },
        start ()
        {
            if (timer !== null || context.state !== 'running') return;
            nextTime = context.currentTime + 0.09; events = []; cursor = 0;
            master.gain.setTargetAtTime(level, context.currentTime, 0.25);
            timer = setInterval(tick, 80); tick();
        },
        stop ()
        {
            if (timer === null) return;
            clearInterval(timer); timer = null;
            master.gain.setTargetAtTime(0, context.currentTime, 0.05);
            for (const source of active)
                try { source.stop(context.currentTime + 0.20); } catch (_) {}
            active.clear(); events = []; cursor = 0;
        }
    };
}

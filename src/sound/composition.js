// Original score for VOIVODE: The Oath of the Dragon.
// All pitches and rhythms below are newly composed for this game. No Suno audio,
// samples, recordings, or external sound libraries are used.
export const BPM = 82;
export const BEAT = 60 / BPM;
export const BEATS_PER_BAR = 4;
export const BARS = 16;
export const MODE = [
    [38, 45, 50, 53, 57], [34, 41, 46, 50, 53],
    [41, 48, 53, 57, 60], [36, 43, 48, 52, 55],
    [38, 45, 50, 53, 57], [39, 46, 51, 55, 58],
    [33, 40, 45, 49, 52], [33, 40, 45, 49, 55],
    [34, 41, 46, 50, 53], [36, 43, 48, 52, 55],
    [38, 45, 50, 53, 57], [38, 45, 50, 53, 57],
    [39, 46, 51, 55, 58], [34, 41, 46, 50, 53],
    [33, 40, 45, 49, 55], [38, 45, 50, 53, 57]
];
// [beat offset, MIDI note, duration in beats]. D harmonic minor with an Eb
// inflection, asymmetric phrases and a recurring rising/falling royal motif.
export const MELODY = [
    [[0,62,1.5],[1.5,65,0.5],[2,69,1],[3,67,0.85]],
    [[0,65,1],[1,62,1.5],[2.5,58,0.5],[3,60,0.85]],
    [[0,65,1.5],[1.5,67,0.5],[2,69,1],[3,72,0.85]],
    [[0,67,1.5],[1.5,64,0.5],[2,60,1.7]],
    [[0,62,1],[1,65,0.75],[1.75,69,0.25],[2,74,1],[3,73,0.8]],
    [[0,70,1.5],[1.5,67,0.5],[2,63,1.8]],
    [[0,64,0.75],[0.75,65,0.25],[1,69,1.25],[2.5,73,1.3]],
    [[0,69,2.5],[3,67,0.8]],
    [[0,70,1.25],[1.5,69,0.5],[2,65,1.75]],
    [[0,67,1],[1,72,1],[2,71,0.5],[2.5,67,1.3]],
    [[0,69,1],[1,65,0.75],[1.75,67,0.25],[2,74,1.5]],
    [[0,72,1],[1,69,0.5],[1.5,65,0.5],[2,62,1.7]],
    [[0,63,1.5],[1.5,67,0.5],[2,70,1],[3,67,0.8]],
    [[0,65,1],[1,62,1.25],[2.5,58,1.25]],
    [[0,61,0.75],[0.75,64,0.25],[1,67,0.75],[2,69,1.75]],
    [[0,62,2.75],[3,57,0.75]]
];

export function arrangement (scene, stage)
{
    if (scene === 'Day' && stage >= 3) return 'dragon';
    if (scene === 'Day') return 'court';
    if (scene === 'End' || scene === 'Sunset') return 'elegy';
    return 'royal';
}

export function eventsForBar (index, style)
{
    const bar = ((index % BARS) + BARS) % BARS;
    const chord = MODE[bar];
    const events = [];
    const add = (voice, at, note, duration, volume) => events.push({ voice, at, note, duration, volume });
    const dragon = style === 'dragon', court = style === 'court', elegy = style === 'elegy';
    const melody = dragon ? MELODY[bar].filter((_, i) => i % 2 === 0) : MELODY[bar];
    if (!court || bar % 2 === 0)
        for (const [at, note, duration] of melody)
            add(dragon ? 'lowFlute' : 'flute', at, dragon ? note - 12 : note, duration, court ? 0.11 : elegy ? 0.17 : 0.22);
    // Continuous bowed chords; note envelopes overlap very slightly across bar lines.
    for (const note of chord.slice(2,5)) add(dragon ? 'organ' : 'strings', 0, note - (dragon ? 12 : 0), 4.14, court ? 0.043 : 0.055);
    add('cello', 0, chord[0], 3.85, dragon ? 0.16 : 0.115);
    if (!elegy)
    {
        const pattern = court ? [0.5, 2.5] : [0, 0.75, 1.5, 2, 3, 3.5];
        pattern.forEach((at, i) => add('lute', at, chord[1 + (i % 4)], 0.45, court ? 0.08 : 0.12));
    }
    if (!court && !elegy)
    {
        add('drum', 0, 36, 0.8, dragon ? 0.22 : 0.15);
        add('drum', 2.5, 38, 0.65, dragon ? 0.15 : 0.10);
        if (dragon) add('drum', 3.25, 43, 0.45, 0.10);
    }
    if (bar % 4 === 0 || (dragon && bar % 2 === 0)) add('bell', 0, dragon ? 45 : 57, 3.5, court ? 0.045 : 0.08);
    return events.sort((a,b) => a.at - b.at);
}
export function frequency (midi) { return 440 * 2 ** ((midi - 69) / 12); }

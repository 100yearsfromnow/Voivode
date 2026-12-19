// Sound: effects on game events, loops under the scenes, and the sound on/off setting.
// Every number (volumes, pitch ranges, which event plays what) is in src/data/sound.json.
//
// How it fits together:
//   - loadSounds(scene)      TitleScene.preload loads every file in audio/raw once.
//   - startSound(game)       main.js calls it once: from then on every game event
//                            ('voivode', src/game/gameEvents.js) plays its effects.
//   - readySounds(game)      TitleScene.create: trims and levels the loaded files once
//                            (src/sound/soundPrep.js) and puts a limiter on the whole mix.
//   - playSceneLoops(scene)  each scene's create(): starts the loops meant for that scene
//                            (rain and torches in the court) and stops them when it ends.
//   - setDanger(scene, d)    the court sets how much danger Vlad is in; the heartbeat follows.
//
// Being selective is the point: an effect has a cooldown (a frenzy impaling five men makes one
// stake sound, not five), screams only come now and then, and at most 4 effects play at once.
//
// Nothing here may break the game: with sound off, a file missing, or a browser with no
// audio at all, every function quietly does nothing.
import Phaser from 'phaser';
import sound from '../data/sound.json';
import { getSoundOn } from '../settings.js';
import { prepareSounds } from './soundPrep.js';
import { scoreScene, muteScore } from './score.js';

// Every .mp3 in audio/raw, as { '../../audio/raw/impale.mp3': url }. Vite finds them when it
// builds, so a missing file is simply not in this list (and its sound is skipped).
const FILES = import.meta.glob('../../audio/raw/*.mp3', { eager: true, query: '?url', import: 'default' });

let playing = [];              // effects playing now (or waiting for their 'afterMs'), oldest first
const lastPlayed = new Map();  // effect or group name -> when it last played (ms)
const lastPicked = new Map();  // group name -> the effect it picked last time
const loops = new Map();       // loop name -> Phaser sound
let danger = 0;                // the heartbeat's danger, eased towards the court's level
let prepared = false;

// Asks Phaser to load every sound file. Call it from a scene's preload().
export function loadSounds (scene, scope = 'all')
{
    const title = new Set(['click','thunder','rain_loop']);
    const ending = new Set(['gate_crack','gate_smash','army_march','crows']);
    // The court needs everything but the army's march: boss days crack, smash and call the crows too.
    const notInCourt = new Set(['army_march']);
    Object.entries(FILES).forEach(([ path, url ]) =>
    {
        const name = path.split('/').pop().replace('.mp3', '');
        if (scene.cache.audio.exists(name)) return;
        if (scope === 'Title' && !title.has(name)) return;
        if (scope === 'Day' && notInCourt.has(name)) return;
        if (scope === 'Sunset' && name !== 'ring') return;
        if (scope === 'End' && !ending.has(name) && name !== 'chop') return;
        scene.load.audio(name, url);
    });
}

// Plays effects on every game event, from now on. Call once, when the game is ready.
export function startSound (game)
{
    game.sound.mute = !getSoundOn();
    muteScore(!getSoundOn());

    game.events.on('voivode', (event) =>
    {
        (sound.on[event.type] ?? []).filter((entry) => matches(entry, event)).forEach((entry) => playEntry(game, entry, event));
        armyMarch(game, event.type);
    });
}

// Trims and levels the loaded files and puts the limiter on the mix (once per game).
export function readySounds (game)
{
    prepareSounds(game);
    if (!prepared) { prepared = true; addLimiter(game); }
}

// The whole mix goes through a soft high cut and a limiter, so many sounds at once never crackle
// and nothing ever spikes louder than the rest.
function addLimiter (game)
{
    const manager = game.sound;
    const context = manager.context;
    if (!context || !manager.masterVolumeNode) return;

    const settings = sound.master.limiter;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = settings.thresholdDb;
    limiter.knee.value = settings.kneeDb;
    limiter.ratio.value = settings.ratio;
    limiter.attack.value = settings.attackMs / 1000;
    limiter.release.value = settings.releaseMs / 1000;

    // A gentle high cut first: it shaves the harsh, tiring top off screams, clangs and crunches
    // (easier on everyone's ears, kind to players who are sensitive to noise) and keeps the body.
    const soften = context.createBiquadFilter();
    soften.type = 'lowpass';
    soften.frequency.value = sound.master.softenHz;
    soften.Q.value = 0.5;

    manager.masterVolumeNode.disconnect();
    manager.masterVolumeNode.connect(soften);
    soften.connect(limiter);
    limiter.connect(context.destination);
    manager.volume = sound.master.volume;
}

// Turns all sound on or off (the title's SOUND button).
export function muteAll (game, off)
{
    game.sound.mute = off;
    muteScore(off);
}

// True if an entry's "when" fits the event (every key the same, a missing value counts as
// false), so { "female": true } plays only for a woman. An entry with no "when" always fits.
function matches (entry, event)
{
    if (typeof entry === 'string' || !entry.when) return true;

    return Object.entries(entry.when).every(([ key, value ]) => Boolean(event[key]) === value);
}

// One entry from sound.json "on": a name, or { play: name, afterMs: wait }. The event comes
// along, so a kill can sound like this man's death in this streak (see `tune`).
function playEntry (game, entry, event)
{
    const name = typeof entry === 'string' ? entry : entry.play;
    const afterMs = typeof entry === 'string' ? 0 : entry.afterMs ?? 0;

    playEffect(game, name, afterMs, event);
}

// How much higher or lower an effect plays for this event, so no two kills sound the same:
//   - a scream ("voice" in sound.json) is pitched to the dying man's own voice ("voices": an
//     old priest is deep, a young thief high), on top of its random pitch;
//   - an effect with "streakNotes" climbs the musical scale "streakScale" with every kill in a
//     streak (a semitone is 2 to the power of 1/12), so a bloodbath rises like a tune.
function tune (settings, event)
{
    let rate = 1;
    if (settings.voice && event?.typeId) rate *= sound.voices[event.typeId] ?? 1;
    if (settings.streakNotes && event?.streak > 0)
    {
        const steps = sound.streakScale;
        rate *= Math.pow(2, steps[Math.min(event.streak, steps.length) - 1] / 12);
    }
    return rate;
}

// True when `name` (an effect or a group) is still cooling down; if not, marks it as played now.
function coolingDown (name, cooldownMs)
{
    const now = performance.now();
    if (now - (lastPlayed.get(name) ?? -Infinity) < (cooldownMs ?? 0)) return true;

    lastPlayed.set(name, now);
    return false;
}

// A group's turn: maybe nothing (its 'chance'), otherwise one of its effects, never the same twice.
function pickFromGroup (name)
{
    const group = sound.groups[name];

    if (Math.random() > (group.chance ?? 1) || coolingDown(name, group.cooldownMs)) return null;

    const choices = group.effects.filter((effect) => effect !== lastPicked.get(name));
    const effect = Phaser.Utils.Array.GetRandom(choices.length ? choices : group.effects);
    lastPicked.set(name, effect);
    return effect;
}

// Plays effect (or group) `name`, `afterMs` from now, if sound is on, audio has been allowed
// (the first tap), the file was loaded, it isn't cooling down, and there is room.
export function playEffect (game, name, afterMs = 0, event = null)
{
    if (!getSoundOn() || game.sound.locked) return;

    if (sound.groups[name])
    {
        name = pickFromGroup(name);
        if (!name) return;
    }

    const settings = sound.effects[name];
    const file = settings?.file ?? name;   // the recording it plays (usually its own name)
    if (!settings || !game.cache.audio.exists(file)) return;
    if (Math.random() > (settings.chance ?? 1) || coolingDown(name, settings.cooldownMs)) return;
    if (!makeRoom(game, settings.priority ?? 0)) return;

    const [ low, high ] = settings.pitch ?? [ 1, 1 ];
    const effect = game.sound.add(file, { volume: settings.volume ?? 1, rate: Phaser.Math.FloatBetween(low, high) * tune(settings, event) });
    const entry = { effect, priority: settings.priority ?? 0 };

    playing.push(entry);
    effect.once(Phaser.Sound.Events.COMPLETE, () => forget(entry));
    effect.play({ delay: afterMs / 1000 });
}

// Makes a free place for an effect of this priority: true if there is one. When all are
// taken, the oldest effect with a lower priority fades out quickly to make room.
function makeRoom (game, priority)
{
    // A sound that ended without telling us (or was destroyed with its scene) frees its place.
    playing = playing.filter((entry) => entry.effect.manager && entry.effect.isPlaying);
    if (playing.length < sound.maxEffects) return true;

    const weaker = playing.find((entry) => entry.priority < priority);
    if (!weaker) return false;

    fadeOut(game, weaker.effect, 40);
    playing = playing.filter((entry) => entry !== weaker);
    return true;
}

// Fades a sound out over `ms` (a sudden stop would click), then frees it.
function fadeOut (game, effect, ms)
{
    const gain = effect.volumeNode?.gain;
    const context = game.sound.context;

    if (gain && context)
    {
        gain.setTargetAtTime(0, context.currentTime, ms / 3000);
    }

    setTimeout(() => { effect.stop(); effect.destroy(); }, ms + 10);
}

// Takes an effect off the playing list and frees it.
function forget (entry)
{
    playing = playing.filter((other) => other !== entry);
    entry.effect.destroy();
}

// ---------------------------------------------------------------- Loops

// Starts the loops sound.json lists for this scene, and stops them when the scene ends
// (unless the scene that comes next wants the same loop: the rain carries on from the title).
export function playSceneLoops (scene)
{
    scoreScene(scene);
    const key = scene.scene.key;
    const names = Object.keys(sound.loops).filter((name) => sound.loops[name].scenes.includes(key));

    // Loops from the scene before that this scene doesn't want stop now.
    [ ...loops.keys() ].filter((name) => sound.loops[name] && !names.includes(name)).forEach(stopLoop);

    names.forEach((name) => startLoop(scene.game, name, sound.loops[name]));
    danger = 0;
}

// Starts loop `name` (once: if it is already going, it keeps going), fading in.
// Played before the first tap, Phaser starts it the moment audio is allowed.
function startLoop (game, name, settings)
{
    if (loops.has(name) || !game.cache.audio.exists(name)) return;

    const loop = game.sound.add(name, { loop: true, volume: settings.volume });
    loops.set(name, loop);
    loop.play();

    const gain = loop.volumeNode?.gain;
    const context = game.sound.context;
    if (gain && context && settings.fadeInMs > 0)
    {
        gain.setValueAtTime(0, context.currentTime);
        gain.linearRampToValueAtTime(settings.volume, context.currentTime + settings.fadeInMs / 1000);
    }
}

function stopLoop (name)
{
    const loop = loops.get(name);
    if (!loop) return;

    loop.stop();
    loop.destroy();
    loops.delete(name);
}

// The army's march: starts when its horns sound, stops at the blade.
function armyMarch (game, type)
{
    const march = sound.armyMarch;

    if (type === march.startOn) startLoop(game, march.sound, { volume: march.volume, fadeInMs: 400 });
    if (type === march.stopOn || type === 'playAgain') stopLoop(march.sound);
}

// The court tells how much danger Vlad is in (0 safe ... 1 about to die), every frame.
// The heartbeat comes in above 'quietBelow' and gets louder and a little faster, easing so it
// never jumps.
export function setDanger (scene, level, dtSeconds)
{
    const heart = loops.get('heartbeat_loop');
    if (!heart) return;

    const settings = sound.danger;
    danger += (level - danger) * Math.min(1, dtSeconds * 1000 / settings.easeMs);

    const loud = Math.max(0, (danger - settings.quietBelow) / (1 - settings.quietBelow));
    const volume = settings.maxVolume * loud;
    const rate = settings.pitch[0] + (settings.pitch[1] - settings.pitch[0]) * loud;

    // Only touch the loop when the change can be heard. Phaser restarts a looping sound's
    // buffer and remembers every speed change, so calling setRate every frame (60 times a
    // second) made the heartbeat click and slowly ate the phone's time over a long reign.
    if (Math.abs(volume - heart.volume) > 0.01 || (volume === 0 && heart.volume !== 0)) heart.setVolume(volume);
    if (Math.abs(rate - heart.rate) >= settings.rateStep) heart.setRate(rate);
}

// How much danger the day is in, from 0 to 1 (sound.json "danger").
export function dangerOf (day, lastSeconds)
{
    const settings = sound.danger;
    let level = Math.max(0, (day.army - settings.armyFrom) / (1 - settings.armyFrom));

    day.prisoners.forEach((prisoner) =>
    {
        if (prisoner.state === 'lunging') level = Math.max(level, prisoner.lunge);
    });

    if (lastSeconds) level = Math.max(level, settings.lastSeconds);
    if (day.withered) level = Math.max(level, settings.withered);

    return Math.min(1, level);
}

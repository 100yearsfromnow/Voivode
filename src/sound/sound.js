// Sound: effects on game events, loops under the scenes, and the sound on/off setting.
// Every number (volumes, pitch ranges, which event plays what) is in src/data/sound.json.
//
// How it fits together:
//   - loadSounds(scene)      TitleScene.preload loads every file in audio/raw once.
//   - startSound(game)       main.js calls it once: from then on every game event
//                            ('voivode', src/game/gameEvents.js) plays its effects.
//   - playSceneLoops(scene)  each scene's create(): starts the loops meant for that scene
//                            (rain and torches in the court) and stops them when it ends.
//   - setDanger(scene, d)    the court sets how much danger Vlad is in; the heartbeat follows.
//
// Nothing here may break the game: with sound off, a file missing, or a browser with no
// audio at all, every function quietly does nothing.
import Phaser from 'phaser';
import sound from '../data/sound.json';
import { getSoundOn } from '../settings.js';

// Every .mp3 in audio/raw, as { 'audio/raw/impale.mp3': url }. Vite finds them when it builds,
// so a missing file is simply not in this list (and its sound is skipped).
const FILES = import.meta.glob('../../audio/raw/*.mp3', { eager: true, query: '?url', import: 'default' });

// The effects playing right now (or waiting for their 'afterMs'), oldest first.
let playing = [];

// The loops playing right now: name -> Phaser sound.
const loops = new Map();

// The heartbeat's danger level, eased towards the level the court asks for.
let danger = 0;

// Asks Phaser to load every sound file. Call it from a scene's preload().
export function loadSounds (scene)
{
    Object.entries(FILES).forEach(([ path, url ]) =>
    {
        const name = path.split('/').pop().replace('.mp3', '');
        scene.load.audio(name, url);
    });
}

// Plays effects on every game event, from now on. Call once, when the game is ready.
export function startSound (game)
{
    game.sound.mute = !getSoundOn();

    game.events.on('voivode', (event) =>
    {
        (sound.on[event.type] ?? []).forEach((entry) => playEntry(game, entry));
        armyMarch(game, event.type);
    });
}

// Turns all sound on or off (the title's SOUND button).
export function muteAll (game, off)
{
    game.sound.mute = off;
}

// One entry from sound.json "on": a name, or { play: name, afterMs: wait }.
function playEntry (game, entry)
{
    const name = typeof entry === 'string' ? entry : entry.play;
    const afterMs = typeof entry === 'string' ? 0 : entry.afterMs ?? 0;

    playEffect(game, name, afterMs);
}

// True when a sound can be heard now: sound on, the phone has let audio start (the first tap),
// and the file was loaded.
function canPlay (game, name)
{
    return getSoundOn() && !game.sound.locked && game.cache.audio.exists(name);
}

// Plays effect (or group) `name`, `afterMs` from now, keeping to the limit of effects at once.
export function playEffect (game, name, afterMs = 0)
{
    // A group: one of its effects at random.
    if (sound.groups[name])
    {
        name = Phaser.Utils.Array.GetRandom(sound.groups[name]);
    }

    const settings = sound.effects[name];
    if (!settings || !canPlay(game, name)) return;

    if (!makeRoom(settings.priority ?? 0)) return;

    const [ low, high ] = settings.pitch ?? [ 1, 1 ];
    const effect = game.sound.add(name, { volume: settings.volume ?? 1, rate: Phaser.Math.FloatBetween(low, high) });
    const entry = { effect, priority: settings.priority ?? 0 };

    playing.push(entry);
    effect.once(Phaser.Sound.Events.COMPLETE, () => forget(entry));
    effect.play({ delay: afterMs / 1000 });
}

// Makes a free place for an effect of this priority: true if there is one. When all are
// taken, the oldest effect with a lower priority is stopped to make room.
function makeRoom (priority)
{
    if (playing.length < sound.maxEffects) return true;

    const weaker = playing.find((entry) => entry.priority < priority);
    if (!weaker) return false;

    weaker.effect.stop();
    forget(weaker);
    return true;
}

// Takes an effect off the playing list and frees it.
function forget (entry)
{
    playing = playing.filter((other) => other !== entry);
    entry.effect.destroy();
}

// ---------------------------------------------------------------- Loops

// Starts the loops sound.json lists for this scene, and stops them when the scene ends.
export function playSceneLoops (scene)
{
    const names = Object.keys(sound.loops).filter((name) => sound.loops[name].scenes.includes(scene.scene.key));

    names.forEach((name) => startLoop(scene.game, name, sound.loops[name].volume));
    danger = 0;

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => names.forEach((name) => stopLoop(name)));
}

// Starts loop `name` at `volume` (once: if it is already going, it keeps going).
// Played before the first tap, Phaser starts it the moment audio is allowed.
function startLoop (game, name, volume)
{
    if (loops.has(name) || !game.cache.audio.exists(name)) return;

    const loop = game.sound.add(name, { loop: true, volume });
    loop.play();
    loops.set(name, loop);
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

    if (type === march.startOn) startLoop(game, march.sound, march.volume);
    if (type === march.stopOn || type === 'playAgain') stopLoop(march.sound);
}

// The court tells how much danger Vlad is in (0 safe ... 1 about to die), every frame.
// The heartbeat gets louder and faster with it, easing so it never jumps.
export function setDanger (scene, level, dtSeconds)
{
    const heart = loops.get('heartbeat_loop');
    if (!heart) return;

    const settings = sound.danger;
    const ease = Math.min(1, dtSeconds * 1000 / settings.easeMs);
    danger += (level - danger) * ease;

    heart.setVolume(settings.maxVolume * danger);
    heart.setRate(settings.pitch[0] + (settings.pitch[1] - settings.pitch[0]) * danger);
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

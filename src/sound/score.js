// Original built-in score and optional personal soundtrack. Never fetches the user's file from a server.
import { arrangement } from './composition.js';
// Music bypasses the short-effect normaliser and retains its original dynamics.
// Web Audio lets us control volume reliably on mobile; use HTML audio as a fallback.
const LEVELS = { Title: 0.48, Story: 0.35, Day: 0.25, Sunset: 0.44, End: 0.37, Trophies: 0.24 };
const DB = 'voivode-personal-score';
const KEY = 'score';
let audio = null, objectUrl = null, context = null, gain = null, filter = null;
let sceneName = 'Title', stage = 1, muted = false, selected = false, loaded = false;
let target = 0, revision = 0, currentMovement = '';

function openDB ()
{
    return new Promise((resolve, reject) =>
    {
        if (!globalThis.indexedDB) { reject(new Error('Local storage unavailable')); return; }
        const request = indexedDB.open(DB, 1);
        request.onupgradeneeded = () => request.result.createObjectStore('audio');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function storedFile (file)
{
    const db = await openDB();
    return new Promise((resolve, reject) =>
    {
        const tx = db.transaction('audio', file ? 'readwrite' : 'readonly');
        const store = tx.objectStore('audio');
        const request = file ? store.put(file, KEY) : store.get(KEY);
        tx.oncomplete = () => { db.close(); resolve(request.result); };
        tx.onerror = () => { db.close(); reject(tx.error); };
        tx.onabort = () => { db.close(); reject(tx.error); };
    });
}

function initAudio (game)
{
    if (audio) return;
    audio = new Audio();
    audio.loop = true;
    audio.preload = 'auto';
    audio.playsInline = true;
    audio.addEventListener('canplay', () => syncPlayback());
    // Route the music separately, so SFX master-volume and limiter remain unchanged.
    context = game?.sound?.context ?? null;
    if (!context)
    {
        const AudioContextClass = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        try { if (AudioContextClass) context = new AudioContextClass(); } catch (_) {}
    }
    if (context)
    {
        try
        {
            const source = context.createMediaElementSource(audio);
            filter = context.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 12000;
            gain = context.createGain();
            gain.gain.value = 0;
            source.connect(filter);
            filter.connect(gain);
            gain.connect(context.destination);
        }
        catch (error) { gain = null; filter = null; }
    }
    document.addEventListener('visibilitychange', () => syncPlayback());
    // An actual user gesture unlocks audio on iOS and other mobile browsers.
    document.addEventListener('pointerdown', () => syncPlayback(true), { passive: true });
    document.addEventListener('keydown', () => syncPlayback(true));
}

function syncPlayback (gesture = false)
{
    if (!audio) return;
    if (muted || document.hidden) { audio.pause(); return; }
    if (gesture && context && context.state !== 'running') context.resume().then(() => syncPlayback()).catch(() => {});
    if (audio.src && (!context || context.state === 'running' || gesture) && audio.paused) audio.play().catch(() => {});
}

function setMix ()
{
    if (!audio) return;
    target = muted ? 0 : (LEVELS[sceneName] ?? 0.18);
    if (sceneName === 'Day' && stage >= 3) target *= 0.84;
    if (!selected)
    {
        const movement = arrangement(sceneName, stage);
        if (movement !== currentMovement)
        {
            const oldTime = audio.currentTime || 0;
            currentMovement = movement;
            audio.src = import.meta.env.BASE_URL + 'audio/score/' + movement + '.mp3';
            // All four recordings share a tempo and bar structure. Carry the playhead
            // across arrangements rather than repeating the opening on every scene.
            audio.addEventListener('loadedmetadata', () => {
                if (!selected && movement === currentMovement && Number.isFinite(audio.duration))
                    audio.currentTime = oldTime % audio.duration;
            }, { once: true });
        }
    }
    if (gain && context)
    {
        gain.gain.cancelScheduledValues(context.currentTime);
        gain.gain.setTargetAtTime(target, context.currentTime, 0.32);
        filter.frequency.setTargetAtTime(selected && sceneName === 'Day' && stage >= 3 ? 3500 : 18000, context.currentTime, 0.35);
    }
    else { audio.volume = target; audio.muted = muted; }
    syncPlayback();
}

function useFile (file)
{
    if (!audio || !file || !file.size) return false;
    if (!file.type.startsWith('audio/') && !/\.(mp3|m4a|wav|ogg|aac|flac)$/i.test(file.name ?? '')) return false;
    if (file.size > 40 * 1024 * 1024) return false;
    audio.pause();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    audio.src = objectUrl;
    selected = true;
    setMix();
    return true;
}

export function restoreScore (game, callback = () => {})
{
    initAudio(game);
    if (loaded) { callback(selected); return; }
    loaded = true;
    const startRevision = revision;
    storedFile().then((file) =>
    {
        // A file the player has just chosen always wins over a slow database read.
        if (revision === startRevision && file) useFile(file);
        callback(selected);
    }).catch(() => callback(selected));
}

export function chooseScore (game, callback = () => {})
{
    initAudio(game);
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'audio/*,.mp3,.m4a,.wav';
    input.addEventListener('change', () =>
    {
        const file = input.files?.[0];
        if (!file) return;
        if (!useFile(file)) { callback(selected, 'Choose an audio file under 40 MB.'); return; }
        revision++;
        syncPlayback(true);
        callback(true, 'Score loaded on this device.');
        storedFile(file).catch(() => callback(true, 'Score plays for this visit; storage unavailable.'));
    }, { once: true });
    input.click();
}

export function scoreScene (scene)
{
    initAudio(scene.game);
    sceneName = scene.scene.key;
    stage = scene.run?.stage ?? 1;
    setMix();
}
export function scoreStage (value) { stage = value; setMix(); }
export function muteScore (off) { muted = off; setMix(); }

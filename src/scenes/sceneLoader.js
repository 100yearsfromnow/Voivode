// Only import the next scene when it is actually needed. Phaser adds it to
// the existing scene manager, so returning to it keeps the same cached assets.
import { ensureWorld } from '../three/worldLoader.js';
import {startupLoading,startupFailed} from '../ui/startupStatus.js';
const scenes = {
    Story: () => import('./StoryScene.js').then(m => m.StoryScene),
    Day: () => import('./DayScene.js').then(m => m.DayScene),
    Sunset: () => import('./SunsetScene.js').then(m => m.SunsetScene),
    End: () => import('./EndScene.js').then(m => m.EndScene),
    Trophies: () => import('./TrophyScene.js').then(m => m.TrophyScene)
};
const registered = new Set(['Title','Story']);
const pending = new Map();

export async function prepareScene(scene,key)
{
    if (registered.has(key)) return;
    if (!pending.has(key))
    {
        const ready = key==='Story'?Promise.resolve():ensureWorld(scene.game);
        const job = Promise.all([ready,scenes[key]()]).then(([,Scene]) => {
            scene.scene.add(key,Scene,false);
            registered.add(key);
        }).finally(()=>pending.delete(key));
        pending.set(key,job);
    }
    await pending.get(key);
}

export async function startScene(scene,key,data)
{
    try {
        if(key==='Story')startupLoading('Opening the chronicle…');
        if(key==='Day')startupLoading('Opening the royal court…');
        await prepareScene(scene,key);
        if(scene.sys.isActive()) scene.scene.start(key,data);
    } catch(error) {
        startupFailed('Could not open the next scene. Reload to try again.',error);
        // Leave the current screen available so the player can try again.
        scene.starting=false;
        scene.started=false;
    }
}

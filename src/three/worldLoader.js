import {startupFailed} from '../ui/startupStatus.js';
// Keep Phaser's initial title independent of Three.js. The first 3D shot
// initializes the renderer exactly once, even if the player taps during loading.
let engine=null,pending=null,placement=null;
let measurePerformance=false;
export function enableFrameStats(){measurePerformance=true;if(engine)engine.world.measurePerformance=true;}
export function frameStats(){const w=engine?.world;return w?.visible?w.renderer.info.render:{triangles:0,calls:0};}
export function placeWorld(...args){
    placement=args;
    engine?.placeWorld(...args);
}
export function hideLoadedWorld(){engine?.hideWorld();}
export async function ensureWorld(game){
    if(engine)return engine;
    if(!pending){
        pending=import('./world.js').then(m=>{
            m.createWorld(document.getElementById('game'));
            m.world.measurePerformance=measurePerformance;
            m.world.canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();startupFailed('3D graphics memory was interrupted. Reload to restart the game.');});
            if(placement)m.placeWorld(...placement);
            game.events.on('postrender',()=>{
                const top=game.scene.getScenes(true)[0];
                m.renderWorld(top?top.cameras.main:null,game.loop.delta);
            });
            if(import.meta.env.DEV)window.world=m.world;
            engine=m;return m;
        }).finally(()=>{pending=null;});
    }
    return pending;
}

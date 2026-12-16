import {enableFrameStats,frameStats} from '../three/worldLoader.js';

// No overlay, listener or extra render accounting unless explicitly requested.
export function installFrameReadout(game) {
    if (!new URLSearchParams(location.search).has('fps')) return;
    enableFrameStats();
    const node=document.createElement('div');
    node.id='fps-readout';
    Object.assign(node.style,{position:'fixed',top:'max(6px, env(safe-area-inset-top))',right:'6px',zIndex:'10000',pointerEvents:'none',background:'#000c',color:'#fff',padding:'5px 7px',font:'11px/1.4 monospace',whiteSpace:'pre',fontVariantNumeric:'tabular-nums'});
    document.body.append(node);
    let start=performance.now(),frames=0;
    const update=()=>{
        frames++;
        const now=performance.now(),elapsed=now-start;
        if(elapsed<500)return;
        const {triangles,calls}=frameStats();
        node.textContent=Math.round(frames*1000/elapsed)+' fps\n'+triangles.toLocaleString('en-GB')+' triangles\n'+calls.toLocaleString('en-GB')+' draw calls';
        start=now;frames=0;
    };
    node.textContent='Measuring fps…';
    game.events.on('postrender',update);
    game.events.once('destroy',()=>{game.events.off('postrender',update);node.remove();});
}

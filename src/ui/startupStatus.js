// A DOM overlay remains readable even if the GPU canvas is lost or a chunk fails.
let timeout;
const box=()=>document.getElementById('startup-status');
export function startupStatus(message,retry=false){
    const el=box();if(!el)return;
    clearTimeout(timeout);
    el.hidden=false;
    el.querySelector('p').textContent=message;
    el.querySelector('button').hidden=!retry;
}
export function startupLoading(message){
    startupStatus(message);
    timeout=setTimeout(()=>startupStatus('Loading is taking longer than expected. You can reload or keep waiting.',true),18000);
}
export function startupReady(scene){
    clearTimeout(timeout);
    const el=box();if(el)el.hidden=true;
    document.getElementById('game')?.setAttribute('data-scene',scene);
}
export function startupFailed(message,error){
    console.warn(message,error);
    startupStatus(message,true);
}
export function installStartupRecovery(){
    box()?.querySelector('button')?.addEventListener('click',()=>{
        // Use a new navigation URL so the previous HTML response cannot be reused.
        const url=new URL(location.href);url.searchParams.set('reload',Date.now().toString());location.replace(url.href);
    });
    window.addEventListener('error',event=>{
        if(box()&&!box().hidden&&event.error)startupFailed('The game could not finish loading. Reload to retry.',event.error);
    });
    window.addEventListener('vite:preloadError',event=>{
        event.preventDefault();
        startupFailed('A new game version is available. Reload to continue.',event.payload);
    });
}

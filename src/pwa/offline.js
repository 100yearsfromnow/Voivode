// Cache the full game only after a court session has actually been played.
let requested=false;
export function warmOffline()
{
    if(requested || !('serviceWorker' in navigator))return;
    requested=true;
    navigator.serviceWorker.ready.then(registration=>registration.active?.postMessage({type:'CACHE_FULL_GAME'})).catch(()=>{requested=false;});
}

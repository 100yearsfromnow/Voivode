// A single time line: update motion first, then fire the boundary event.
export function createGateClock(timing){
    const phases=[{kind:'horns',ms:timing.hornsMs}];
    for(let hit=1;hit<=timing.hits;hit++){
        phases.push({kind:'charge',hit,ms:timing.chargeMs});
        if(hit<timing.hits)phases.push({kind:'recoil',hit,ms:timing.recoilMs});
    }
    const hold=Math.max(0,Math.min(timing.breakHoldMs??0,timing.afterMs-1));
    if(hold>0)phases.push({kind:'shatter',ms:hold});
    phases.push({kind:'breach',ms:timing.afterMs-hold});
    return {phases,index:0,elapsed:0,total:0,done:false};
}
export function advanceGateClock(clock,ms,step,boundary){
    let left=Math.max(0,ms);
    while(left>1e-7&&!clock.done){
        const phase=clock.phases[clock.index];
        const slice=Math.min(left,phase.ms-clock.elapsed,1000/60);
        clock.elapsed+=slice;clock.total+=slice;left-=slice;
        step(slice/1000,phase,Math.min(1,clock.elapsed/phase.ms));
        if(clock.elapsed+1e-7>=phase.ms){
            clock.index++;clock.elapsed=0;
            const next=clock.phases[clock.index]??null;
            clock.done=!next;boundary(phase,next);
        }
    }
}
export function ramPosition(from,to,progress){
    const u=Math.min(1,Math.max(0,progress));return from+(to-from)*u*u*(3-2*u);
}

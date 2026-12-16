import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGateClock,advanceGateClock,ramPosition} from '../src/game/gateClock.js';
const {gate:t}=JSON.parse(readFileSync(new URL('../src/data/ending.json',import.meta.url)));
const {gate:g}=JSON.parse(readFileSync(new URL('../src/data/juice.json',import.meta.url)));
for(const frame of [100,16.667,250]){
    const clock=createGateClock(t),contact=g.at[2]+g.door.z+g.siege.ramLength/2+g.siege.ramContact;
    let z=g.startZ+.5,from=z,to=z,hits=0,hold=0;
    while(!clock.done)advanceGateClock(clock,frame,(_dt,phase,u)=>{if(phase.kind==='charge'||phase.kind==='recoil')z=ramPosition(from,to,u);},(phase,next)=>{
        if(phase.kind==='charge'){assert.ok(Math.abs(z-contact)<1e-8);hits++;}
        if(phase.kind==='shatter'){hold=phase.ms;assert.equal(hits,3);assert.equal(next.kind,'breach');}
        from=z;
        if(next?.kind==='charge')to=contact;
        if(next?.kind==='recoil')to=contact+g.siege.ramRecoil;
    });
    assert.equal(hits,3);assert.equal(hold,500);assert.ok(Math.abs(clock.total-8950)<1e-5);
}
console.log('Three hits land after ram contact at 10 FPS, 60 FPS and 4 FPS.');

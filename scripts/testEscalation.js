import assert from 'node:assert/strict';
import {createServer} from 'vite';
const vite=await createServer({server:{middlewareMode:true},appType:'custom',logLevel:'error'});
try {
 const {newRun}=await vite.ssrLoadModule('/src/game/run.js');
 const {newDay}=await vite.ssrLoadModule('/src/game/day.js');
 const {creepPerSecond}=await vite.ssrLoadModule('/src/game/army.js');
 const run=newRun();run.stage=5;run.stageDays[5]=6;run.day=6;
 const first=newDay(run);run.day=7;const next=newDay(run);run.day=8;const later=newDay(run);
 assert.equal(first.plan.atOnce,3);assert.equal(next.plan.atOnce,3);
 assert.ok(later.plan.mix.assassin>next.plan.mix.assassin);assert.ok(later.plan.mix.armoured>next.plan.mix.armoured);
 assert.ok(creepPerSecond(later)>creepPerSecond(next));
 console.log('Dracula escalation regression passed.');
}finally{await vite.close();}

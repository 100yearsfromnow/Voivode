import assert from 'node:assert/strict';
import {createServer} from 'vite';
const vite=await createServer({server:{middlewareMode:true},appType:'custom',logLevel:'error'});
try{
 const {newRun}=await vite.ssrLoadModule('/src/game/run.js');
 const {newDay,planFor,updateDay}=await vite.ssrLoadModule('/src/game/day.js');
 const {creepPerSecond}=await vite.ssrLoadModule('/src/game/army.js');
 const run=newRun();run.stage=5;run.stageDays[5]=6;run.day=7;
 const first=newDay(run);run.day=8;const second=newDay(run);
 assert.equal(first.plan.atOnce,3);
 assert.ok(second.plan.mix.assassin>first.plan.mix.assassin);
 assert.ok(second.plan.mix.armoured>first.plan.mix.armoured);
 assert.ok(second.plan.creep>first.plan.creep);
 assert.ok(creepPerSecond(second)>0);
 // The pre-Dracula rules still limit arrival overlap.
 run.stage=1;assert.equal(planFor(1,run).atOnce,1);
 console.log('Post-Dracula escalation passed.');
}finally{await vite.close();}

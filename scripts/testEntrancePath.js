import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {entrancePose,departurePose,runnerExitPose} from '../src/game/entrancePath.js';
const P=JSON.parse(readFileSync(new URL('../src/data/juice.json',import.meta.url))).prisoner;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
for(const x of [72,112,180,248,288])for(const side of [-1,1]){
 let last=entrancePose(x,side,0,.008,P);
 assert.equal(last.z,P.entrance.doorZ);
 for(let i=1;i<=1000;i++){
  const p=entrancePose(x,side,i/1000,.008,P);
  assert.ok(Math.abs(p.x)<=P.entrance.doorX+.01);
  assert.ok(p.z>=last.z-1e-9);assert.ok(distance(p,last)<.02);last=p;
 }
 assert.ok(Math.abs(last.x-(x-180)*.008)<1e-8);assert.equal(last.z,P.kneelZ);
 assert.ok(distance(last,entrancePose(x,side,.999,.008,P))<.0001);
 for(const origin of [last,{x:1.8,z:P.kneelZ,turn:Math.PI/2}]){
  let prev=departurePose(origin,side,0,P);
  assert.ok(distance(prev,origin)<1e-9);assert.equal(prev.turn,origin.turn);
  for(let i=1;i<=1000;i++){
   const at=departurePose(origin,side,i/1000,P);
   assert.ok(distance(at,prev)<.03);assert.ok(at.z<=prev.z+1e-9);assert.ok(at.opacity<=prev.opacity+1e-9);prev=at;
  }
  assert.equal(prev.x,side*P.entrance.doorX);assert.equal(prev.opacity,0);
 }
}
console.log('Continuous arrivals and departures, exact kneel target and smooth door exit.');

for(const side of [-1,1]){
 const start={x:side*2,z:P.kneelZ,turn:side*Math.PI/2};
 let prev=start;for(let i=0;i<=100;i++){const at=runnerExitPose(start,side,i/100);assert.ok((at.x-prev.x)*side>=-1e-9);prev=at;}
 assert.equal(prev.opacity,0);
}

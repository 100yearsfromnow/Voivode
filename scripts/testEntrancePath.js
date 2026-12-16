import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {entrancePose} from '../src/game/entrancePath.js';
const P=JSON.parse(readFileSync(new URL('../src/data/juice.json',import.meta.url))).prisoner;
for(const x of [72,112,180,248,288])for(const side of [-1,1]){
 let last=-Infinity;
 for(let i=0;i<=100;i++){
  const p=entrancePose(x,side,i/100,.008,P);
  assert.ok(Math.abs(p.x)<=P.entrance.doorX+.01);
  assert.ok(p.z>=last-1e-9);last=p.z;
 }
 assert.equal(entrancePose(x,side,0,.008,P).z,P.entrance.doorZ);
 assert.ok(Math.abs(entrancePose(x,side,1,.008,P).x-(x-180)*.008)<1e-8);
 assert.equal(entrancePose(x,side,1,.008,P).z,P.kneelZ);
}
console.log('Far-door arrival path reaches each kneeling position without popping offscreen.');

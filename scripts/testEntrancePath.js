import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {entrancePosition} from '../src/game/entrancePath.js';
const {prisoner:p}=JSON.parse(readFileSync(new URL('../src/data/juice.json',import.meta.url)));
for(const x of [-1.2,0,1.2]){
    assert.deepEqual(entrancePosition(0,x,p.kneelZ,p.entrance),p.entrance.door);
    assert.deepEqual(entrancePosition(1,x,p.kneelZ,p.entrance),[x,0,p.kneelZ]);
    let z=p.entrance.door[2];
    for(let i=1;i<=100;i++){const pos=entrancePosition(i/100,x,p.kneelZ,p.entrance);assert.ok(pos[2]>z);assert.ok(Math.abs(pos[0])<=Math.max(p.entrance.door[0],Math.abs(x)));z=pos[2];}
}
console.log('Rear door entrance route passed.');

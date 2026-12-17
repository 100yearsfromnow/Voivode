// Test all real combinations of kneeling places, including mixed layouts after
// a transformation. Cards stay on-screen, separate, and in the intended order.
import assert from 'node:assert/strict';
import {testimonyLanes} from '../src/scenes/day/testimonyLayout.js';
import {LAYOUT} from '../src/scenes/day/layout.js';
import {readFileSync} from 'node:fs';
const days=JSON.parse(readFileSync(new URL('../src/data/days.json',import.meta.url)));
const homes=[...new Set(Object.values(days.places).flat())].sort((a,b)=>a-b);
const config=LAYOUT.testimony;
let combinations=0;
for(let mask=1;mask<(1<<homes.length);mask++){
    const selected=homes.filter((_,i)=>mask&(1<<i));
    if(selected.length>3||selected.some((h,i)=>i&&h-selected[i-1]<=60))continue;
    const lanes=testimonyLanes(selected,config);
    assert.equal(lanes.length,selected.length);
    for(let i=0;i<lanes.length;i++){
        const lane=lanes[i],left=lane.x-lane.width/2,right=lane.x+lane.width/2;
        assert.ok(left>=config.margin-1&&right<=360-config.margin+1);
        assert.ok(lane.width>=168);
        if(lane.row===1){
            assert.ok(selected.length>=2);assert.equal(selected[i],180);
            assert.ok(left>LAYOUT.chalice.x+LAYOUT.chalice.tap.width/2);
            assert.ok(right<LAYOUT.hourglass.x-30);
        }
        assert.ok(Math.abs(lane.notch)<=lane.width/2-config.notchInset);
        assert.ok(Math.abs(lane.x+lane.notch-selected[i])<=20);
        for(let j=0;j<i;j++)if(lanes[j].row===lane.row)
            assert.ok(left-(lanes[j].x+lanes[j].width/2)>=config.gap-1);
    }
    combinations++;
}
assert.deepEqual(testimonyLanes([],config),[]);
const three=testimonyLanes([72,180,288],config);
assert.deepEqual(testimonyLanes([180,288],config),three.slice(1));
assert.deepEqual(testimonyLanes([72,180],config),three.slice(0,2));
assert.ok(combinations>=10);
console.log('Testimony lanes: '+combinations+' legal slot combinations, clear and separated on a 360px court.');

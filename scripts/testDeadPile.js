import assert from 'node:assert/strict';
import {createServer} from 'vite';
const vite=await createServer({server:{middlewareMode:true},appType:'custom',logLevel:'error'});
try{
    const {newRun}=await vite.ssrLoadModule('/src/game/run.js');
    const {newDay,swipeUp,swipeAside}=await vite.ssrLoadModule('/src/game/day.js');
    const {makePrisoner}=await vite.ssrLoadModule('/src/game/prisoner.js');
    const {visibleVictims,visibleSkulls}=await vite.ssrLoadModule('/src/game/deadPile.js');
    const run=newRun();
    for(let i=0;i<40;i++){
        run.day=1+Math.floor(i/5);
        const day=newDay(run);
        const p=makePrisoner(['kneeler','civilian','messenger','armoured'][i%4],180,1,run);
        p.state='kneeling';p.x=180;day.prisoners=[p];
        const before=run.deadPile.count;
        if(p.hitsLeft>1){swipeUp(day,180);assert.equal(run.deadPile.count,before);}
        assert.ok(swipeUp(day,180).some(e=>e.type==='impale'));
        assert.equal(run.deadPile.count,before+1);
        assert.equal(run.deadPile.count,run.impaled);
        swipeUp(day,180);
        assert.equal(run.deadPile.count,before+1);
        assert.ok(visibleVictims(run.deadPile,true).length<=12);
        assert.ok(visibleVictims(run.deadPile,false).length<=3);
    }
    const day=newDay(run), p=makePrisoner('civilian',180,1,run);
    p.state='kneeling';p.x=180;day.prisoners=[p];swipeAside(day,180,1);
    assert.equal(run.deadPile.count,40);
    assert.equal(run.deadPile.recent.length,12);
    assert.equal(run.deadPile.recent[0].serial,29);
    assert.equal(visibleSkulls(1)>visibleSkulls(0),true);
    assert.equal(visibleSkulls(100000),100);
    assert.equal(newRun().deadPile.count,0);
    console.log('Persistent heap: one record per execution, across days, with capped bodies.');
}finally{await vite.close();}
